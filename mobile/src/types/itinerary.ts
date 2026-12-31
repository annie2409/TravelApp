import type { User } from '@/types/user';

export type ItineraryItem = {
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
};

export type ItineraryItemInput = {
  tripId?: string;
  title?: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  date?: string | null;
  startTime?: string;
  endTime?: string;
  timeZone?: string | null;
  timeZoneManual?: boolean;
  notes?: string;
  category?: string;
  budget?: number | null;
  budgetCurrency?: string | null;
  status?: string;
  dayIndex?: number;
  order?: number;
  transportMode?: string | null;
  travelMinutes?: number | null;
  travelToId?: string | null;
  travelKind?: string | null;
};

export type ReorderEntry = {
  id: string;
  order: number;
  dayIndex: number;
};
