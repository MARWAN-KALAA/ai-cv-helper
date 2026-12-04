import React, { useState } from 'react';
import { AlertTriangle, Check, Loader2, Save, Trash2 } from 'lucide-react';
import { SmartInstallButton } from '../components/PWAInstallButton';
import { apiRequest } from '../lib/api';
import { CV_TEMPLATES } from '../lib/templates';
import type { CvFontFamily, CvFontSize, TemplateId, UserProfile, UserSettings } from '../types/cv';

interface SettingsPageProps {
  user: UserProfile;
  settings: UserSettings;
  onUpdated: (settings: UserSettings, name: string) => void;
  onPurged: (accountDeleted: boolean) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  settings,
  onUpdated,
  onPurged,
}) => {
  const [name, setName] = useState(user.name);
  const [form, setForm] = useState<UserSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<'docs' | 'account' | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError(null);
    try {
      const res = await apiRequest<{ settings: UserSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings: form, name }),
      });
      onUpdated(res.settings, name);
      setSavedOk(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePurge = async () => {
    if (!confirmMode) return;
    try {
      const deleteAccount = confirmMode === 'account';
      await apiRequest('/api/account/data', {
        method: 'DELETE',
        body: JSON.stringify({ deleteAccount }),
      });
      setConfirmMode(null);
      onPurged(deleteAccount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete data.');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Settings</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Configure your profile, default CV formatting, app installation, and privacy controls.
        </p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-5">
        <h2 className="text-base font-semibold text-[#F8FAFC]">Profile & CV Defaults</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Display Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Target Role</label>
            <input
              type="text"
              value={form.targetRole}
              onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
              placeholder="e.g. Data Analyst"
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Default Template</label>
            <select
              value={form.defaultTemplate}
              onChange={(e) => setForm({ ...form, defaultTemplate: e.target.value as TemplateId })}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              {CV_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Preferred AI Writing Tone</label>
            <select
              value={form.aiTone}
              onChange={(e) => setForm({ ...form, aiTone: e.target.value })}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="professional">Professional</option>
              <option value="concise">Concise & Direct</option>
              <option value="academic">Academic</option>
              <option value="executive">Executive</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Default CV Font</label>
            <select
              value={form.defaultFont}
              onChange={(e) => setForm({ ...form, defaultFont: e.target.value as CvFontFamily })}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="sans">DM Sans</option>
              <option value="display">Plus Jakarta Sans</option>
              <option value="serif">Lora Serif</option>
              <option value="mono">JetBrains Mono</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1">Default Font Size</label>
            <select
              value={form.defaultFontSize}
              onChange={(e) => setForm({ ...form, defaultFontSize: e.target.value as CvFontSize })}
              className="w-full rounded-lg border border-[#273449] bg-[#0F172A] px-3 py-2 text-sm text-[#F8FAFC]"
            >
              <option value="sm">Compact</option>
              <option value="md">Standard</option>
              <option value="lg">Comfortable</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4F46E5] disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Preferences</span>
          </button>
          {savedOk && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#22C55E]">
              <Check className="h-3.5 w-3.5" /> Saved
            </span>
          )}
        </div>
      </form>

      <div className="rounded-2xl border border-[#273449] bg-[#151E30] p-6 space-y-3">
        <h2 className="text-base font-semibold text-[#F8FAFC]">App Installation & Platform Support</h2>
        <p className="text-sm text-[#94A3B8]">
          Install AI CV Helper as an offline-ready Progressive Web App on your current device.
        </p>
        <SmartInstallButton />
      </div>

      <div className="rounded-2xl border border-[#EF4444]/30 bg-[#151E30] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#EF4444]">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-base font-semibold">Data & Account Management</h2>
        </div>
        <p className="text-sm text-[#94A3B8]">
          Remove all saved CVs, cover letters, reports, and chat conversations from the database, or permanently delete your account.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setConfirmMode('docs')}
            className="inline-flex items-center gap-2 rounded-lg border border-[#EF4444]/40 bg-[#0F172A] px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete All Saved Documents</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmMode('account')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DC2626]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Account & All Data</span>
          </button>
        </div>
      </div>

      {confirmMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#273449] bg-[#151E30] p-6">
            <h3 className="text-lg font-semibold text-[#F8FAFC]">
              {confirmMode === 'account' ? 'Delete Account?' : 'Delete All Documents?'}
            </h3>
            <p className="mt-2 text-sm text-[#94A3B8]">
              {confirmMode === 'account'
                ? 'This will permanently erase your account, CVs, cover letters, analyses, and chat history.'
                : 'This will permanently erase all saved CVs, cover letters, analyses, and chat conversations.'}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmMode(null)}
                className="rounded-lg border border-[#273449] bg-[#0F172A] px-4 py-2 text-xs font-medium text-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePurge}
                className="rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
