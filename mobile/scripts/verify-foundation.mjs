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
  tokens.includes("#F0EEEA") && tokens.includes('#97B3AE'),
  'Theme tokens must mirror web background (#F0EEEA) and accent (#97B3AE).'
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
  fs.existsSync(path.join(root, 'src/features/auth/authStore.ts')),
  'Auth store is required.'
);
assert(
  fs.existsSync(path.join(root, 'src/app/login.tsx')),
  'Expo Router /login route is required.'
);
assert(
  fs.existsSync(path.join(root, '.env.example')),
  'mobile/.env.example must document Supabase public settings.'
);
assert(
  packageJson.dependencies?.['@supabase/supabase-js'],
  '@supabase/supabase-js must be installed for the auth shell.'
);

console.log('Mobile foundation contract verified.');
