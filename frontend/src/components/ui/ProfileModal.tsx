'use client';
import { useState } from 'react';
import Modal from './Modal';
import Avatar from './Avatar';
import { useAuthStore } from '@/lib/stores/authStore';
import { authApi } from '@/lib/api';

interface Props {
  onClose: () => void;
}

export default function ProfileModal({ onClose }: Props) {
  const { user, setUser } = useAuthStore();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (form.password && form.password !== form.confirmPassword) {
      return setError('Passwords do not match');
    }

    setLoading(true);
    try {
      const res = await authApi.updateProfile({
        name: form.name,
        email: form.email,
        avatar: form.avatar || null,
        ...(form.password ? { password: form.password } : {}),
      });
      setUser(res.data);
      localStorage.setItem('ws_user', JSON.stringify(res.data));
      setSuccess(true);
      setForm(f => ({ ...f, password: '', confirmPassword: '' }));
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="My Profile" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        {success && (
          <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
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

        <div className="border-t border-[var(--border)] pt-3 mt-2">
          <h4 className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-2">Change Password (Optional)</h4>
          <div className="space-y-3">
            <div>
              <label className="label">New Password</label>
              <input
                type="password"
                className="input"
                placeholder="Leave blank to keep current"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                minLength={6}
              />
            </div>
            <div>
              <label className="label">Confirm New Password</label>
              <input
                type="password"
                className="input"
                placeholder="Leave blank to keep current"
                value={form.confirmPassword}
                onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))}
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-2 border-t border-[var(--border)]">
          <button type="button" onClick={onClose} className="btn-ghost">Close</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
