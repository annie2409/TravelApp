import type { MapCoordinate, MapPin, MapPinCandidate, MapRegion } from './types';

/** Tokyo fallback — same default as web MapComponent when no pins exist. */
export const DEFAULT_MAP_CENTER: MapCoordinate = {
  latitude: 35.6762,
  longitude: 139.6503,
};

const SINGLE_PIN_DELTA = 0.04;
const MIN_DELTA = 0.02;
const PADDING_FACTOR = 1.4;

export function isLocatedCandidate(
  item: MapPinCandidate
): item is MapPinCandidate & { lat: number; lng: number } {
  return (
    typeof item.lat === 'number' &&
    Number.isFinite(item.lat) &&
    typeof item.lng === 'number' &&
    Number.isFinite(item.lng)
  );
}

export function toMapPins(candidates: MapPinCandidate[]): MapPin[] {
  return candidates
    .filter(isLocatedCandidate)
    .map((item) => ({
      id: item.id,
      title: item.title,
      location: item.location,
      latitude: item.lat,
      longitude: item.lng,
      placeId: item.placeId,
      dayIndex: item.dayIndex,
      order: item.order,
      category: item.category,
      startTime: item.startTime,
      endTime: item.endTime,
      status: item.status,
      notes: item.notes,
    }))
    .sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order);
}

export function regionForPins(pins: MapPin[]): MapRegion {
  if (pins.length === 0) {
    return {
      ...DEFAULT_MAP_CENTER,
      latitudeDelta: 0.2,
      longitudeDelta: 0.2,
    };
  }

  if (pins.length === 1) {
    return {
      latitude: pins[0].latitude,
      longitude: pins[0].longitude,
      latitudeDelta: SINGLE_PIN_DELTA,
      longitudeDelta: SINGLE_PIN_DELTA,
    };
  }

  let minLat = pins[0].latitude;
  let maxLat = pins[0].latitude;
  let minLng = pins[0].longitude;
  let maxLng = pins[0].longitude;

  for (const pin of pins) {
    minLat = Math.min(minLat, pin.latitude);
    maxLat = Math.max(maxLat, pin.latitude);
    minLng = Math.min(minLng, pin.longitude);
    maxLng = Math.max(maxLng, pin.longitude);
  }

  const latitudeDelta = Math.max((maxLat - minLat) * PADDING_FACTOR, MIN_DELTA);
  const longitudeDelta = Math.max((maxLng - minLng) * PADDING_FACTOR, MIN_DELTA);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}

export function coordinatesForPins(pins: MapPin[]): MapCoordinate[] {
  return pins.map((pin) => ({
    latitude: pin.latitude,
    longitude: pin.longitude,
  }));
}
