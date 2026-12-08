#!/usr/bin/env node
/**
 * Sync `com.google.android.geo.API_KEY` in the local (gitignored) Android
 * manifest from EXPO_PUBLIC_GOOGLE_MAPS_API_KEY. Used by the release APK
 * script so MapView does not crash when a key is configured — and so a
 * stale key is removed when the env var is empty.
 *
 * Does not print secret values.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { syncManifest } from './ensure-android-maps-api-key-core.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const manifestPath = path.join(
  root,
  'mobile/android/app/src/main/AndroidManifest.xml'
);

function main() {
  const apiKey = String(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '').trim();
  if (!fs.existsSync(manifestPath)) {
    console.log(
      'ensure-android-maps-api-key: no local android/ manifest (run expo prebuild first); skip'
    );
    return;
  }
  const before = fs.readFileSync(manifestPath, 'utf8');
  const { xml, action } = syncManifest(before, apiKey);
  if (xml !== before) {
    fs.writeFileSync(manifestPath, xml);
  }
  console.log(
    `ensure-android-maps-api-key: ${action} (key ${apiKey ? 'present' : 'empty'})`
  );
}

main();
