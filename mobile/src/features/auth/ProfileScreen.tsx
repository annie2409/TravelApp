import { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';

import { KeyboardAwareScrollView } from '@/components/keyboard';
import { Screen } from '@/components/Screen';
import { AppearanceSelector } from '@/components/ui/AppearanceSelector';
import { Button } from '@/components/ui/Button';
import { ReminderPicker } from '@/features/reminders/ReminderPicker';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/authStore';
import { normalizeProfileForm } from '@/features/auth/profileForm';
import { profileApi } from '@/lib/api/profile';
import { getApiErrorMessage } from '@/lib/api/result';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function ProfileScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [signingOut, setSigningOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    avatar: user?.avatar ?? '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name,
      email: user.email,
      avatar: user.avatar ?? '',
    });
  }, [user]);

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
    if (!user) return;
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
            {form.avatar ? (
              <Image
                source={{ uri: form.avatar }}
                style={styles.avatarImage}
                accessibilityIgnoresInvertColors
              />
            ) : (
              <View
                style={styles.avatarFallback}
                accessibilityRole="image"
                accessibilityLabel={`Avatar for ${form.name || 'user'}`}
              >
                <Text variant="subheading" color={colors.onAccent}>
                  {initials(form.name || user.name)}
                </Text>
              </View>
            )}
            <View style={styles.identityText}>
              <Text variant="title">{form.name || user.name}</Text>
              <Text variant="caption" color={colors.textMuted}>
                Signed in
              </Text>
            </View>
          </View>

          <View style={styles.fields}>
            <TextField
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
            <TextField
              label="Avatar URL"
              placeholder="https://images.unsplash.com/..."
              value={form.avatar}
              onChangeText={(avatar) => {
                setForm((current) => ({ ...current, avatar }));
                setError('');
                setSuccess('');
              }}
              autoCapitalize="none"
              keyboardType="url"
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
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentSoft,
  },
  avatarFallback: {
    width: 64,
    height: 64,
    borderRadius: theme.radii.full,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.accentPrimary,
  },
  fields: {
    gap: theme.spacing.lg,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    paddingTop: theme.spacing.xl,
  },
});
