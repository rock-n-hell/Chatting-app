import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Image as ImageIcon,
  Info,
  Maximize2,
  Moon,
  Plus,
  Search,
  Send,
  Sun,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  ChatMessage,
  ConversationPreview,
  PublicUser,
  preferredUserName,
} from '../types';
import { Avatar, formatListTime, formatMessageTime } from './Avatar';
import { MediaLightbox } from './MediaLightbox';
import { NewChatModal } from './NewChatModal';
import { ProfileModal } from './ProfileModal';

interface ChatWorkspaceProps {
  token: string;
  currentUser: PublicUser;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

interface PendingAttachment {
  file: File;
  previewUrl: string;
  isVideo: boolean;
}

function getConversationTitle(conv: ConversationPreview, currentUserId: string): string {
  if (conv.isSelfNote) return 'Saved Messages';
  if (conv.isGroup) return conv.title || 'Group Chat';
  const partner = conv.members.find((m) => m.id !== currentUserId);
  return preferredUserName(partner);
}

function getConversationPartner(
  conv: ConversationPreview,
  currentUserId: string,
): PublicUser | null {
  if (conv.isSelfNote || conv.isGroup) return null;
  return conv.members.find((m) => m.id !== currentUserId) || null;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  token,
  currentUser,
  darkMode,
  onToggleDarkMode,
  onUserUpdated,
  onLogout,
}) => {
  const [sidebarTab, setSidebarTab] = useState<'chats' | 'people'>('chats');
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState<ConversationPreview[]>([]);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set([currentUser.id]));

  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draftText, setDraftText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);
  const [sending, setSending] = useState(false);
  const [isDraggingMedia, setIsDraggingMedia] = useState(false);

  const [typingUsersByConv, setTypingUsersByConv] = useState<Record<string, Set<string>>>({});
  const [showNewChat, setShowNewChat] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const [lightboxMessage, setLightboxMessage] = useState<ChatMessage | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  const syncInitialData = useCallback(async () => {
    try {
      const [convRes, usersRes] = await Promise.all([
        api.listConversations(token),
        api.listUsers(token),
      ]);
      setConversations(convRes.conversations);
      setUsers(usersRes.users);
      setActiveConvId((prev) => prev ?? convRes.conversations[0]?.id ?? null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load chats.');
    }
  }, [token]);

  useEffect(() => {
    void syncInitialData();
  }, [syncInitialData]);

  // Fetch messages when switching active conversation
  useEffect(() => {
    if (!activeConvId) return;
    let cancelled = false;
    setLoadingMessages(true);
    api
      .listMessages(token, activeConvId)
      .then((res) => {
        if (!cancelled) {
          setMessagesByConv((prev) => ({ ...prev, [activeConvId]: res.messages }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorBanner(err instanceof Error ? err.message : 'Could not load messages.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, activeConvId]);

  // Real-time WebSocket connection with automatic reconnect & state resync
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;
    let retryDelay = 1000;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`,
      );
      wsRef.current = ws;

      ws.onopen = () => {
        retryDelay = 1000;
        void syncInitialData();
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string);

          if (data.type === 'presence:update' && Array.isArray(data.onlineUserIds)) {
            setOnlineUserIds(new Set(data.onlineUserIds));
          } else if (data.type === 'message:created' && data.message) {
            const msg = data.message as ChatMessage;
            setMessagesByConv((prev) => {
              const existing = prev[msg.conversationId];
              if (!existing) return prev;
              if (existing.some((m) => m.id === msg.id)) return prev;
              return { ...prev, [msg.conversationId]: [...existing, msg] };
            });

            setConversations((prev) => {
              const found = prev.find((c) => c.id === msg.conversationId);
              if (!found) {
                void syncInitialData();
                return prev;
              }
              const updated = {
                ...found,
                lastMessage: msg,
                updatedAt: msg.createdAt,
              };
              return [updated, ...prev.filter((c) => c.id !== msg.conversationId)];
            });
          } else if (data.type === 'message:deleted') {
            const { messageId, conversationId } = data as {
              messageId: string;
              conversationId: string;
            };
            setMessagesByConv((prev) => {
              const list = prev[conversationId];
              if (!list) return prev;
              return { ...prev, [conversationId]: list.filter((m) => m.id !== messageId) };
            });
            void api.listConversations(token).then((res) => setConversations(res.conversations));
          } else if (data.type === 'conversation:created' && data.conversation) {
            const conv = data.conversation as ConversationPreview;
            setConversations((prev) => {
              if (prev.some((c) => c.id === conv.id)) return prev;
              return [conv, ...prev];
            });
          } else if (data.type === 'user:updated' && data.user) {
            const updatedUser = data.user as PublicUser;
            if (updatedUser.id !== currentUser.id) {
              setUsers((prev) => {
                const exists = prev.some((u) => u.id === updatedUser.id);
                if (!exists) return [...prev, updatedUser].sort((a, b) => a.username.localeCompare(b.username));
                return prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
              });
            }
            setConversations((prev) =>
              prev.map((c) => ({
                ...c,
                members: c.members.map((m) => (m.id === updatedUser.id ? updatedUser : m)),
              })),
            );
          } else if (data.type === 'typing') {
            const { conversationId, userId, isTyping } = data as {
              conversationId: string;
              userId: string;
              isTyping: boolean;
            };
            setTypingUsersByConv((prev) => {
              const nextSet = new Set(prev[conversationId] || []);
              if (isTyping) nextSet.add(userId);
              else nextSet.delete(userId);
              return { ...prev, [conversationId]: nextSet };
            });
          }
        } catch {
          // Ignore invalid socket frames
        }
      };

      ws.onclose = () => {
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(() => {
            retryDelay = Math.min(retryDelay * 1.5, 10000);
            connect();
          }, retryDelay);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, currentUser.id, syncInitialData]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId],
  );

  const activeMessages = useMemo(
    () => (activeConvId ? messagesByConv[activeConvId] || [] : []),
    [messagesByConv, activeConvId],
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, activeConvId]);

  const emitTyping = (isTyping: boolean) => {
    if (!activeConvId || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({ type: 'typing', conversationId: activeConvId, isTyping }),
    );
  };

  const handleDraftChange = (val: string) => {
    setDraftText(val);
    emitTyping(val.trim().length > 0);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = window.setTimeout(() => emitTyping(false), 1800);
  };

  const stageFile = (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      setErrorBanner('Only image (JPG, PNG, WebP, GIF) and video (MP4, WebM, MOV) files are supported.');
      return;
    }
    if (pendingAttachment) {
      URL.revokeObjectURL(pendingAttachment.previewUrl);
    }
    setPendingAttachment({
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo,
    });
    setErrorBanner(null);
  };

  const clearPendingAttachment = () => {
    if (pendingAttachment) {
      URL.revokeObjectURL(pendingAttachment.previewUrl);
      setPendingAttachment(null);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeConvId || sending) return;
    if (!pendingAttachment && !draftText.trim()) return;

    setSending(true);
    setErrorBanner(null);
    emitTyping(false);

    try {
      if (pendingAttachment) {
        const uploaded = await api.uploadMedia(token, pendingAttachment.file);
        await api.sendMessage(token, activeConvId, {
          type: uploaded.mediaType,
          textContent: draftText.trim() || undefined,
          mediaUrl: uploaded.mediaUrl,
          mediaMime: uploaded.mediaMime,
          mediaSize: uploaded.mediaSize,
        });
        clearPendingAttachment();
        setDraftText('');
      } else {
        await api.sendMessage(token, activeConvId, {
          type: 'text',
          textContent: draftText.trim(),
        });
        setDraftText('');
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleOpenDirect = async (targetUserId: string) => {
    try {
      const res = await api.openDirectConversation(token, targetUserId);
      setConversations((prev) => {
        if (prev.some((c) => c.id === res.conversation.id)) return prev;
        return [res.conversation, ...prev];
      });
      setActiveConvId(res.conversation.id);
      setShowNewChat(false);
      setSidebarTab('chats');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not start chat.');
    }
  };

  const handleCreateGroup = async (title: string, memberIds: string[]) => {
    try {
      const res = await api.createGroupConversation(token, title, memberIds);
      setConversations((prev) => {
        if (prev.some((c) => c.id === res.conversation.id)) return prev;
        return [res.conversation, ...prev];
      });
      setActiveConvId(res.conversation.id);
      setShowNewChat(false);
      setSidebarTab('chats');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not create group.');
    }
  };

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const title = getConversationTitle(conv, currentUser.id).toLowerCase();
      const lastText = conv.lastMessage?.textContent?.toLowerCase() || '';
      const handles = conv.members.map((m) => m.username.toLowerCase()).join(' ');
      return title.includes(q) || lastText.includes(q) || handles.includes(q);
    });
  }, [conversations, searchQuery, currentUser.id]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.displayName && u.displayName.toLowerCase().includes(q)) ||
        (u.bio && u.bio.toLowerCase().includes(q)),
    );
  }, [users, searchQuery]);

  const activePartner = activeConversation
    ? getConversationPartner(activeConversation, currentUser.id)
    : null;
  const activeTitle = activeConversation
    ? getConversationTitle(activeConversation, currentUser.id)
    : '';
  const activeTypingUsers = activeConvId
    ? Array.from(typingUsersByConv[activeConvId] || [])
        .map((uid) => activeConversation?.members.find((m) => m.id === uid))
        .filter((u): u is PublicUser => Boolean(u))
    : [];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F6F8FB] text-[#101622] dark:bg-[#0C1118] dark:text-[#F0F4FA]">
      {/* Left Sidebar */}
      <aside
        className={`${
          activeConvId ? 'hidden md:flex' : 'flex'
        } h-full w-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141B24] md:w-80 lg:w-96 shrink-0`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            className="flex min-w-0 items-center gap-2.5 rounded-xl p-1 text-left transition-colors hover:bg-slate-100 dark:hover:bg-[#1E2733]"
          >
            <Avatar user={currentUser} isOnline size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{preferredUserName(currentUser)}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                @{currentUser.username}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E2733]"
              aria-label={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowNewChat(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#1E5EFF] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#174EDB] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5 border-b border-slate-200 p-3 dark:border-slate-800">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0C1118]">
            <button
              type="button"
              onClick={() => setSidebarTab('chats')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                sidebarTab === 'chats'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1E2733] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Chats
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('people')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                sidebarTab === 'people'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1E2733] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              People ({users.length})
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={sidebarTab === 'chats' ? 'Search conversations' : 'Find by username'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
          {sidebarTab === 'chats' ? (
            filteredConversations.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-medium">No conversations found</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Start a direct chat, group, or Saved Messages thread.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const partner = getConversationPartner(conv, currentUser.id);
                const title = getConversationTitle(conv, currentUser.id);
                const isActive = conv.id === activeConvId;
                const last = conv.lastMessage;
                const isPartnerOnline = partner ? onlineUserIds.has(partner.id) : false;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(conv.id);
                      setShowInfoPanel(false);
                    }}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                      isActive
                        ? 'bg-[#E6EEFF]/65 dark:bg-[#1B3A8A]/35'
                        : 'hover:bg-slate-50 dark:hover:bg-[#1E2733]/60'
                    }`}
                  >
                    <Avatar
                      user={partner}
                      isGroup={conv.isGroup}
                      isSelfNote={conv.isSelfNote}
                      isOnline={isPartnerOnline}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-semibold">{title}</p>
                        <span className="font-mono-tabular shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatListTime(last?.createdAt ?? conv.updatedAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        {last ? (
                          <>
                            {last.type === 'image' && <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#1E5EFF]" />}
                            {last.type === 'video' && <Video className="h-3.5 w-3.5 shrink-0 text-[#0E7C7B]" />}
                            <span className="truncate">
                              {last.senderId === currentUser.id && !conv.isSelfNote ? 'You: ' : ''}
                              {last.type === 'text'
                                ? last.textContent
                                : last.type === 'image'
                                  ? last.textContent || 'Photo'
                                  : last.textContent || 'Video'}
                            </span>
                          </>
                        ) : (
                          <span className="truncate">
                            {conv.isSelfNote ? 'Send yourself notes, photos & videos' : 'No messages yet'}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )
          ) : filteredUsers.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-medium">
                {users.length === 0 ? 'No other accounts yet' : 'No matching usernames'}
              </p>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {users.length === 0
                  ? 'Sign in with a second account in another tab (or switch accounts) to message between usernames in real time.'
                  : 'Try another username.'}
              </p>
            </div>
          ) : (
            filteredUsers.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => handleOpenDirect(person.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1E2733]/60"
              >
                <Avatar user={person} isOnline={onlineUserIds.has(person.id)} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{preferredUserName(person)}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    @{person.username}
                    {person.statusText ? ` · ${person.statusText}` : ''}
                    {person.location ? ` · ${person.location}` : ''}
                  </p>
                  {person.bio && (
                    <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-slate-500">
                      {person.bio}
                    </p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Conversation Stage */}
      <main
        className={`${
          activeConvId ? 'flex' : 'hidden md:flex'
        } relative h-full flex-1 flex-col min-w-0`}
        onDragOver={(e) => {
          e.preventDefault();
          if (activeConvId) setIsDraggingMedia(true);
        }}
        onDragLeave={() => setIsDraggingMedia(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingMedia(false);
          if (!activeConvId) return;
          const file = e.dataTransfer.files?.[0];
          if (file) stageFile(file);
        }}
      >
        {!activeConversation ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <h2 className="text-lg font-semibold">Select a conversation</h2>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Choose a chat from the left or start a new conversation to share messages, photos, and
              videos.
            </p>
          </div>
        ) : (
          <>
            {/* Conversation Top Bar */}
            <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#141B24]">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-[#1E2733]"
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>

                <Avatar
                  user={activePartner}
                  isGroup={activeConversation.isGroup}
                  isSelfNote={activeConversation.isSelfNote}
                  isOnline={activePartner ? onlineUserIds.has(activePartner.id) : false}
                  size="sm"
                />

                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold">{activeTitle}</h1>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {activeTypingUsers.length > 0
                      ? `${activeTypingUsers.map(preferredUserName).join(', ')} typing...`
                      : activeConversation.isSelfNote
                        ? 'Personal notes, photos & videos'
                        : activeConversation.isGroup
                          ? `${activeConversation.members.length} members`
                          : activePartner
                            ? [
                                `@${activePartner.username}`,
                                onlineUserIds.has(activePartner.id) ? 'Online' : null,
                                activePartner.statusText,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowInfoPanel((prev) => !prev)}
                className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                  showInfoPanel
                    ? 'bg-[#E6EEFF] text-[#1E5EFF] dark:bg-[#1B3A8A] dark:text-[#DCE6FF]'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#1E2733]'
                }`}
                aria-label="Conversation details"
              >
                <Info className="h-4 w-4" />
              </button>
            </header>

            {errorBanner && (
              <div className="flex items-center justify-between bg-red-50 px-4 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="ml-3 font-semibold hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="flex min-h-0 flex-1">
              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                {loadingMessages && activeMessages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-slate-500">
                    Loading messages...
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <p className="text-sm font-semibold">No messages yet</p>
                    <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                      Send a text message, drop an image, or attach a video below.
                    </p>
                  </div>
                ) : (
                  <div className="mx-auto flex max-w-3xl flex-col gap-3">
                    {activeMessages.map((msg) => {
                      const isOutgoing = msg.senderId === currentUser.id;
                      const showSender =
                        activeConversation.isGroup && !isOutgoing && msg.sender;

                      return (
                        <div
                          key={msg.id}
                          className={`group flex items-end gap-2 ${
                            isOutgoing ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {isOutgoing && (
                            <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                              {msg.textContent && (
                                <button
                                  type="button"
                                  onClick={() => navigator.clipboard.writeText(msg.textContent || '')}
                                  className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-[#1E2733]"
                                  aria-label="Copy message"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void api.deleteMessage(token, msg.id)}
                                className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/40"
                                aria-label="Delete message"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          <div
                            className={`max-w-[78%] sm:max-w-[68%] rounded-2xl ${
                              msg.type === 'text' ? 'px-4 py-2.5' : 'p-1.5'
                            } ${
                              isOutgoing
                                ? 'bg-[#1E5EFF] text-white rounded-br-sm'
                                : 'border border-slate-200 bg-white text-[#101622] rounded-bl-sm dark:border-slate-800 dark:bg-[#141B24] dark:text-[#F0F4FA]'
                            }`}
                          >
                            {showSender && (
                              <p
                                className={`text-xs font-semibold mb-1 ${
                                  msg.type === 'text' ? '' : 'px-2 pt-1'
                                } text-[#1E5EFF] dark:text-[#6695FF]`}
                              >
                                {preferredUserName(msg.sender)}
                              </p>
                            )}

                            {msg.type === 'image' && msg.mediaUrl && (
                              <button
                                type="button"
                                onClick={() => setLightboxMessage(msg)}
                                className="block overflow-hidden rounded-xl focus-visible:outline-2 focus-visible:outline-white"
                              >
                                <img
                                  src={msg.mediaUrl}
                                  alt={msg.textContent || 'Shared image'}
                                  referrerPolicy="no-referrer"
                                  className="max-h-80 w-full rounded-xl object-cover"
                                />
                              </button>
                            )}

                            {msg.type === 'video' && msg.mediaUrl && (
                              <div className="relative overflow-hidden rounded-xl bg-black">
                                <video
                                  src={msg.mediaUrl}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="max-h-80 w-full rounded-xl"
                                />
                                <button
                                  type="button"
                                  onClick={() => setLightboxMessage(msg)}
                                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/80"
                                  aria-label="Open full-screen video"
                                >
                                  <Maximize2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}

                            {msg.textContent && (
                              <p
                                className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                                  msg.type === 'text' ? '' : 'px-2.5 pt-2'
                                }`}
                              >
                                {msg.textContent}
                              </p>
                            )}

                            <p
                              className={`font-mono-tabular mt-1 text-right text-[11px] ${
                                msg.type === 'text' ? '' : 'px-2.5 pb-1'
                              } ${
                                isOutgoing
                                  ? 'text-white/75'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {formatMessageTime(msg.createdAt)}
                            </p>
                          </div>

                          {!isOutgoing && msg.textContent && (
                            <button
                              type="button"
                              onClick={() => navigator.clipboard.writeText(msg.textContent || '')}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-[#1E2733]"
                              aria-label="Copy message"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>

              {/* Optional Info Drawer */}
              {showInfoPanel && (
                <aside className="hidden w-72 shrink-0 border-l border-slate-200 bg-white p-5 overflow-y-auto lg:block dark:border-slate-800 dark:bg-[#141B24]">
                  <h2 className="text-sm font-semibold">Conversation Details</h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {activeConversation.isSelfNote
                      ? 'Private space for your own messages, photos, and videos.'
                      : activeConversation.isGroup
                        ? `${activeConversation.members.length} participants`
                        : 'Direct conversation'}
                  </p>

                  <div className="mt-5 space-y-4">
                    {activeConversation.members.map((member) => (
                      <div key={member.id} className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            user={member}
                            isOnline={onlineUserIds.has(member.id)}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {preferredUserName(member)}
                              {member.id === currentUser.id ? ' (You)' : ''}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              @{member.username}
                              {member.location ? ` · ${member.location}` : ''}
                            </p>
                          </div>
                        </div>
                        {member.statusText && (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            Status: {member.statusText}
                          </p>
                        )}
                        {member.bio && (
                          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                            {member.bio}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </aside>
              )}
            </div>

            {/* Composer Bar */}
            <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#141B24]">
              {pendingAttachment && (
                <div className="mb-2.5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-[#0C1118]">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-black/10">
                    {pendingAttachment.isVideo ? (
                      <div className="flex h-full w-full items-center justify-center bg-[#0E4443] text-[#C5F4F2]">
                        <Video className="h-5 w-5" />
                      </div>
                    ) : (
                      <img
                        src={pendingAttachment.previewUrl}
                        alt="Pending upload"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{pendingAttachment.file.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {pendingAttachment.isVideo ? 'Video ready' : 'Photo ready'} · Add an optional
                      caption or press Send
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPendingAttachment}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-[#1E2733]"
                    aria-label="Remove attachment"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              <form onSubmit={handleSend} className="flex items-end gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) stageFile(file);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/ogg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) stageFile(file);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#1E2733]"
                  aria-label="Attach photo"
                  title="Attach photo"
                >
                  <ImageIcon className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-[#1E2733]"
                  aria-label="Attach video"
                  title="Attach video"
                >
                  <Video className="h-5 w-5" />
                </button>

                <textarea
                  rows={1}
                  value={draftText}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={
                    pendingAttachment ? 'Add an optional caption...' : 'Write a message...'
                  }
                  className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
                />

                <button
                  type="submit"
                  disabled={sending || (!draftText.trim() && !pendingAttachment)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1E5EFF] text-white transition-colors hover:bg-[#174EDB] disabled:cursor-not-allowed disabled:opacity-45"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </>
        )}

        {isDraggingMedia && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#1E5EFF]/12 backdrop-blur-xs border-2 border-dashed border-[#1E5EFF]">
            <div className="rounded-2xl bg-white px-6 py-4 text-center shadow-lg dark:bg-[#141B24]">
              <p className="text-sm font-semibold">Drop photo or video to attach</p>
            </div>
          </div>
        )}
      </main>

      {showNewChat && (
        <NewChatModal
          users={users}
          onlineUserIds={onlineUserIds}
          onClose={() => setShowNewChat(false)}
          onOpenSavedMessages={() => handleOpenDirect(currentUser.id)}
          onStartDirect={handleOpenDirect}
          onCreateGroup={handleCreateGroup}
        />
      )}

      {showProfileModal && (
        <ProfileModal
          token={token}
          user={currentUser}
          onClose={() => setShowProfileModal(false)}
          onUserUpdated={onUserUpdated}
          onLogout={onLogout}
        />
      )}

      {lightboxMessage && (
        <MediaLightbox
          message={lightboxMessage}
          onClose={() => setLightboxMessage(null)}
        />
      )}
    </div>
  );
};
