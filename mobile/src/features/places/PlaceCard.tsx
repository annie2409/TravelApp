import { Pressable, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatUpdatedAgo } from '@/features/places/relativeTime';
import type { Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type PlaceCardProps = {
  place: Place;
  onPress: () => void;
};

export function PlaceCard({ place, onPress }: PlaceCardProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const noteCount = place._count?.notes ?? place.notes?.length ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${place.name}`}
      onPress={onPress}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card style={styles.card} padded>
        <View style={styles.header}>
          <Text variant="subheading" style={styles.name} numberOfLines={2}>
            {place.name}
          </Text>
          {place.category ? (
            <Badge label={place.category} tone="warm" />
          ) : null}
        </View>

        {place.address ? (
          <Text
            variant="caption"
            color={colors.textSecondary}
            numberOfLines={1}
            style={styles.address}
          >
            {place.address}
          </Text>
        ) : null}

        {place.tags && place.tags.length > 0 ? (
          <View style={styles.tags}>
            {place.tags.map(({ tag }) => (
              <Badge
                key={tag.id}
                label={tag.name}
                tone="sage"
                uppercase={false}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text variant="caption" color={colors.textMuted}>
            {noteCount} {noteCount === 1 ? 'note' : 'notes'}
          </Text>
          <Text variant="caption" color={colors.textMuted}>
            Updated {formatUpdatedAgo(place.updatedAt)}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  card: {
    gap: theme.spacing.sm,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  address: {
    marginTop: 2,
  },
  tags: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.xs,
  },
  footer: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
  },
});
