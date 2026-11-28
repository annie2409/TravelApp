import { Stack } from 'expo-router';

import { theme } from '@/theme/tokens';

export default function PlacesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}
