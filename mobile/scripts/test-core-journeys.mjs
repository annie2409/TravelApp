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
      'src/app/share/[token].tsx',
      'src/features/trips/ShareTripModal.tsx',
      'src/features/trips/CollaboratorInviteModal.tsx',
      'src/features/trips/SharedTripScreen.tsx',
      'src/features/trips/useCopyItinerary.ts',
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

const { commentToggleLabel } = await import(
  pathToFileURL(path.join(root, 'src/features/comments/commentToggleLabel.ts')).href
);
assert.equal(commentToggleLabel(false), 'Comments');
assert.equal(commentToggleLabel(false, 0), 'No comments');
assert.equal(commentToggleLabel(false, 1), '1 comment');
assert.equal(commentToggleLabel(false, 124), '124 comments');
assert.equal(commentToggleLabel(true, 2), 'Hide comments (2)');

const {
  buildInviteUrl,
  buildShareUrl,
  buildWebInviteUrl,
  buildWebShareUrl,
  decodeFallbackShareToken,
  encodeFallbackShareToken,
  extractInviteCode,
  extractShareToken,
  parseTripLinkInput,
} = await import(
  pathToFileURL(path.join(root, 'src/features/trips/inviteLink.ts')).href
);
assert.equal(buildInviteUrl('ABC123'), 'wandersync://join/ABC123');
assert.equal(extractInviteCode(buildInviteUrl('ABC123')), 'ABC123');
assert.equal(extractInviteCode(buildInviteUrl('a-b_c9')), 'a-b_c9');
assert.equal(buildInviteUrl('A B/1'), 'wandersync://join/A%20B%2F1');

assert.equal(buildShareUrl('SHARE999'), 'wandersync://share/SHARE999');
assert.equal(
  buildWebShareUrl('SHARE999', 'https://wandersync.example'),
  'https://wandersync.example/share/SHARE999'
);
assert.equal(
  buildWebInviteUrl('INV999', 'https://wandersync.example'),
  'https://wandersync.example/join/INV999'
);
assert.equal(
  extractShareToken('https://wandersync.example/share/SHARE999?requestJoin=1'),
  'SHARE999'
);
assert.deepEqual(
  parseTripLinkInput('https://wandersync.example/share/SHARE999'),
  { kind: 'share', token: 'SHARE999' }
);
assert.deepEqual(
  parseTripLinkInput('https://wandersync.example/join/INV999'),
  { kind: 'invite', code: 'INV999' }
);

const snapToken = encodeFallbackShareToken(
  {
    id: 'trip-1',
    name: 'Kyoto Trip',
    destination: 'Kyoto, Japan',
    startDate: '2026-11-10',
    endDate: '2026-11-12',
    inviteCode: 'SECRET-CODE-DO-NOT-LEAK',
    ownerId: 'u1',
    createdAt: '',
    updatedAt: '',
    owner: { id: 'u1', email: 'secret@example.test', name: 'Alice' },
    members: [],
  },
  [
    {
      id: 'item-1',
      tripId: 'trip-1',
      createdById: 'u1',
      title: 'Kiyomizu-dera',
      location: 'Higashiyama',
      order: 0,
      dayIndex: 0,
      createdAt: '',
      updatedAt: '',
      createdBy: { id: 'u1', email: 'secret@example.test', name: 'Alice' },
    },
  ]
);
const snapDecoded = decodeFallbackShareToken(snapToken);
assert.ok(snapDecoded);
assert.equal(snapDecoded.name, 'Kyoto Trip');
assert.equal(snapDecoded.itineraryItems.length, 1);
assert.equal(JSON.stringify(snapDecoded).includes('SECRET-CODE-DO-NOT-LEAK'), false);
assert.equal(JSON.stringify(snapDecoded).includes('secret@example.test'), false);

// Ensure raw inviteCode text is never rendered in TripWorkspaceScreen
const workspaceSrc = read('src/features/trips/TripWorkspaceScreen.tsx');
assert.equal(
  workspaceSrc.includes('Invite · {trip.inviteCode}'),
  false,
  'TripWorkspaceScreen must never render raw inviteCode in the UI'
);

// Both entry points must use the confirmation flow and leave snapshots read-only.
const previewSrc = read('src/features/trips/SharedTripScreen.tsx');
const copySrc = read('src/features/trips/useCopyItinerary.ts');
assert.match(workspaceSrc, /user && !offline && \(\s*<MenuAction icon="copy"/);
assert(workspaceSrc.includes('select(() => confirmCopy(trip))'));
assert(previewSrc.includes('user && !sharedTrip.isSnapshotFallback && !isFallbackShareToken(token)'));
assert(previewSrc.includes('confirmCopy(sharedTrip, token)'));
assert(previewSrc.includes('stayMinutes(item)'));
assert(previewSrc.includes('next && <SharedLeg from={item} to={next}'));
assert(previewSrc.includes('transferMinutes(from, to)'));
assert(previewSrc.includes('legMinutes(from, to, mode)'));
assert(copySrc.includes("text: 'Create copy', onPress: () => void copy(trip.id, shareToken)"));
assert(copySrc.includes('await tripsApi.copy(id, shareToken)'));
assert(copySrc.includes('router.push(`/trip/${newId}`)'));

console.log(`mobile core journey inventory passed (${JOURNEYS.length} journeys)`);
