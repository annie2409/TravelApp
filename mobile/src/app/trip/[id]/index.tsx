import { useLocalSearchParams } from 'expo-router';

import { TripWorkspaceScreen } from '@/features/trips/TripWorkspaceScreen';

export default function TripRoute() {
  const { id, tab, invite } = useLocalSearchParams<{
    id: string;
    tab?: string;
    invite?: string;
  }>();
  const tripId = Array.isArray(id) ? id[0] : id;
  const inviteVal = Array.isArray(invite) ? invite[0] : invite;
  return (
    <TripWorkspaceScreen
      tripId={tripId ?? ''}
      initialTab={tab}
      initialInvite={inviteVal === '1'}
    />
  );
}
