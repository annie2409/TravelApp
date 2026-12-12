'use client';

import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { supabaseCommentsApi } from '@/lib/supabaseApi';
import type { TripComment } from '@/types';
import { refreshUnreadComments, useUnreadComments } from './TripCommentUnread';

type Props = { tripId: string; targetId: string; kind: 'activity' | 'suggestion' };

export default function TripComments(props: Props) {
  const [open, setOpen] = useState(false);
  const unread = useUnreadComments(props.kind, props.targetId);
  return (
    <div className="mt-3 border-t border-[var(--border-subtle)] pt-2">
      <button type="button" className="btn-ghost text-xs px-2.5 py-1.5" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide comments' : 'Comments'}
        {unread > 0 && (
          <span className="ml-1.5 inline-flex min-w-5 justify-center rounded-full bg-[var(--status-danger-solid)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--status-danger-solid-fg)]"
            aria-label={`${unread} unread ${unread === 1 ? 'comment' : 'comments'}`}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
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

  const latestId = comments?.[comments.length - 1]?.id;
  useEffect(() => {
    if (!latestId) return;
    const markRead = () => {
      if (document.visibilityState !== 'visible') return;
      void supabaseCommentsApi.markRead(latestId)
        .then(() => refreshUnreadComments(tripId))
        .catch(error => console.error('Could not mark comments as read', error));
    };
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [latestId, tripId]);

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
          <li key={comment.id} className="rounded-lg bg-[var(--canvas)] border border-[var(--border-subtle)] p-2.5">
            <p className="font-semibold text-[var(--text-primary)]">{comment.user?.name ?? 'Trip member'}</p>
            <p className="whitespace-pre-wrap break-words text-[var(--text-secondary)] mt-0.5">{comment.content}</p>
          </li>
        ))}
      </ul>}
      <form onSubmit={post} className="space-y-2">
        <label htmlFor={fieldId} className="sr-only">Write a comment</label>
        <textarea id={fieldId} className="input resize-y" rows={2} maxLength={2000}
          value={draft} onChange={event => setDraft(event.target.value)} placeholder="Write a comment…" disabled={sending} />
        {postError && <p role="alert" className="text-[var(--status-danger-fg)] font-medium">Could not post your comment. Please try again.</p>}
        <button type="submit" className="btn-primary text-xs" disabled={sending || !draft.trim()}>
          {sending ? 'Posting…' : 'Post comment'}
        </button>
      </form>
    </div>
  );
}
