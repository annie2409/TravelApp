import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Badge } from '@/components/ui/Badge';
import { Text } from '@/components/ui/Text';
import {
  googleMapsSearchUrl,
  resolveMapCandidates,
  toMapPins,
  type MapPin,
  type MapPinCandidate,
} from '@/lib/maps';
import { getMapTheme } from '@/theme/mapTheme';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

import { MapCanvas } from './MapCanvas';
import { SequenceList } from './SequenceList';

export type TripMapScreenProps = {
  tripId: string;
  /** Optional itinerary rows from Trips; omit to use stub demo pins. */
  items?: MapPinCandidate[] | null;
  tripStartDate?: string | null;
  /** When true, omit outer Screen chrome (used inside trip workspace tabs). */
  embedded?: boolean;
};

/**
 * Read-only native map shell: custom WanderSync 5-layer themed map,
 * cased sequence polylines, category stop pins, and stop list.
 * Standalone at `/map/[tripId]`; embedded under the trip workspace Map tab.
 */
export function TripMapScreen({
  tripId,
  items,
  embedded = false,
}: TripMapScreenProps) {
  const router = useRouter();
  const { colors, scheme, isDark, setMode } = useTheme();
  const mapTheme = useMemo(() => getMapTheme(scheme), [scheme]);
  const styles = useThemedStyles(createStyles);
  const { pins: candidates, usingStub } = useMemo(
    () => resolveMapCandidates(tripId, items),
    [tripId, items]
  );
  const pins = useMemo(() => toMapPins(candidates), [candidates]);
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
        <View style={styles.titleRow}>
          <Text variant={embedded ? 'subheading' : 'heading'}>
            {embedded ? 'Map' : 'Trip map'}
          </Text>
          <Badge label={mapTheme.name} tone="sage" />
        </View>
        <Text variant="bodySmall" color={colors.textSecondary}>
          {pins.length} location{pins.length === 1 ? '' : 's'} mapped
          {usingStub ? ' · demo sequence' : ''}
        </Text>
      </View>

      <MapCanvas pins={pins} selectedId={selectedId} onSelect={onSelect} />

      <View style={styles.sequenceBlock}>
        <SequenceList
          pins={pins}
          selectedId={selectedId}
          onSelect={onSelect}
        />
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
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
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
