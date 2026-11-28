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

console.log('Mobile foundation contract verified.');
