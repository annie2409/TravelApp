'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { usesSupabase } from '@/lib/supabase';
import { supabaseCommentsApi } from '@/lib/supabaseApi';
import type { TripComment } from '@/types';

type Props = { tripId: string; targetId: string; kind: 'activity' | 'suggestion' };

export default function TripComments(props: Props) {
  const [open, setOpen] = useState(false);
  if (!usesSupabase()) return null;
  return (
    <div className="mt-3 border-t border-[var(--border)] pt-2">
      <button type="button" className="btn-ghost text-xs" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide comments' : 'Comments'}
      </button>
      {open && <CommentThread key={props.targetId} {...props} />}
    </div>
  );
}

function CommentThread({ tripId, targetId, kind }: Props) {
  const fieldId = useId();
  const [comments, setComments] = useState<TripComment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [postError, setPostError] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(v => v + 1);

  useEffect(() => {
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail === tripId) setRevision(v => v + 1);
    };
    const onFocus = () => setRevision(v => v + 1);
    window.addEventListener('trip-comments-changed', onChange);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('trip-comments-changed', onChange);
      window.removeEventListener('focus', onFocus);
    };
  }, [tripId]);

  useEffect(() => {
    let cancelled = false;
    void supabaseCommentsApi.list(tripId, kind, targetId).then(({ data }) => {
      if (!cancelled) { setComments(data); setLoadError(false); }
    }).catch(() => {
      if (!cancelled) setLoadError(true);
    });
    return () => { cancelled = true; };
  }, [tripId, kind, targetId, revision]);

  async function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setPostError(false);
    try {
      await supabaseCommentsApi.create(tripId, kind, targetId, content);
      setDraft('');
      refresh();
    } catch {
      setPostError(true);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-2 space-y-2 text-xs">
      {loadError && <p role="alert">Could not load comments. <button type="button" className="underline" onClick={refresh}>Retry</button></p>}
      {!loadError && !comments && <p>Loading comments…</p>}
      {comments?.length === 0 && <p className="text-[var(--text-muted)]">No comments yet.</p>}
      {!!comments?.length && <ul className="max-h-48 space-y-2 overflow-auto">
        {comments.map(comment => (
          <li key={comment.id} className="rounded-lg bg-[var(--bg-secondary)] p-2">
            <p className="font-semibold">{comment.user?.name ?? 'Trip member'}</p>
            <p className="whitespace-pre-wrap break-words">{comment.content}</p>
          </li>
        ))}
      </ul>}
      <form onSubmit={post} className="space-y-2">
        <label htmlFor={fieldId} className="sr-only">Write a comment</label>
        <textarea id={fieldId} className="input resize-y" rows={2} maxLength={2000}
          value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a comment…" disabled={sending} />
        {postError && <p role="alert" className="text-red-700">Could not post your comment. Please try again.</p>}
        <button type="submit" className="btn-primary text-xs" disabled={sending || !draft.trim()}>
          {sending ? 'Posting…' : 'Post comment'}
        </button>
      </form>
    </div>
  );
}
