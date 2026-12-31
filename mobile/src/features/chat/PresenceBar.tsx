import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { PresenceUser } from '@/types/collab';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Props = {
  users: PresenceUser[];
  currentUserId: string;
};

export function PresenceBar({ users, currentUserId }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const others = users.filter((u) => u.userId !== currentUserId);
  if (others.length === 0) return null;

  return (
    <View style={styles.bar}>
      <View style={styles.dot} />
      <Text variant="caption" color={colors.textMuted}>
        Also here:
      </Text>
      <View style={styles.chips}>
        {others.slice(0, 6).map((u) => (
          <View key={u.userId} style={styles.chip}>
            <View style={styles.avatar}>
              <Text variant="label" color={colors.onAccent} style={styles.initial}>
                {u.name.trim().charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
            <Text variant="caption" style={styles.name} numberOfLines={1} color={colors.accentSoftFg}>
              {u.name.split(' ')[0]}
            </Text>
          </View>
        ))}
        {others.length > 6 ? (
          <Text variant="caption" color={colors.textMuted}>
            +{others.length - 6} more
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  bar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.backgroundSecondary,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: theme.colors.status.success.solid,
  },
  chips: {
    maxWidth: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  name: { flexShrink: 1 },
  chip: {
    maxWidth: '100%' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentSoftBorder,
    borderRadius: theme.radii.full,
    paddingLeft: 2,
    paddingRight: theme.spacing.sm,
    paddingVertical: 2,
  },
  avatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.colors.accentPrimary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  initial: {
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0,
    textTransform: 'none' as const,
  },
});
