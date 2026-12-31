'use client';
// src/components/ui/PresenceBar.tsx
import { PresenceUser } from '@/types';
import Avatar from './Avatar';

interface Props {
  users: PresenceUser[];
  currentUserId: string;
}

export default function PresenceBar({ users, currentUserId }: Props) {
  if (users.length === 0) return null;

  const others = users.filter(u => u.userId !== currentUserId);
  if (others.length === 0) return null;

  return (
    <div className="border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-1.5">
      <div className="max-w-7xl mx-auto flex items-center gap-2">
        <div className="w-2 h-2 shrink-0 rounded-full bg-[var(--status-success-solid)] animate-pulse" />
        <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">Also here:</span>
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
          {others.slice(0, 6).map(u => (
            <div key={u.userId} className="flex shrink-0 items-center gap-1 bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] rounded-full pl-0.5 pr-2 py-0.5">
              <Avatar name={u.name} avatar={u.avatar} size="xs" />
              <span className="max-w-28 truncate text-[11px] font-medium text-[var(--accent-soft-fg)]">{u.name.split(' ')[0]}</span>
            </div>
          ))}
          {others.length > 6 && (
            <span className="shrink-0 text-xs text-[var(--text-muted)]">+{others.length - 6} more</span>
          )}
        </div>
      </div>
    </div>
  );
}
