import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type OfflineBannerProps = {
  syncedAt?: string | null;
};

function formatSyncedAt(syncedAt: string): string {
  const ms = Date.parse(syncedAt);
  if (!Number.isFinite(ms)) return 'earlier';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Compact notice when the UI is serving a durable offline snapshot. */
export function OfflineBanner({ syncedAt }: OfflineBannerProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View
      accessible
      accessibilityLabel="Showing offline trip data"
      style={styles.banner}
    >
      <Text variant="caption" color={colors.accentSoftFg} style={styles.text}>
        Offline · last synced{' '}
        {syncedAt ? formatSyncedAt(syncedAt) : 'previously'}
      </Text>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  banner: {
    backgroundColor: theme.colors.accentSoft,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing['2xl'],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.accentSoftBorder,
  },
  text: {
    textAlign: 'center' as const,
  },
});
