'use client';

import { useTripStore } from '@/lib/stores/tripStore';

export default function TripActivityBadge({ tripId }: { tripId: string }) {
  const count = useTripStore(state => state.notifications.filter(notification =>
    notification.tripId === tripId && !notification.read).length);

  if (count === 0) return null;

  return (
    <span
      aria-label={`${count} unread trip updates`}
      title={`${count} unread trip updates`}
      className="min-w-5 h-5 px-1.5 rounded-full bg-[var(--status-danger-solid)] text-[var(--status-danger-solid-fg)] text-xs font-bold inline-flex items-center justify-center animate-ping-once"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
