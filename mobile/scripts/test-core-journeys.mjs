/**
 * Core mobile journey inventory for CI (no Expo GUI).
 * Ensures auth → trips → itinerary/map/places/collab/notifications/profile
 * surfaces stay wired.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function exists(relativePath) {
  return fs.existsSync(path.join(root, relativePath));
}

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

const JOURNEYS = [
  {
    name: 'auth',
    files: [
      'src/features/auth/LoginScreen.tsx',
      'src/app/login/index.tsx',
      'src/app/login/callback.tsx',
      'src/features/auth/authStore.ts',
    ],
  },
  {
    name: 'trips',
    files: [
      'src/features/trips/DashboardScreen.tsx',
      'src/app/dashboard.tsx',
      'src/app/join/[code].tsx',
      'src/lib/api/trips.ts',
    ],
  },
  {
    name: 'itinerary',
    files: [
      'src/features/itinerary/ItineraryPanel.tsx',
      'src/features/itinerary/GoogleMapsExportModal.tsx',
      'src/app/trip/[id]/index.tsx',
      'src/lib/dayRoutePlanner.ts',
      'src/lib/googleMapsExport.ts',
    ],
  },
  {
    name: 'map',
    files: ['src/features/map/TripMapScreen.tsx', 'src/app/map/[tripId].tsx'],
  },
  {
    name: 'places',
    files: [
      'src/features/places/PlacesScreen.tsx',
      'src/app/places/index.tsx',
      'src/lib/placeParser.ts',
    ],
  },
  {
    name: 'collab',
    files: [
      'src/features/chat/ChatPanel.tsx',
      'src/lib/realtime/tripRealtime.ts',
      'src/lib/realtime/useTripRealtime.ts',
    ],
  },
  {
    name: 'notifications',
    files: [
      'src/features/notifications/NotificationBell.tsx',
      'src/features/notifications/useUserNotifications.ts',
    ],
  },
  {
    name: 'profile',
    files: ['src/features/auth/ProfileScreen.tsx', 'src/app/profile.tsx'],
  },
  {
    name: 'offline',
    files: ['src/lib/cache/activeTripCache.ts'],
  },
];

for (const journey of JOURNEYS) {
  const missing = journey.files.filter((file) => !exists(file));
  assert.deepEqual(
    missing,
    [],
    `${journey.name} journey missing: ${missing.join(', ')}`
  );
}

const { buildInviteUrl, extractInviteCode } = await import(
  pathToFileURL(path.join(root, 'src/features/trips/inviteLink.ts')).href
);
assert.equal(buildInviteUrl('ABC123'), 'wandersync://join/ABC123');
assert.equal(extractInviteCode(buildInviteUrl('ABC123')), 'ABC123');
assert.equal(extractInviteCode(buildInviteUrl('a-b_c9')), 'a-b_c9');
assert.equal(buildInviteUrl('A B/1'), 'wandersync://join/A%20B%2F1');

console.log(`mobile core journey inventory passed (${JOURNEYS.length} journeys)`);
