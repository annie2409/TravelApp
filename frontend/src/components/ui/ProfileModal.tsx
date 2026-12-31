'use client';
import { useState } from 'react';
import Modal from './Modal';
import Avatar from './Avatar';
import AppearanceControl from './AppearanceControl';
import { useAuthStore } from '@/lib/stores/authStore';
import { authApi, getApiErrorMessage } from '@/lib/api';

interface Props {
  onClose: () => void;
  onSignOut?: () => void;
}

export default function ProfileModal({ onClose, onSignOut }: Props) {
  const { user, setUser } = useAuthStore();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    setLoading(true);
    try {
      const res = await authApi.updateProfile({
        name: form.name,
        email: form.email,
        avatar: form.avatar || null,
      });
      setUser(res.data);
      setSuccess(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="My Profile" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        {success && (
          <div className="text-sm text-[var(--status-success-fg)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-lg px-3 py-2">
            Profile updated successfully!
          </div>
        )}

        <div className="flex flex-col items-center gap-2 pb-2">
          <Avatar name={form.name || 'User'} avatar={form.avatar} size="lg" />
          <span className="text-xs text-[var(--text-muted)]">Avatar Preview</span>
        </div>

        <div>
          <label className="label">Name *</label>
          <input
            type="text"
            className="input"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="label">Email *</label>
          <input
            type="email"
            className="input"
            value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="label">Avatar URL</label>
          <input
            type="url"
            className="input"
            placeholder="https://images.unsplash.com/..."
            value={form.avatar}
            onChange={e => setForm(f => ({ ...f, avatar: e.target.value }))}
          />
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <label className="label">Appearance</label>
          <AppearanceControl variant="segmented" />
        </div>

        <div className="flex gap-2 justify-end pt-4 border-t border-[var(--border)]">
          <button type="button" onClick={onClose} className="btn-ghost min-h-11">Close</button>
          <button type="submit" disabled={loading} className="btn-primary min-h-11">
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
      {onSignOut && (
        <button type="button" onClick={onSignOut} className="btn-ghost mt-3 min-h-11 w-full sm:hidden">
          Sign out
        </button>
      )}
    </Modal>
  );
}
