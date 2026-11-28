import type { User } from '@/types/user';

export type TripMember = {
  id: string;
  userId: string;
  tripId: string;
  role: 'OWNER' | 'EDITOR' | 'MEMBER';
  joinedAt: string;
  user: User;
};

export type Trip = {
  id: string;
  name: string;
  description?: string | null;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverImage?: string | null;
  inviteCode: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner: User;
  members: TripMember[];
  _count?: { itineraryItems: number; messages: number };
};

export type CreateTripInput = {
  name: string;
  description?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
};
