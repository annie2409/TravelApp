import { formatMinutes } from '@/lib/dayOverview';
import { STAY_PRESETS, stayDuration } from '@/lib/stayDuration';
import { savedActivityFields } from '@/lib/placeGroups';
import { useAuthStore } from '@/features/auth/authStore';
import { PlaceSources, SavedPlacePicker, type PlaceSource } from '@/features/places/SavedPlacePicker';
import type { Place } from '@/types/place';
import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  View,
} from 'react-native';

import {
  KeyboardAwareModalSheet,
  KeyboardAwareScrollView,
} from '@/components/keyboard';
import { CurrencyDropdown } from './CurrencyDropdown';
import { Button } from '@/components/ui/Button';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { TimeZoneSelector } from '@/components/ui/TimeZoneSelector';
import { budgetDecimalSeparator, budgetDraftUnchanged, parseActivityBudget } from '@/lib/activityCurrencies';
import { prepareMobileActivitySubmission } from '@/features/itinerary/activityForm';
import {
  resolveActivityTimeZone,
} from '@/lib/activityTimeZone';
import { itineraryApi } from '@/lib/api/itinerary';
import { getApiErrorMessage } from '@/lib/api/result';
import { addDaysToYmd, isValidYmd } from '@/lib/datetime/wallClock';
import {
  resolveMobilePlaceInput,
  type LocationResult,
} from '@/lib/locationSearch';
import type { SelectedPlaceSnapshot } from '@/lib/placeParser';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ItemFormModalProps = {
  visible: boolean;
  tripId: string;
  dayIndex: number;
  defaultOrder: number;
  initialPlace?: Place;
  tripStartDate?: string | null;
  tripEndDate?: string | null;
  orderForDay?: (day: number) => number;
  item?: ItineraryItem | null;
  initialExpandedPicker?: 'date' | 'start' | 'end';
  initialTimeZoneOpen?: boolean;
  onClose: () => void;
  onSaved: (item: ItineraryItem) => void;
};

type HiddenPlaceMeta = {
  lat: number | null;
  lng: number | null;
  placeId: string;
};

const CATEGORIES = [
  'Attraction',
  'Food',
  'Hotel',
  'Shopping',
  'Transport',
  'Other',
] as const;

