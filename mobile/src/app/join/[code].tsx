import { useLocalSearchParams } from 'expo-router';

import { JoinScreen } from '@/features/trips/JoinScreen';

export default function JoinRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const value = Array.isArray(code) ? code[0] : code;
  return <JoinScreen code={value ?? ''} />;
}
