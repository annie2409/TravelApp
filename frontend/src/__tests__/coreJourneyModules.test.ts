import fs from 'node:fs';
import path from 'node:path';

/**
 * Lightweight journey inventory: core web surfaces must remain present so
 * CI fails if a route or panel is deleted without replacement.
 */
const root = path.join(__dirname, '..');

function exists(relativePath: string) {
  return fs.existsSync(path.join(root, relativePath));
}

const JOURNEYS: Array<{ name: string; files: string[] }> = [
  { name: 'auth', files: ['app/login/page.tsx', 'app/login/verify/page.tsx'] },
  {
    name: 'trips',
    files: [
      'app/dashboard/page.tsx',
      'app/join/[code]/page.tsx',
      'app/share/[token]/page.tsx',
      'components/trip/ShareTripModal.tsx',
      'components/trip/CollaboratorInviteModal.tsx',
    ],
  },
  {
    name: 'itinerary',
    files: ['app/trip/[id]/page.tsx', 'lib/services/dayRoutePlanner.ts'],
  },
  { name: 'calendar', files: ['components/itinerary/CalendarView.tsx'] },
  {
    name: 'map',
    files: [
      'components/map/MapComponent.tsx',
      'components/itinerary/GoogleMapsExportModal.tsx',
      'lib/googleMapsExport.ts',
    ],
  },
  { name: 'places', files: ['app/places/page.tsx', 'lib/placeParser.ts'] },
  {
    name: 'collab',
    files: ['components/trip/TripComments.tsx', 'lib/supabaseRealtime.ts'],
  },
  { name: 'notifications', files: ['components/ui/NotificationBell.tsx'] },
  { name: 'profile', files: ['components/ui/ProfileModal.tsx'] },
];

describe('core journey modules', () => {
  for (const journey of JOURNEYS) {
    it(`keeps ${journey.name} surfaces available`, () => {
      const missing = journey.files.filter((file) => !exists(file));
      expect(missing).toEqual([]);
    });
  }

  it('registers presence before subscribe in trip realtime', () => {
    const source = fs.readFileSync(
      path.join(root, 'lib/supabaseRealtime.ts'),
      'utf8'
    );
    const presenceIdx = source.indexOf(".on('presence'");
    const subscribeIdx = source.indexOf('.subscribe(');
    expect(presenceIdx).toBeGreaterThan(-1);
    expect(subscribeIdx).toBeGreaterThan(-1);
    expect(presenceIdx).toBeLessThan(subscribeIdx);
    expect(source).toContain('getChannels()');
    expect(source).toContain('__resetSupabaseTripRealtimeForTests');
  });
});
