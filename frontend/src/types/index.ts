// src/types/index.ts

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string | null;
}

export interface TripMember {
  id: string;
  userId: string;
  tripId: string;
  role: 'OWNER' | 'EDITOR' | 'MEMBER';
  joinedAt: string;
  user: User;
}

export interface Trip {
  id: string;
  name: string;
  description?: string | null;
  defaultTransportMode?: import('@/lib/services/dayRoutePlanner').TransportModeName;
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
}

export interface SharedTripItem {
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
  travelToId?: string | null;
  travelKind?: string | null;
}

export interface SharedTripPreview {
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
}

export interface TripInvitePreview {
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
}

export interface TripJoinRequest {
  id: string;
  tripId: string;
  userId: string;
  status: 'PENDING' | 'APPROVED' | 'DECLINED';
  note?: string | null;
  createdAt: string;
  userName: string;
  userEmail: string;
  userAvatar?: string | null;
}

export interface ItineraryItem {
  id: string;
  tripId: string;
  createdById: string;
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
  budget?: number | null;
  budgetCurrency?: string | null;
  status?: string | null;
  transportMode?: string | null;
  travelMinutes?: number | null;
  travelToId?: string | null;
  travelKind?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: User;
}

export interface Message {
  id: string;
  tripId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: User;
}

export interface Suggestion {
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
}

export interface TripComment {
  id: string;
  content: string;
  createdAt: string;
  user: Pick<User, 'id' | 'name'> | null;
}

export interface Notification {
  id: string;
  userId: string;
  tripId?: string | null;
  type: 'ACTIVITY_ADDED' | 'ITINERARY_EDITED' | 'NEW_MESSAGE' | 'MEMBER_JOINED'
    | 'TRIP_EDITED' | 'SUGGESTION_CHANGED' | 'ACTIVITY_COMMENT' | 'SUGGESTION_COMMENT'
    | 'JOIN_REQUESTED' | 'JOIN_REQUEST_APPROVED' | 'JOIN_REQUEST_DECLINED';
  message: string;
  read: boolean;
  createdAt: string;
}

export interface PresenceUser {
  userId: string;
  name: string;
  avatar?: string | null;
}

export interface PlaceResult {
  types?: string[];
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface OpeningHourPeriod {
  weekday: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  open: string;   // 'HH:mm'
  close: string;  // 'HH:mm'
}

export interface SeasonRange {
  start: string;  // 'MM-DD'
  end: string;    // 'MM-DD'
  label?: string;
}

export interface Tag {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface PlaceNote {
  id: string;
  placeId: string;
  userId: string;
  body: string;
  sourceUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Place {
  id: string;
  userId: string;
  googlePlaceId?: string | null;
  name: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  category?: string | null;
  openingHours?: OpeningHourPeriod[] | null;
  hoursOverride: boolean;
  seasonWindow?: SeasonRange[] | null;
  importSourceUrl?: string | null;
  dedupeKey: string;
  createdAt: string;
  updatedAt: string;
  tags?: { tag: Tag }[];
  notes?: PlaceNote[];
  _count?: { notes: number };
}

export interface PlaceList {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: { items: number };
}
