import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const appConfig = readJson('app.json').expo;
const packageJson = readJson('package.json');
const tokens = fs.readFileSync(path.join(root, 'src/theme/tokens.ts'), 'utf8');

assert(appConfig.name === 'WanderSync', 'Expo app name should be WanderSync.');
assert(
  appConfig.slug === 'wandersync-mobile',
  'Expo slug should be wandersync-mobile.'
);
assert(appConfig.scheme === 'wandersync', 'Expo URL scheme should be wandersync.');
assert(
  packageJson.main === 'expo-router/entry',
  'Expo Router must own the app entrypoint.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/_layout.tsx')),
  'Root Expo Router layout is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/theme/tokens.ts')),
  'Theme tokens must exist for mobile screens.'
);
assert(
  tokens.includes('#F0EEEA') &&
    tokens.includes('#97B3AE') &&
    tokens.includes('SEMANTIC_CONTRAST_PAIRS'),
  'Theme tokens must mirror web canvas (#F0EEEA), sage primitive (#97B3AE), and WCAG semantic contrast pairs.'
);
assert(
  tokens.includes('ClashDisplay') && tokens.includes('Satoshi'),
  'Theme tokens must register Clash Display + Satoshi font families.'
);
assert(
  fs.existsSync(path.join(root, 'assets/fonts/ClashDisplay-Semibold.ttf')),
  'Clash Display font asset is required.'
);
assert(
  fs.existsSync(path.join(root, 'assets/fonts/Satoshi-Regular.ttf')),
  'Satoshi font asset is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/components/brand/BrandMark.tsx')),
  'Shared BrandMark component is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/components/ui/Button.tsx')),
  'Shared Button component is required.'
);
assert(
  appConfig.android?.adaptiveIcon?.backgroundColor === '#F0EEEA',
  'Android adaptive icon background should match web --bg-primary.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/auth/LoginScreen.tsx')),
  'Auth LoginScreen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/auth/ProfileScreen.tsx')),
  'Auth ProfileScreen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/auth/authStore.ts')),
  'Auth store is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/login/index.tsx')),
  'Expo Router /login route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/login/callback.tsx')),
  'Expo Router /login/callback route is required for OAuth deep links.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/profile.tsx')),
  'Expo Router /profile route is required.'
);
assert(
  fs.existsSync(path.join(root, '.env.example')),
  'mobile/.env.example must document Supabase public settings.'
);
assert(
  packageJson.dependencies?.['@supabase/supabase-js'],
  '@supabase/supabase-js must be installed for the auth shell.'
);
assert(
  packageJson.dependencies?.['expo-auth-session'],
  'expo-auth-session is required for Expo Go–safe OAuth redirects.'
);
assert(
  packageJson.dependencies?.['expo-application'],
  'expo-application is required to detect Expo Go via applicationId.'
);
const supabaseClientSrc = fs.readFileSync(
  path.join(root, 'src/lib/supabase.ts'),
  'utf8'
);
assert(
  supabaseClientSrc.includes('resolveAuthRedirectUrl') &&
    supabaseClientSrc.includes('getAuthRedirectUrl') &&
    supabaseClientSrc.includes('wandersync://login/callback'),
  'Auth redirect must use resolveAuthRedirectUrl (Expo Go exp:// vs native wandersync://).'
);
const authRedirectSrc = fs.readFileSync(
  path.join(root, 'src/lib/auth/authRedirect.ts'),
  'utf8'
);
assert(
  authRedirectSrc.includes('isExpoGoRuntime') &&
    authRedirectSrc.includes('resolveAuthRedirectUrl') &&
    authRedirectSrc.includes('/--/login/callback') &&
    authRedirectSrc.includes("executionEnvironment === 'storeClient'") &&
    authRedirectSrc.includes('expoGoConfig') &&
    !/\bexpoVersion\b/.test(
      authRedirectSrc
        .split('\n')
        .filter((line) => !line.trim().startsWith('*') && !line.trim().startsWith('//'))
        .join('\n')
    ),
  'Auth redirect helper must detect Expo Go via expoGoConfig/storeClient, not expoVersion.'
);
assert(
  fs.existsSync(path.join(root, 'scripts/test-auth-redirect.mjs')),
  'Auth redirect unit tests are required.'
);
assert(
  appConfig.ios?.bundleIdentifier === 'com.wandersync.mobile',
  'iOS bundleIdentifier must be com.wandersync.mobile.'
);
assert(
  appConfig.android?.package === 'com.wandersync.mobile',
  'Android package must be com.wandersync.mobile.'
);
assert(fs.existsSync(path.join(root, 'eas.json')), 'eas.json is required for EAS builds.');
const easConfig = readJson('eas.json');
assert(easConfig.build?.preview, 'eas.json must define a preview build profile.');
assert(easConfig.build?.production, 'eas.json must define a production build profile.');
assert(fs.existsSync(path.join(root, 'store/README.md')), 'Store packaging README is required.');
assert(
  fs.existsSync(path.join(root, 'assets/icon.png')),
  'Branded app icon asset is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/trips/DashboardScreen.tsx')),
  'Trips DashboardScreen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/trips.ts')),
  'Trips API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/itinerary.ts')),
  'Itinerary API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/dashboard.tsx')),
  'Expo Router /dashboard route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/trip/[id]/index.tsx')),
  'Expo Router /trip/[id] route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/join/[code].tsx')),
  'Expo Router /join/[code] route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/itinerary/ItineraryPanel.tsx')),
  'Itinerary panel is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/dayRoutePlanner.ts')),
  'Day route planner module is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/planDayRouteForItems.ts')),
  'Day route apply helper is required.'
);
const itineraryPanelSrc = fs.readFileSync(
  path.join(root, 'src/features/itinerary/ItineraryPanel.tsx'),
  'utf8'
);
assert(
  itineraryPanelSrc.includes('Plan route') &&
    itineraryPanelSrc.includes('planDayRouteForItems'),
  'Itinerary panel must expose one-click Plan route.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/places.ts')),
  'Places API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/placeParser.ts')),
  'Google Maps URL place parser is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/places/PlacesScreen.tsx')),
  'Places list screen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/places/PlaceDetailScreen.tsx')),
  'Place detail screen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/places/index.tsx')),
  'Expo Router /places route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/places/[id].tsx')),
  'Expo Router /places/[id] route is required.'
);
assert(
  packageJson.dependencies?.['react-native-maps'],
  'react-native-maps must be installed for the native map shell.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/map/TripMapScreen.tsx')),
  'Map TripMapScreen is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/maps/index.ts')),
  'lib/maps bridge is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/map/[tripId].tsx')),
  'Expo Router /map/[tripId] route is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/chat/ChatPanel.tsx')),
  'Chat panel is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/keyboard/keyboardBottomInset.ts')),
  'Keyboard bottom inset helpers are required for chat composer visibility.'
);
assert(
  fs.existsSync(path.join(root, 'src/hooks/useKeyboardBottomInset.ts')),
  'useKeyboardBottomInset hook is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/keyboard/keyboardAwareScroll.ts')) &&
    fs.existsSync(path.join(root, 'src/components/keyboard/KeyboardAwareScrollView.tsx')) &&
    fs.existsSync(path.join(root, 'src/components/keyboard/KeyboardAwareModalSheet.tsx')),
  'Keyboard-aware scroll and modal sheet helpers are required.'
);
assert(
  fs
    .readFileSync(path.join(root, 'src/features/chat/ChatPanel.tsx'), 'utf8')
    .includes('useKeyboardBottomInset'),
  'ChatPanel must lift the composer above the software keyboard.'
);
assert(
  JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')).expo
    ?.android?.softwareKeyboardLayoutMode === 'resize',
  'Android softwareKeyboardLayoutMode must be resize for chat keyboard avoidance.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/voting/VotingPanel.tsx')),
  'Voting panel is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/comments/TripComments.tsx')),
  'Trip comments UI is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/realtime/tripRealtime.ts')),
  'Realtime trip subscription is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/chat.ts')),
  'Chat API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/voting.ts')),
  'Voting API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/comments.ts')),
  'Comments API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/map/TripMapPanel.tsx')),
  'Trip workspace Map tab panel is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/maps/fromTripData.ts')),
  'Itinerary/place → map pin helpers are required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/maps/androidMapsKey.ts')),
  'Android Maps API key guard helper is required.'
);
assert(
  fs
    .readFileSync(path.join(root, 'src/features/map/MapCanvas.tsx'), 'utf8')
    .includes('canMountNativeMapView'),
  'MapCanvas must guard native MapView when the Android Maps API key is missing.'
);
assert(
  fs
    .readFileSync(path.join(root, 'src/lib/maps/androidMapsKey.ts'), 'utf8')
    .includes('process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY'),
  'Maps key helper must statically read process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY for Expo inlining.'
);
assert(
  fs.existsSync(path.join(root, 'app.config.js')),
  'app.config.js must wire react-native-maps androidGoogleMapsApiKey from env.'
);
const workspace = fs.readFileSync(
  path.join(root, 'src/features/trips/TripWorkspaceScreen.tsx'),
  'utf8'
);
assert(
  workspace.includes("id: 'map', label: 'Map'"),
  'Trip workspace Map tab must be listed.'
);
assert(
  workspace.includes('TripMapPanel'),
  'Trip workspace must embed TripMapPanel on the Map tab.'
);
assert(
  !workspace.includes('router.push(`/map/${tripId}`)'),
  'Map tab must stay in-workspace (not navigate to /map/[tripId]).'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/api/notifications.ts')),
  'Notifications API client is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/notifications/NotificationBell.tsx')),
  'NotificationBell is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/cache/activeTripCache.ts')),
  'Active trip durable cache is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/lib/cache/freshness.ts')),
  'Active trip cache freshness helpers are required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/offline/syncActiveTrip.ts')),
  'Offline active-trip sync is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/offline/ActiveTripRefresh.tsx')),
  'AppState active-trip refresh is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/features/offline/OfflineBanner.tsx')),
  'Offline banner is required.'
);

