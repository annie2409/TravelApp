import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { parseTripLinkInput } from '@/features/trips/pendingInvite';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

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
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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
    const parsed = parseTripLinkInput(input);
    if (!parsed) {
      setError('Please paste an invite or share link');
      return;
    }
    if (parsed.kind === 'share') {
      setInput('');
      onClose();
      router.push(`/share/${encodeURIComponent(parsed.token)}`);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await tripsApi.join(parsed.code);
      setInput('');
      onJoined(res.data.tripId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid or expired invite link'));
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
            Open or Join a Trip
          </Text>
          <Text
            variant="caption"
            color={colors.textMuted}
            style={styles.hint}
          >
            Paste a collaborator invite link to join with edit access, or a shared trip link to
            view and request access.
          </Text>
          <TextField
            label="Invite or Share Link"
            placeholder="Paste trip invite or share link"
            value={input}
            onChangeText={(v) => {
              setInput(v);
              setError('');
            }}
            autoCapitalize="none"
            autoFocus
          />
          {error ? (
            <Text variant="caption" color={colors.status.danger.fg} style={styles.error}>
              {error}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="ghost" onPress={handleClose} />
            <Button
              label="Continue"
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
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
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
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
});
