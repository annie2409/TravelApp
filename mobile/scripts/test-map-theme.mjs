/**
 * Automated verification for Mobile WanderSync 5-Layer Map SDK Theme
 * and 1:1 JSON style parity with Web (`frontend/src/lib/mapTheme.ts`).
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const mobileMapThemeUrl = pathToFileURL(
  new URL('../src/theme/mapTheme.ts', import.meta.url).pathname
).href;
const webMapThemeUrl = pathToFileURL(
  new URL('../../frontend/src/lib/mapTheme.ts', import.meta.url).pathname
).href;

const mobileMap = await import(mobileMapThemeUrl);
const webMap = await import(webMapThemeUrl);

assert.deepEqual(
  mobileMap.LIGHT_MAP_STYLES,
  webMap.LIGHT_MAP_STYLES,
  'LIGHT_MAP_STYLES must match 1:1 between Web and Mobile'
);
assert.deepEqual(
  mobileMap.DARK_MAP_STYLES,
  webMap.DARK_MAP_STYLES,
  'DARK_MAP_STYLES must match 1:1 between Web and Mobile'
);
assert.deepEqual(
  mobileMap.MAP_THEMES,
  webMap.MAP_THEMES,
  'MAP_THEMES must match 1:1 between Web and Mobile'
);
assert.deepEqual(
  mobileMap.DECLUTTERED_WEB_MAP_UI_OPTIONS,
  webMap.DECLUTTERED_WEB_MAP_UI_OPTIONS,
  'DECLUTTERED_WEB_MAP_UI_OPTIONS must match 1:1 between Web and Mobile'
);

assert.equal(mobileMap.DECLUTTERED_MOBILE_MAP_UI_OPTIONS.toolbarEnabled, false);
assert.equal(mobileMap.DECLUTTERED_MOBILE_MAP_UI_OPTIONS.showsCompass, false);
assert.equal(mobileMap.DECLUTTERED_MOBILE_MAP_UI_OPTIONS.showsPointsOfInterest, false);

for (const poiType of [
  'poi.business',
  'poi.medical',
  'poi.government',
  'poi.place_of_worship',
  'poi.school',
  'poi.sports_complex',
]) {
  for (const scheme of ['light', 'dark']) {
    const styles = mobileMap.getMapStyles(scheme);
    const found = styles.find((rule) => rule.featureType === poiType);
    assert.ok(found, `[${scheme}] Missing POI declutter rule for ${poiType}`);
    assert.deepEqual(found.stylers, [{ visibility: 'off' }]);
  }
}

for (const pair of mobileMap.MAP_THEME_CONTRAST_PAIRS) {
  const ratio = mobileMap.contrastRatio(pair.fg, pair.bg);
  assert.ok(
    ratio >= pair.minRatio,
    `Map contrast failure for ${pair.name}: got ${ratio.toFixed(2)}:1, expected >= ${pair.minRatio}:1`
  );
}

const lightRoute = mobileMap.getRoutePolylineStyle('light');
const darkRoute = mobileMap.getRoutePolylineStyle('dark');
assert.equal(lightRoute.strokeColor, '#2F5D56');
assert.equal(lightRoute.casingColor, '#FFFFFF');
assert.equal(darkRoute.strokeColor, '#78B3A8');
assert.equal(darkRoute.casingColor, '#111A18');

console.log(
  `test-map-theme: ok (${mobileMap.LIGHT_MAP_STYLES.length} style rules x 2 schemes + ${mobileMap.MAP_THEME_CONTRAST_PAIRS.length} contrast assertions)`
);
