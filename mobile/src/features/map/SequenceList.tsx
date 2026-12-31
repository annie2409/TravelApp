import { Pressable, View } from 'react-native';

import type { MapPin } from '@/lib/maps';
import { Text } from '@/components/ui/Text';
import { getMapMarkerStyle } from '@/theme/mapTheme';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type SequenceListProps = {
  children?: React.ReactNode;
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
};

export function SequenceList({ pins, selectedId, onSelect, children }: SequenceListProps) {
  const { colors, scheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  if (pins.length === 0) return null;

  return (
    <View style={styles.list} accessibilityRole="list">
      <Text variant="label" color={colors.textMuted} style={styles.heading}>
        Stop Sequence
      </Text>
      {children}
      {pins.map((pin, index) => {
        const selected = pin.id === selectedId;
        const markerStyle = getMapMarkerStyle(pin.category, scheme, selected);
        return (
          <Pressable
            key={pin.id}
            accessibilityRole="button"
            accessibilityLabel={`Focus map on ${pin.title}, stop ${index + 1}`}
            onPress={() => onSelect(pin)}
            style={[styles.row, selected ? styles.rowSelected : null]}
          >
            <View
              style={[
                styles.badge,
                { backgroundColor: markerStyle.fill },
              ]}
            >
              <Text
                variant="caption"
                color={markerStyle.fg}
                style={styles.badgeText}
              >
                {index + 1}
              </Text>
            </View>
            <View style={styles.copy}>
              <Text variant="bodySmall" numberOfLines={1} style={styles.title}>
                {pin.title}
              </Text>
              <Text variant="caption" color={colors.textMuted} numberOfLines={1}>
                Day {pin.dayIndex + 1}
                {pin.startTime ? ` · ${pin.startTime}` : ''}
                {pin.location ? ` · ${pin.location}` : ''}
              </Text>
            </View>
            <View
              style={[
                styles.categoryPill,
                {
                  backgroundColor: markerStyle.softBg,
                  borderColor: markerStyle.softBorder,
                },
              ]}
            >
              <Text
                variant="eyebrow"
                color={markerStyle.softFg}
                style={styles.categoryPillText}
              >
                {pin.category || 'Attraction'}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  list: {
    gap: theme.spacing.sm,
  },
  heading: {
    marginBottom: theme.spacing.xs,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.surface,
  },
  rowSelected: {
    borderColor: theme.colors.accentPrimary,
    backgroundColor: theme.colors.accentSoft,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.full,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  badgeText: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 12,
    lineHeight: 14,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: theme.fontFamilies.bodyBold,
  },
  categoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radii.full,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 10,
    lineHeight: 13,
  },
});
