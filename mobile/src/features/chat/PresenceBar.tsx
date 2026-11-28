import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { PresenceUser } from '@/types/collab';
import { theme } from '@/theme/tokens';

type Props = {
  users: PresenceUser[];
  currentUserId: string;
};

export function PresenceBar({ users, currentUserId }: Props) {
  const others = users.filter((u) => u.userId !== currentUserId);
  if (others.length === 0) return null;

  return (
    <View style={styles.bar}>
      <View style={styles.dot} />
      <Text variant="caption" color={theme.colors.textMuted}>
        Also here:
      </Text>
      <View style={styles.chips}>
        {others.slice(0, 6).map((u) => (
          <View key={u.userId} style={styles.chip}>
            <View style={styles.avatar}>
              <Text variant="label" color={theme.colors.onAccent} style={styles.initial}>
                {u.name.trim().charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
            <Text variant="caption" color={theme.colors.textSecondary}>
              {u.name.split(' ')[0]}
            </Text>
          </View>
        ))}
        {others.length > 6 ? (
          <Text variant="caption" color={theme.colors.textMuted}>
            +{others.length - 6} more
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundSecondary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ade80',
  },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.ink[800],
    borderRadius: theme.radii.full,
    paddingLeft: 2,
    paddingRight: theme.spacing.sm,
    paddingVertical: 2,
  },
  avatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.colors.sand[500],
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0,
    textTransform: 'none',
  },
});
