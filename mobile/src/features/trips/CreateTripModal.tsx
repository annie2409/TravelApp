import { useEffect, useState } from 'react';
import {
  Modal,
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
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { addDaysToYmd, isValidYmd } from '@/lib/datetime/wallClock';
import { resolveMobilePlaceInput } from '@/lib/locationSearch';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type CreateTripModalProps = {
  visible: boolean;
  trip?: Trip | null;
  onClose: () => void;
  onCreate?: (trip: Trip) => void;
  onUpdated?: (trip: Trip) => void;
};

export function CreateTripModal({
  visible,
  trip,
  onClose,
  onCreate,
  onUpdated,
}: CreateTripModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const editing = Boolean(trip);

  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setName(trip?.name ?? '');
    setDestination(trip?.destination ?? '');
    setDescription(trip?.description ?? '');
    setStartDate(trip?.startDate ? trip.startDate.slice(0, 10) : '');
    setEndDate(trip?.endDate ? trip.endDate.slice(0, 10) : '');
    setError('');
    setLoading(false);
  }, [trip, visible]);

  const dateError =
    startDate && endDate && (editing ? endDate < startDate : endDate <= startDate)
      ? 'End date must be on or after the start date.'
      : '';

  const startMax =
    !editing && endDate && isValidYmd(endDate) ? addDaysToYmd(endDate, -1) : undefined;
  const endMin =
    startDate && isValidYmd(startDate) ? addDaysToYmd(startDate, editing ? 0 : 1) : undefined;

  const reset = () => {
    setName('');
    setDestination('');
    setDescription('');
    setStartDate('');
    setEndDate('');
    setError('');
    setLoading(false);
  };

  const handleClose = () => {
    if (!editing) reset();
    onClose();
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      setError('Trip name is required');
      return;
    }
    if (dateError) {
      setError(dateError);
      return;
    }
    setError('');
    setLoading(true);
    try {
      let nextDestination = destination.trim();
      if (nextDestination && isGoogleMapsUrlInput(nextDestination)) {
        const resolved = await resolveMobilePlaceInput(nextDestination).catch(
          () => null
        );
        if (resolved) {
          nextDestination = resolved.address || resolved.name;
        }
      }
      if (editing && trip) {
        const res = await tripsApi.update(trip.id, {
          name: name.trim(),
          destination: nextDestination || null,
          description: description.trim() || null,
          startDate: startDate || null,
          endDate: endDate || null,
        });
        setLoading(false);
        onUpdated?.({ ...trip, ...res.data });
        onClose();
      } else {
        const res = await tripsApi.create({
          name: name.trim(),
          destination: nextDestination || undefined,
          description: description.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });
        reset();
        onCreate?.(res.data);
      }
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          editing ? 'Failed to update trip' : 'Failed to create trip'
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
      <KeyboardAwareModalSheet onBackdropPress={handleClose} maxHeightRatio={0.88}>
        <Text variant="subheading" style={styles.title}>
          {editing ? 'Edit Trip' : 'New Trip'}
        </Text>
        <KeyboardAwareScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.form}
        >
          <TextField
            label="Trip Name *"
            placeholder="e.g. Paris Summer 2025"
            value={name}
            onChangeText={setName}
          />
          <LocationSearch
            label="Destination"
            placeholder="e.g. Paris, France"
            value={destination}
            onChangeText={setDestination}
          />
          {editing && <Text variant="caption" color={colors.textSecondary}>Changing the start date moves the itinerary, keeping activities on the same trip day. Shortening cannot leave activities outside the new dates.</Text>}
          <DateTimeField
            mode="date"
            label="Start Date"
            placeholder="Select start date"
            value={startDate}
            maximumDate={startMax}
            onChange={(value) => {
              if (editing && isValidYmd(value) && isValidYmd(startDate) && isValidYmd(endDate) && startDate <= endDate) {
                const days = Math.round((Date.parse(endDate + 'T00:00:00Z') - Date.parse(startDate + 'T00:00:00Z')) / 86400000);
                setEndDate(addDaysToYmd(value, days));
              }
              setStartDate(value);
            }}
            accessibilityLabel="Start Date"
          />
          <DateTimeField
            mode="date"
            label="End Date"
            placeholder="Select end date"
            value={endDate}
            minimumDate={endMin}
            defaultDate={endMin}
            onChange={setEndDate}
            accessibilityLabel="End Date"
          />
          <TextField
            label="Description"
            placeholder="Optional notes"
            value={description}
            onChangeText={setDescription}
            multiline
            style={styles.notes}
          />
          {error || dateError ? (
            <Text variant="caption" color={colors.status.danger.fg}>
              {error || dateError}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="ghost" onPress={handleClose} />
            <Button
              label={editing ? 'Save Changes' : 'Create'}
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
  notes: {
    minHeight: 80,
    textAlignVertical: 'top' as const,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
});
