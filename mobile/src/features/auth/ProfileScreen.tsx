import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { KeyboardAwareScrollView } from '@/components/keyboard';
import { Screen } from '@/components/Screen';
import { AppearanceSelector } from '@/components/ui/AppearanceSelector';
import { Avatar } from '@/components/ui/Avatar';
import { pickProfilePhoto } from '@/features/auth/pickProfilePhoto';
import { Button } from '@/components/ui/Button';
import { ReminderPicker } from '@/features/reminders/ReminderPicker';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/authStore';
import { normalizeProfileForm, type ProfileFormValues } from '@/features/auth/profileForm';
import { profileApi } from '@/lib/api/profile';
import { getApiErrorMessage } from '@/lib/api/result';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export function ProfileScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [signingOut, setSigningOut] = useState(false);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileFormValues>({
    name: user?.name ?? '',
    email: user?.email ?? '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name,
      email: user.email,
      photo: undefined,
    });
  }, [user]);

  const busy = saving || signingOut || picking;

  function changePhoto(photo: string | null | undefined) {
    setForm(current => ({ ...current, photo }));
    setError('');
    setSuccess('');
  }

  async function choosePhoto() {
    setPicking(true);
    try {
      const jpeg = await pickProfilePhoto();
      if (jpeg) changePhoto(jpeg);
    } catch {
      setError('Could not open that photo. Check photo access or choose another image.');
      setSuccess('');
    } finally {
      setPicking(false);
    }
  }

  const onSignOut = () => {
    Alert.alert('Sign out?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setSigningOut(true);
            try {
              await clearAuth();
            } catch {
              Alert.alert(
                'Could not sign out',
                'Please try again in a moment.'
              );
              setSigningOut(false);
            }
          })();
        },
      },
    ]);
  };

  const onSave = async () => {
    if (!user || busy) return;
    const normalized = normalizeProfileForm(form);
    if (normalized.error || !normalized.data) {
      setError(normalized.error ?? 'Check your profile details');
      setSuccess('');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await profileApi.update(normalized.data);
      setUser(res.data);
      setSuccess(
        normalized.data.email !== user.email.toLowerCase()
          ? 'Profile saved. Check your email to confirm the new address.'
          : 'Profile saved.'
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return null;
  }

  const preview = form.photo === undefined ? user.avatar
    : form.photo && `data:image/jpeg;base64,${form.photo}`;

  return (
    <Screen inset={false}>
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to trips"
          onPress={() => router.replace('/dashboard')}
          style={styles.backButton}
        >
          <Text variant="body" color={colors.accentText}>
            ← Trips
          </Text>
        </Pressable>
        <Text variant="subheading" style={styles.title}>Profile & Settings</Text>
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.card}>
          <View style={styles.identity}>
            <Avatar name={form.name || user.name} avatar={preview} size={80} />
            <View style={styles.identityText}>
              <Text variant="title" numberOfLines={2}>{form.name || user.name}</Text>
              <Text variant="caption" color={colors.textMuted}>
                {form.photo === null ? 'Photo will be removed when you save.' : 'Signed in'}
              </Text>
            </View>
          </View>
          <View style={styles.photoActions}>
            <Button
              label={preview ? 'Change photo' : 'Choose photo'}
              variant="soft"
              disabled={busy}
              loading={picking}
              onPress={choosePhoto}
            />
            {form.photo !== undefined ? (
              <Button label="Undo" accessibilityLabel="Undo photo change" variant="ghost"
                disabled={busy} onPress={() => changePhoto(undefined)} />
            ) : user.avatar ? (
              <Button label="Remove photo" variant="ghost" disabled={busy} onPress={() => changePhoto(null)} />
            ) : null}
          </View>

          <View style={styles.fields}>
            <TextField
              editable={!busy}
              label="Name *"
              value={form.name}
              onChangeText={(name) => {
                setForm((current) => ({ ...current, name }));
                setError('');
                setSuccess('');
              }}
              autoCapitalize="words"
            />
            <TextField
              editable={!busy}
              label="Email *"
              value={form.email}
              onChangeText={(email) => {
                setForm((current) => ({ ...current, email }));
                setError('');
                setSuccess('');
              }}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            {error ? (
              <Text variant="caption" color={colors.status.danger.fg}>
                {error}
              </Text>
            ) : null}
            {success ? (
              <Text variant="caption" color={colors.status.success.fg}>
                {success}
              </Text>
            ) : null}
            <Button
              label="Save changes"
              disabled={busy}
              loading={saving}
              onPress={() => {
                void onSave();
              }}
              accessibilityLabel="Save profile changes"
            />
          </View>
        </Card>

        <Card style={styles.appearanceCard}>
          <ReminderPicker />
        </Card>

        <Card style={styles.appearanceCard}>
          <View style={styles.appearanceHeader}>
            <Text variant="subheading">Appearance</Text>
            <Text variant="caption" color={colors.textMuted}>
              Choose System, Light, or Dark across WanderSync.
            </Text>
          </View>
          <AppearanceSelector />
        </Card>

        <Button
          label="Sign out"
          variant="danger"
          disabled={busy}
          loading={signingOut}
          onPress={onSignOut}
          accessibilityLabel="Sign out of WanderSync"
        />
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  nav: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.background,
  },
  backButton: {
    minHeight: 44,
    justifyContent: 'center' as const,
  },
  title: {
    flex: 1,
  },
  body: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
    gap: theme.spacing.lg,
  },
  card: {
    padding: theme.spacing.lg,
    gap: theme.spacing.xl,
  },
  appearanceCard: {
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  appearanceHeader: {
    gap: theme.spacing.xs,
  },
  identity: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.lg,
  },
  identityText: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  photoActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
  },
  fields: {
    gap: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    paddingTop: theme.spacing.xl,
  },
});
