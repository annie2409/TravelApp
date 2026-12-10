export type OpeningHourPeriod = {
  weekday: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  open: string;
  close: string;
};

export type SeasonRange = {
  start: string;
  end: string;
  label?: string;
};

export type Tag = {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
};

export type PlaceNote = {
  id: string;
  placeId: string;
  userId: string;
  body: string;
  sourceUrl?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Place = {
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
};

export type CreatePlacePayload = {
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  category?: string;
  tags?: string[];
  googlePlaceId?: string;
  importSourceUrl?: string;
  openingHours?: OpeningHourPeriod[];
};

export type UpdatePlacePayload = {
  lat?: number | null;
  lng?: number | null;
  googlePlaceId?: string | null;
  name?: string;
  address?: string | null;
  category?: string | null;
  openingHours?: OpeningHourPeriod[];
};
