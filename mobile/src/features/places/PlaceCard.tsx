import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatUpdatedAgo } from '@/features/places/relativeTime';
import type { Place } from '@/types/place';
import { theme } from '@/theme/tokens';

type PlaceCardProps = {
  place: Place;
  onPress: () => void;
};

export function PlaceCard({ place, onPress }: PlaceCardProps) {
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
            <View style={styles.categoryPill}>
              <Text
                variant="eyebrow"
                color={theme.colors.sand[700]}
                style={styles.categoryText}
              >
                {place.category}
              </Text>
            </View>
          ) : null}
        </View>

        {place.address ? (
          <Text
            variant="caption"
            color={theme.colors.textMuted}
            numberOfLines={1}
            style={styles.address}
          >
            {place.address}
          </Text>
        ) : null}

        {place.tags && place.tags.length > 0 ? (
          <View style={styles.tags}>
            {place.tags.map(({ tag }) => (
              <View key={tag.id} style={styles.tag}>
                <Text variant="caption" color={theme.colors.sand[800]}>
                  {tag.name}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.footer}>
          <Text variant="caption" color={theme.colors.textMuted}>
            {noteCount} {noteCount === 1 ? 'note' : 'notes'}
          </Text>
          <Text variant="caption" color={theme.colors.textMuted}>
            Updated {formatUpdatedAgo(place.updatedAt)}
          </Text>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  card: {
    gap: theme.spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
  },
  categoryPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.sand[50],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  categoryText: {
    fontSize: 10,
    letterSpacing: 0.6,
  },
  address: {
    marginTop: 2,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  tag: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentDim,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
});
