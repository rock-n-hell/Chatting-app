import React, { useRef, useState } from 'react';
import { Camera, KeyRound, LogOut, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { PublicUser } from '../types';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  token: string;
  user: PublicUser;
  onClose: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  token,
  user,
  onClose,
  onUserUpdated,
  onLogout,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [statusText, setStatusText] = useState(user.statusText ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [location, setLocation] = useState(user.location ?? '');

  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatarUrl);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick an image file for your profile photo.');
      return;
    }
    setPendingAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview(URL.createObjectURL(file));
    setError(null);
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      let uploadedAvatarUrl: string | undefined;
      if (pendingAvatarFile) {
        const uploaded = await api.uploadMedia(token, pendingAvatarFile);
        uploadedAvatarUrl = uploaded.mediaUrl;
      }

      const res = await api.updateProfile(token, {
        displayName,
        statusText,
        bio,
        location,
        avatarUrl: uploadedAvatarUrl,
        removeAvatar,
      });

      onUserUpdated(res.user);
      setPendingAvatarFile(null);
      setRemoveAvatar(false);
      setAvatarPreview(res.user.avatarUrl);
      setNotice('Optional profile details saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save details.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      await api.changePassword(token, { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setShowPasswordForm(false);
      setNotice('Password updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account and optional details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#141B24]">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-semibold">Account &amp; Optional Details</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              @{user.username} · Joined {new Date(user.createdAt).toLocaleDateString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1E2733]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSaveDetails} className="mt-5 space-y-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={user.username}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <Avatar user={{ ...user, avatarUrl: null }} size="lg" />
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#1E5EFF] text-white shadow-sm hover:bg-[#174EDB]"
                aria-label="Upload optional profile photo"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarPicked}
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Profile photo (optional)</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Leave blank or upload any JPG, PNG, WebP, or GIF.
              </p>
              {avatarPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setAvatarPreview(null);
                    setPendingAvatarFile(null);
                    setRemoveAvatar(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove photo</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Display name (optional)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Leave blank to show username"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Status (optional)
              </label>
              <input
                type="text"
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                placeholder="e.g. Available"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bio (optional)
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Optional short note"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Location (optional)
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Optional city or region"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#1E5EFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#174EDB] disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Optional Details'}
          </button>
        </form>

        <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setShowPasswordForm((prev) => !prev);
                setError(null);
                setNotice(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-[#1E2733]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Change Password</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out / Switch Account</span>
            </button>
          </div>

          {showPasswordForm && (
            <form
              onSubmit={handleChangePassword}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0C1118]"
            >
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-[#141B24]"
              />
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 4 characters)"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] dark:border-slate-700 dark:bg-[#141B24]"
              />
              <button
                type="submit"
                disabled={saving || newPassword.length < 4}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-[#1E5EFF] dark:hover:bg-[#174EDB]"
              >
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
