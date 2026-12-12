/**
 * Unit tests for mobile Appearance preference resolution (`System` | `Light` | `Dark`)
 * and dynamic theme switching (`getTheme('light')` vs `getTheme('dark')`).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const prefUrl = pathToFileURL(
  new URL('../src/theme/preference.ts', import.meta.url).pathname
).href;
const tokensUrl = pathToFileURL(
  new URL('../src/theme/tokens.ts', import.meta.url).pathname
).href;

const {
  MOBILE_THEME_STORAGE_KEY,
  isValidThemeMode,
  parseStoredThemeMode,
  resolveMobileColorScheme,
} = await import(prefUrl);

const { getTheme } = await import(tokensUrl);

assert.equal(MOBILE_THEME_STORAGE_KEY, 'wandersync:theme-preference');

assert.equal(isValidThemeMode('system'), true);
assert.equal(isValidThemeMode('light'), true);
assert.equal(isValidThemeMode('dark'), true);
assert.equal(isValidThemeMode('sepia'), false);
assert.equal(isValidThemeMode(null), false);

assert.equal(parseStoredThemeMode(null), 'system');
assert.equal(parseStoredThemeMode('unknown'), 'system');
assert.equal(parseStoredThemeMode('dark'), 'dark');
assert.equal(parseStoredThemeMode('light'), 'light');

// System mode follows OS color scheme in real time; explicit Light/Dark override OS.
assert.equal(resolveMobileColorScheme('system', 'light'), 'light');
assert.equal(resolveMobileColorScheme('system', 'dark'), 'dark');
assert.equal(resolveMobileColorScheme('system', null), 'light');
assert.equal(resolveMobileColorScheme('light', 'dark'), 'light');
assert.equal(resolveMobileColorScheme('dark', 'light'), 'dark');

const light = getTheme('light');
const dark = getTheme('dark');
assert.equal(light.isDark, false);
assert.equal(light.colors.canvas, '#F0EEEA');
assert.equal(dark.isDark, true);
assert.equal(dark.colors.canvas, '#111A18');
assert.equal(dark.colors.surface, '#182421');

// Guard against static module-load `StyleSheet.create({ ... theme.colors ... })` regressions in mobile screens.
const srcRoot = path.resolve(new URL('../src', import.meta.url).pathname);
function walkTsx(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsx(full));
    else if (entry.name.endsWith('.tsx')) out.push(full);
  }
  return out;
}

for (const file of walkTsx(srcRoot)) {
  const src = fs.readFileSync(file, 'utf8');
  const hasStaticThemeStyleSheet =
    /const\s+\w+\s*=\s*StyleSheet\.create\s*\(\s*\{[\s\S]*?theme\.colors/.test(
      src
    );
  assert.equal(
    hasStaticThemeStyleSheet,
    false,
    `Found static StyleSheet.create referencing theme.colors in ${path.relative(srcRoot, file)} — use useThemedStyles instead so Light/Dark switches re-render!`
  );
}

console.log('test-theme-preference: ok (System/Light/Dark + zero static theme.colors StyleSheets)');
