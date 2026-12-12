import fs from 'fs';
import path from 'path';
import {
  SEMANTIC_CONTRAST_PAIRS,
  contrastRatio,
  primitives,
  relativeLuminance,
  semantic,
} from '@/lib/designTokens';

function parseRootCssVariables(cssText: string): Record<string, string> {
  const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\n\}/);
  if (!rootMatch) {
    throw new Error('Could not find :root block in globals.css');
  }
  const rawVars: Record<string, string> = {};
  const declRegex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
  let match: RegExpExecArray | null;
  while ((match = declRegex.exec(rootMatch[1])) !== null) {
    rawVars[match[1]] = match[2].trim();
  }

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

describe('WanderSync WCAG 2.1 AA contrast & design token invariants', () => {
  it('computes exact WCAG 2.1 relative luminance and contrast boundaries', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 2);
    expect(contrastRatio('#F0EEEA', '#F0EEEA')).toBeCloseTo(1, 5);

    // Explicitly guard against the historical white-on-pastel-sage anti-pattern (#FFFFFF on #97B3AE ≈ 2.24:1).
    expect(contrastRatio('#FFFFFF', primitives.sage[300])).toBeLessThan(3.0);
  });

  it('preserves the signature WanderSync warm alabaster canvas and botanical sage identity', () => {
    expect(semantic.canvas).toBe('#F0EEEA');
    expect(primitives.sage[300]).toBe('#97B3AE');
    expect(semantic.accentSoft).toBe('#DCEBE6');
  });

  it.each(SEMANTIC_CONTRAST_PAIRS)(
    'meets WCAG 2.1 AA ($minRatio:1) for $name ($fg on $bg)',
    ({ fg, bg, minRatio }) => {
      const ratio = contrastRatio(fg, bg);
      expect(ratio).toBeGreaterThanOrEqual(minRatio);
    }
  );

  it('keeps globals.css :root semantic tokens synchronized with designTokens.ts and AA-compliant', () => {
    const cssPath = path.resolve(__dirname, '..', 'app', 'globals.css');
    const cssVars = parseRootCssVariables(fs.readFileSync(cssPath, 'utf8'));

    expect(cssVars['--canvas'].toUpperCase()).toBe(semantic.canvas);
    expect(cssVars['--surface'].toUpperCase()).toBe(semantic.surface);
    expect(cssVars['--surface-subtle'].toUpperCase()).toBe(semantic.surfaceSubtle);
    expect(cssVars['--input-bg'].toUpperCase()).toBe(semantic.inputBg);
    expect(cssVars['--text-primary'].toUpperCase()).toBe(semantic.textPrimary);
    expect(cssVars['--text-secondary'].toUpperCase()).toBe(semantic.textSecondary);
    expect(cssVars['--text-muted'].toUpperCase()).toBe(semantic.textMuted);
    expect(cssVars['--accent-primary'].toUpperCase()).toBe(semantic.accentPrimary);
    expect(cssVars['--accent-primary-fg'].toUpperCase()).toBe(semantic.accentPrimaryFg);
    expect(cssVars['--accent-text'].toUpperCase()).toBe(semantic.accentText);
    expect(cssVars['--accent-soft'].toUpperCase()).toBe(semantic.accentSoft);
    expect(cssVars['--accent-soft-fg'].toUpperCase()).toBe(semantic.accentSoftFg);
    expect(cssVars['--warm-soft'].toUpperCase()).toBe(semantic.warmSoft);
    expect(cssVars['--warm-soft-fg'].toUpperCase()).toBe(semantic.warmSoftFg);
    expect(cssVars['--border'].toUpperCase()).toBe(semantic.border);
    expect(cssVars['--focus-ring'].toUpperCase()).toBe(semantic.focusRing);

    // Legacy CSS aliases must also remain contrast-safe so older classes never regress to white-on-light-green.
    expect(contrastRatio(cssVars['--ink-950'], cssVars['--sand-400'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(cssVars['--sand-300'], cssVars['--bg-primary'])).toBeGreaterThanOrEqual(4.5);
  });
});
