/** Mobile parity with web `Notification` in `frontend/src/types`. */
export type NotificationType =
  | 'ACTIVITY_ADDED'
  | 'ITINERARY_EDITED'
  | 'NEW_MESSAGE'
  | 'MEMBER_JOINED'
  | 'TRIP_EDITED'
  | 'SUGGESTION_CHANGED'
  | 'ACTIVITY_COMMENT'
  | 'SUGGESTION_COMMENT'
  | 'JOIN_REQUESTED'
  | 'JOIN_REQUEST_APPROVED'
  | 'JOIN_REQUEST_DECLINED';

export type Notification = {
  id: string;
  userId: string;
  tripId?: string | null;
  type: NotificationType;
  message: string;
  read: boolean;
  createdAt: string;
};
