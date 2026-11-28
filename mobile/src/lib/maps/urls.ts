import type { MapPin } from './types';

/** Deep-link to Google Maps search for a pin (web MapComponent parity). */
export function googleMapsSearchUrl(pin: MapPin): string {
  const query = encodeURIComponent(pin.location || pin.title);
  if (pin.placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${query}&query_place_id=${pin.placeId}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/** Directions URL between two pins (sequence segment hand-off). */
export function googleMapsDirectionsUrl(from: MapPin, to: MapPin): string {
  return (
    `https://www.google.com/maps/dir/?api=1` +
    `&origin=${from.latitude},${from.longitude}` +
    `&destination=${to.latitude},${to.longitude}`
  );
}
