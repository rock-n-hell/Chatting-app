import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import multer from 'multer';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'relay.db'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username_normalized TEXT NOT NULL UNIQUE,
    display_username TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    display_name TEXT,
    bio TEXT,
    status_text TEXT,
    location TEXT,
    avatar_url TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    title TEXT,
    is_group INTEGER NOT NULL DEFAULT 0,
    is_self_note INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversation_members (
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (conversation_id, user_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('text', 'image', 'video')),
    text_content TEXT,
    media_url TEXT,
    media_mime TEXT,
    media_size INTEGER,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_messages_conv_time ON messages(conversation_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_members_user ON conversation_members(user_id);
`);

interface UserRow {
  id: string;
  username_normalized: string;
  display_username: string;
  password_hash: string;
  password_salt: string;
  display_name: string | null;
  bio: string | null;
  status_text: string | null;
  location: string | null;
  avatar_url: string | null;
  created_at: number;
}

interface PublicUser {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  statusText: string | null;
  location: string | null;
  avatarUrl: string | null;
  createdAt: number;
}

interface ConversationRow {
  id: string;
  title: string | null;
  is_group: number;
  is_self_note: number;
  created_at: number;
  updated_at: number;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  type: 'text' | 'image' | 'video';
  text_content: string | null;
  media_url: string | null;
  media_mime: string | null;
  media_size: number | null;
  created_at: number;
}

interface AuthenticatedRequest extends Request {
  userId?: string;
}

const ALLOWED_MEDIA_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/ogg': 'ogv',
};

const USERNAME_REGEX = /^[a-zA-Z0-9._]{3,24}$/;

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    username: row.display_username,
    displayName: row.display_name,
    bio: row.bio,
    statusText: row.status_text,
    location: row.location,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

function hashPassword(password: string): { hashHex: string; saltHex: string } {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return { hashHex: hash.toString('hex'), saltHex: salt.toString('hex') };
}

function verifyPassword(password: string, expectedHashHex: string, saltHex: string): boolean {
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(expectedHashHex, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, exp: Date.now() + SESSION_TTL_MS }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      userId?: string;
      exp?: number;
    };
    if (!decoded.userId || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(decoded.userId) as
      | { id: string }
      | undefined;
    return userExists ? decoded.userId : null;
  } catch {
    return null;
  }
}

function signMediaFilename(filename: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`media:${filename}`)
    .digest('base64url');
}

function verifyMediaSignature(filename: string, sig: string): boolean {
  try {
    const expected = signMediaFilename(filename);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function buildMediaUrl(filename: string): string {
  return `/api/media/${encodeURIComponent(filename)}?sig=${encodeURIComponent(signMediaFilename(filename))}`;
}

function deleteLocalMediaByUrl(mediaUrl: string | null) {
  if (!mediaUrl || !mediaUrl.startsWith('/api/media/')) return;
  try {
    const pathPart = mediaUrl.split('?')[0].slice('/api/media/'.length);
    const filename = path.basename(decodeURIComponent(pathPart));
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch {
    // Ignore cleanup failures
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Invalid or expired session.' });
    return;
  }
  req.userId = userId;
  next();
}

function cleanOptionalText(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function getConversationMembers(conversationId: string): PublicUser[] {
  const rows = db
    .prepare(
      `SELECT u.* FROM users u
       INNER JOIN conversation_members cm ON cm.user_id = u.id
       WHERE cm.conversation_id = ?
       ORDER BY u.display_username ASC`,
    )
    .all(conversationId) as unknown as UserRow[];
  return rows.map(toPublicUser);
}

function isConversationMember(conversationId: string, userId: string): boolean {
  const row = db
    .prepare('SELECT 1 AS ok FROM conversation_members WHERE conversation_id = ? AND user_id = ?')
    .get(conversationId, userId) as { ok: number } | undefined;
  return Boolean(row);
}

function formatMessage(row: MessageRow) {
  const senderRow = db.prepare('SELECT * FROM users WHERE id = ?').get(row.sender_id) as
    | UserRow
    | undefined;
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    sender: senderRow ? toPublicUser(senderRow) : null,
    type: row.type,
    textContent: row.text_content,
    mediaUrl: row.media_url,
    mediaMime: row.media_mime,
    mediaSize: row.media_size,
    createdAt: row.created_at,
  };
}

function getConversationPreview(conv: ConversationRow) {
  const members = getConversationMembers(conv.id);
  const lastMsgRow = db
    .prepare(
      `SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`,
    )
    .get(conv.id) as unknown as MessageRow | undefined;

  return {
    id: conv.id,
    title: conv.title,
    isGroup: Boolean(conv.is_group),
    isSelfNote: Boolean(conv.is_self_note),
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
    members,
    lastMessage: lastMsgRow ? formatMessage(lastMsgRow) : null,
  };
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MEDIA_EXTENSIONS[file.mimetype.toLowerCase()] || 'bin';
      cb(null, `${crypto.randomUUID()}.${ext}`);
    },
  }),
  limits: {
    fileSize: 60 * 1024 * 1024, // 60 MB
  },
  fileFilter: (_req, file, cb) => {
    const mime = file.mimetype.toLowerCase();
    if (ALLOWED_MEDIA_EXTENSIONS[mime]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WebP, GIF images and MP4, WebM, MOV, OGG videos are supported.'));
    }
  },
});

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  const socketsByUser = new Map<string, Set<WebSocket>>();

  function broadcastToUsers(userIds: string[], event: unknown) {
    const payload = JSON.stringify(event);
    for (const uid of new Set(userIds)) {
      const sockets = socketsByUser.get(uid);
      if (!sockets) continue;
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  function broadcastPresence() {
    const onlineUserIds = Array.from(socketsByUser.keys());
    const payload = JSON.stringify({ type: 'presence:update', onlineUserIds });
    for (const sockets of socketsByUser.values()) {
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(payload);
        }
      }
    }
  }

  httpServer.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws') {
      // Allow Vite HMR upgrade in dev or ignore unknown paths
      return;
    }
    const token = reqUrl.searchParams.get('token') || '';
    const userId = verifyToken(token);
    if (!userId) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, userId);
    });
  });

  wss.on('connection', (ws: WebSocket, userId: string) => {
    let userSockets = socketsByUser.get(userId);
    if (!userSockets) {
      userSockets = new Set();
      socketsByUser.set(userId, userSockets);
    }
    userSockets.add(ws);
    broadcastPresence();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8')) as {
          type?: string;
          conversationId?: string;
          isTyping?: boolean;
        };
        if (msg.type === 'typing' && typeof msg.conversationId === 'string') {
          if (!isConversationMember(msg.conversationId, userId)) return;
          const memberIds = getConversationMembers(msg.conversationId)
            .map((m) => m.id)
            .filter((id) => id !== userId);
          broadcastToUsers(memberIds, {
            type: 'typing',
            conversationId: msg.conversationId,
            userId,
            isTyping: Boolean(msg.isTyping),
          });
        }
      } catch {
        // Ignore malformed socket messages
      }
    });

    ws.on('close', () => {
      const set = socketsByUser.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          socketsByUser.delete(userId);
        }
      }
      broadcastPresence();
    });
  });

  app.use(express.json({ limit: '1mb' }));

  // Auth: Register with ONLY username + password required (optional details optional)
  app.post('/api/auth/register', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_REGEX.test(rawUsername)) {
      res.status(400).json({
        error: 'Username must be 3–24 characters using letters, numbers, dots, or underscores.',
      });
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
      return;
    }

    const normalized = rawUsername.toLowerCase();
    const existing = db
      .prepare('SELECT id FROM users WHERE username_normalized = ?')
      .get(normalized) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'That username is already taken.' });
      return;
    }

    const { hashHex, saltHex } = hashPassword(password);
    const userId = crypto.randomUUID();
    const now = Date.now();

    const displayName = cleanOptionalText(req.body?.displayName, 48);
    const bio = cleanOptionalText(req.body?.bio, 240);
    const statusText = cleanOptionalText(req.body?.statusText, 64);
    const location = cleanOptionalText(req.body?.location, 64);

    db.prepare(
      `INSERT INTO users (
        id, username_normalized, display_username, password_hash, password_salt,
        display_name, bio, status_text, location, avatar_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    ).run(
      userId,
      normalized,
      rawUsername,
      hashHex,
      saltHex,
      displayName,
      bio,
      statusText,
      location,
      now,
    );

    // Create personal Saved Messages space for immediate testing/use
    const selfConvId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO conversations (id, title, is_group, is_self_note, created_at, updated_at)
       VALUES (?, 'Saved Messages', 0, 1, ?, ?)`,
    ).run(selfConvId, now, now);
    db.prepare(
      `INSERT INTO conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)`,
    ).run(selfConvId, userId, now);

    const createdUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
    const publicUser = toPublicUser(createdUser);
    const token = signToken(userId);

    // Notify connected users so the new account appears in People list immediately
    broadcastToUsers(Array.from(socketsByUser.keys()), {
      type: 'user:updated',
      user: publicUser,
    });

    res.status(201).json({ token, user: publicUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !password) {
      res.status(400).json({ error: 'Enter your username and password.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM users WHERE username_normalized = ?')
      .get(rawUsername.toLowerCase()) as unknown as UserRow | undefined;

    if (!row || !verifyPassword(password, row.password_hash, row.password_salt)) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = signToken(row.id);
    res.json({ token, user: toPublicUser(row) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as
      | UserRow
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: toPublicUser(row), onlineUserIds: Array.from(socketsByUser.keys()) });
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as
      | UserRow
      | undefined;
    if (!current) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const displayName = cleanOptionalText(req.body?.displayName, 48);
    const bio = cleanOptionalText(req.body?.bio, 240);
    const statusText = cleanOptionalText(req.body?.statusText, 64);
    const location = cleanOptionalText(req.body?.location, 64);
    const removeAvatar = Boolean(req.body?.removeAvatar);
    const newAvatarUrl =
      typeof req.body?.avatarUrl === 'string' && req.body.avatarUrl.startsWith('/api/media/')
        ? req.body.avatarUrl
        : undefined;

    let finalAvatar = current.avatar_url;
    if (removeAvatar) {
      deleteLocalMediaByUrl(current.avatar_url);
      finalAvatar = null;
    } else if (newAvatarUrl && newAvatarUrl !== current.avatar_url) {
      deleteLocalMediaByUrl(current.avatar_url);
      finalAvatar = newAvatarUrl;
    }

    db.prepare(
      `UPDATE users
       SET display_name = ?, bio = ?, status_text = ?, location = ?, avatar_url = ?
       WHERE id = ?`,
    ).run(displayName, bio, statusText, location, finalAvatar, req.userId!);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as unknown as UserRow;
    const publicUser = toPublicUser(updated);

    broadcastToUsers(Array.from(socketsByUser.keys()), {
      type: 'user:updated',
      user: publicUser,
    });

    res.json({ user: publicUser });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 4 and 128 characters.' });
      return;
    }

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId!) as
      | UserRow
      | undefined;
    if (!row || !verifyPassword(currentPassword, row.password_hash, row.password_salt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { hashHex, saltHex } = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(
      hashHex,
      saltHex,
      req.userId!,
    );

    res.json({ ok: true });
  });

  app.get('/api/users', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM users WHERE id != ? ORDER BY display_username ASC')
      .all(req.userId!) as unknown as UserRow[];
    res.json({ users: rows.map(toPublicUser) });
  });

  app.get('/api/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
    const convRows = db
      .prepare(
        `SELECT c.* FROM conversations c
         INNER JOIN conversation_members cm ON cm.conversation_id = c.id
         WHERE cm.user_id = ?
         ORDER BY c.updated_at DESC`,
      )
      .all(req.userId!) as unknown as ConversationRow[];

    res.json({ conversations: convRows.map(getConversationPreview) });
  });

  app.post('/api/conversations/direct', requireAuth, (req: AuthenticatedRequest, res) => {
    const otherUserId = typeof req.body?.userId === 'string' ? req.body.userId : '';
    if (!otherUserId) {
      res.status(400).json({ error: 'Target user is required.' });
      return;
    }

    if (otherUserId === req.userId) {
      const selfConv = db
        .prepare(
          `SELECT c.* FROM conversations c
           INNER JOIN conversation_members cm ON cm.conversation_id = c.id
           WHERE cm.user_id = ? AND c.is_self_note = 1
           LIMIT 1`,
        )
        .get(req.userId!) as unknown as ConversationRow | undefined;

      if (selfConv) {
        res.json({ conversation: getConversationPreview(selfConv) });
        return;
      }
      const now = Date.now();
      const id = crypto.randomUUID();
      db.prepare(
        `INSERT INTO conversations (id, title, is_group, is_self_note, created_at, updated_at)
         VALUES (?, 'Saved Messages', 0, 1, ?, ?)`,
      ).run(id, now, now);
      db.prepare(
        'INSERT INTO conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)',
      ).run(id, req.userId!, now);
      const created = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as unknown as ConversationRow;
      res.status(201).json({ conversation: getConversationPreview(created) });
      return;
    }

    const otherExists = db.prepare('SELECT id FROM users WHERE id = ?').get(otherUserId) as
      | { id: string }
      | undefined;
    if (!otherExists) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const existing = db
      .prepare(
        `SELECT c.* FROM conversations c
         INNER JOIN conversation_members m1 ON m1.conversation_id = c.id AND m1.user_id = ?
         INNER JOIN conversation_members m2 ON m2.conversation_id = c.id AND m2.user_id = ?
         WHERE c.is_group = 0 AND c.is_self_note = 0
         LIMIT 1`,
      )
      .get(req.userId!, otherUserId) as unknown as ConversationRow | undefined;

    if (existing) {
      res.json({ conversation: getConversationPreview(existing) });
      return;
    }

    const now = Date.now();
    const convId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO conversations (id, title, is_group, is_self_note, created_at, updated_at)
       VALUES (?, NULL, 0, 0, ?, ?)`,
    ).run(convId, now, now);
    db.prepare(
      'INSERT INTO conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)',
    ).run(convId, req.userId!, now);
    db.prepare(
      'INSERT INTO conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)',
    ).run(convId, otherUserId, now);

    const created = db
      .prepare('SELECT * FROM conversations WHERE id = ?')
      .get(convId) as unknown as ConversationRow;
    const preview = getConversationPreview(created);

    broadcastToUsers([req.userId!, otherUserId], {
      type: 'conversation:created',
      conversation: preview,
    });

    res.status(201).json({ conversation: preview });
  });

  app.post('/api/conversations/group', requireAuth, (req: AuthenticatedRequest, res) => {
    const title = cleanOptionalText(req.body?.title, 64);
    const rawMembers = Array.isArray(req.body?.memberIds) ? req.body.memberIds : [];
    const memberIds = Array.from(
      new Set([
        req.userId!,
        ...rawMembers.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0),
      ]),
    );

    if (!title) {
      res.status(400).json({ error: 'Enter a group name.' });
      return;
    }
    if (memberIds.length < 2) {
      res.status(400).json({ error: 'Select at least one person for the group.' });
      return;
    }

    for (const mid of memberIds) {
      const exists = db.prepare('SELECT id FROM users WHERE id = ?').get(mid) as
        | { id: string }
        | undefined;
      if (!exists) {
        res.status(400).json({ error: 'One or more selected users do not exist.' });
        return;
      }
    }

    const now = Date.now();
    const convId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO conversations (id, title, is_group, is_self_note, created_at, updated_at)
       VALUES (?, ?, 1, 0, ?, ?)`,
    ).run(convId, title, now, now);

    const insertMember = db.prepare(
      'INSERT INTO conversation_members (conversation_id, user_id, joined_at) VALUES (?, ?, ?)',
    );
    for (const mid of memberIds) {
      insertMember.run(convId, mid, now);
    }

    const created = db
      .prepare('SELECT * FROM conversations WHERE id = ?')
      .get(convId) as unknown as ConversationRow;
    const preview = getConversationPreview(created);

    broadcastToUsers(memberIds, {
      type: 'conversation:created',
      conversation: preview,
    });

    res.status(201).json({ conversation: preview });
  });

  app.get('/api/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const convId = String(req.params.id);
    if (!isConversationMember(convId, req.userId!)) {
      res.status(403).json({ error: 'You do not have access to this conversation.' });
      return;
    }

    const rows = db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(convId) as unknown as MessageRow[];

    res.json({ messages: rows.map(formatMessage) });
  });

  app.post('/api/conversations/:id/messages', requireAuth, (req: AuthenticatedRequest, res) => {
    const convId = String(req.params.id);
    if (!isConversationMember(convId, req.userId!)) {
      res.status(403).json({ error: 'You do not have access to this conversation.' });
      return;
    }

    const type = req.body?.type;
    if (type !== 'text' && type !== 'image' && type !== 'video') {
      res.status(400).json({ error: 'Invalid message type.' });
      return;
    }

    const textContent = cleanOptionalText(req.body?.textContent, 4000);
    const mediaUrl =
      typeof req.body?.mediaUrl === 'string' && req.body.mediaUrl.startsWith('/api/media/')
        ? req.body.mediaUrl
        : null;
    const mediaMime = cleanOptionalText(req.body?.mediaMime, 100);
    const mediaSize = typeof req.body?.mediaSize === 'number' ? req.body.mediaSize : null;

    if (type === 'text' && !textContent) {
      res.status(400).json({ error: 'Message text cannot be empty.' });
      return;
    }
    if ((type === 'image' || type === 'video') && !mediaUrl) {
      res.status(400).json({ error: 'Uploaded media URL is required.' });
      return;
    }

    const now = Date.now();
    const msgId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO messages (
        id, conversation_id, sender_id, type, text_content, media_url, media_mime, media_size, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(msgId, convId, req.userId!, type, textContent, mediaUrl, mediaMime, mediaSize, now);

    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, convId);

    const createdRow = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId) as unknown as MessageRow;
    const formatted = formatMessage(createdRow);
    const memberIds = getConversationMembers(convId).map((m) => m.id);

    broadcastToUsers(memberIds, {
      type: 'message:created',
      message: formatted,
    });

    res.status(201).json({ message: formatted });
  });

  app.delete('/api/messages/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const msgId = String(req.params.id);
    const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId) as unknown as
      | MessageRow
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    if (row.sender_id !== req.userId) {
      res.status(403).json({ error: 'You can only delete your own messages.' });
      return;
    }

    db.prepare('DELETE FROM messages WHERE id = ?').run(msgId);
    deleteLocalMediaByUrl(row.media_url);

    const memberIds = getConversationMembers(row.conversation_id).map((m) => m.id);
    broadcastToUsers(memberIds, {
      type: 'message:deleted',
      messageId: msgId,
      conversationId: row.conversation_id,
    });

    res.json({ ok: true });
  });

  app.post('/api/upload', requireAuth, (req: AuthenticatedRequest, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'Upload failed.';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }
      const mime = req.file.mimetype.toLowerCase();
      const mediaType = mime.startsWith('video/') ? 'video' : 'image';
      res.status(201).json({
        mediaUrl: buildMediaUrl(req.file.filename),
        mediaMime: mime,
        mediaSize: req.file.size,
        mediaType,
      });
    });
  });

  app.get('/api/media/:filename', (req, res) => {
    const filename = path.basename(String(req.params.filename));
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

    if (!sig || !verifyMediaSignature(filename, sig)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }

    res.sendFile(resolved);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Relay server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
