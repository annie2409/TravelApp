import { LocationSearch } from '@/components/ui/LocationSearch';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { getApiErrorMessage } from '@/lib/api/result';
import { itineraryApi } from '@/lib/api/itinerary';
import {
  buildItineraryPlaceFields,
  parseGoogleMapsUrl,
} from '@/lib/placeParser';
import type { ItineraryItem } from '@/types/itinerary';
import { theme } from '@/theme/tokens';

type ItemFormModalProps = {
  visible: boolean;
  tripId: string;
  dayIndex: number;
  defaultOrder: number;
  item?: ItineraryItem | null;
  onClose: () => void;
  onSaved: (item: ItineraryItem) => void;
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
  item,
  onClose,
  onSaved,
}: ItemFormModalProps) {
  const editing = Boolean(item);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [placeId, setPlaceId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<string>('Attraction');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const autoFilled = useRef<Record<'lat' | 'lng' | 'placeId' | 'title', string>>({
    lat: '',
    lng: '',
    placeId: '',
    title: '',
  });

  useEffect(() => {
    if (!visible) return;
    setTitle(item?.title ?? '');
    setLocation(item?.location ?? '');
    setLat(item?.lat != null ? String(item.lat) : '');
    setLng(item?.lng != null ? String(item.lng) : '');
    setPlaceId(item?.placeId ?? '');
    setDate(item?.date ? item.date.slice(0, 10) : '');
    setStartTime(item?.startTime ?? '');
    setEndTime(item?.endTime ?? '');
    setNotes(item?.notes ?? '');
    setCategory(item?.category ?? 'Attraction');
    setError('');
    setLoading(false);
    autoFilled.current = { lat: '', lng: '', placeId: '', title: '' };
  }, [visible, item]);

  const handleClose = () => {
    onClose();
  };

  const handleLocationChange = (value: string) => {
    setLocation(value);
    const parsed = parseGoogleMapsUrl(value);
    const autofill = (
      key: keyof typeof autoFilled.current,
      current: string,
      next: string | undefined,
      set: (value: string) => void,
      clearStale = true
    ) => {
      if (current && current !== autoFilled.current[key]) return;
      if (!next && !clearStale) return;
      autoFilled.current[key] = next ?? '';
      set(next ?? '');
    };
    const hasCoords = parsed.lat != null && parsed.lng != null;
    autofill('lat', lat, hasCoords ? String(parsed.lat) : undefined, setLat);
    autofill('lng', lng, hasCoords ? String(parsed.lng) : undefined, setLng);
    autofill('placeId', placeId, parsed.googlePlaceId, setPlaceId);
    autofill('title', title, parsed.name, setTitle, false);
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError('Title is required');
      return;
    }
    const dateValue = date.trim();
    const startValue = startTime.trim();
    const endValue = endTime.trim();
    if (dateValue && !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      setError('Date must be YYYY-MM-DD');
      return;
    }
    if (startValue && !/^\d{1,2}:\d{2}$/.test(startValue)) {
      setError('Start time must be HH:mm');
      return;
    }
    if (endValue && !/^\d{1,2}:\d{2}$/.test(endValue)) {
      setError('End time must be HH:mm');
      return;
    }
    if (endValue && !startValue) {
      setError('Add a start time before an end time');
      return;
    }
    const placeFields = buildItineraryPlaceFields({
      location,
      lat,
      lng,
      placeId,
    });
    if (placeFields.error) {
      setError(placeFields.error);
      return;
    }
    setLoading(true);
    setError('');
    const payload = {
      title: title.trim(),
      ...placeFields.fields,
      date: dateValue || undefined,
      startTime: startValue || undefined,
      endTime: endValue || undefined,
      notes: notes.trim() || undefined,
      category,
      status: item?.status ?? 'Planned',
      budget: item?.budget ?? 0,
    };
    try {
      const res = editing && item
        ? await itineraryApi.update(item.id, payload)
        : await itineraryApi.create({
            tripId,
            dayIndex,
            order: defaultOrder,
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismiss} onPress={handleClose} />
        <View style={styles.sheet}>
          <Text variant="subheading" style={styles.title}>
            {editing ? 'Edit Activity' : 'Add Activity'}
          </Text>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.form}
          >
            <TextField
              label="Title *"
              placeholder="e.g. Visit Eiffel Tower"
              value={title}
              onChangeText={setTitle}
              autoFocus
            />
            <LocationSearch
              label="Location"
              placeholder="Address, place name, or Google Maps link"
              value={location}
              onChangeText={handleLocationChange}
              onSelect={place => {
                setLat(String(place.lat));
                setLng(String(place.lng));
                setPlaceId(place.placeId);
                autoFilled.current.lat = String(place.lat);
                autoFilled.current.lng = String(place.lng);
                autoFilled.current.placeId = place.placeId;
                if (!title.trim()) { setTitle(place.name); autoFilled.current.title = place.name; }
              }}
            />
            <Text variant="caption" color={theme.colors.textMuted}>
              Paste a Google Maps place link to auto-fill coordinates when
              available.
            </Text>
            <View style={styles.row}>
              <View style={styles.half}>
                <TextField
                  label="Latitude"
                  placeholder="48.8584"
                  value={lat}
                  onChangeText={setLat}
                  keyboardType="numbers-and-punctuation"
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.half}>
                <TextField
                  label="Longitude"
                  placeholder="2.2945"
                  value={lng}
                  onChangeText={setLng}
                  keyboardType="numbers-and-punctuation"
                  autoCapitalize="none"
                />
              </View>
            </View>
            <TextField
              label="Google Place ID"
              placeholder="Optional ChIJ..."
              value={placeId}
              onChangeText={setPlaceId}
              autoCapitalize="none"
            />
            <TextField
              label="Date (YYYY-MM-DD)"
              placeholder="2025-07-01"
              value={date}
              onChangeText={setDate}
              autoCapitalize="none"
            />
            <View style={styles.row}>
              <View style={styles.half}>
                <TextField
                  label="Start (HH:mm)"
                  placeholder="09:00"
                  value={startTime}
                  onChangeText={setStartTime}
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.half}>
                <TextField
                  label="End (HH:mm)"
                  placeholder="11:00"
                  value={endTime}
                  onChangeText={setEndTime}
                  autoCapitalize="none"
                />
              </View>
            </View>
            <Text variant="label" color={theme.colors.textMuted}>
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
                      category === c
                        ? theme.colors.onAccent
                        : theme.colors.textSecondary
                    }
                  >
                    {c}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextField
              label="Notes"
              placeholder="Optional"
              value={notes}
              onChangeText={setNotes}
              multiline
              style={styles.notes}
            />
            {error ? (
              <Text variant="caption" color="#dc2626">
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
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(44, 58, 55, 0.35)',
  },
  dismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
    paddingBottom: theme.spacing['3xl'],
  },
  title: {
    marginBottom: theme.spacing.lg,
  },
  form: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.xl,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  half: {
    flex: 1,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  chip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  chipActive: {
    backgroundColor: theme.colors.sand[400],
    borderColor: theme.colors.sand[400],
  },
  notes: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
  },
});
