import { useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Selection = number | 'overview' | null;

type Props = {
  days: number[];
  items: ItineraryItem[];
  startDate?: string | null;
  selectedDay: Selection;
  onSelect: (day: Selection) => void;
};

export function CalendarDayStrip({ days, items, startDate, selectedDay, onSelect }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<number, number>());
  useEffect(() => {
    if (typeof selectedDay === 'number') {
      strip.current?.scrollTo({ x: Math.max(0, (offsets.current.get(selectedDay) ?? 0) - 16) });
    }
  }, [selectedDay]);
  const start = useMemo(() => startDate ? parseTripStartLocal(startDate) : null, [startDate]);
  const counts = useMemo(() => {
    const totals = new Map<number, number>();
    for (const item of items) totals.set(item.dayIndex, (totals.get(item.dayIndex) ?? 0) + 1);
    return totals;
  }, [items]);

  return (
    <ScrollView ref={strip} horizontal style={styles.strip} contentContainerStyle={styles.days}
      showsHorizontalScrollIndicator={false}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedDay === 'overview' }}
        onPress={() => onSelect('overview')} style={[styles.day, selectedDay === 'overview' && styles.active]}>
        <Text variant="button" color={selectedDay === 'overview' ? colors.accentSoftFg : colors.textPrimary}>Overview</Text>
        <Text variant="caption" color={selectedDay === 'overview' ? colors.accentSoftFg : colors.textSecondary}>
          {days.length} {days.length === 1 ? 'day' : 'days'}
        </Text>
      </Pressable>
      {[null, ...days].map(day => {
        const active = day === selectedDay;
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
            onLayout={event => { if (day !== null) offsets.current.set(day, event.nativeEvent.layout.x); }}
            accessibilityState={{ selected: active }}
            accessibilityLabel={[title, subtitle, stops].filter(Boolean).join(', ')}
            onPress={() => onSelect(day)} style={[styles.day, active && styles.active]}>
            <View style={styles.line}>
              <Text variant="button" color={active ? colors.accentSoftFg : colors.textPrimary}>{title}</Text>
              {subtitle && <Text variant="caption" style={styles.count} color={colors.textSecondary}>{count}</Text>}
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
  count: {
    minWidth: 20,
    textAlign: 'center' as const,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  day: {
    minHeight: 48,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 2,
  },
  active: { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accentPrimary },
});
