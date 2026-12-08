/**
 * Unit tests for Android Maps API key guard helpers.
 * Prevents mounting MapView without a key (process-killing IllegalStateException).
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const modPath = new URL('../src/lib/maps/androidMapsKey.ts', import.meta.url);
const {
  ANDROID_MAPS_API_KEY_ENV,
  canMountNativeMapView,
  hasAndroidGoogleMapsApiKey,
  readAndroidGoogleMapsApiKey,
} = await import(pathToFileURL(modPath.pathname).href);

assert.equal(ANDROID_MAPS_API_KEY_ENV, 'EXPO_PUBLIC_GOOGLE_MAPS_API_KEY');

assert.equal(readAndroidGoogleMapsApiKey({}), '');
assert.equal(readAndroidGoogleMapsApiKey({ EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: '' }), '');
assert.equal(
  readAndroidGoogleMapsApiKey({ EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: '  ' }),
  ''
);
assert.equal(
  readAndroidGoogleMapsApiKey({ EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: ' AIzaTest ' }),
  'AIzaTest'
);

assert.equal(hasAndroidGoogleMapsApiKey({}), false);
assert.equal(
  hasAndroidGoogleMapsApiKey({ EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: 'AIzaTest' }),
  true
);

assert.equal(canMountNativeMapView('ios', {}), true);
assert.equal(canMountNativeMapView('web', {}), true);
assert.equal(canMountNativeMapView('android', {}), false);
assert.equal(
  canMountNativeMapView('android', { EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: 'AIzaTest' }),
  true
);

console.log('test-android-maps-key-guard: ok');
