import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, MessageSquare, Moon, Sun } from 'lucide-react';
import { api } from '../lib/api';
import { PublicUser } from '../types';

interface AuthViewProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onAuthenticated: (token: string, user: PublicUser) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({
  darkMode,
  onToggleDarkMode,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // 100% optional extra details, collapsed by default
  const [showOptional, setShowOptional] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [statusText, setStatusText] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);

    try {
      if (mode === 'register') {
        const res = await api.register({
          username,
          password,
          displayName: showOptional && displayName.trim() ? displayName : undefined,
          statusText: showOptional && statusText.trim() ? statusText : undefined,
          bio: showOptional && bio.trim() ? bio : undefined,
          location: showOptional && location.trim() ? location : undefined,
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await api.login({ username, password });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#101622] dark:bg-[#0C1118] dark:text-[#F0F4FA] flex flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8 px-6 py-5">
        <span className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          Relay
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleDarkMode}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-[#141B24] dark:text-slate-200 dark:hover:bg-[#1E2733]"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-12 px-6 py-10 lg:grid-cols-12">
        <section className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1E5EFF] dark:text-[#6695FF]">
            <MessageSquare className="h-4 w-4" />
            <span>Direct &amp; group messaging</span>
          </div>

          <h1 className="max-w-xl text-4xl font-bold tracking-tight text-balance sm:text-5xl leading-[1.12]">
            Share messages, photos, and videos with zero friction.
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-slate-600 dark:text-slate-400">
            Create an account using only a username and password. No email address, no phone
            number, and no mandatory forms — add extra profile details later only if you want to.
          </p>

          <div className="grid max-w-lg grid-cols-1 gap-4 pt-2 sm:grid-cols-3 border-t border-slate-200 dark:border-slate-800">
            <div className="pt-4">
              <p className="text-sm font-semibold">Username + Pass</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Two required fields to join. Nothing else required.
              </p>
            </div>
            <div className="pt-4">
              <p className="text-sm font-semibold">Photos &amp; Videos</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Share high-resolution images and video clips inline.
              </p>
            </div>
            <div className="pt-4">
              <p className="text-sm font-semibold">Real-Time Sync</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Instant delivery across DMs, groups, and saved notes.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 lg:pl-8">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-[#141B24]">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0C1118]">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1E2733] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1E2733] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
            </div>

            <div className="mt-6">
              <h2 className="text-xl font-semibold">
                {mode === 'register' ? 'Just a username and password' : 'Sign in to your account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {mode === 'register'
                  ? 'Pick any available username and password to get started.'
                  : 'Enter your username and password below.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. alex_99"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118] dark:text-white dark:focus:border-[#5B8CFF]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="At least 4 characters"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-11 text-sm text-slate-900 outline-none transition-colors focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118] dark:text-white dark:focus:border-[#5B8CFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowOptional((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-xs font-semibold text-[#1E5EFF] transition-colors hover:bg-slate-50 dark:text-[#6695FF] dark:hover:bg-[#1E2733]"
                  >
                    <span>Add optional details (you can skip)</span>
                    {showOptional ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {showOptional && (
                    <div className="mt-2 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div>
                        <label
                          htmlFor="opt-display-name"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          Display name (optional)
                        </label>
                        <input
                          id="opt-display-name"
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="How your name appears"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="opt-status"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          Status (optional)
                        </label>
                        <input
                          id="opt-status"
                          type="text"
                          value={statusText}
                          onChange={(e) => setStatusText(e.target.value)}
                          placeholder="e.g. Available"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="opt-bio"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          Bio (optional)
                        </label>
                        <textarea
                          id="opt-bio"
                          rows={2}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder="A short note about you"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="opt-location"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                          Location (optional)
                        </label>
                        <input
                          id="opt-location"
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="City or timezone"
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#1E5EFF] focus:bg-white dark:border-slate-700 dark:bg-[#0C1118]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !username.trim() || !password}
                className="w-full rounded-xl bg-[#1E5EFF] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#174EDB] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Sign In'}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
};
