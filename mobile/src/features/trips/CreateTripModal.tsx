import { useState } from 'react';
import {
  Modal,
  View,
} from 'react-native';

import {
  KeyboardAwareModalSheet,
  KeyboardAwareScrollView,
} from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { tripsApi } from '@/lib/api/trips';
import { getApiErrorMessage } from '@/lib/api/result';
import { resolveMobilePlaceInput } from '@/lib/locationSearch';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import type { Trip } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type CreateTripModalProps = {
  visible: boolean;
  onClose: () => void;
  onCreate: (trip: Trip) => void;
};

export function CreateTripModal({
  visible,
  onClose,
  onCreate,
}: CreateTripModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const dateError =
    startDate && endDate && endDate <= startDate
      ? 'End date must be after start date.'
      : '';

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
    reset();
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
      const res = await tripsApi.create({
        name: name.trim(),
        destination: nextDestination || undefined,
        description: description.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      reset();
      onCreate(res.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create trip'));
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
          New Trip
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
            autoFocus
          />
          <LocationSearch
            label="Destination"
            placeholder="e.g. Paris, France"
            value={destination}
            onChangeText={setDestination}
          />
          <TextField
            label="Start Date (YYYY-MM-DD)"
            placeholder="2025-07-01"
            value={startDate}
            onChangeText={setStartDate}
            autoCapitalize="none"
          />
          <TextField
            label="End Date (YYYY-MM-DD)"
            placeholder="2025-07-10"
            value={endDate}
            onChangeText={setEndDate}
            autoCapitalize="none"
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
              label="Create"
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
