import { refreshReminders } from '@/features/reminders/store';
import { CalendarExport } from './CalendarExport';
import { ActionMenu, MenuAction } from '@/components/ui/ActionMenu';
import type { Place } from '@/types/place';
import { tripDays } from '@/lib/placeGroups';
import { Chip } from '@/components/ui/Chip';
import { formatActivityBudget } from '@/lib/activityCurrencies';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';

import { KeyboardAwareScrollView } from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { ReminderPicker } from '@/features/reminders/ReminderPicker';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { CalendarScheduleView } from '@/features/itinerary/CalendarScheduleView';
import { GoogleMapsExportModal } from '@/features/itinerary/GoogleMapsExportModal';
import { ItemFormModal } from '@/features/itinerary/ItemFormModal';
import { TripComments } from '@/features/comments/TripComments';
import { useOfflineItinerary } from '@/features/offline/useOfflineItinerary';
import { resolveActivityTimeZone } from '@/lib/activityTimeZone';
import { getApiErrorMessage } from '@/lib/api/result';
import { itineraryApi } from '@/lib/api/itinerary';
import { buildGoogleCalendarEventUrl } from '@/lib/googleCalendar';
import { formatTripDayHeading } from '@/lib/datetime/wallClock';
import { googleMapsSearchUrl } from '@/lib/maps';
import {
  readDayModeOverride,
  readTripDefaultMode,
  planDayRouteForItems,
  planToItemUpdates,
  writeDayModeOverride,
  writeTripDefaultMode,
  type TransportModeName,
} from '@/lib/planDayRouteForItems';
import { resolveTransportMode, TRANSPORT_MODES } from '@/lib/dayRoutePlanner';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ItineraryPanelProps = {
  tripId: string;
  trip?: Trip | null;
  initialPlace?: Place;
  onFinishPlan?: () => void;
};

