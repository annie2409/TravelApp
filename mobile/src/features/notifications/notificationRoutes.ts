import type { Notification } from '@/types/notification';

/** Map a notification to a mobile route (mirrors web NotificationBell). */
export function routeForNotification(n: Notification): string {
  if (!n.tripId) return '/dashboard';

  if (n.type === 'JOIN_REQUESTED') {
    return `/trip/${n.tripId}?invite=1`;
  }
  if (n.type === 'NEW_MESSAGE') {
    return `/trip/${n.tripId}?tab=chat`;
  }
  if (
    n.type === 'ACTIVITY_ADDED' ||
    n.type === 'ITINERARY_EDITED' ||
    n.type === 'ACTIVITY_COMMENT'
  ) {
    return `/trip/${n.tripId}?tab=itinerary`;
  }
  if (n.type === 'SUGGESTION_CHANGED' || n.type === 'SUGGESTION_COMMENT') {
    return `/trip/${n.tripId}?tab=voting`;
  }
  return `/trip/${n.tripId}`;
}
