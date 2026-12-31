import { groupOf } from '@/lib/placeGroups';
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
import { Button } from '@/components/ui/Button';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { TimeZoneSelector } from '@/components/ui/TimeZoneSelector';
import { budgetDecimalSeparator, budgetDraftUnchanged, parseActivityBudget, searchActivityCurrencies } from '@/lib/activityCurrencies';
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
  const [endTime, setEndTime] = useState('');
  const [manualTimeZone, setManualTimeZone] = useState<string | null>(null);
  const [timeZoneManual, setTimeZoneManual] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('');
  const [budgetSearch, setBudgetSearch] = useState('');
  const [budgetDirty, setBudgetDirty] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const currencyResults = useMemo(() => searchActivityCurrencies(budgetSearch), [budgetSearch]);
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<string>('Attraction');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setTitle(item?.title ?? initialPlace?.name ?? '');
    setLocation(item?.location ?? initialPlace?.address ?? initialPlace?.name ?? '');
    setHiddenMeta({
      lat: item?.lat ?? initialPlace?.lat ?? null,
      lng: item?.lng ?? initialPlace?.lng ?? null,
      placeId: item?.placeId ?? initialPlace?.googlePlaceId ?? '',
    });
    setSelectedPlace(null);
    setDate(item?.date ? item.date.slice(0, 10) : defaultDayDate);
    setStartTime(item?.startTime ?? '');
    setEndTime(item?.endTime ?? '');
    const initialManual = Boolean(item?.timeZoneManual && item?.timeZone);
    setTimeZoneManual(initialManual);
    setManualTimeZone(initialManual ? (item?.timeZone ?? null) : null);
    setBudgetAmount(item?.budget == null ? '' : String(item.budget).replace('.', budgetDecimalSeparator()));
    setBudgetCurrency(item?.budgetCurrency ?? '');
    setBudgetSearch('');
    setBudgetDirty(false);
    setCurrencyOpen(false);
    setNotes(item?.notes ?? '');
    setCategory(item?.category ?? (initialPlace ? groupOf(initialPlace) : 'Attraction'));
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
    onClose();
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
    if (hasRange && (!isValidYmd(date) || date < startBound! || date > endBound!)) {
      setError('Choose an activity date within the trip dates.');
      return;
    }
    const selectedDay = hasRange ? dateIndex(date) : dayIndex;
    const selectedOrder = selectedDay !== dayIndex ? orderForDay?.(selectedDay) ?? defaultOrder : defaultOrder;
    const budget = parseActivityBudget(budgetAmount, budgetCurrency);
    const budgetChanged = !editing || (budgetDirty && !budgetDraftUnchanged(budgetAmount, budgetCurrency, item?.budget, item?.budgetCurrency));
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
        endTime,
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

    const payload = { ...prepared.payload, ...(hasRange ? { dayIndex: selectedDay, ...(selectedDay !== dayIndex ? { order: selectedOrder } : {}) } : {}), ...(budgetChanged ? { budget: budget.budget, budgetCurrency: budget.budgetCurrency, ...(editing ? { budgetWriteVersion: 1 } : {}) } : {}) };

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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAwareModalSheet onBackdropPress={handleClose}>
        <Text variant="subheading" style={styles.title}>
          {editing ? 'Edit Activity' : 'Add Activity'}
        </Text>
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.form}
        >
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
                value={endTime}
                defaultHour={11}
                initiallyExpanded={initialExpandedPicker === 'end'}
                onChange={(nextEnd) => {
                  setEndTime(nextEnd);
                  setError('');
                }}
                accessibilityLabel="End Time"
              />
            </View>
          </View>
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
          <Text variant="label" color={colors.textSecondary}>Budget (optional)</Text>
          <TextField
            label="Amount"
            accessibilityLabel="Budget amount"
            placeholder="Optional"
            keyboardType="decimal-pad"
            value={budgetAmount}
            onChangeText={(value) => { setBudgetAmount(value); setBudgetDirty(true); }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={budgetCurrency ? `Currency: ${budgetCurrency}` : 'Currency (optional)'}
            accessibilityState={{ expanded: currencyOpen }}
            onPress={() => setCurrencyOpen(!currencyOpen)}
            style={styles.chip}
          >
            <Text>{budgetCurrency || 'Currency (optional)'}</Text>
          </Pressable>
          {currencyOpen ? (
            <View>
              <TextField
                label="Search currency by country, name or code"
                accessibilityLabel="Search currency"
                value={budgetSearch}
                onChangeText={setBudgetSearch}
              />
              {budgetCurrency ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setBudgetCurrency(''); setBudgetDirty(true); setCurrencyOpen(false); }}
                  style={styles.chip}
                >
                  <Text>Remove currency</Text>
                </Pressable>
              ) : null}
              {currencyResults.length > 30 ? (
                <Text variant="caption" color={colors.textMuted}>Search to find more currencies.</Text>
              ) : null}
              {currencyResults.length === 0 ? (
                <Text variant="caption" color={colors.textMuted}>No currencies found.</Text>
              ) : null}
              {currencyResults.slice(0, 30).map((entry) => (
                <Pressable
                  key={entry.code}
                  accessibilityRole="button"
                  onPress={() => { setBudgetCurrency(entry.code); setBudgetDirty(true); setCurrencyOpen(false); }}
                  style={styles.chip}
                >
                  <Text>{entry.code} · {entry.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Text variant="caption" color={colors.textMuted}>Changing currency does not convert the amount.</Text>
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
              onPress={() => {
                void handleSubmit();
              }}
            />
          </View>
        </KeyboardAwareScrollView>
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
