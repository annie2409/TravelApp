'use client';
import { useState } from 'react';
import { encodePhoto, type Crop } from '@/lib/profilePhoto';
import Modal from './Modal';
import ProfilePhotoEditor from './ProfilePhotoEditor';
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
  });
  const [photo, setPhoto] = useState<Crop | null>();
  const [preparing, setPreparing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function clearFeedback() {
    setError(null);
    setSuccess(false);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || preparing || !user) return;
    clearFeedback();
    if (!form.name.trim()) {
      setError('Name is required.');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.updateProfile({
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        photo: photo ? encodePhoto(photo) : photo,
      });
      setPhoto(undefined);
      setUser(res.data);
      setSuccess(true);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="My Profile" onClose={() => { if (!loading) onClose(); }}>
      <form onSubmit={handleSubmit} onChange={clearFeedback} className="space-y-4">
        {error && (
          <div role="alert" className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="text-sm text-[var(--status-success-fg)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-lg px-3 py-2">
            Profile updated successfully!
          </div>
        )}

        <ProfilePhotoEditor
          name={form.name.trim() || 'User'}
          avatar={user?.avatar}
          photo={photo}
          disabled={loading || preparing}
          onBusy={setPreparing}
          onChange={value => { clearFeedback(); setPhoto(value); }}
          onError={setError}
        />

        <div>
          <label htmlFor="profile-name" className="label">Name *</label>
          <input
            type="text"
            className="input"
            disabled={loading}
            id="profile-name"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            required
          />
        </div>

        <div>
          <label htmlFor="profile-email" className="label">Email *</label>
          <input
            type="email"
            className="input"
            disabled={loading}
            id="profile-email"
            value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            required
          />
        </div>

        <div className="pt-4 border-t border-[var(--border-subtle)]">
          <label className="label">Appearance</label>
          <AppearanceControl variant="segmented" />
        </div>

        <div className="sticky bottom-0 flex gap-2 justify-end py-2 bg-[var(--surface)] border-t border-[var(--border)]">
          <button type="button" disabled={loading} onClick={onClose} className="btn-ghost min-h-11">Close</button>
          <button type="submit" disabled={loading || preparing} className="btn-primary min-h-11">
            {loading ? 'Saving…' : preparing ? 'Preparing photo…' : 'Save Changes'}
          </button>
        </div>
      </form>
      {onSignOut && (
        <button type="button" onClick={onSignOut} disabled={loading} className="btn-ghost mt-3 min-h-11 w-full sm:hidden">
          Sign out
        </button>
      )}
    </Modal>
  );
}
