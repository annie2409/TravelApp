/**
 * Automated WCAG 2.1 AA contrast & cross-platform parity tests for mobile Light & Dark design tokens.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const mobileTokensUrl = pathToFileURL(
  new URL('../src/theme/tokens.ts', import.meta.url).pathname
).href;
const webTokensUrl = pathToFileURL(
  new URL('../../frontend/src/lib/designTokens.ts', import.meta.url).pathname
).href;

const {
  DARK_CONTRAST_PAIRS,
  LIGHT_CONTRAST_PAIRS,
  SEMANTIC_CONTRAST_PAIRS,
  colors,
  contrastRatio,
  darkColors,
  darkSemantic: mobileDarkSemantic,
  lightSemantic: mobileLightSemantic,
  primitives,
  relativeLuminance,
  semanticThemes: mobileSemanticThemes,
} = await import(mobileTokensUrl);

const {
  darkSemantic: webDarkSemantic,
  lightSemantic: webLightSemantic,
  semanticThemes: webSemanticThemes,
} = await import(webTokensUrl);

assert.equal(Math.round(relativeLuminance('#000000') * 1000), 0);
assert.equal(Math.round(relativeLuminance('#FFFFFF') * 1000), 1000);
assert.equal(Math.round(contrastRatio('#FFFFFF', '#000000')), 21);

// Guard against historical white-on-pastel-sage (#FFFFFF on #97B3AE ≈ 2.24:1).
assert.ok(
  contrastRatio('#FFFFFF', primitives.sage[300]) < 3.0,
  'Expected raw pastel sage (#97B3AE) with white foreground to fail AA so semantic tokens are required'
);

assert.equal(mobileLightSemantic.canvas, '#F0EEEA');
assert.equal(mobileDarkSemantic.canvas, '#111A18');
assert.equal(primitives.sage[300], '#97B3AE');
assert.equal(LIGHT_CONTRAST_PAIRS.length, DARK_CONTRAST_PAIRS.length);

for (const pair of SEMANTIC_CONTRAST_PAIRS) {
  const ratio = contrastRatio(pair.fg, pair.bg);
  assert.ok(
    ratio >= pair.minRatio,
    `WCAG 2.1 AA failure for "${pair.name}" (${pair.fg} on ${pair.bg}): got ${ratio.toFixed(2)}:1, expected >= ${pair.minRatio}:1`
  );
}

// Legacy aliases on mobile must meet >= 4.5:1 in BOTH Light and Dark schemes.
for (const [schemeName, palette] of [
  ['light', colors],
  ['dark', darkColors],
]) {
  assert.ok(
    contrastRatio(palette.onAccent, palette.sand[400]) >= 4.5,
    `[${schemeName}] colors.onAccent on colors.sand[400] must remain >= 4.5:1`
  );
  assert.ok(
    contrastRatio(palette.sand[300], palette.background) >= 4.5,
    `[${schemeName}] colors.sand[300] on colors.background must remain >= 4.5:1`
  );
  assert.ok(
    contrastRatio(palette.sand[900], palette.sand[100]) >= 4.5,
    `[${schemeName}] colors.sand[900] on colors.sand[100] must remain >= 4.5:1`
  );
  assert.ok(
    contrastRatio(palette.disabledFg, palette.disabledBg) >= 3.5,
    `[${schemeName}] Disabled button text should remain readable against disabled background`
  );
}

// Cross-platform parity: mobile Tier 2 Light & Dark semantic tokens must match web 1:1.
assert.deepEqual(
  mobileLightSemantic,
  webLightSemantic,
  'Mobile lightSemantic tokens drifted from frontend/src/lib/designTokens.ts'
);
assert.deepEqual(
  mobileDarkSemantic,
  webDarkSemantic,
  'Mobile darkSemantic tokens drifted from frontend/src/lib/designTokens.ts'
);
assert.deepEqual(
  mobileSemanticThemes,
  webSemanticThemes,
  'Mobile semanticThemes drifted from frontend/src/lib/designTokens.ts'
);

console.log(
  `test-design-tokens-contrast: ok (${SEMANTIC_CONTRAST_PAIRS.length} light+dark semantic pairs verified + web parity matched)`
);
