import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import {
  googleMapsSearchUrl,
  resolveMapCandidates,
  toMapPins,
  type MapPin,
  type MapPinCandidate,
} from '@/lib/maps';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { TransportModeName } from '@/lib/dayRoutePlanner';
import type { AppTheme } from '@/theme/tokens';
import type { ReorderEntry } from '@/types/itinerary';

import { MapCanvas } from './MapCanvas';
import { SequenceList } from './SequenceList';
import { SmartSequence } from './SmartSequence';

export type TripMapScreenProps = {
  tripId: string;
  /** Optional itinerary rows from Trips; omit to use stub demo pins. */
  items?: MapPinCandidate[] | null;
  tripStartDate?: string | null;
  initialDay?: number;
  defaultMode?: TransportModeName;
  onReorder?: (entries: ReorderEntry[]) => void;
  /** When true, omit outer Screen chrome (used inside trip workspace tabs). */
  embedded?: boolean;
};

/**
 * Native map shell: custom WanderSync 5-layer themed map,
 * cased sequence polylines, category stop pins, and stop list.
 * Standalone at `/map/[tripId]`; embedded under the trip workspace Map tab.
 */
export function TripMapScreen({
  tripId,
  items,
  initialDay,
  tripStartDate,
  defaultMode,
  onReorder,
  embedded = false,
}: TripMapScreenProps) {
  const router = useRouter();
  const { colors, isDark, setMode } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { pins: candidates, usingStub } = useMemo(
    () => resolveMapCandidates(tripId, items),
    [tripId, items]
  );
  const allPins = useMemo(() => toMapPins(candidates), [candidates]);
  const availableDays = useMemo(() => [...new Set(allPins.map(pin => pin.dayIndex))], [allPins]);
  const [filter, setFilter] = useState<'all' | number>(initialDay ?? 'all');
  const activeDay = filter !== 'all' && availableDays.includes(filter) ? filter : 'all';
  const pins = useMemo(() => activeDay === 'all' ? allPins : allPins.filter(pin => pin.dayIndex === activeDay),
    [allPins, activeDay]);
  const [selectedId, setSelectedId] = useState<string | null>(
    pins[0]?.id ?? null
  );

  useEffect(() => {
    if (pins.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !pins.some((p) => p.id === selectedId)) {
      setSelectedId(pins[0].id);
    }
  }, [pins, selectedId]);

  const selected = pins.find((p) => p.id === selectedId) ?? null;

  const onSelect = (pin: MapPin) => {
    setSelectedId(pin.id);
  };

  const body = (
    <>
      <View style={styles.header}>
        {embedded ? null : (
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/');
              }}
              hitSlop={8}
            >
              <Text variant="bodySmall" color={colors.accentText}>
                ← Back
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch map appearance to ${
                isDark ? 'light' : 'dark'
              } mode`}
              onPress={() => setMode(isDark ? 'light' : 'dark')}
              style={styles.themeToggleBtn}
              hitSlop={6}
            >
              <Text variant="caption" color={colors.textPrimary}>
                {isDark ? '☀︎ Light' : '☾ Dark'}
              </Text>
            </Pressable>
          </View>
        )}
        <Text variant={embedded ? 'subheading' : 'heading'}>
          {embedded ? 'Map' : 'Trip map'}
        </Text>
        {usingStub && (
          <Text variant="bodySmall" color={colors.textSecondary}>Demo sequence</Text>
        )}
      </View>

      <MapCanvas
        pins={pins}
        selectedId={selectedId}
        onSelect={onSelect}
        activeDay={activeDay}
        availableDays={availableDays}
        onDayChange={day => {
          setFilter(day);
          setSelectedId(allPins.find(pin => day === 'all' || pin.dayIndex === day)?.id ?? null);
        }}
      />

      <View style={styles.sequenceBlock}>
        <SequenceList
          pins={pins}
          selectedId={selectedId}
          onSelect={onSelect}
        >
          {!usingStub && onReorder && (
            <SmartSequence key={`${tripId}:${activeDay}`} day={activeDay} tripId={tripId} tripStartDate={tripStartDate} defaultMode={defaultMode}
              items={candidates} onReorder={onReorder} />
          )}
        </SequenceList>
      </View>

      {selected ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${selected.title} in Google Maps`}
          onPress={() => {
            void Linking.openURL(googleMapsSearchUrl(selected));
          }}
          style={styles.externalLink}
        >
          <Text variant="button" color={colors.accentText}>
            Open in Google Maps ↗
          </Text>
        </Pressable>
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <ScrollView
        style={styles.embedded}
        contentContainerStyle={styles.embeddedContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
    );
  }

  return <Screen scroll>{body}</Screen>;
}

const createStyles = (theme: AppTheme) => ({
  header: {
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  topBar: {
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  themeToggleBtn: {
    paddingHorizontal: theme.spacing.md,
    minHeight: 40,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  sequenceBlock: {
    marginTop: theme.spacing.lg,
  },
  externalLink: {
    minHeight: 44,
    justifyContent: 'center' as const,
    marginTop: theme.spacing.lg,
    alignSelf: 'flex-start' as const,
    paddingVertical: theme.spacing.sm,
  },
  embedded: {
    flex: 1,
  },
  embeddedContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    flexGrow: 1,
  },
});
