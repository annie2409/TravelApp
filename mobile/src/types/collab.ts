import type { User } from '@/types/user';

export type Message = {
  id: string;
  tripId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: User;
};

export type Suggestion = {
  id: string;
  tripId: string;
  userId: string;
  title: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  description?: string | null;
  score: number;
  createdAt: string;
  user: User;
  votes: { userId: string; value: number; user: User }[];
};

export type TripComment = {
  id: string;
  content: string;
  createdAt: string;
  user: Pick<User, 'id' | 'name'> | null;
};

export type PresenceUser = {
  userId: string;
  name: string;
  avatar?: string | null;
};

export type CommentKind = 'activity' | 'suggestion';

export type CommentCounts = {
  kind: CommentKind;
  targetId: string;
  total: number;
  unread: number;
};

export type CreateSuggestionInput = {
  tripId: string;
  title: string;
  location?: string;
  lat?: number;
  lng?: number;
  placeId?: string;
  description?: string;
};
