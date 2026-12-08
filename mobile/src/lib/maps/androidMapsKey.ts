/**
 * Android Google Maps requires `com.google.android.geo.API_KEY` in the
 * application manifest. Mounting `MapView` without it throws
 * IllegalStateException and kills the process.
 *
 * We treat the public Expo env (inlined at bundle time) as the signal that
 * the release/prebuild step also injected the manifest meta-data.
 */

export const ANDROID_MAPS_API_KEY_ENV = 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY';

export function readAndroidGoogleMapsApiKey(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string {
  const raw = env[ANDROID_MAPS_API_KEY_ENV];
  return typeof raw === 'string' ? raw.trim() : '';
}

/** True when a non-empty Maps API key is configured for native Android maps. */
export function hasAndroidGoogleMapsApiKey(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  return readAndroidGoogleMapsApiKey(env).length > 0;
}

/**
 * Whether it is safe to mount a native MapView on this platform.
 * iOS / web: always (web uses a JS fallback in MapCanvas).
 * Android: only when the Maps API key is present.
 */
export function canMountNativeMapView(
  platformOS: string,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  if (platformOS !== 'android') return true;
  return hasAndroidGoogleMapsApiKey(env);
}
