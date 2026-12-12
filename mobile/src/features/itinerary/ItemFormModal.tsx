import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { getApiErrorMessage } from '@/lib/api/result';
import { itineraryApi } from '@/lib/api/itinerary';
import {
  resolveMobilePlaceInput,
  type LocationResult,
} from '@/lib/locationSearch';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ItemFormModalProps = {
  visible: boolean;
  tripId: string;
  dayIndex: number;
  defaultOrder: number;
  item?: ItineraryItem | null;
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
  item,
  onClose,
  onSaved,
}: ItemFormModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const editing = Boolean(item);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [hiddenMeta, setHiddenMeta] = useState<HiddenPlaceMeta>({
    lat: null,
    lng: null,
    placeId: '',
  });
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<string>('Attraction');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setTitle(item?.title ?? '');
    setLocation(item?.location ?? '');
    setHiddenMeta({
      lat: item?.lat ?? null,
      lng: item?.lng ?? null,
      placeId: item?.placeId ?? '',
    });
    setDate(item?.date ? item.date.slice(0, 10) : '');
    setStartTime(item?.startTime ?? '');
    setEndTime(item?.endTime ?? '');
    setNotes(item?.notes ?? '');
    setCategory(item?.category ?? 'Attraction');
    setError('');
    setLoading(false);
  }, [visible, item]);

  const handleClose = () => {
    onClose();
  };

  const handleLocationChange = (value: string) => {
    setLocation(value);
    setHiddenMeta({ lat: null, lng: null, placeId: '' });
  };

  const handlePlaceSelect = (place: LocationResult) => {
    setLocation(place.address || place.name);
    setHiddenMeta({
      lat: Number.isFinite(place.lat) ? place.lat : null,
      lng: Number.isFinite(place.lng) ? place.lng : null,
      placeId: place.placeId || '',
    });
    setTitle((prev) => (prev.trim() ? prev : place.name));
  };

  const handleSubmit = async () => {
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

    setLoading(true);
    setError('');

    let finalTitle = title.trim();
    let finalLocation = location.trim();
    let finalLat = hiddenMeta.lat;
    let finalLng = hiddenMeta.lng;
    let finalPlaceId = hiddenMeta.placeId;

    if (
      finalLocation &&
      (finalLat == null ||
        finalLng == null ||
        isGoogleMapsUrlInput(finalLocation))
    ) {
      const resolved = await resolveMobilePlaceInput(finalLocation).catch(
        () => null
      );
      if (resolved) {
        if (!finalTitle && resolved.name) {
          finalTitle = resolved.name;
        }
        if (isGoogleMapsUrlInput(finalLocation)) {
          finalLocation = resolved.address || resolved.name;
        }
        if (resolved.lat != null && resolved.lng != null) {
          finalLat = resolved.lat;
          finalLng = resolved.lng;
        }
        if (!finalPlaceId && resolved.placeId) {
          finalPlaceId = resolved.placeId;
        }
      }
    }

    if (!finalTitle) {
      setError('Title is required');
      setLoading(false);
      return;
    }

    const payload = {
      title: finalTitle,
      location: editing ? finalLocation || null : finalLocation || undefined,
      lat: editing ? finalLat : finalLat ?? undefined,
      lng: editing ? finalLng : finalLng ?? undefined,
      placeId: editing ? finalPlaceId || null : finalPlaceId || undefined,
      date: dateValue || undefined,
      startTime: startValue || undefined,
      endTime: endValue || undefined,
      notes: notes.trim() || undefined,
      category,
      status: item?.status ?? 'Planned',
      budget: item?.budget ?? 0,
    };

    try {
      const res =
        editing && item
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
              placeholder="Search for a place or paste a Google Maps link"
              value={location}
              onChangeText={handleLocationChange}
              onSelect={handlePlaceSelect}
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
            <TextField
              label="Notes"
              placeholder="Optional"
              value={notes}
              onChangeText={setNotes}
              multiline
              style={styles.notes}
            />
            {error ? (
              <Text variant="caption" color={colors.status.danger.fg}>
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
    maxHeight: '90%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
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
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  half: {
    flex: 1,
  },
  categories: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  chip: {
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
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
  },
});