export function ItemFormModal({
  visible,
  tripId,
  dayIndex,
  defaultOrder,
  initialPlace,
  tripStartDate,
  tripEndDate,
  orderForDay,
  item,
  initialExpandedPicker,
  initialTimeZoneOpen = false,
  onClose,
  onSaved,
}: ItemFormModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const editing = Boolean(item);
  const userId = useAuthStore(state => state.user?.id);
  const [placeSource, setPlaceSource] = useState<PlaceSource | null>(null);
  const startBound = tripStartDate?.slice(0, 10);
  const endBound = tripEndDate?.slice(0, 10);
  const hasRange = Boolean(startBound && endBound && isValidYmd(startBound) && isValidYmd(endBound) && startBound <= endBound);
  const dateIndex = (ymd: string) => Math.round((Date.parse(ymd + 'T00:00:00Z') - Date.parse(startBound + 'T00:00:00Z')) / 86400000);

  const defaultDayDate = useMemo(() => {
    const startClean = tripStartDate?.slice(0, 10);
    if (hasRange && startClean && isValidYmd(startClean)) {
      const suggested = addDaysToYmd(startClean, Math.max(0, dayIndex));
      return endBound && suggested > endBound ? startClean : suggested;
    }
    return '';
  }, [dayIndex, tripStartDate, endBound, hasRange]);

  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [hiddenMeta, setHiddenMeta] = useState<HiddenPlaceMeta>({
    lat: null,
    lng: null,
    placeId: '',
  });
  const [selectedPlace, setSelectedPlace] =
    useState<SelectedPlaceSnapshot | null>(null);
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [manualEnd, setManualEnd] = useState('');
  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const stay = stayDuration(startTime, manualEnd, durationDraft);
  const [manualTimeZone, setManualTimeZone] = useState<string | null>(null);
  const [timeZoneManual, setTimeZoneManual] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('');
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [budgetDirty, setBudgetDirty] = useState(false);
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<string>('Attraction');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    const initial = !item && initialPlace ? savedActivityFields(initialPlace) : null;
    setPlaceSource(null);
    setTitle(item?.title ?? initial?.title ?? '');
    setLocation(item?.location ?? initial?.location ?? '');
    setHiddenMeta({
      lat: item?.lat ?? initial?.lat ?? null,
      lng: item?.lng ?? initial?.lng ?? null,
      placeId: item?.placeId ?? initial?.placeId ?? '',
    });
    setSelectedPlace(initial ? { name: initial.title, location: initial.location } : null);
    setDate(item?.date ? item.date.slice(0, 10) : defaultDayDate);
    setStartTime(item?.startTime ?? '');
    setManualEnd(item?.endTime ?? '');
    setDurationDraft(null);
    const initialManual = Boolean(item?.timeZoneManual && item?.timeZone);
    setTimeZoneManual(initialManual);
    setManualTimeZone(initialManual ? (item?.timeZone ?? null) : null);
    setBudgetAmount(item?.budget == null ? '' : String(item.budget).replace('.', budgetDecimalSeparator()));
    setBudgetCurrency(item?.budgetCurrency ?? '');
    setBudgetEnabled(item?.budget != null);
    setBudgetDirty(false);
    setNotes(item?.notes ?? '');
    setCategory(item?.category ?? initial?.category ?? 'Attraction');
    setError('');
    setLoading(false);
  }, [defaultDayDate, item, visible, initialPlace]);

  const resolvedTz = useMemo(
    () =>
      resolveActivityTimeZone({
        lat: hiddenMeta.lat,
        lng: hiddenMeta.lng,
        location,
        timeZone: timeZoneManual ? manualTimeZone : (item?.timeZone ?? null),
        timeZoneManual,
      }),
    [hiddenMeta.lat, hiddenMeta.lng, item?.timeZone, location, manualTimeZone, timeZoneManual]
  );

  const autoPreviewTz = useMemo(
    () =>
      resolveActivityTimeZone({
        lat: hiddenMeta.lat,
        lng: hiddenMeta.lng,
        location,
        timeZoneManual: false,
      }).timeZone,
    [hiddenMeta.lat, hiddenMeta.lng, location]
  );

  const handleClose = () => {
    if (placeSource) setPlaceSource(null);
    else onClose();
  };

  const handleSavedPlace = (place: Place) => {
    const fields = savedActivityFields(place, title, selectedPlace?.name);
    setTitle(fields.title);
    setLocation(fields.location);
    setHiddenMeta({ lat: fields.lat ?? null, lng: fields.lng ?? null, placeId: fields.placeId });
    setSelectedPlace({ name: place.name, location: fields.location });
    setCategory(fields.category);
    setPlaceSource(null);
    setError('');
  };

  const handleLocationChange = (value: string) => {
    setLocation(value);
    setSelectedPlace(null);
    setError('');
    setHiddenMeta({ lat: null, lng: null, placeId: '' });
  };

  const handlePlaceSelect = (place: LocationResult) => {
    const nextLocation = place.address || place.name;
    setLocation(nextLocation);
    setSelectedPlace({
      name: place.name,
      location: nextLocation,
    });
    setError('');
    setHiddenMeta({
      lat: Number.isFinite(place.lat) ? place.lat : null,
      lng: Number.isFinite(place.lng) ? place.lng : null,
      placeId: place.placeId || '',
    });
    setTitle((prev) => (prev.trim() ? prev : place.name));
  };

  const handleSubmit = async () => {
    if (stay.error) return;
    if (hasRange && (!isValidYmd(date) || date < startBound! || date > endBound!)) {
      setError('Choose an activity date within the trip dates.');
      return;
    }
    const selectedDay = hasRange ? dateIndex(date) : dayIndex;
    const selectedOrder = selectedDay !== dayIndex ? orderForDay?.(selectedDay) ?? defaultOrder : defaultOrder;
    const amount = budgetEnabled ? budgetAmount : '';
    const budget = parseActivityBudget(amount, budgetCurrency);
    const budgetChanged = !editing || (budgetDirty && !budgetDraftUnchanged(amount, budgetCurrency, item?.budget, item?.budgetCurrency));
    if (budgetChanged && budget.error) { setError(budget.error); return; }
    setLoading(true);
    setError('');

    const prepared = await prepareMobileActivitySubmission(
      {
        editing,
        title,
        location,
        lat: hiddenMeta.lat,
        lng: hiddenMeta.lng,
        placeId: hiddenMeta.placeId,
        selectedPlace,
        date: hasRange ? date : '',
        startTime,
        endTime: stay.endTime,
        timeZone: resolvedTz.timeZone,
        timeZoneManual: resolvedTz.isManual,
        notes,
        category,
        status: item?.status ?? 'Planned',
      },
      (input) => resolveMobilePlaceInput(input)
    );

    if (prepared.error || !prepared.payload) {
      setError(prepared.error ?? 'Enter an activity name or a location.');
      setLoading(false);
      return;
    }

    const payload = {
      ...prepared.payload,
      // Omitted update fields would leave a previously saved time unchanged.
      ...(item?.startTime && !startTime ? { startTime: '' } : {}),
      ...(item?.endTime && !stay.endTime ? { endTime: '' } : {}),
      ...(hasRange ? { dayIndex: selectedDay, ...(selectedDay !== dayIndex ? { order: selectedOrder } : {}) } : {}),
      ...(budgetChanged ? { budget: budget.budget, budgetCurrency: budget.budgetCurrency, ...(editing ? { budgetWriteVersion: 1 } : {}) } : {}),
    };

    try {
      const res =
        editing && item
          ? await itineraryApi.update(item.id, payload)
          : await itineraryApi.create({
              tripId,
              dayIndex: selectedDay,
              order: selectedOrder,
              ...payload,
            });
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          editing ? 'Failed to update activity' : 'Failed to add activity'
        )
      );
      setLoading(false);
    }
  };

  const picker = visible && !editing && userId && placeSource ? (
    <SavedPlacePicker
      key={JSON.stringify([userId, tripId])}
      userId={userId}
      tripId={tripId}
      source={placeSource}
      onSource={setPlaceSource}
      onSelect={handleSavedPlace}
      backLabel="Back to activity"
      onBack={handleClose}
    />
  ) : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAwareModalSheet onBackdropPress={handleClose}>
        <Text variant="subheading" style={styles.title}>
          {picker ? 'Choose a place' : editing ? 'Edit Activity' : 'Add Activity'}
        </Text>
        {picker ?? <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.form}
        >
          {!editing && userId && <PlaceSources source={null} onSource={setPlaceSource} />}
          <TextField
            label="Activity Name"
            accessibilityLabel="Activity Name"
            placeholder="e.g. Visit Eiffel Tower"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              setError('');
            }}
          />
          <LocationSearch
            label="Location"
            placeholder="Search for a place or paste a Google Maps link"
            value={location}
            onChangeText={handleLocationChange}
            onSelect={handlePlaceSelect}
          />
          {hasRange ? <DateTimeField
            mode="date"
            label="Date"
            placeholder="Select activity date"
            value={date}
            defaultDate={defaultDayDate}
            minimumDate={hasRange ? startBound : undefined}
            maximumDate={hasRange ? endBound : undefined}
            clearable={!hasRange}
            initiallyExpanded={initialExpandedPicker === 'date'}
            onChange={setDate}
            accessibilityLabel="Activity Date"
          /> : <Text variant="caption" color={colors.textSecondary}>Set trip dates to schedule activities.</Text>}
          <View style={styles.row}>
            <View style={styles.half}>
              <DateTimeField
                mode="time"
                label="Start"
                placeholder="Select start"
                value={startTime}
                defaultHour={9}
                initiallyExpanded={initialExpandedPicker === 'start'}
                onChange={(nextStart) => {
                  setStartTime(nextStart);
                  setError('');
                }}
                accessibilityLabel="Start Time"
              />
            </View>
            <View style={styles.half}>
              <DateTimeField
                mode="time"
                label="End"
                placeholder="Select end"
                value={stay.endTime}
                defaultHour={11}
                initiallyExpanded={initialExpandedPicker === 'end'}
                onChange={(nextEnd) => {
                  setDurationDraft(null);
                  setManualEnd(nextEnd);
                  setError('');
                }}
                accessibilityLabel="End Time"
              />
            </View>
          </View>
          {!!startTime && (
            <View style={styles.duration}>
              <TextField
                label="Stay duration (minutes)"
                accessibilityLabel="Stay duration (minutes)"
                placeholder="Custom"
                value={stay.value}
                keyboardType="number-pad"
                selectTextOnFocus
                onChangeText={setDurationDraft}
              />
              <View style={styles.categories}>
                {STAY_PRESETS.map(minutes => {
                  const selected = stay.value === String(minutes);
                  return (
                    <Button key={minutes} label={formatMinutes(minutes)}
                      accessibilityLabel={`Stay ${minutes} minutes`}
                      accessibilityState={{ selected }}
                      variant={selected ? 'soft' : 'secondary'}
                      style={styles.durationButton}
                      onPress={() => setDurationDraft(String(minutes))} />
                  );
                })}
              </View>
              {!!(stay.error || stay.hint) && (
                <Text variant="caption" accessibilityLiveRegion="polite"
                  color={stay.error ? colors.status.danger.fg : colors.textSecondary}>
                  {stay.error || stay.hint}
                </Text>
              )}
            </View>
          )}
          <TimeZoneSelector
            timeZone={resolvedTz.timeZone}
            source={resolvedTz.source}
            referenceDate={date || defaultDayDate}
            autoTimeZonePreview={autoPreviewTz}
            initiallyOpen={initialTimeZoneOpen}
            onSelectManual={(tz) => {
              setManualTimeZone(tz);
              setTimeZoneManual(true);
            }}
            onResetToAuto={() => {
              setManualTimeZone(null);
              setTimeZoneManual(false);
            }}
          />
          <Text variant="label" color={colors.textSecondary}>
            Category
          </Text>
          <View style={styles.categories}>
            {CATEGORIES.map((c) => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[
                  styles.chip,
                  category === c && styles.chipActive,
                ]}
              >
                <Text
                  variant="caption"
                  color={
                    category === c ? colors.accentSoftFg : colors.textSecondary
                  }
                >
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel="Set budget"
            accessibilityState={{ checked: budgetEnabled }}
            onPress={() => { setBudgetEnabled(!budgetEnabled); setBudgetDirty(true); }}
            style={styles.budgetToggle}
          >
            <View style={[styles.checkbox, budgetEnabled && styles.checked]}>
              {budgetEnabled && <Text variant="button" color={colors.accentPrimaryFg}>✓</Text>}
            </View>
            <Text variant="label">Set budget</Text>
          </Pressable>
          {budgetEnabled && (
            <>
              <TextField
                label="Amount"
                accessibilityLabel="Budget amount"
                placeholder="Optional"
                keyboardType="decimal-pad"
                value={budgetAmount}
                onChangeText={(value) => { setBudgetAmount(value); setBudgetDirty(true); }}
              />
              <CurrencyDropdown value={budgetCurrency}
                onChange={(value) => { setBudgetCurrency(value); setBudgetDirty(true); }} />
              <Text variant="caption" color={colors.textMuted}>Changing currency does not convert the amount.</Text>
            </>
          )}
          <TextField
            label="Notes"
            accessibilityLabel="Notes"
            placeholder="Optional"
            value={notes}
            onChangeText={setNotes}
            multiline
            style={styles.notes}
          />
          {error ? (
            <Text
              variant="caption"
              color={colors.status.danger.fg}
              accessibilityRole="alert"
            >
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="ghost" onPress={handleClose} />
            <Button
              label={editing ? 'Save' : 'Add Activity'}
              loading={loading}
              disabled={!!stay.error}
              onPress={() => {
                void handleSubmit();
              }}
            />
          </View>
        </KeyboardAwareScrollView>}
      </KeyboardAwareModalSheet>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  title: {
    marginBottom: theme.spacing.lg,
  },
  form: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  row: {
    flexWrap: 'wrap' as const,
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  half: {
    flexGrow: 1,
    flexBasis: 136,
  },
  duration: { gap: theme.spacing.sm },
  durationButton: {
    flexGrow: 1, minWidth: 48, paddingHorizontal: theme.spacing.sm,
  },
  categories: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  chip: {
    minHeight: 40,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  chipActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  budgetToggle: {
    flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing.sm, minHeight: 44,
  },
  checkbox: {
    width: 22, height: 22, borderRadius: 5, borderWidth: 1, borderColor: theme.colors.textSecondary,
    alignItems: 'center' as const, justifyContent: 'center' as const,
  },
  checked: { backgroundColor: theme.colors.accentPrimary, borderColor: theme.colors.accentPrimary },
  notes: {
    minHeight: 72,
    textAlignVertical: 'top' as const,
  },
  actions: {
    flexWrap: 'wrap' as const,
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
  },
});
