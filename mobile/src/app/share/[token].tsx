import { useLocalSearchParams } from 'expo-router';

import { SharedTripScreen } from '@/features/trips/SharedTripScreen';

export default function SharedTripRoute() {
  const { token, requestJoin } = useLocalSearchParams<{
    token: string;
    requestJoin?: string;
  }>();
  const value = Array.isArray(token) ? token[0] : token;
  const reqVal = Array.isArray(requestJoin) ? requestJoin[0] : requestJoin;
  return (
    <SharedTripScreen
      token={value ?? ''}
      autoOpenRequest={reqVal === '1'}
    />
  );
}
