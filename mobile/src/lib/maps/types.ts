/** Coordinate pair used by the native map shell (mirrors web itinerary lat/lng). */
export type MapCoordinate = {
  latitude: number;
  longitude: number;
};

/**
 * Minimal pin shape for the read-only map shell.
 * Compatible with web `ItineraryItem` location fields without importing frontend types.
 */
export type MapPin = {
  id: string;
  title: string;
  location?: string | null;
  latitude: number;
  longitude: number;
  placeId?: string | null;
  dayIndex: number;
  order: number;
  category?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  status?: string | null;
  notes?: string | null;
};

/** Input that may still lack coordinates (filtered before render). */
export type MapPinCandidate = {
  id: string;
  title: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  dayIndex: number;
  order: number;
  date?: string | null;
  transportMode?: string | null;
  category?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  status?: string | null;
  notes?: string | null;
};

export type MapRegion = MapCoordinate & {
  latitudeDelta: number;
  longitudeDelta: number;
};
