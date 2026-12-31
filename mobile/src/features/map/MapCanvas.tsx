import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  coordinatesForPins,
  googleMapsSearchUrl,
  regionForPins,
} from '@/lib/maps';
import { canMountNativeMapView } from '@/lib/maps/androidMapsKey';
import {
  MapView,
  Marker,
  Polyline,
  type MapView as MapViewRef,
  type Region,
} from '@/lib/maps/nativeMap';
import type { MapPin } from '@/lib/maps';
import { Text } from '@/components/ui/Text';
import {
  DECLUTTERED_MOBILE_MAP_UI_OPTIONS,
  getMapMarkerStyle,
  getMapStyles,
  getMapTheme,
  getRoutePolylineStyle,
  type MapStyleRule,
} from '@/theme/mapTheme';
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

export function MapCanvas({
  pins,
  selectedId,
  onSelect,
  style,
}: MapCanvasProps) {
  const { colors, scheme, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const mapRef = useRef<MapViewRef | null>(null);
  const [activeDay, setActiveDay] = useState<'all' | number>('all');
  const [cardDismissed, setCardDismissed] = useState(false);

  const mapTheme = useMemo(() => getMapTheme(scheme), [scheme]);
  const customMapStyles = useMemo(() => getMapStyles(scheme), [scheme]);
  const routeStyle = useMemo(
    () =>
      getRoutePolylineStyle(
        scheme,
        activeDay === 'all' ? 'primary' : 'alternate'
      ),
    [scheme, activeDay]
  );

  const availableDays = useMemo(() => {
    return Array.from(new Set(pins.map((p) => p.dayIndex))).sort(
      (a, b) => a - b
    );
  }, [pins]);

  useEffect(() => {
    if (activeDay !== 'all' && !availableDays.includes(activeDay)) {
      setActiveDay('all');
    }
  }, [activeDay, availableDays]);

  const visiblePins = useMemo(() => {
    if (activeDay === 'all') return pins;
    return pins.filter((p) => p.dayIndex === activeDay);
  }, [pins, activeDay]);

  const initialRegion = useMemo(
    () => regionForPins(visiblePins),
    [visiblePins]
  );
  const currentRegionRef = useRef<Region>(initialRegion);

  useEffect(() => {
    currentRegionRef.current = initialRegion;
  }, [initialRegion]);

  const sequenceCoords = useMemo(
    () => coordinatesForPins(visiblePins),
    [visiblePins]
  );
  const nativeMapSafe = canMountNativeMapView(Platform.OS);

  const selectedIndex = useMemo(
    () => visiblePins.findIndex((p) => p.id === selectedId),
    [visiblePins, selectedId]
  );
  const selectedPin =
    !cardDismissed && selectedIndex >= 0 ? visiblePins[selectedIndex] : null;

  const mapPadding = selectedPin
    ? mapTheme.padding.withSelectedCard
    : mapTheme.padding.default;

  const fitVisibleStops = useCallback(() => {
    if (!nativeMapSafe || !mapRef.current) return;
    if (visiblePins.length === 0) {
      mapRef.current.animateToRegion(initialRegion, 260);
      return;
    }
    if (visiblePins.length === 1) {
      const singleRegion: Region = {
        latitude: visiblePins[0].latitude,
        longitude: visiblePins[0].longitude,
        latitudeDelta: 0.03,
        longitudeDelta: 0.03,
      };
      currentRegionRef.current = singleRegion;
      mapRef.current.animateToRegion(singleRegion, 260);
      return;
    }
    mapRef.current.fitToCoordinates(sequenceCoords, {
      edgePadding: mapPadding,
      animated: true,
    });
  }, [nativeMapSafe, visiblePins, initialRegion, sequenceCoords, mapPadding]);

  useEffect(() => {
    if (!nativeMapSafe || visiblePins.length === 0 || !mapRef.current) return;
    fitVisibleStops();
  }, [nativeMapSafe, visiblePins, fitVisibleStops]);

  useEffect(() => {
    if (!nativeMapSafe || !selectedId || !mapRef.current) return;
    const pin = visiblePins.find((p) => p.id === selectedId);
    if (!pin) return;
    setCardDismissed(false);
    const nextRegion: Region = {
      latitude: pin.latitude,
      longitude: pin.longitude,
      latitudeDelta: Math.min(currentRegionRef.current.latitudeDelta, 0.045),
      longitudeDelta: Math.min(currentRegionRef.current.longitudeDelta, 0.045),
    };
    currentRegionRef.current = nextRegion;
    mapRef.current.animateToRegion(nextRegion, 280);
  }, [nativeMapSafe, selectedId, visiblePins]);

  const handleZoomBy = (factor: number) => {
    if (!nativeMapSafe || !mapRef.current) return;
    const cur = currentRegionRef.current;
    const nextRegion: Region = {
      latitude: cur.latitude,
      longitude: cur.longitude,
      latitudeDelta: Math.min(40, Math.max(0.002, cur.latitudeDelta * factor)),
      longitudeDelta: Math.min(
        40,
        Math.max(0.002, cur.longitudeDelta * factor)
      ),
    };
    currentRegionRef.current = nextRegion;
    mapRef.current.animateToRegion(nextRegion, 220);
  };

  const handleStepStop = (offset: number) => {
    if (visiblePins.length === 0) return;
    const idx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + offset + visiblePins.length) % visiblePins.length;
    setCardDismissed(false);
    onSelect(visiblePins[idx]);
  };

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
    <View
      style={[
        styles.mapShell,
        { backgroundColor: mapTheme.cartography.land },
        style,
      ]}
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        customMapStyle={customMapStyles as MapStyleRule[]}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        mapPadding={mapPadding}
        onRegionChangeComplete={(region) => {
          currentRegionRef.current = region;
        }}
        {...DECLUTTERED_MOBILE_MAP_UI_OPTIONS}
        accessibilityLabel={`Trip map (${mapTheme.name})`}
      >
        {visiblePins.length > 1 ? (
          <>
            <Polyline
              coordinates={sequenceCoords}
              strokeColor={routeStyle.casingColor}
              strokeWidth={routeStyle.casingWidth}
              zIndex={1}
            />
            <Polyline
              coordinates={sequenceCoords}
              strokeColor={routeStyle.strokeColor}
              strokeWidth={routeStyle.strokeWidth}
              lineDashPattern={[...routeStyle.dashPattern]}
              zIndex={2}
            />
          </>
        ) : null}

        {visiblePins.map((pin, index) => {
          const selected = pin.id === selectedId;
          const markerStyle = getMapMarkerStyle(pin.category, scheme, selected);
          return (
            <Marker
              key={`${pin.id}:${scheme}:${selected ? 'sel' : 'idle'}`}
              coordinate={{
                latitude: pin.latitude,
                longitude: pin.longitude,
              }}
              anchor={{ x: 0.5, y: 1 }}
              tracksViewChanges={false}
              onPress={() => {
                setCardDismissed(false);
                onSelect(pin);
              }}
              zIndex={selected ? 25 : index + 3}
              accessibilityLabel={`Stop ${index + 1}: ${pin.title}`}
            >
              <View style={styles.markerWrapper}>
                {selected ? (
                  <View
                    style={[
                      styles.markerHalo,
                      {
                        backgroundColor: markerStyle.selectedHaloFill,
                        borderColor: markerStyle.selectedHalo,
                      },
                    ]}
                  />
                ) : null}
                <View
                  style={[
                    styles.markerBubble,
                    selected ? styles.markerBubbleSelected : null,
                    {
                      backgroundColor: markerStyle.fill,
                      borderColor: markerStyle.pinBorder,
                    },
                  ]}
                >
                  <Text
                    variant="caption"
                    color={markerStyle.fg}
                    style={styles.markerNumber}
                  >
                    {index + 1}
                  </Text>
                </View>
                <View
                  style={[
                    styles.markerPointer,
                    { borderTopColor: markerStyle.fill },
                  ]}
                />
              </View>
            </Marker>
          );
        })}
      </MapView>

      {/* Layer 5: Floating Day Filter Pills (top-left) */}
      {availableDays.length > 0 ? (
        <View style={styles.dayPillsBar} pointerEvents="box-none">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayPillsContent}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: activeDay === 'all' }}
              accessibilityLabel="Show all trip days on map"
              onPress={() => {
                setActiveDay('all');
                if (pins[0]) onSelect(pins[0]);
              }}
              style={[
                styles.dayPill,
                activeDay === 'all' ? styles.dayPillActive : null,
              ]}
            >
              <Text
                variant="caption"
                color={
                  activeDay === 'all'
                    ? colors.accentPrimaryFg
                    : colors.textPrimary
                }
                style={styles.dayPillText}
              >
                All ({pins.length})
              </Text>
            </Pressable>

            {availableDays.map((dayIdx) => {
              const dayCount = pins.filter((p) => p.dayIndex === dayIdx).length;
              const isSelected = activeDay === dayIdx;
              return (
                <Pressable
                  key={dayIdx}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`Filter map to Day ${dayIdx + 1}`}
                  onPress={() => {
                    setActiveDay(dayIdx);
                    const firstForDay = pins.find((p) => p.dayIndex === dayIdx);
                    if (firstForDay) onSelect(firstForDay);
                  }}
                  style={[
                    styles.dayPill,
                    isSelected ? styles.dayPillActive : null,
                  ]}
                >
                  <Text
                    variant="caption"
                    color={
                      isSelected ? colors.accentPrimaryFg : colors.textPrimary
                    }
                    style={styles.dayPillText}
                  >
                    Day {dayIdx + 1} ({dayCount})
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Layer 5: Custom WanderSync Camera Controls (top-right) */}
      <View style={styles.controlsColumn} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fit all stops on map"
          onPress={fitVisibleStops}
          style={styles.controlSingleBtn}
        >
          <Text
            variant="caption"
            color={colors.textPrimary}
            style={styles.controlGlyph}
          >
            ⊡
          </Text>
        </Pressable>

        <View style={styles.zoomGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom in map"
            onPress={() => handleZoomBy(0.5)}
            style={[styles.zoomBtn, styles.zoomBtnDivider]}
          >
            <Text
              variant="bodySmall"
              color={colors.textPrimary}
              style={styles.zoomGlyph}
            >
              +
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Zoom out map"
            onPress={() => handleZoomBy(2)}
            style={styles.zoomBtn}
          >
            <Text
              variant="bodySmall"
              color={colors.textPrimary}
              style={styles.zoomGlyph}
            >
              −
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Layer 5: Selected Place Bottom Card (lifted above attribution via mapPadding) */}
      {selectedPin ? (
        <SelectedPinCard
          pin={selectedPin}
          stopNumber={selectedIndex + 1}
          totalStops={visiblePins.length}
          onClose={() => setCardDismissed(true)}
          onPrev={() => handleStepStop(-1)}
          onNext={() => handleStepStop(1)}
        />
      ) : null}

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

function SelectedPinCard({
  pin,
  stopNumber,
  totalStops,
  onClose,
  onPrev,
  onNext,
}: {
  pin: MapPin;
  stopNumber: number;
  totalStops: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  const { colors, scheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const markerStyle = getMapMarkerStyle(pin.category, scheme, true);
  const timeLabel = pin.startTime
    ? `${pin.startTime}${pin.endTime ? ` – ${pin.endTime}` : ''}`
    : null;

  return (
    <View style={styles.selectedCard}>
      <View style={styles.cardTopRow}>
        <View style={styles.cardBadges}>
          <View
            style={[styles.stopBadge, { backgroundColor: markerStyle.fill }]}
          >
            <Text
              variant="caption"
              color={markerStyle.fg}
              style={styles.stopBadgeText}
            >
              {stopNumber}
            </Text>
          </View>
          <View
            style={[
              styles.categoryBadge,
              {
                backgroundColor: markerStyle.softBg,
                borderColor: markerStyle.softBorder,
              },
            ]}
          >
            <Text
              variant="eyebrow"
              color={markerStyle.softFg}
              style={styles.categoryBadgeText}
            >
              {pin.category || 'Attraction'}
            </Text>
          </View>
          <Text variant="caption" color={colors.textMuted}>
            Day {pin.dayIndex + 1}
            {timeLabel ? ` · ${timeLabel}` : ''}
          </Text>
        </View>

        <View style={styles.cardNavGroup}>
          {totalStops > 1 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous stop"
                onPress={onPrev}
                style={styles.smallIconBtn}
                hitSlop={4}
              >
                <Text variant="subheading" color={colors.textSecondary}>
                  ‹
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next stop"
                onPress={onNext}
                style={styles.smallIconBtn}
                hitSlop={4}
              >
                <Text variant="subheading" color={colors.textSecondary}>
                  ›
                </Text>
              </Pressable>
            </>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close selected stop card"
            onPress={onClose}
            style={styles.smallIconBtn}
            hitSlop={4}
          >
            <Text variant="caption" color={colors.textSecondary}>
              ✕
            </Text>
          </Pressable>
        </View>
      </View>

      <Text variant="bodySmall" numberOfLines={1} style={styles.cardTitle}>
        {pin.title}
      </Text>

      <View style={styles.cardFooterRow}>
        <Text
          variant="caption"
          color={colors.textSecondary}
          numberOfLines={1}
          style={styles.cardLocation}
        >
          {pin.location || 'Saved coordinates'}
        </Text>

        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open ${pin.title} directions in Maps`}
          onPress={() => {
            void Linking.openURL(googleMapsSearchUrl(pin));
          }}
          style={styles.directionsPill}
          hitSlop={4}
        >
          <Text
            variant="caption"
            color={colors.accentPrimaryFg}
            style={styles.directionsPillText}
          >
            Directions ↗
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  mapShell: {
    height: 420,
    borderRadius: theme.radii.lg,
    overflow: 'hidden' as const,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
    ...theme.shadows.sm,
  },
  webFallback: {
    padding: theme.spacing.lg,
    justifyContent: 'center' as const,
  },
  markerWrapper: {
    width: 44,
    height: 48,
    alignItems: 'center' as const,
    justifyContent: 'flex-start' as const,
  },
  markerHalo: {
    position: 'absolute' as const,
    top: 0,
    width: 40,
    height: 40,
    borderRadius: theme.radii.full,
    borderWidth: 2,
  },
  markerBubble: {
    marginTop: 4,
    width: 30,
    height: 30,
    borderRadius: theme.radii.full,
    borderWidth: 2.5,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...theme.shadows.xs,
  },
  markerBubbleSelected: {
    width: 32,
    height: 32,
    marginTop: 3,
  },
  markerNumber: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 12,
    lineHeight: 15,
  },
  markerPointer: {
    marginTop: -2,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  dayPillsBar: {
    position: 'absolute' as const,
    top: theme.spacing.md,
    left: theme.spacing.md,
    right: 64,
  },
  dayPillsContent: {
    gap: theme.spacing.sm,
    paddingRight: theme.spacing.sm,
  },
  dayPill: {
    minHeight: 44,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadows.xs,
  },
  dayPillActive: {
    backgroundColor: theme.colors.accentPrimary,
    borderColor: theme.colors.accentPrimary,
  },
  dayPillText: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 12,
    lineHeight: 16,
  },
  controlsColumn: {
    position: 'absolute' as const,
    top: theme.spacing.md,
    right: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  controlSingleBtn: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...theme.shadows.xs,
  },
  controlGlyph: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 15,
    lineHeight: 18,
  },
  zoomGroup: {
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden' as const,
    ...theme.shadows.xs,
  },
  zoomBtn: {
    width: 42,
    height: 44,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  zoomBtnDivider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  zoomGlyph: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 16,
    lineHeight: 20,
  },
  selectedCard: {
    position: 'absolute' as const,
    left: theme.spacing.md,
    right: theme.spacing.md,
    bottom: 26,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.xs,
    ...theme.shadows.md,
  },
  cardTopRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.xs,
  },
  cardBadges: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.xs,
    flex: 1,
  },
  stopBadge: {
    width: 22,
    height: 22,
    borderRadius: theme.radii.full,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  stopBadgeText: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 11,
    lineHeight: 14,
  },
  categoryBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
    borderWidth: 1,
  },
  categoryBadgeText: {
    fontSize: 10,
    lineHeight: 13,
  },
  cardNavGroup: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  smallIconBtn: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.canvas,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardTitle: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 15,
    lineHeight: 20,
  },
  cardFooterRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  cardLocation: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  directionsPill: {
    minHeight: 36,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.accentPrimary,
  },
  directionsPillText: {
    fontFamily: theme.fontFamilies.bodyBold,
    fontSize: 12,
    lineHeight: 15,
  },
  emptyBanner: {
    position: 'absolute' as const,
    left: theme.spacing.lg,
    right: theme.spacing.lg,
    bottom: 28,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    ...theme.shadows.sm,
  },
});
