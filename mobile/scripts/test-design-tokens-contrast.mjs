/**
 * Automated WCAG 2.1 AA contrast & cross-platform parity tests for mobile design tokens.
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
  SEMANTIC_CONTRAST_PAIRS,
  colors,
  contrastRatio,
  primitives,
  relativeLuminance,
  semantic: mobileSemantic,
} = await import(mobileTokensUrl);

const { semantic: webSemantic } = await import(webTokensUrl);

assert.equal(Math.round(relativeLuminance('#000000') * 1000), 0);
assert.equal(Math.round(relativeLuminance('#FFFFFF') * 1000), 1000);
assert.equal(Math.round(contrastRatio('#FFFFFF', '#000000')), 21);

// Guard against historical white-on-pastel-sage (#FFFFFF on #97B3AE ≈ 2.24:1).
assert.ok(
  contrastRatio('#FFFFFF', primitives.sage[300]) < 3.0,
  'Expected raw pastel sage (#97B3AE) with white foreground to fail AA so semantic tokens are required'
);

assert.equal(mobileSemantic.canvas, '#F0EEEA');
assert.equal(primitives.sage[300], '#97B3AE');

for (const pair of SEMANTIC_CONTRAST_PAIRS) {
  const ratio = contrastRatio(pair.fg, pair.bg);
  assert.ok(
    ratio >= pair.minRatio,
    `WCAG 2.1 AA failure for "${pair.name}" (${pair.fg} on ${pair.bg}): got ${ratio.toFixed(2)}:1, expected >= ${pair.minRatio}:1`
  );
}

// Legacy aliases on mobile (`colors.sand[400]` + `colors.onAccent`, `colors.sand[300]` on `colors.background`)
// must also meet >= 4.5:1 so older screens or concurrent merges never regress to white-on-light-green.
assert.ok(
  contrastRatio(colors.onAccent, colors.sand[400]) >= 4.5,
  'colors.onAccent on colors.sand[400] must remain >= 4.5:1'
);
assert.ok(
  contrastRatio(colors.sand[300], colors.background) >= 4.5,
  'colors.sand[300] on colors.background must remain >= 4.5:1'
);
assert.ok(
  contrastRatio(colors.disabledFg, colors.disabledBg) >= 3.5,
  'Disabled button text should remain readable against disabled background'
);

// Cross-platform parity: mobile Tier 2 semantic tokens must match web Tier 2 semantic tokens 1:1.
assert.deepEqual(
  mobileSemantic,
  webSemantic,
  'Mobile semantic tokens drifted from frontend/src/lib/designTokens.ts'
);

console.log(
  `test-design-tokens-contrast: ok (${SEMANTIC_CONTRAST_PAIRS.length} semantic pairs verified + web parity matched)`
);