const offlineFreshness = fs.readFileSync(
  path.join(root, 'src/lib/cache/freshness.ts'),
  'utf8'
);
assert(
  offlineFreshness.includes('isSyncedAtFresh') &&
    offlineFreshness.includes('isUsableSnapshot'),
  'Cache freshness helpers must export isSyncedAtFresh + isUsableSnapshot.'
);

const offlineLayout = fs.readFileSync(
  path.join(root, 'src/app/_layout.tsx'),
  'utf8'
);
assert(
  offlineLayout.includes('ActiveTripRefresh'),
  'Root layout must mount ActiveTripRefresh for AppState sync.'
);

assert(
  workspace.includes('useActiveTripOffline') ||
    workspace.includes('OfflineBanner'),
  'Trip workspace must use offline active-trip read path.'
);

const dashboardSrc = fs.readFileSync(
  path.join(root, 'src/features/trips/DashboardScreen.tsx'),
  'utf8'
);
assert(
  dashboardSrc.includes("router.push('/places')") ||
    dashboardSrc.includes('router.push("/places")'),
  'Dashboard must link to /places.'
);
assert(
  dashboardSrc.includes("router.push('/profile')") ||
    dashboardSrc.includes('router.push("/profile")'),
  'Dashboard must link to /profile.'
);
const profileSrc = fs.readFileSync(
  path.join(root, 'src/features/auth/ProfileScreen.tsx'),
  'utf8'
);
assert(
  profileSrc.includes('clearAuth'),
  'Profile screen must sign out via auth store clearAuth.'
);

