export interface PublicUser {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  statusText: string | null;
  location: string | null;
  avatarUrl: string | null;
  createdAt: number;
}

export type MessageType = 'text' | 'image' | 'video';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  sender: PublicUser | null;
  type: MessageType;
  textContent: string | null;
  mediaUrl: string | null;
  mediaMime: string | null;
  mediaSize: number | null;
  createdAt: number;
}

export interface ConversationPreview {
  id: string;
  title: string | null;
  isGroup: boolean;
  isSelfNote: boolean;
  createdAt: number;
  updatedAt: number;
  members: PublicUser[];
  lastMessage: ChatMessage | null;
}

export interface UploadedMedia {
  mediaUrl: string;
  mediaMime: string;
  mediaSize: number;
  mediaType: 'image' | 'video';
}

export function preferredUserName(user: PublicUser | null | undefined): string {
  if (!user) return 'Unknown';
  return user.displayName && user.displayName.trim().length > 0
    ? user.displayName
    : user.username;
}
