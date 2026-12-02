import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ChatMessage, preferredUserName } from '../types';

interface MediaLightboxProps {
  message: ChatMessage;
  onClose: () => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({ message, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!message.mediaUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Media preview"
    >
      <div className="flex items-center justify-between px-5 py-4 text-white">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {preferredUserName(message.sender)}
          </p>
          <p className="font-mono-tabular text-xs text-slate-300">
            {new Date(message.createdAt).toLocaleString()}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-white"
          aria-label="Close media viewer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {message.type === 'image' ? (
          <img
            src={message.mediaUrl}
            alt={message.textContent || 'Shared image'}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        ) : (
          <video
            src={message.mediaUrl}
            controls
            autoPlay
            playsInline
            className="max-h-full max-w-full rounded-xl bg-black"
          />
        )}
      </div>

      {message.textContent && (
        <div className="bg-gradient-to-t from-black/80 to-transparent px-6 py-5 text-center">
          <p className="mx-auto max-w-2xl text-sm text-white">{message.textContent}</p>
        </div>
      )}
    </div>
  );
};
