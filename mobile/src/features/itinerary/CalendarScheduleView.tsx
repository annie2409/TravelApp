import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type CalendarScheduleViewProps = {
  items: ItineraryItem[];
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  readOnly?: boolean;
  onAdd: (dayIndex: number) => void;
  onEdit: (item: ItineraryItem) => void;
};

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function timeToMinutes(time?: string | null): number {
  if (!time) return Number.POSITIVE_INFINITY;
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return Number.POSITIVE_INFINITY;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function CalendarScheduleView({
  items,
  tripStartDate,
  tripEndDate,
  readOnly,
  onAdd,
  onEdit,
}: CalendarScheduleViewProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const start = useMemo(
    () => parseTripStartLocal(tripStartDate),
    [tripStartDate]
  );

  const dayCount = useMemo(() => {
    const maxItemDay = items.reduce((max, i) => Math.max(max, i.dayIndex), 0);
    let span = 3;
    const endRaw = tripEndDate?.substring(0, 10);
    if (endRaw && /^\d{4}-\d{2}-\d{2}$/.test(endRaw)) {
      const startRaw = tripStartDate?.slice(0, 10);
      const days = startRaw ? Math.round((Date.parse(endRaw + 'T00:00:00Z') - Date.parse(startRaw + 'T00:00:00Z')) / 86400000) + 1 : 0;
      if (days > 0) span = days;
    }
    return Math.max(1, maxItemDay + 1, span);
  }, [items, tripEndDate, tripStartDate]);

  const [selectedDay, setSelectedDay] = useState(0);

  const dayItems = useMemo(() => {
    return items
      .filter((i) => i.dayIndex === selectedDay)
      .slice()
      .sort((a, b) => {
        const ta = timeToMinutes(a.startTime);
        const tb = timeToMinutes(b.startTime);
        if (ta !== tb) return ta - tb;
        return a.order - b.order;
      });
  }, [items, selectedDay]);

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        style={styles.strip}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayStrip}
      >
        {Array.from({ length: dayCount }, (_, dayIndex) => {
          const date = addDays(start, dayIndex);
          const active = dayIndex === selectedDay;
          const count = items.filter((i) => i.dayIndex === dayIndex).length;
          return (
            <Pressable
              key={dayIndex}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setSelectedDay(dayIndex)}
              style={[styles.dayChip, active && styles.dayChipActive]}
            >
              <Text
                variant="button"
                color={active ? colors.accentSoftFg : colors.textPrimary}
              >
                Day {dayIndex + 1}
              </Text>
              <Text
                variant="caption"
                color={active ? colors.accentSoftFg : colors.textSecondary}
              >
                {formatDayLabel(date)}
              </Text>
              <Text
                variant="caption"
                color={active ? colors.accentSoftFg : colors.textMuted}
              >
                {count} {count === 1 ? 'stop' : 'stops'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.dayHeader}>
        <Text variant="subheading" style={styles.dayTitle}>
          Day {selectedDay + 1} · {formatDayLabel(addDays(start, selectedDay))}
        </Text>
        {!readOnly ? (
          <Button
            label="Add"
            variant="ghost"
            onPress={() => onAdd(selectedDay)}
          />
        ) : null}
      </View>

      <ScrollView contentContainerStyle={styles.list}>
        {dayItems.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="body" color={colors.textSecondary}>
              Nothing scheduled this day
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {readOnly
                ? 'Switch days to browse the cached schedule'
                : 'Add a stop or switch days with the strip above'}
            </Text>
            {!readOnly ? (
              <Button
                label="Add activity"
                onPress={() => onAdd(selectedDay)}
              />
            ) : null}
          </View>
        ) : (
          dayItems.map((item) => (
            <Card key={item.id} style={styles.card}>
              <Pressable
                style={styles.summary}
                onPress={() => onEdit(item)}
                disabled={readOnly}
                accessibilityRole="button"
              >
                <Text variant="caption" color={colors.accentText}>
                  {[item.startTime, item.endTime].filter(Boolean).join(' – ') ||
                    'All day'}
                </Text>
                <Text variant="body" style={styles.title}>
                  {item.title}
                </Text>
                {item.location ? (
                  <Text
                    variant="caption"
                    color={colors.textSecondary}
                    numberOfLines={2}
                  >
                    {item.location}
                  </Text>
                ) : null}
                {item.category ? (
                  <Text variant="caption" color={colors.textMuted}>
                    {item.category}
                  </Text>
                ) : null}
              </Pressable>
            </Card>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  root: {
    flex: 1,
  },
  strip: { flexGrow: 0, flexShrink: 0 },
  dayStrip: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.xs,
    gap: theme.spacing.sm,
  },
  dayChip: {
    minWidth: 108,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    gap: 2,
  },
  dayChipActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  dayTitle: { flex: 1 },
  dayHeader: {
    gap: theme.spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
    gap: theme.spacing.md,
  },
  empty: {
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingVertical: theme.spacing['3xl'],
  },
  card: { padding: theme.spacing.lg },
  summary: { gap: theme.spacing.xs },
  title: {
    fontFamily: theme.fontFamilies.bodyMedium,
  },
});
