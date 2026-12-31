import { useMemo } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { getApiErrorMessage } from '@/lib/api/result';
import { withTravelModes } from '@/lib/legMinutes';
import {
  GOOGLE_MY_MAPS_URL,
  buildTripGoogleMapsExportPlan,
  buildTripGoogleMyMapsKml,
  type ExportableMapStop,
} from '@/lib/googleMapsExport';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';

type GoogleMapsExportModalProps = {
  visible: boolean;
  defaultMode?: Trip['defaultTransportMode'];
  trip: Trip | null | undefined;
  items: ItineraryItem[];
  readOnly?: boolean;
  onClose: () => void;
  onAddActivity?: () => void;
};

function summarizeStopTrail(stops: ExportableMapStop[], maxShown = 3): string {
  const names = stops.slice(0, maxShown).map((s) => s.title);
  const extra = stops.length - names.length;
  return extra > 0 ? `${names.join(' → ')} +${extra} more` : names.join(' → ');
}

export function GoogleMapsExportModal({
  visible,
  trip,
  defaultMode = trip?.defaultTransportMode,
  items: activities,
  readOnly = false,
  onClose,
  onAddActivity,
}: GoogleMapsExportModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const items = useMemo(
    () => withTravelModes(activities, defaultMode),
    [activities, defaultMode]
  );
  const plan = useMemo(
    () => (trip ? buildTripGoogleMapsExportPlan(trip, items) : null),
    [trip, items]
  );

  const openExternalUrl = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch (err) {
      Alert.alert(
        'Could not open Google Maps',
        getApiErrorMessage(err, 'Unable to open Google Maps link on this device.')
      );
    }
  };

  const handleShareKml = async () => {
    if (!trip) return;
    try {
      const kml = buildTripGoogleMyMapsKml(trip, items);
      await Share.share({
        title: plan?.kmlFilename ?? 'trip.kml',
        message: kml,
      });
    } catch (err) {
      Alert.alert(
        'Export failed',
        getApiErrorMessage(err, 'Could not share Google My Maps (.kml) file.')
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss Google Maps export"
          onPress={onClose}
        />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text variant="subheading" style={styles.title}>Export to Google Maps</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.close}
            >
              <Text variant="button" color={colors.textSecondary}>
                Close
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.content}>
            {!trip || !plan ? (
              <View style={styles.emptyBox}>
                <Text variant="body" color={colors.textSecondary}>
                  Trip details are still loading.
                </Text>
              </View>
            ) : plan.totalStops === 0 ? (
              <View style={styles.emptyBox}>
                <Text variant="subheading" style={styles.centerText}>
                  Add a location to export to Google Maps
                </Text>
                <Text
                  variant="caption"
                  color={colors.textSecondary}
                  style={styles.centerText}
                >
                  {items.length === 0
                    ? 'Add at least one activity with a place or address to open your route in Google Maps or export a Google My Maps (.kml) file.'
                    : `None of your ${items.length} planned ${
                        items.length === 1 ? 'activity has' : 'activities have'
                      } a location yet. Edit an activity to add a place or address first.`}
                </Text>
                <View style={styles.emptyActions}>
                  {!readOnly && onAddActivity ? (
                    <Button
                      label="Add Activity"
                      onPress={() => {
                        onClose();
                        onAddActivity();
                      }}
                    />
                  ) : null}
                  <Button label="Close" variant="secondary" onPress={onClose} />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.metaRow}>
                  <View style={styles.sagePill}>
                    <Text variant="caption" color={colors.accentSoftFg}>
                      {plan.totalStops} mapped{' '}
                      {plan.totalStops === 1 ? 'stop' : 'stops'}
                    </Text>
                  </View>
                  <View style={styles.neutralPill}>
                    <Text variant="caption" color={colors.textSecondary}>
                      {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'}
                    </Text>
                  </View>
                </View>

                <Card style={styles.sectionCard}>
                  <Text variant="body" style={styles.boldText}>
                    {plan.totalStops === 1
                      ? 'Open Stop in Google Maps'
                      : 'Turn-by-Turn Route in Google Maps'}
                  </Text>
                  <Text variant="caption" color={colors.textSecondary}>
                    {plan.exceedsSingleRouteLimit
                      ? 'Open each part in order. Each link uses one travel mode and supports up to 10 stops, or two for public transport.'
                      : summarizeStopTrail(plan.tripChunks[0].stops, 4)}
                  </Text>

                  {!plan.exceedsSingleRouteLimit && plan.primaryUrl ? (
                    <Button
                      label="Open Route in Google Maps"
                      variant="primary"
                      onPress={() => {
                        void openExternalUrl(plan.primaryUrl!);
                      }}
                    />
                  ) : (
                    <View style={styles.chunkStack}>
                      {plan.tripChunks.map((chunk, idx) => (
                        <Button
                          key={chunk.index}
                          label={chunk.label}
                          variant={idx === 0 ? 'primary' : 'secondary'}
                          onPress={() => {
                            void openExternalUrl(chunk.url);
                          }}
                        />
                      ))}
                    </View>
                  )}

                  <Text variant="caption" color={colors.textMuted}>
                    Launches the Google Maps app on iOS & Android with your stops pre-loaded.
                  </Text>
                </Card>

                {plan.showPerDayRoutes ? (
                  <View style={styles.daySection}>
                    <Text variant="caption" color={colors.textSecondary} style={styles.boldText}>
                      ROUTES BY DAY
                    </Text>
                    {plan.days.map((day) => (
                      <Card key={day.dayIndex} style={styles.dayCard}>
                        <View style={styles.dayInfo}>
                          <Text variant="body" style={styles.boldText}>
                            Day {day.dayNumber} · {day.dateLabel}
                          </Text>
                          <Text variant="caption" color={colors.textMuted}>
                            {day.stops.length}{' '}
                            {day.stops.length === 1 ? 'stop' : 'stops'} ·{' '}
                            {summarizeStopTrail(day.stops, 3)}
                          </Text>
                        </View>
                        {day.chunks.length === 1 ? (
                          <Button
                            label={`Open Day ${day.dayNumber}`}
                            variant="secondary"
                            onPress={() => {
                              void openExternalUrl(day.primaryUrl);
                            }}
                          />
                        ) : (
                          <View style={styles.chunkStack}>
                            {day.chunks.map((chunk) => (
                              <Button
                                key={chunk.index}
                                label={`Day ${day.dayNumber} · Stops ${chunk.startStopNumber}–${chunk.endStopNumber}`}
                                variant="secondary"
                                onPress={() => {
                                  void openExternalUrl(chunk.url);
                                }}
                              />
                            ))}
                          </View>
                        )}
                      </Card>
                    ))}
                  </View>
                ) : null}

                <View style={styles.kmlBox}>
                  <Text variant="body" color={colors.accentSoftFg} style={styles.boldText}>
                    Google My Maps Custom Map (.kml)
                  </Text>
                  <Text variant="caption" color={colors.accentSoftFg}>
                    Export every stop organized into Day folders with times, categories, notes, and coordinates (unlimited pins at google.com/maps/d/).
                  </Text>
                  <View style={styles.kmlActions}>
                    <Button
                      label="Download for Google My Maps (.kml)"
                      variant="secondary"
                      onPress={() => {
                        void handleShareKml();
                      }}
                    />
                    <Button
                      label="Open Google My Maps"
                      variant="ghost"
                      onPress={() => {
                        void openExternalUrl(GOOGLE_MY_MAPS_URL);
                      }}
                    />
                  </View>
                </View>

                {plan.skippedWithoutLocation > 0 ? (
                  <Text variant="caption" color={colors.textMuted}>
                    Note: {plan.skippedWithoutLocation}{' '}
                    {plan.skippedWithoutLocation === 1 ? 'activity' : 'activities'}{' '}
                    without a location{' '}
                    {plan.skippedWithoutLocation === 1 ? 'is' : 'are'} excluded until you add a place or address.
                  </Text>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end' as const,
    backgroundColor: theme.colors.scrim,
  },
  dismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing['3xl'],
  },
  title: { flex: 1 },
  close: { minHeight: 44, justifyContent: 'center' as const },
  header: {
    gap: theme.spacing.md,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    marginBottom: theme.spacing.sm,
  },
  content: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  metaRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  sagePill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentSoftBorder,
  },
  neutralPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sectionCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  boldText: {
    fontFamily: theme.fontFamilies.bodyMedium,
  },
  chunkStack: {
    gap: theme.spacing.sm,
  },
  daySection: {
    gap: theme.spacing.sm,
  },
  dayCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  dayInfo: {
    gap: 2,
  },
  kmlBox: {
    padding: theme.spacing.lg,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentSoftBorder,
    gap: theme.spacing.sm,
  },
  kmlActions: {
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  emptyBox: {
    paddingVertical: theme.spacing.lg,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
  centerText: {
    textAlign: 'center' as const,
  },
  emptyActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
});
