/**
 * Auth callback URL selection for Google OAuth + magic links.
 *
 * Four runtimes matter:
 * 1. Native Android (`expo run:android` / store) → `wandersync://login/callback`
 * 2. Native iOS (`expo run:ios` / store) → `wandersync://login/callback`
 * 3. Expo Go Android → `exp://…/--/login/callback`
 * 4. Expo Go iOS → `exp://…/--/login/callback`
 *
 * Expo Go on some devices (Pixel, SDK 58) has reported `executionEnvironment:
 * "bare"` and `appOwnership: null`. Detect Expo Go with signals that stay true
 * in that state (`expoGoConfig`, `storeClient`, `appOwnership === "expo"`, or an
 * `exp(s)://` linking/experience URI). Never treat `expoVersion` or bare+hostUri
 * alone as Expo Go — those can appear in native `expo run:*` builds.
 */

export const nativeAuthRedirectUrl = 'wandersync://login/callback';

/** Android / iOS Expo Go application ids (not present in expo run:* / store). */
export const EXPO_GO_APPLICATION_IDS = [
  'host.exp.exponent',
  'host.exp.Exponent',
] as const;

export type AuthRedirectEnv = {
  appOwnership?: string | null;
  executionEnvironment?: string | null;
  /** Present in Expo Go even when ownership/environment misreport as bare. */
  expoGoConfig?: unknown;
  linkingUri?: string | null;
  experienceUrl?: string | null;
  hostUri?: string | null;
  /**
   * Native application id (`expo-application`). Expo Go is
   * `host.exp.exponent` / `host.exp.Exponent`. Prefer this when Constants
   * misreport `executionEnvironment: "bare"`.
   */
  applicationId?: string | null;
};

function startsWithExp(uri: string): boolean {
  return uri.startsWith('exp://') || uri.startsWith('exps://');
}

/**
 * True only when we are confident the process is Expo Go.
 * Native / bare `expo run:*` builds must return false.
 *
 * When `applicationId` is present it is authoritative: Metro-connected
 * `expo run:*` builds still expose `expoGoConfig`, which must not force the
 * Expo Go `exp://` path for `com.wandersync.mobile`.
 */
export function isExpoGoRuntime(env: AuthRedirectEnv): boolean {
  if (env.applicationId) {
    return (EXPO_GO_APPLICATION_IDS as readonly string[]).includes(
      env.applicationId
    );
  }

  if (env.executionEnvironment === 'storeClient') return true;
  if (env.appOwnership === 'expo') return true;
  if (env.expoGoConfig != null) return true;

  const linkingUri = env.linkingUri ?? '';
  const experienceUrl = env.experienceUrl ?? '';
  if (startsWithExp(linkingUri) || startsWithExp(experienceUrl)) return true;

  return false;
}

function expoGoCallbackUrl(env: AuthRedirectEnv): string {
  const linkingUri = env.linkingUri ?? '';
  const experienceUrl = env.experienceUrl ?? '';
  const fromLinking = linkingUri.match(/^(exp[s]?):\/\/([^/?#]+)/);
  const fromExperience = experienceUrl.match(/^(exp[s]?):\/\/([^/?#]+)/);
  const scheme = fromLinking?.[1] ?? fromExperience?.[1] ?? 'exp';
  const host =
    fromLinking?.[2] ??
    fromExperience?.[2] ??
    (env.hostUri ? String(env.hostUri) : null) ??
    '127.0.0.1:8081';

  return `${scheme}://${String(host).replace(/^\/+|\/+$/g, '')}/--/login/callback`;
}

/**
 * Resolve the redirect URL for the given runtime snapshot.
 * Native builds always get `wandersync://login/callback` (never `exp://`).
 */
export function resolveAuthRedirectUrl(env: AuthRedirectEnv): string {
  if (isExpoGoRuntime(env)) {
    return expoGoCallbackUrl(env);
  }
  return nativeAuthRedirectUrl;
}
