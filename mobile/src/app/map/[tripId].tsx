import { useLocalSearchParams } from 'expo-router';

import { TripMapScreen } from '@/features/map';
import { STUB_TRIP_ID } from '@/lib/maps';

/**
 * Standalone map route until WS-Trips owns `/trip/[id]` tab chrome.
 * Use `/map/demo` for the stub sequence.
 */
export default function TripMapRoute() {
  const params = useLocalSearchParams<{ tripId?: string | string[] }>();
  const raw = params.tripId;
  const tripId = Array.isArray(raw) ? raw[0] : raw;
  return <TripMapScreen tripId={tripId || STUB_TRIP_ID} />;
}