const tripWorkspaceSrc = fs.readFileSync(
  path.join(root, 'src/features/trips/TripWorkspaceScreen.tsx'),
  'utf8'
);
assert(
  tripWorkspaceSrc.includes("router.push('/places')") ||
    tripWorkspaceSrc.includes('router.push("/places")'),
  'Trip workspace shell must link to /places.'
);

assert(
  appConfig.userInterfaceStyle === 'automatic',
  'app.json userInterfaceStyle must be automatic so OS Light/Dark mode works.'
);
assert(
  fs.existsSync(path.join(root, 'src/theme/ThemeProvider.tsx')) &&
    fs.existsSync(path.join(root, 'src/components/ui/AppearanceSelector.tsx')),
  'ThemeProvider and AppearanceSelector are required for System/Light/Dark mode.'
);
const mapCanvasSrc = fs.readFileSync(
  path.join(root, 'src/features/map/MapCanvas.tsx'),
  'utf8'
);
assert(
  fs.existsSync(path.join(root, 'src/theme/mapTheme.ts')) &&
    mapCanvasSrc.includes('customMapStyle=') &&
    mapCanvasSrc.includes('userInterfaceStyle=') &&
    mapCanvasSrc.includes('mapPadding='),
  'MapCanvas must wire customMapStyle, userInterfaceStyle, and mapPadding from src/theme/mapTheme.ts.'
);

console.log('Mobile foundation contract verified.');
