/**
 * Android Google Maps requires `com.google.android.geo.API_KEY` in the
 * application manifest. Mounting `MapView` without it throws
 * IllegalStateException and kills the process.
 *
 * Expo inlines only *static* `process.env.EXPO_PUBLIC_*` reads at bundle time.
 * Dynamic `env[name]` access stays empty in release JS — always read the
 * literal property for the production path; tests may pass an override map.
 */

export const ANDROID_MAPS_API_KEY_ENV = 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY';

export function readAndroidGoogleMapsApiKey(
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>
): string {
  const raw =
    env != null
      ? env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
      : process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

/** True when a non-empty Maps API key is configured for native Android maps. */
export function hasAndroidGoogleMapsApiKey(
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>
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
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>
): boolean {
  if (platformOS !== 'android') return true;
  return hasAndroidGoogleMapsApiKey(env);
}
