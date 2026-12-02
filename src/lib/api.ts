import {
  ChatMessage,
  ConversationPreview,
  PublicUser,
  UploadedMedia,
} from '../types';

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Request failed.');
  }
  return data as T;
}

export const api = {
  register(payload: {
    username: string;
    password: string;
    displayName?: string;
    bio?: string;
    statusText?: string;
    location?: string;
  }) {
    return requestJson<{ token: string; user: PublicUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { username: string; password: string }) {
    return requestJson<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(
    token: string,
    payload: {
      displayName?: string;
      bio?: string;
      statusText?: string;
      location?: string;
      avatarUrl?: string;
      removeAvatar?: boolean;
    },
  ) {
    return requestJson<{ user: PublicUser }>(
      '/api/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  changePassword(token: string, payload: { currentPassword: string; newPassword: string }) {
    return requestJson<{ ok: boolean }>(
      '/api/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  listUsers(token: string) {
    return requestJson<{ users: PublicUser[] }>('/api/users', {}, token);
  },

  listConversations(token: string) {
    return requestJson<{ conversations: ConversationPreview[] }>('/api/conversations', {}, token);
  },

  openDirectConversation(token: string, userId: string) {
    return requestJson<{ conversation: ConversationPreview }>(
      '/api/conversations/direct',
      {
        method: 'POST',
        body: JSON.stringify({ userId }),
      },
      token,
    );
  },

  createGroupConversation(token: string, title: string, memberIds: string[]) {
    return requestJson<{ conversation: ConversationPreview }>(
      '/api/conversations/group',
      {
        method: 'POST',
        body: JSON.stringify({ title, memberIds }),
      },
      token,
    );
  },

  listMessages(token: string, conversationId: string) {
    return requestJson<{ messages: ChatMessage[] }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
      {},
      token,
    );
  },

  sendMessage(
    token: string,
    conversationId: string,
    payload: {
      type: 'text' | 'image' | 'video';
      textContent?: string;
      mediaUrl?: string;
      mediaMime?: string;
      mediaSize?: number;
    },
  ) {
    return requestJson<{ message: ChatMessage }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token,
    );
  },

  deleteMessage(token: string, messageId: string) {
    return requestJson<{ ok: boolean }>(
      `/api/messages/${encodeURIComponent(messageId)}`,
      { method: 'DELETE' },
      token,
    );
  },

  uploadMedia(token: string, file: File) {
    const form = new FormData();
    form.append('file', file);
    return requestJson<UploadedMedia>(
      '/api/upload',
      {
        method: 'POST',
        body: form,
      },
      token,
    );
  },
};