export function ItineraryPanel({ tripId, trip, initialPlace, onFinishPlan }: ItineraryPanelProps) {
  const {
    items,
    setItems,
    loading,
    error,
    readOnly,
    reload,
  } = useOfflineItinerary(tripId);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  useEffect(() => { if (!loading && !readOnly) refreshReminders(); }, [items, loading, readOnly]);

  const [refreshing, setRefreshing] = useState(false);
  const [formVisible, setFormVisible] = useState(!!initialPlace);
  const [exportVisible, setExportVisible] = useState(false);
  const [calendarBusy, setCalendarBusy] = useState(false);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [addDayIndex, setAddDayIndex] = useState(0);
  const [planningDay, setPlanningDay] = useState<number | null>(null);
  const [dayModes, setDayModes] = useState<Record<number, TransportModeName>>({});
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [activeDay, setActiveDay] = useState<number | null>(null);
  const days = useMemo(() => tripDays(trip?.startDate, trip?.endDate, items), [trip?.startDate, trip?.endDate, items]);
  const selectedDay = activeDay != null && days.includes(activeDay) ? activeDay : null;
  const grouped = useMemo(() => {
    const map = new Map<number, ItineraryItem[]>();
    for (const item of items) {
      const list = map.get(item.dayIndex) ?? [];
      list.push(item);
      map.set(item.dayIndex, list);
    }
    if (selectedDay !== null && !map.has(selectedDay)) map.set(selectedDay, []);
    return [...map.entries()].filter(([day]) => selectedDay === null || day === selectedDay)
      .sort(([a], [b]) => a - b);
  }, [items, selectedDay]);

  const openAdd = (dayIndex: number) => {
    if (readOnly) return;
    const start = trip?.startDate?.slice(0, 10);
    const end = trip?.endDate?.slice(0, 10);
    if (start && end && dayIndex > Math.round((Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000)) {
      Alert.alert('Outside trip dates', 'Choose an activity day within your trip or edit the trip dates.');
      return;
    }
    setAddDayIndex(dayIndex);
    setEditItem(null);
    setFormVisible(true);
  };

  const openEdit = (item: ItineraryItem) => {
    if (readOnly) return;
    setEditItem(item);
    setAddDayIndex(item.dayIndex);
    setFormVisible(true);
  };

  const handleDelete = (item: ItineraryItem) => {
    if (readOnly) return;
    Alert.alert('Delete activity?', item.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await itineraryApi.delete(item.id);
              setItems((prev) => prev.filter((i) => i.id !== item.id));
            } catch (err) {
              Alert.alert(
                'Could not delete',
                getApiErrorMessage(err, 'Failed to delete activity')
              );
            }
          })();
        },
      },
    ]);
  };

  const moveItem = async (item: ItineraryItem, direction: -1 | 1) => {
    if (readOnly) return;
    const dayItems = items
      .filter((i) => i.dayIndex === item.dayIndex)
      .sort((a, b) => a.order - b.order);
    const index = dayItems.findIndex((i) => i.id === item.id);
    const swapWith = dayItems[index + direction];
    if (!swapWith) return;

    const next = items.map((i) => {
      if (i.id === item.id) return { ...i, order: swapWith.order };
      if (i.id === swapWith.id) return { ...i, order: item.order };
      return i;
    });
    setItems(next);

    try {
      await itineraryApi.reorder(
        next
          .filter((i) => i.dayIndex === item.dayIndex)
          .map((i) => ({ id: i.id, order: i.order, dayIndex: i.dayIndex }))
      );
    } catch (err) {
      setItems(items);
      Alert.alert(
        'Reorder failed',
        getApiErrorMessage(err, 'Could not reorder activities')
      );
    }
  };

  const defaultOrderForDay = (dayIndex: number) => {
    const dayItems = items.filter((i) => i.dayIndex === dayIndex);
    if (dayItems.length === 0) return 0;
    return Math.max(...dayItems.map((i) => i.order)) + 1;
  };

  const dayMode = (dayIndex: number) => dayModes[dayIndex] ?? resolveTransportMode(
    readDayModeOverride(tripId, dayIndex), resolveTransportMode(readTripDefaultMode(tripId))
  );

  const cycleDayMode = (dayIndex: number) => {
    const current = dayMode(dayIndex);
    const idx = TRANSPORT_MODES.indexOf(current);
    const next = TRANSPORT_MODES[(idx + 1) % TRANSPORT_MODES.length];
    setDayModes((prev) => ({ ...prev, [dayIndex]: next }));
    writeDayModeOverride(tripId, dayIndex, next);
    writeTripDefaultMode(tripId, next);
  };

  const handlePlanDay = (dayIndex: number) => {
    if (readOnly) return;
    const dayItems = items.filter((i) => i.dayIndex === dayIndex);
    if (dayItems.length < 2) {
      Alert.alert('Plan day route', 'Add at least two activities with locations.');
      return;
    }
    setPlanningDay(dayIndex);
    try {
      const mode = dayMode(dayIndex);
      const { plan, skippedWithoutCoords } = planDayRouteForItems({
        tripId,
        dayIndex,
        items,
        modeOverride: mode,
      });
      if (plan.stops.length < 2) {
        Alert.alert(
          'Plan day route',
          plan.warnings[0] || 'Need two stops with coordinates.'
        );
        setPlanningDay(null);
        return;
      }
      const summary = [
        `Order (${mode}): ${plan.stops.map((s) => s.title).join(' → ')}`,
        `Travel ≈ ${plan.totalTravelMin} min`,
        ...plan.warnings.slice(0, 2),
      ].join('\n');
      Alert.alert('Apply day route?', summary, [
        { text: 'Cancel', style: 'cancel', onPress: () => setPlanningDay(null) },
        {
          text: 'Apply',
          onPress: () => {
            void (async () => {
              try {
                const { reorder, times } = planToItemUpdates(
                  plan,
                  dayIndex,
                  mode,
                  skippedWithoutCoords
                );
                const next = items.map((item) => {
                  const r = reorder.find((u) => u.id === item.id);
                  const t = times.find((u) => u.id === item.id);
                  if (!r && !t) return item;
                  return {
                    ...item,
                    ...(r ? { order: r.order, dayIndex: r.dayIndex } : {}),
                    ...(t
                      ? {
                          startTime: t.startTime,
                          endTime: t.endTime,
                          transportMode: t.transportMode,
                        }
                      : {}),
                  };
                });
                setItems(next);
                await itineraryApi.reorder(reorder);
                await Promise.all(
                  times.map((t) =>
                    itineraryApi.update(t.id, {
                      startTime: t.startTime,
                      endTime: t.endTime,
                      transportMode: t.transportMode,
                    })
                  )
                );
              } catch (err) {
                Alert.alert(
                  'Plan failed',
                  getApiErrorMessage(err, 'Could not apply day route')
                );
              } finally {
                setPlanningDay(null);
              }
            })();
          },
        },
      ]);
    } catch (err) {
      setPlanningDay(null);
      Alert.alert(
        'Plan failed',
        getApiErrorMessage(err, 'Could not plan day route')
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.segment}>
          {(['list', 'calendar'] as const).map((mode) => {
            const selected = viewMode === mode;
            return (
              <Pressable
                key={mode}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                hitSlop={{ top: 4, bottom: 4 }}
                onPress={() => setViewMode(mode)}
                style={[styles.segmentBtn, selected && styles.segmentBtnActive]}
              >
                <Text variant="caption" style={styles.segmentLabel}
                  color={selected ? colors.accentPrimaryFg : colors.textSecondary}>
                  {mode === 'list' ? 'List' : 'Calendar'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {trip && (
          <ActionMenu key={trip.id} icon="export" label="Export" busy={calendarBusy}>
            {(select) => (
              <>
                <MenuAction icon="map" label="Export to Google Maps" disabled={calendarBusy}
                  detail="Directions and Google My Maps files"
                  onPress={() => select(() => setExportVisible(true))} />
                <CalendarExport trip={trip} items={items} busy={calendarBusy} onBusyChange={setCalendarBusy} onComplete={select} />
              </>
            )}
          </ActionMenu>
        )}
      </View>

      {viewMode === 'list' && days.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={styles.dayStrip}
          contentContainerStyle={styles.dayChips}>
          <Chip label="All days" selected={selectedDay === null} onPress={() => setActiveDay(null)} />
          {days.map((day) => (
            <Chip key={day} label={'Day ' + (day + 1)} selected={selectedDay === day}
              onPress={() => setActiveDay(day)} />
          ))}
        </ScrollView>
      )}

      {viewMode === 'calendar' ? (
        <CalendarScheduleView
          items={items}
          tripStartDate={trip?.startDate}
          tripEndDate={trip?.endDate}
          readOnly={readOnly}
          onAdd={openAdd}
          onEdit={openEdit}
        />
      ) : (
        <KeyboardAwareScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.accent}
              onRefresh={() => {
                setRefreshing(true);
                void reload().finally(() => setRefreshing(false));
              }}
            />
          }
        >
          {readOnly ? (
            <Text variant="caption" color={colors.textMuted}>
              Read-only offline itinerary
            </Text>
          ) : null}

          {error ? (
            <Text variant="caption" color={colors.status.danger.fg}>
              {error}
            </Text>
          ) : null}

          {items.length === 0 ? (
            <View style={styles.empty}>
              <Text variant="subheading" color={colors.textSecondary}>
                No activities yet
              </Text>
              <Text variant="caption" color={colors.textMuted}>
                {readOnly
                  ? 'Nothing was cached for this trip'
                  : 'Add the first stop on this trip'}
              </Text>
              {!readOnly ? (
                <Button label="Create First Activity" onPress={() => openAdd(selectedDay ?? 0)} />
              ) : null}
              <Button
                label="Open calendar"
                variant="ghost"
                onPress={() => setViewMode('calendar')}
              />
            </View>
          ) : (
            grouped.map(([dayIndex, dayItems]) => (
              <View key={dayIndex} style={styles.day}>
                <View style={styles.dayHeader}>
                  <Text variant="subheading">
                    {formatTripDayHeading(trip?.startDate, dayIndex)}
                  </Text>
                  {!readOnly ? (
                    <View style={styles.dayActions}>
                      {dayItems.length >= 2 ? (
                        <>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Change travel mode, ${dayMode(dayIndex)}`}
                            onPress={() => cycleDayMode(dayIndex)}
                            style={styles.modeChip}
                          >
                            <Text variant="caption" color={colors.accentSoftFg}>
                              {dayMode(dayIndex)}
                            </Text>
                          </Pressable>
                          <Button
                            label={planningDay === dayIndex ? '…' : 'Plan route'}
                            variant="soft"
                            style={styles.dayButton}
                            onPress={() => handlePlanDay(dayIndex)}
                          />
                        </>
                      ) : null}
                      <Button
                        label="Add"
                        style={styles.dayButton}
                        variant="ghost"
                        onPress={() => openAdd(dayIndex)}
                      />
                    </View>
                  ) : null}
                </View>
                {!dayItems.length && <Text variant="caption" color={colors.textMuted}>No activities for this day.</Text>}
                {dayItems
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((item, idx, arr) => (
                    <Card key={item.id} style={styles.item}>
                      <View style={styles.itemHeader}>
                        <View style={styles.stopNumber}>
                          <Text variant="caption" color={colors.accentSoftFg}>{idx + 1}</Text>
                        </View>
                        <Pressable
                          accessibilityRole={readOnly ? undefined : 'button'}
                          disabled={readOnly}
                          style={styles.summary}
                          onPress={() => openEdit(item)}
                        >
                          <Text variant="body" style={styles.itemTitle}>{item.title}</Text>
                          {item.location ? (
                            <Text
                              variant="caption"
                              color={colors.textSecondary}
                            >
                              {item.location}
                            </Text>
                          ) : null}
                          <Text variant="caption" color={colors.textMuted}>
                            {[item.startTime, item.endTime]
                              .filter(Boolean)
                              .join(' – ') || 'Time TBD'}
                            {item.startTime || item.endTime || item.timeZoneManual
                              ? ` · ${
                                  resolveActivityTimeZone({
                                    lat: item.lat,
                                    lng: item.lng,
                                    location: item.location,
                                    timeZone: item.timeZone,
                                    timeZoneManual: item.timeZoneManual,
                                  }).timeZone
                                }`
                              : ''}
                            {item.category ? ` · ${item.category}` : ''}
                          </Text>
                          {item.budget != null ? <Text variant="caption" color={colors.textSecondary}>{formatActivityBudget(item.budget, item.budgetCurrency)}</Text> : null}
                        </Pressable>
                        {!readOnly && (
                          <ActionMenu icon="more" label={`Actions for ${item.title}`}>
                            {(select) => (
                              <>
                                <MenuAction icon="edit" label="Edit activity" onPress={() => select(() => openEdit(item))} />
                                {arr.length > 1 && (
                                  <>
                                    <MenuAction icon="up" label="Move up" disabled={idx === 0}
                                      onPress={() => select(() => void moveItem(item, -1))} />
                                    <MenuAction icon="down" label="Move down" disabled={idx === arr.length - 1}
                                      onPress={() => select(() => void moveItem(item, 1))} />
                                  </>
                                )}
                                {(item.location || (item.lat != null && item.lng != null)) && (
                                  <MenuAction icon="map" label="Open in Google Maps"
                                    onPress={() => select(() => void Linking.openURL(googleMapsSearchUrl({
                                      id: item.id,
                                      title: item.title,
                                      latitude: item.lat ?? 0,
                                      longitude: item.lng ?? 0,
                                      dayIndex: item.dayIndex,
                                      order: item.order,
                                      location: item.location || `${item.lat},${item.lng}`,
                                      placeId: item.placeId,
                                    })))} />
                                )}
                                <MenuAction icon="calendar" label="Add to Google Calendar"
                                  onPress={() => select(() => void Linking.openURL(buildGoogleCalendarEventUrl(item, {
                                    tripName: trip?.name,
                                    tripStartDate: trip?.startDate,
                                  })))} />
                                <MenuAction icon="delete" label="Delete activity"
                                  onPress={() => select(() => handleDelete(item))} />
                              </>
                            )}
                          </ActionMenu>
                        )}
                      </View>
                      {!!item.startTime && <ReminderPicker tripId={tripId} eventId={item.id} />}
                      {!readOnly ? (
                        <TripComments
                          kind="activity"
                          tripId={tripId}
                          targetId={item.id}
                        />
                      ) : null}
                    </Card>
                  ))}
              </View>
            ))
          )}

          {items.length > 0 && !readOnly ? (
            <Button
              label="Add activity"
              variant="ghost"
              onPress={() => {
                const maxDay = Math.max(...items.map((i) => i.dayIndex));
                openAdd(selectedDay ?? maxDay);
              }}
            />
          ) : null}
        </KeyboardAwareScrollView>
      )}

      {!readOnly ? (
        <ItemFormModal
          visible={formVisible}
          tripId={tripId}
          dayIndex={addDayIndex}
          defaultOrder={defaultOrderForDay(addDayIndex)}
          tripStartDate={trip?.startDate}
          tripEndDate={trip?.endDate}
          orderForDay={defaultOrderForDay}
          item={editItem}
          initialPlace={initialPlace}
          onClose={() => {
            if (initialPlace) onFinishPlan?.();
            setFormVisible(false);
            setEditItem(null);
          }}
          onSaved={(saved) => {
            if (initialPlace) setActiveDay(saved.dayIndex);
            setItems((prev) => {
              const exists = prev.some((i) => i.id === saved.id);
              if (exists)
                return prev.map((i) => (i.id === saved.id ? saved : i));
              return [...prev, saved];
            });
          }}
        />
      ) : null}

      <GoogleMapsExportModal
        visible={exportVisible}
        trip={trip}
        items={items}
        readOnly={readOnly}
        onClose={() => setExportVisible(false)}
        onAddActivity={() => openAdd(0)}
      />
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  root: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.md,
  },
  segment: {
    flexGrow: 1,
    // Reserve room for both labels before sharing the row with Export.
    flexBasis: 164,
    flexShrink: 1,
    maxWidth: '100%' as const,
    flexDirection: 'row' as const,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.surfaceSubtle,
    padding: theme.spacing.xs - 1,
  },
  segmentBtn: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 60,
    minHeight: 36,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  segmentLabel: { fontFamily: theme.fontFamilies.bodyBold },
  segmentBtnActive: {
    backgroundColor: theme.colors.accentPrimary,
  },
  dayStrip: { flexGrow: 0, flexShrink: 0 },
  dayChips: {
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    alignItems: 'center' as const,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
  },
  center: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  empty: {
    alignItems: 'center' as const,
    gap: theme.spacing.md,
    paddingVertical: theme.spacing['3xl'],
  },
  day: {
    gap: theme.spacing.md,
  },
  dayHeader: {
    flexWrap: 'wrap' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  dayActions: {
    flexShrink: 1,
    justifyContent: 'flex-end' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  dayButton: { paddingHorizontal: theme.spacing.sm },
  modeChip: {
    minHeight: 44,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentSoftBorder,
  },
  item: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.sm,
  },
  stopNumber: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    minWidth: 24,
    minHeight: 24,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentSoft,
  },
  summary: { flex: 1, gap: theme.spacing.xs, minHeight: 44 },
  itemTitle: { fontFamily: theme.fontFamilies.bodyBold },
});
