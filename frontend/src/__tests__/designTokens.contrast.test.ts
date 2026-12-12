import fs from 'fs';
import path from 'path';
import {
  DARK_CONTRAST_PAIRS,
  LIGHT_CONTRAST_PAIRS,
  SEMANTIC_CONTRAST_PAIRS,
  contrastRatio,
  darkSemantic,
  lightSemantic,
  primitives,
  relativeLuminance,
  semantic,
} from '@/lib/designTokens';

function extractCssBlock(cssText: string, selectorRegex: RegExp, label: string): Record<string, string> {
  const blockMatch = cssText.match(selectorRegex);
  if (!blockMatch) {
    throw new Error(`Could not find ${label} block in globals.css`);
  }
  const rawVars: Record<string, string> = {};
  const declRegex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
  let match: RegExpExecArray | null;
  while ((match = declRegex.exec(blockMatch[1])) !== null) {
    rawVars[match[1]] = match[2].trim();
  }
  return rawVars;
}

function resolveCssVariables(rawVars: Record<string, string>): Record<string, string> {
  const resolveVar = (value: string, depth = 0): string => {
    if (depth > 8) return value;
    const varMatch = value.match(/^var\((--[a-zA-Z0-9-]+)\)$/);
    if (!varMatch) return value;
    const target = rawVars[varMatch[1]];
    return target ? resolveVar(target, depth + 1) : value;
  };

  const resolved: Record<string, string> = {};
  for (const [key, val] of Object.entries(rawVars)) {
    resolved[key] = resolveVar(val);
  }
  return resolved;
}

describe('WanderSync WCAG 2.1 AA contrast & Light/Dark design token invariants', () => {
  it('computes exact WCAG 2.1 relative luminance and contrast boundaries', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 2);
    expect(contrastRatio('#F0EEEA', '#F0EEEA')).toBeCloseTo(1, 5);

    // Explicitly guard against the historical white-on-pastel-sage anti-pattern (#FFFFFF on #97B3AE ≈ 2.24:1).
    expect(contrastRatio('#FFFFFF', primitives.sage[300])).toBeLessThan(3.0);
  });

  it('preserves WanderSync botanical-sage & warm-linen Light DNA and botanical-night Dark DNA', () => {
    expect(semantic).toBe(lightSemantic);
    expect(lightSemantic.canvas).toBe('#F0EEEA');
    expect(primitives.sage[300]).toBe('#97B3AE');
    expect(lightSemantic.accentSoft).toBe('#DCEBE6');

    expect(darkSemantic.canvas).toBe('#111A18');
    expect(darkSemantic.surface).toBe('#182421');
    expect(darkSemantic.textPrimary).toBe('#F2EFE9');
    expect(LIGHT_CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(65);
    expect(DARK_CONTRAST_PAIRS.length).toBe(LIGHT_CONTRAST_PAIRS.length);
  });

  it.each(SEMANTIC_CONTRAST_PAIRS)(
    'meets WCAG 2.1 AA ($minRatio:1) for $name ($fg on $bg)',
    ({ fg, bg, minRatio }) => {
      const ratio = contrastRatio(fg, bg);
      expect(ratio).toBeGreaterThanOrEqual(minRatio);
    }
  );

  it('keeps globals.css :root Light and [data-theme="dark"] Dark tokens synchronized with designTokens.ts', () => {
    const cssPath = path.resolve(__dirname, '..', 'app', 'globals.css');
    const cssText = fs.readFileSync(cssPath, 'utf8');

    const rootRaw = extractCssBlock(cssText, /:root\s*\{([\s\S]*?)\n\}/, ':root');
    const darkRaw = extractCssBlock(
      cssText,
      /\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/,
      '[data-theme="dark"]'
    );

    const lightVars = resolveCssVariables(rootRaw);
    const darkVars = resolveCssVariables({ ...rootRaw, ...darkRaw });

    const assertThemeVarsMatch = (vars: Record<string, string>, target: typeof lightSemantic) => {
      expect(vars['--canvas'].toUpperCase()).toBe(target.canvas);
      expect(vars['--surface'].toUpperCase()).toBe(target.surface);
      expect(vars['--surface-subtle'].toUpperCase()).toBe(target.surfaceSubtle);
      expect(vars['--input-bg'].toUpperCase()).toBe(target.inputBg);
      expect(vars['--text-primary'].toUpperCase()).toBe(target.textPrimary);
      expect(vars['--text-secondary'].toUpperCase()).toBe(target.textSecondary);
      expect(vars['--text-muted'].toUpperCase()).toBe(target.textMuted);
      expect(vars['--accent-primary'].toUpperCase()).toBe(target.accentPrimary);
      expect(vars['--accent-primary-hover'].toUpperCase()).toBe(target.accentPrimaryHover);
      expect(vars['--accent-primary-fg'].toUpperCase()).toBe(target.accentPrimaryFg);
      expect(vars['--accent-text'].toUpperCase()).toBe(target.accentText);
      expect(vars['--accent-soft'].toUpperCase()).toBe(target.accentSoft);
      expect(vars['--accent-soft-fg'].toUpperCase()).toBe(target.accentSoftFg);
      expect(vars['--accent-soft-border'].toUpperCase()).toBe(target.accentSoftBorder);
      expect(vars['--warm-soft'].toUpperCase()).toBe(target.warmSoft);
      expect(vars['--warm-soft-fg'].toUpperCase()).toBe(target.warmSoftFg);
      expect(vars['--warm-soft-border'].toUpperCase()).toBe(target.warmSoftBorder);
      expect(vars['--border'].toUpperCase()).toBe(target.border);
      expect(vars['--border-subtle'].toUpperCase()).toBe(target.borderSubtle);
      expect(vars['--focus-ring'].toUpperCase()).toBe(target.focusRing);
      expect(vars['--status-danger-bg-hover'].toUpperCase()).toBe(target.status.danger.bgHover);
      expect(vars['--cat-attraction-bg'].toUpperCase()).toBe(target.category.Attraction.softBg);
      expect(vars['--cat-attraction-fg'].toUpperCase()).toBe(target.category.Attraction.softFg);
      expect(vars['--cat-food-bg'].toUpperCase()).toBe(target.category.Food.softBg);
      expect(vars['--cat-food-fg'].toUpperCase()).toBe(target.category.Food.softFg);

      // Legacy CSS aliases must remain AA-safe in both Light and Dark modes.
      expect(contrastRatio(vars['--ink-950'], vars['--sand-400'])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--sand-300'], vars['--bg-primary'])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--sand-900'], vars['--sand-100'])).toBeGreaterThanOrEqual(4.5);
    };

    assertThemeVarsMatch(lightVars, lightSemantic);
    assertThemeVarsMatch(darkVars, darkSemantic);
  });
});
