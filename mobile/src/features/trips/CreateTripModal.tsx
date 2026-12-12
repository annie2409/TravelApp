import { useState } from 'react';
import {
  Modal,
  Pressable,
  View,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';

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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={styles.dismiss} onPress={handleClose} />
        <View style={styles.sheet}>
          <Text variant="subheading" style={styles.title}>
            New Trip
          </Text>
          <ScrollView
            keyboardShouldPersistTaps="handled"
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
    maxHeight: '88%' as const,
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
