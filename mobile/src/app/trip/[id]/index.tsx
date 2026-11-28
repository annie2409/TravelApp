import { useLocalSearchParams } from 'expo-router';

import { TripWorkspaceScreen } from '@/features/trips/TripWorkspaceScreen';

export default function TripRoute() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  const tripId = Array.isArray(id) ? id[0] : id;
  return <TripWorkspaceScreen tripId={tripId ?? ''} initialTab={tab} />;
}
