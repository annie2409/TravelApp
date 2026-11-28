/**
 * Native maps bridge — screens import from here, never from `react-native-maps`
 * directly (Architecture §4.2: isolate native modules behind `src/lib/<feature>`).
 */
export {
  default as MapView,
  Marker,
  Polyline,
  Callout,
  PROVIDER_DEFAULT,
  PROVIDER_GOOGLE,
} from 'react-native-maps';

export type {
  Region,
  LatLng,
  MapPressEvent,
  MarkerPressEvent,
  MapViewProps,
} from 'react-native-maps';
