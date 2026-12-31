import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Props = {
  days: number[];
  items: ItineraryItem[];
  startDate?: string | null;
  selectedDay: number | null;
  onSelect: (day: number | null) => void;
};

export function CalendarDayStrip({ days, items, startDate, selectedDay, onSelect }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const start = useMemo(() => startDate ? parseTripStartLocal(startDate) : null, [startDate]);
  const counts = useMemo(() => {
    const totals = new Map<number, number>();
    for (const item of items) totals.set(item.dayIndex, (totals.get(item.dayIndex) ?? 0) + 1);
    return totals;
  }, [items]);

  return (
    <ScrollView horizontal style={styles.strip} contentContainerStyle={styles.days}
      showsHorizontalScrollIndicator={false}>
      {(days.length > 1 ? [null, ...days] : days).map(day => {
        const active = day === selectedDay || days.length === 1;
        const count = day === null ? items.length : counts.get(day) ?? 0;
        const title = day === null ? 'All days' : 'Day ' + (day + 1);
        const date = start && day !== null ? new Date(start) : null;
        if (date && day !== null) date.setDate(date.getDate() + day);
        const subtitle = date?.toLocaleDateString(undefined, {
          weekday: 'short', month: 'short', day: 'numeric',
        });
        const stops = count + (count === 1 ? ' stop' : ' stops');
        return (
          <Pressable key={day ?? 'all'} accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={[title, subtitle, stops].filter(Boolean).join(', ')}
            onPress={() => onSelect(day)} style={[styles.day, active && styles.active]}>
            <View style={styles.line}>
              <Text variant="button" color={active ? colors.accentSoftFg : colors.textPrimary}>{title}</Text>
              {subtitle && <Text variant="caption" color={active ? colors.accentSoftFg : colors.textSecondary}>{count}</Text>}
            </View>
            <Text variant="caption" color={active ? colors.accentSoftFg : colors.textSecondary}>
              {subtitle ?? stops}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const createStyles = (theme: AppTheme) => ({
  strip: { flex: 1 },
  days: { gap: theme.spacing.sm },
  line: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing.md },
  day: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 2,
  },
  active: { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accentPrimary },
});
