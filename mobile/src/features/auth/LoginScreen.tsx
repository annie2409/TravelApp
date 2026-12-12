import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

import { BrandMark } from '@/components/brand/BrandMark';
import { Screen } from '@/components/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/authStore';
import { theme } from '@/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

export function LoginScreen() {
  const configured = useAuthStore((s) => s.configured);
  const sendMagicLink = useAuthStore((s) => s.sendMagicLink);
  const beginGoogleSignIn = useAuthStore((s) => s.beginGoogleSignIn);
  const finishAuthUrl = useAuthStore((s) => s.finishAuthUrl);

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const onMagicLink = useCallback(async () => {
    if (!email.trim()) return;
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await sendMagicLink(email);
      setInfo('Check your inbox for a secure magic sign-in link.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send magic link');
    } finally {
      setLoading(false);
    }
  }, [email, sendMagicLink]);

  const onGoogle = useCallback(async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const { url: authUrl, redirectTo } = await beginGoogleSignIn();
      const result = await WebBrowser.openAuthSessionAsync(
        authUrl,
        redirectTo
      );
      if (__DEV__) {
        console.log(
          '[auth] openAuthSessionAsync result=',
          result.type,
          'urlHost=',
          result.type === 'success' && 'url' in result && result.url
            ? result.url.split('?')[0]?.split('#')[0]
            : null
        );
      }
      if (result.type === 'success' && result.url) {
        await finishAuthUrl(result.url);
      } else if (result.type === 'cancel' || result.type === 'dismiss') {
        setInfo('Google sign-in was cancelled.');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google sign-in failed'
      );
    } finally {
      setLoading(false);
    }
  }, [beginGoogleSignIn, finishAuthUrl]);

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <BrandMark size="lg" />
        <Text variant="muted" color={theme.colors.textSecondary}>
          Plan trips. Together.
        </Text>
      </View>

      <Card style={styles.card}>
        <Text variant="subheading" style={styles.heading}>
          Welcome to WanderSync
        </Text>
        <Text variant="caption" color={theme.colors.textMuted} style={styles.subheadingCopy}>
          Sign in or create a passwordless account below
        </Text>

        {!configured ? (
          <View style={styles.bannerError}>
            <Text variant="caption" color={theme.colors.status.danger.fg}>
              Supabase is not configured. Copy `mobile/.env.example` to
              `.env` and set the public URL + publishable key.
            </Text>
          </View>
        ) : null}

        <Button
          label="Continue with Google"
          onPress={onGoogle}
          loading={loading}
          disabled={!configured || loading}
          style={styles.google}
          accessibilityHint="Uses the same Supabase Google sign-in as the website"
        />

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text variant="eyebrow" color={theme.colors.textMuted}>
            Or
          </Text>
          <View style={styles.dividerLine} />
        </View>

        <TextField
          label="Email Address"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          editable={configured && !loading}
        />

        {error ? (
          <View style={styles.bannerError}>
            <Text variant="caption" color={theme.colors.status.danger.fg}>
              {error}
            </Text>
          </View>
        ) : null}

        {info ? (
          <View style={styles.bannerInfo}>
            <Text variant="caption" color={theme.colors.status.success.fg}>
              {info}
            </Text>
          </View>
        ) : null}

        <Button
          label={loading ? 'Sending link...' : 'Continue with Email'}
          onPress={onMagicLink}
          loading={loading}
          disabled={!configured || loading || !email.trim()}
          style={styles.submit}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing['3xl'],
    marginBottom: theme.spacing['2xl'],
  },
  card: {
    gap: theme.spacing.md,
  },
  heading: {
    textAlign: 'center',
  },
  subheadingCopy: {
    textAlign: 'center',
  },
  google: {
    marginTop: theme.spacing.sm,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.xs,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.colors.borderSubtle,
  },
  submit: {
    marginTop: theme.spacing.sm,
  },
  bannerError: {
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    backgroundColor: theme.colors.status.danger.bg,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  bannerInfo: {
    borderWidth: 1,
    borderColor: theme.colors.status.success.border,
    backgroundColor: theme.colors.status.success.bg,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
});
