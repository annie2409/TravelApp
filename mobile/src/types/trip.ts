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
  defaultTransportMode?: import('@/lib/dayRoutePlanner').TransportModeName;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverImage?: string | null;
  inviteCode: string;
  shareToken?: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner: User;
  members: TripMember[];
  _count?: { itineraryItems: number; messages: number };
};

export type SharedTripItem = {
  id: string;
  tripId: string;
  title: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  date?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  timeZone?: string | null;
  timeZoneManual?: boolean | null;
  notes?: string | null;
  order: number;
  dayIndex: number;
  category?: string | null;
  status?: string | null;
  transportMode?: string | null;
  travelMinutes?: number | null;
  travelKind?: string | null;
  travelToId?: string | null;
};

export type SharedTripPreview = {
  id: string;
  name: string;
  description?: string | null;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverImage?: string | null;
  ownerName: string;
  memberCount: number;
  isMember: boolean;
  requestStatus: 'PENDING' | 'APPROVED' | 'DECLINED' | null;
  itineraryItems: SharedTripItem[];
  isSnapshotFallback?: boolean;
};

export type TripInvitePreview = {
  id: string;
  name: string;
  description?: string | null;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverImage?: string | null;
  ownerName: string;
  memberCount: number;
  isMember: boolean;
};

export type TripJoinRequest = {
  id: string;
  tripId: string;
  userId: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  note?: string | null;
  createdAt: string;
  userName: string;
  userEmail: string;
  userAvatar?: string | null;
};

export type CreateTripInput = {
  name: string;
  description?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
};
