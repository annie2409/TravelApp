import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { TransportModeName } from '@/lib/dayRoutePlanner';
import type { AppTheme } from '@/theme/tokens';

import { TripMapScreen } from './TripMapScreen';
import { useTripMapItems } from './useTripMapItems';

type TripMapPanelProps = {
  tripId: string;
  tripStartDate?: string | null;
  initialDay?: number;
  defaultMode?: TransportModeName;
  readOnly?: boolean;
};

/**
 * Trip workspace map tab: loads itinerary (+ place coords when needed)
 * and renders the shared map shell without stub demo pins.
 */
export function TripMapPanel({ initialDay, tripId, tripStartDate, defaultMode, readOnly }: TripMapPanelProps) {
  const { items, loading, error, reload, onReorder } = useTripMapItems(tripId);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (error && !items) {
    return (
      <View style={styles.center}>
        <Text variant="subheading" color={colors.textSecondary}>
          Map unavailable
        </Text>
        <Text variant="caption" color={colors.textMuted}>
          {error}
        </Text>
        <Pressable accessibilityRole="button" onPress={reload} hitSlop={8}>
          <Text variant="caption" color={colors.accentText}>
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <TripMapScreen
      initialDay={initialDay}
      tripId={tripId}
      items={items ?? []}
      tripStartDate={tripStartDate}
      defaultMode={defaultMode}
      onReorder={readOnly ? undefined : onReorder}
      embedded
    />
  );
}

const createStyles = (theme: AppTheme) => ({
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.md,
    padding: theme.spacing['2xl'],
  },
});
