import { useLocalSearchParams } from 'expo-router';

import { TripWorkspaceScreen } from '@/features/trips/TripWorkspaceScreen';

export default function TripRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = Array.isArray(id) ? id[0] : id;
  return <TripWorkspaceScreen tripId={tripId ?? ''} />;
}
