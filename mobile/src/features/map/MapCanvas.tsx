import { useEffect, useMemo, useRef } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colorForCategory, coordinatesForPins, regionForPins } from '@/lib/maps';
import { canMountNativeMapView } from '@/lib/maps/androidMapsKey';
import {
  Callout,
  MapView,
  Marker,
  Polyline,
  type MapView as MapViewRef,
} from '@/lib/maps/nativeMap';
import type { MapPin } from '@/lib/maps';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type MapCanvasProps = {
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
  style?: StyleProp<ViewStyle>;
};

function MapUnavailableFallback({
  style,
  message,
}: {
  style?: StyleProp<ViewStyle>;
  message: string;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={[styles.mapShell, styles.webFallback, style]}>
      <Text variant="bodySmall" color={colors.textSecondary}>
        {message}
      </Text>
    </View>
  );
}

export function MapCanvas({ pins, selectedId, onSelect, style }: MapCanvasProps) {
  const { colors, scheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mapRef = useRef<MapViewRef | null>(null);
  const initialRegion = useMemo(() => regionForPins(pins), [pins]);
  const sequenceCoords = useMemo(() => coordinatesForPins(pins), [pins]);
  const nativeMapSafe = canMountNativeMapView(Platform.OS);

  useEffect(() => {
    if (!nativeMapSafe || pins.length === 0 || !mapRef.current) return;
    mapRef.current.fitToCoordinates(sequenceCoords, {
      edgePadding: { top: 48, right: 48, bottom: 48, left: 48 },
      animated: true,
    });
  }, [nativeMapSafe, pins, sequenceCoords]);

  useEffect(() => {
    if (!nativeMapSafe || !selectedId || !mapRef.current) return;
    const pin = pins.find((p) => p.id === selectedId);
    if (!pin) return;
    mapRef.current.animateToRegion(
      {
        latitude: pin.latitude,
        longitude: pin.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      280
    );
  }, [nativeMapSafe, selectedId, pins]);

  if (Platform.OS === 'web') {
    return (
      <MapUnavailableFallback
        style={style}
        message="Native maps are available on iOS and Android. Open this screen in Expo Go or a device build to preview pins and sequence."
      />
    );
  }

  // Android MapView crashes the process when the manifest API key is missing.
  if (!nativeMapSafe) {
    return (
      <MapUnavailableFallback
        style={style}
        message="Map preview needs a Google Maps API key on this Android build. Trip stops still list below; open a stop in Google Maps for directions."
      />
    );
  }

  return (
    <View style={[styles.mapShell, style]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        userInterfaceStyle={scheme}
        showsUserLocation={false}
        showsCompass={false}
        toolbarEnabled={false}
        accessibilityLabel="Trip map"
      >
        {pins.length > 1 ? (
          <Polyline
            coordinates={sequenceCoords}
            strokeColor={colors.accentPrimary}
            strokeWidth={3}
            lineDashPattern={[8, 6]}
          />
        ) : null}

        {pins.map((pin, index) => {
          const selected = pin.id === selectedId;
          return (
            <Marker
              key={pin.id}
              coordinate={{
                latitude: pin.latitude,
                longitude: pin.longitude,
              }}
              pinColor={colorForCategory(pin.category)}
              title={pin.title}
              description={pin.location ?? undefined}
              onPress={() => onSelect(pin)}
              opacity={selected ? 1 : 0.92}
              zIndex={selected ? 10 : index}
            >
              <Callout tooltip={false}>
                <View style={styles.callout}>
                  <Text variant="label" color={colors.accentText}>
                    {index + 1}. {pin.category || 'Attraction'}
                  </Text>
                  <Text variant="bodySmall" style={styles.calloutTitle}>
                    {pin.title}
                  </Text>
                  {pin.location ? (
                    <Text variant="caption" color={colors.textMuted}>
                      {pin.location}
                    </Text>
                  ) : null}
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      {pins.length === 0 ? (
        <View style={styles.emptyBanner} pointerEvents="none">
          <Text variant="caption" color={colors.textPrimary}>
            No activity locations mapped yet. Add locations to see them here.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  mapShell: {
    height: 360,
    borderRadius: theme.radii.lg,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  webFallback: {
    padding: theme.spacing.lg,
    justifyContent: 'center' as const,
  },
  callout: {
    maxWidth: 220,
    padding: theme.spacing.sm,
    gap: 2,
  },
  calloutTitle: {
    fontFamily: theme.fontFamilies.bodyBold,
  },
  emptyBanner: {
    position: 'absolute' as const,
    left: theme.spacing.lg,
    right: theme.spacing.lg,
    bottom: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    ...theme.shadows.sm,
  },
});
