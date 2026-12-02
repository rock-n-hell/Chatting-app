import React, { useState } from 'react';
import { Bookmark, Check, Users, X } from 'lucide-react';
import { PublicUser, preferredUserName } from '../types';
import { Avatar } from './Avatar';

interface NewChatModalProps {
  users: PublicUser[];
  onlineUserIds: Set<string>;
  onClose: () => void;
  onOpenSavedMessages: () => void;
  onStartDirect: (userId: string) => void;
  onCreateGroup: (title: string, memberIds: string[]) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  users,
  onlineUserIds,
  onClose,
  onOpenSavedMessages,
  onStartDirect,
  onCreateGroup,
}) => {
  const [groupMode, setGroupMode] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Start a conversation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#141B24]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold">
            {groupMode ? 'Create Group Chat' : 'New Conversation'}
          </h2>
          <div className="flex items-center gap-2">
            {users.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setGroupMode((prev) => !prev);
                  setSelectedIds([]);
                }}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1E5EFF] hover:bg-slate-100 dark:text-[#6695FF] dark:hover:bg-[#1E2733]"
              >
                {groupMode ? 'Direct Chat' : 'New Group'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1E2733]"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {!groupMode ? (
            <button
              type="button"
              onClick={onOpenSavedMessages}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition-colors hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-[#1E2733]"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#D9F3F2] text-[#063B3A] dark:bg-[#0E4443] dark:text-[#C5F4F2]">
                <Bookmark className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">Saved Messages</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Personal space for notes, photos, and videos
                </p>
              </div>
            </button>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Group name
              </label>
              <input
                type="text"
                value={groupTitle}
                onChange={(e) => setGroupTitle(e.target.value)}
                placeholder="e.g. Weekend Trip"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
              />
            </div>
          )}

          {users.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center dark:border-slate-800">
              <p className="text-sm font-medium">No other accounts registered yet</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Open a second browser window or sign out to create another username &amp; password
                account, then message between them in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="px-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {groupMode ? 'Select participants' : 'Registered accounts'}
              </p>
              {users.map((person) => {
                const selected = selectedIds.includes(person.id);
                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      if (groupMode) toggleMember(person.id);
                      else onStartDirect(person.id);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[#1E2733]"
                  >
                    <Avatar user={person} isOnline={onlineUserIds.has(person.id)} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{preferredUserName(person)}</p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        @{person.username}
                        {person.statusText ? ` · ${person.statusText}` : ''}
                      </p>
                    </div>
                    {groupMode && (
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                          selected
                            ? 'border-[#1E5EFF] bg-[#1E5EFF] text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" />}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {groupMode && (
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <button
              type="button"
              disabled={!groupTitle.trim() || selectedIds.length === 0}
              onClick={() => onCreateGroup(groupTitle.trim(), selectedIds)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E5EFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#174EDB] disabled:opacity-50"
            >
              <Users className="h-4 w-4" />
              <span>Create Group ({selectedIds.length})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
