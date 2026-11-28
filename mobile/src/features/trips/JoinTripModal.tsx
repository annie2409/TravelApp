import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { extractInviteCode } from '@/features/trips/pendingInvite';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { theme } from '@/theme/tokens';

type JoinTripModalProps = {
  visible: boolean;
  onClose: () => void;
  onJoined: (tripId: string) => void;
};

export function JoinTripModal({
  visible,
  onClose,
  onJoined,
}: JoinTripModalProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleClose = () => {
    setInput('');
    setError('');
    setLoading(false);
    onClose();
  };

  const handleSubmit = async () => {
    const code = extractInviteCode(input);
    if (!code) {
      setError('Please enter an invite code or link');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await tripsApi.join(code);
      setInput('');
      onJoined(res.data.tripId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid invite code'));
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
            Join a Trip
          </Text>
          <Text
            variant="caption"
            color={theme.colors.textMuted}
            style={styles.hint}
          >
            Paste an invite link or code from someone in the trip.
          </Text>
          <TextField
            label="Invite Link or Code"
            placeholder="wandersync://join/… or code"
            value={input}
            onChangeText={(v) => {
              setInput(v);
              setError('');
            }}
            autoCapitalize="none"
            autoFocus
          />
          {error ? (
            <Text variant="caption" color="#dc2626" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="ghost" onPress={handleClose} />
            <Button
              label="Join Trip"
              loading={loading}
              onPress={() => {
                void handleSubmit();
              }}
            />
          </View>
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
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  title: {
    marginBottom: theme.spacing.xs,
  },
  hint: {
    marginBottom: theme.spacing.sm,
  },
  error: {
    marginTop: theme.spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
});
