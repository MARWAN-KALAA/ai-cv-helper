import React, { useState } from 'react';
import { Loader2, Lock, Sparkles, X } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { UserProfile, UserSettings } from '../types/cv';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile, settings: UserSettings) => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload = mode === 'register' ? { name, email, password } : { email, password };
      const res = await apiRequest<{ user: UserProfile; token: string; settings: UserSettings }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      setAuthToken(res.token);
      onAuthenticated(res.user, res.settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ user: UserProfile; token: string; settings: UserSettings }>(
        '/api/auth/guest',
        { method: 'POST' },
      );
      setAuthToken(res.token);
      onAuthenticated(res.user, res.settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start guest workspace.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#273449] bg-[#151E30] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-semibold text-[#F8FAFC]">
              {mode === 'login' ? 'Sign in to AI CV Helper' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Save CVs, ATS reports, cover letters, and chat history securely.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#0F172A] hover:text-[#F8FAFC]"
            aria-label="Close sign in dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex rounded-lg bg-[#0F172A] p-1 border border-[#273449]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'login' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'register' ? 'bg-[#6366F1] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60 transition-colors"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            <span>{mode === 'login' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>

        <div className="mt-5 border-t border-[#273449] pt-4">
          <button
            type="button"
            disabled={loading}
            onClick={handleGuestStart}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-[#F8FAFC] hover:border-[#8B5CF6] transition-colors"
          >
            <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
            <span>Continue with Instant Guest Workspace</span>
          </button>
          <p className="mt-2 text-center text-[11px] text-[#94A3B8]">
            Guest workspaces stay saved in the server database for your active session.
          </p>
        </div>
      </div>
    </div>
  );
};
