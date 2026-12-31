import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatTripDayHeading } from '@/lib/datetime/wallClock';
import type { TransportModeName } from '@/lib/dayRoutePlanner';
import { located } from '@/lib/legMinutes';
import { groupOf } from '@/lib/placeGroups';
import { useTheme } from '@/theme/ThemeProvider';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';
import { duration, overviewDates, overviewRoutes, type DayGroup, type Summary } from './overview';

type Props = {
  trip?: Trip | null;
  groups: DayGroup[];
  defaultMode: TransportModeName;
  onSelectDay: (day: number) => void;
  onShowDayMap?: (day: number) => void;
};

const icons = {
  Attraction: 'M3 20h18M5 17V9m7 8V9m7 8V9M2 7l10-5 10 5H2Z',
  Food: 'M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 21V3c-3 2-4 6-4 11h4',
  Shopping: 'M4 8h16l1 13H3L4 8ZM8 11V7a4 4 0 0 1 8 0v4',
  Hotel: 'M3 5v15m0-4h18v4m0-4v-5a3 3 0 0 0-3-3h-6v8M3 12h9M6 9h2',
  Transport: 'M5 5q0-2 3-2h8q3 0 3 2v11H5V5Zm0 6h14M8 16l-3 5m11-5 3 5M7 19h10',
  Other: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
};

export function StopMarker({ item, number }: { item: ItineraryItem; number: number }) {
  const { colors, spacing, radii } = useTheme();
  const category = item.category === 'Transport' ? 'Transport' : groupOf({ name: item.title, category: item.category });
  const tone = colors.category[category];
  return (
    <View accessible accessibilityLabel={'Stop ' + number + ', ' + category} style={{
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
      minWidth: 44, padding: spacing.xs, borderRadius: radii.sm, backgroundColor: tone.softBg,
    }}>
      <Text variant="button" color={tone.softFg}>{number}</Text>
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Path d={icons[category]} stroke={tone.softFg} strokeWidth={1.8}
          fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function DayMapButton({ day, items, onShowDayMap }: {
  day: number;
  items: ItineraryItem[];
  onShowDayMap?: Props['onShowDayMap'];
}) {
  const { colors, radii } = useTheme();
  if (!onShowDayMap || !items.some(located)) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={'Show day ' + (day + 1) + ' on map'}
      onPress={() => onShowDayMap(day)}
      style={({ pressed }) => ({
        alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: radii.md,
        backgroundColor: pressed ? colors.accentSoft : 'transparent',
      })}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3V6Zm7-3v15m6-12v15"
          stroke={colors.accentText} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

function Totals({ summary, color }: { summary: Summary; color: string }) {
  const { spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs }}>
      <Text variant="caption" color={color}>
        Stay <Text variant="button" color={color}>{duration(summary.visits, summary.unknownVisits, summary.stops)}</Text>
      </Text>
      <Text variant="caption" color={color}>
        Travel <Text variant="button" color={color}>{duration(summary.travel, summary.unknownLegs, summary.legs, true)}</Text>
      </Text>
    </View>
  );
}

export function ItineraryOverview({ trip, groups, defaultMode, onSelectDay, onShowDayMap }: Props) {
  const { colors, spacing, radii } = useTheme();
  const { routes, totals } = overviewRoutes(groups, defaultMode);
  const { dates, days } = overviewDates(trip?.startDate, trip?.endDate);
  const count = days ?? routes.length;
  return (
    <>
      <View style={{ backgroundColor: colors.accentSoft, padding: spacing.lg, borderRadius: radii.lg, gap: spacing.sm }}>
        <Text accessibilityRole="header" variant="heading" color={colors.accentSoftFg}>
          {trip?.destination?.trim() || trip?.name || 'Trip overview'}
        </Text>
        <Text variant="caption" color={colors.accentSoftFg}>{dates}</Text>
        {!!trip?.description?.trim() && <Text variant="bodySmall" color={colors.accentSoftFg}>{trip.description}</Text>}
        <View style={{ borderTopWidth: 1, borderColor: colors.accentSoftBorder, paddingTop: spacing.sm, gap: spacing.xs }}>
          <Text variant="button" color={colors.accentSoftFg}>
            {count} {count === 1 ? 'day' : 'days'} · {totals.stops} {totals.stops === 1 ? 'stop' : 'stops'}
          </Text>
          <Totals summary={totals} color={colors.accentSoftFg} />
        </View>
      </View>
      {routes.map(({ day, items, summary }) => (
        <Card key={day} padded={false}>
          <Pressable accessibilityRole="button" accessibilityHint="View this day's itinerary"
            onPress={() => onSelectDay(day)}
            style={({ pressed }) => ({
              gap: spacing.sm, padding: spacing.lg, backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
            })}>
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
              paddingRight: onShowDayMap && items.some(located) ? 44 : 0,
            }}>
              <Text variant="button" color={colors.accentText} style={{ flex: 1 }}>
                {days != null && (day < 0 || day >= days)
                  ? 'Day ' + (day + 1) + ' · Outside trip dates'
                  : formatTripDayHeading(trip?.startDate, day)}
              </Text>
              <Svg width={16} height={16} viewBox="0 0 16 16">
                <Path d="M6 3l5 5-5 5" stroke={colors.accentText} strokeWidth={1.8} fill="none" strokeLinecap="round" />
              </Svg>
            </View>
            {items.map((item, index) => (
              <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <StopMarker item={item} number={index + 1} />
                <Text variant="button" style={{ flex: 1 }}>{item.title}</Text>
              </View>
            ))}
            {items.length ? <Totals summary={summary} color={colors.textSecondary} /> : (
              <Text variant="caption" color={colors.textMuted}>No stops planned</Text>
            )}
          </Pressable>
          <View style={{ position: 'absolute', top: spacing.xs, right: spacing.xs }}>
            <DayMapButton day={day} items={items} onShowDayMap={onShowDayMap} />
          </View>
        </Card>
      ))}
    </>
  );
}
