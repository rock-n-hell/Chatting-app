import React from 'react';
import { Bookmark, Users } from 'lucide-react';
import { PublicUser, preferredUserName } from '../types';

const AVATAR_COLORS = [
  'bg-[#1E5EFF] text-white',
  'bg-[#0E7C7B] text-white',
  'bg-[#334155] text-white',
  'bg-[#6D28D9] text-white',
  'bg-[#B45309] text-white',
  'bg-[#15803D] text-white',
];

function getInitials(label: string): string {
  const parts = label.trim().split(/[\s._]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase() || '?';
}

function getColorClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface AvatarProps {
  user?: PublicUser | null;
  isGroup?: boolean;
  isSelfNote?: boolean;
  isOnline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const Avatar: React.FC<AvatarProps> = ({
  user,
  isGroup = false,
  isSelfNote = false,
  isOnline = false,
  size = 'md',
}) => {
  const sizeClass =
    size === 'sm' ? 'h-9 w-9 text-xs' : size === 'lg' ? 'h-14 w-14 text-base' : 'h-11 w-11 text-sm';

  return (
    <div className={`relative shrink-0 ${sizeClass}`}>
      {isSelfNote ? (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#D9F3F2] text-[#063B3A] dark:bg-[#0E4443] dark:text-[#C5F4F2]">
          <Bookmark className="h-4 w-4" />
        </div>
      ) : isGroup ? (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#E6EEFF] text-[#0B2A7A] dark:bg-[#1B3A8A] dark:text-[#DCE6FF]">
          <Users className="h-4 w-4" />
        </div>
      ) : user?.avatarUrl ? (
        <img
          src={user.avatarUrl}
          alt={preferredUserName(user)}
          referrerPolicy="no-referrer"
          className="h-full w-full rounded-full object-cover border border-slate-200 dark:border-slate-700"
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center rounded-full font-semibold ${getColorClass(
            user?.username || 'relay',
          )}`}
        >
          {getInitials(preferredUserName(user))}
        </div>
      )}

      {isOnline && !isGroup && !isSelfNote && (
        <span
          title="Online now"
          className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#16A34A] dark:border-[#141B24]"
        />
      )}
    </div>
  );
};

export function formatMessageTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts));
}

export function formatListTime(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (sameDay) {
    return formatMessageTime(ts);
  }
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(d);
}
