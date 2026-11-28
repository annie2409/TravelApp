import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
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
import { theme } from '@/theme/tokens';

import { MapCanvas } from './MapCanvas';
import { SequenceList } from './SequenceList';

export type TripMapScreenProps = {
  tripId: string;
  /** Optional itinerary rows from Trips; omit to use stub demo pins. */
  items?: MapPinCandidate[] | null;
  tripStartDate?: string | null;
};

/**
 * Read-only native map shell: pins + sequence polyline.
 * Trips can embed this screen once `/trip/[id]` tabs exist.
 */
export function TripMapScreen({ tripId, items }: TripMapScreenProps) {
  const router = useRouter();
  const { pins: candidates, usingStub } = useMemo(
    () => resolveMapCandidates(tripId, items),
    [tripId, items]
  );
  const pins = useMemo(() => toMapPins(candidates), [candidates]);
  const [selectedId, setSelectedId] = useState<string | null>(
    pins[0]?.id ?? null
  );

  const selected = pins.find((p) => p.id === selectedId) ?? null;

  const onSelect = (pin: MapPin) => {
    setSelectedId(pin.id);
  };

  return (
    <Screen scroll>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          hitSlop={8}
        >
          <Text variant="bodySmall" color={theme.colors.sand[600]}>
            ← Back
          </Text>
        </Pressable>
        <Text variant="heading">Trip map</Text>
        <Text variant="bodySmall" color={theme.colors.textSecondary}>
          {pins.length} location{pins.length === 1 ? '' : 's'} mapped
          {usingStub ? ' · demo sequence' : ''}
        </Text>
        <Text variant="caption" color={theme.colors.textMuted}>
          Read-only preview · trip {tripId}
        </Text>
      </View>

      <MapCanvas pins={pins} selectedId={selectedId} onSelect={onSelect} />

      <SequenceList
        pins={pins}
        selectedId={selectedId}
        onSelect={onSelect}
      />

      {selected ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${selected.title} in Google Maps`}
          onPress={() => {
            void Linking.openURL(googleMapsSearchUrl(selected));
          }}
          style={styles.externalLink}
        >
          <Text variant="button" color={theme.colors.sand[700]}>
            Open in Google Maps
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  externalLink: {
    marginTop: theme.spacing.lg,
    alignSelf: 'flex-start',
    paddingVertical: theme.spacing.sm,
  },
});
