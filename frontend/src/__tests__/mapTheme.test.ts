import fs from 'fs';
import path from 'path';
import {
  DARK_MAP_STYLES,
  DARK_MAP_THEME,
  DECLUTTERED_POI_TYPES,
  DECLUTTERED_WEB_MAP_UI_OPTIONS,
  LIGHT_MAP_STYLES,
  LIGHT_MAP_THEME,
  MAP_THEMES,
  MAP_THEME_CONTRAST_PAIRS,
  PRESERVED_MAP_FEATURE_TYPES,
  buildMarkerSvg,
  buildMarkerSvgDataUrl,
  contrastRatio,
  getMapMarkerStyle,
  getMapStyles,
  getMapTheme,
  getRoutePolylineStyle,
  getWebGoogleMapOptions,
} from '@/lib/mapTheme';
import {
  DARK_MAP_STYLES as mobileDarkStyles,
  LIGHT_MAP_STYLES as mobileLightStyles,
  MAP_THEMES as mobileMapThemes,
  getMapStyles as getMobileMapStyles,
} from '../../../mobile/src/theme/mapTheme';

describe('WanderSync 5-Layer Map SDK Design System (Web & Mobile parity)', () => {
  it('maintains 1:1 JSON map style array and theme token parity between Web and Mobile', () => {
    expect(LIGHT_MAP_STYLES).toEqual(mobileLightStyles);
    expect(DARK_MAP_STYLES).toEqual(mobileDarkStyles);
    expect(MAP_THEMES).toEqual(mobileMapThemes);
    expect(getMapStyles('light')).toEqual(getMobileMapStyles('light'));
    expect(getMapStyles('dark')).toEqual(getMobileMapStyles('dark'));
  });

  it('encodes Warm Linen & Coastal Sage Light mode and Botanical Night Pine Dark mode palettes', () => {
    const light = getMapTheme('light');
    expect(light.name).toBe('Warm Linen & Coastal Sage');
    expect(light.cartography.land).toBe('#F0EEEA');
    expect(light.cartography.manMade).toBe('#F7F5F0');
    expect(light.cartography.parkFill).toBe('#DCEBE6');
    expect(light.cartography.parkLabel).toBe('#28524C');
    expect(light.cartography.waterFill).toBe('#C8DFDC');
    expect(light.cartography.waterLabel).toBe('#385E59');
    expect(light.cartography.roadArterialFill).toBe('#FFFFFF');
    expect(light.cartography.roadCasing).toBe('#D8D1C7');
    expect(light.cartography.highwayFill).toBe('#F3E1DA');
    expect(light.cartography.highwayControlledCasing).toBe('#C86D51');
    expect(light.cartography.highwayCasing).toBe('#B58472');

    const dark = getMapTheme('dark');
    expect(dark.name).toBe('Botanical Night Pine');
    expect(dark.cartography.land).toBe('#111A18');
    expect(dark.cartography.manMade).toBe('#16221F');
    expect(dark.cartography.parkFill).toBe('#182D28');
    expect(dark.cartography.parkLabel).toBe('#8AC4B9');
    expect(dark.cartography.waterFill).toBe('#0B1416');
    expect(dark.cartography.waterLabel).toBe('#6F8F8A');
    expect(dark.cartography.roadLocalFill).toBe('#1E2E2A');
    expect(dark.cartography.roadArterialFill).toBe('#253833');
    expect(dark.cartography.highwayFill).toBe('#35231E');
    expect(dark.cartography.highwayCasing).toBe('#6B4338');
  });

  it('declutters commercial POIs while keeping parks and transit stations legible', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const styles = getMapStyles(scheme);
      for (const poiType of DECLUTTERED_POI_TYPES) {
        const rule = styles.find((r) => r.featureType === poiType);
        expect(rule).toBeDefined();
        expect(rule?.stylers).toContainEqual({ visibility: 'off' });
      }
      for (const preserved of PRESERVED_MAP_FEATURE_TYPES) {
        const rules = styles.filter((r) => r.featureType === preserved);
        expect(rules.length).toBeGreaterThan(0);
        expect(
          rules.some((r) => r.stylers.some((s) => s.visibility === 'on'))
        ).toBe(true);
      }
    }
  });

  it('configures ToS-compliant decluttered Google Maps UI options without accidentally disabling JSON styles via mapId', () => {
    expect(DECLUTTERED_WEB_MAP_UI_OPTIONS).toMatchObject({
      disableDefaultUI: true,
      keyboardShortcuts: false,
      clickableIcons: false,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: false,
      zoomControl: false,
      cameraControl: false,
    });

    const lightOptions = getWebGoogleMapOptions('light');
    expect(lightOptions.mapId).toBeUndefined();
    expect(lightOptions.styles).toEqual(LIGHT_MAP_STYLES);
    expect(lightOptions.disableDefaultUI).toBe(true);
    expect(lightOptions.keyboardShortcuts).toBe(false);
    expect(lightOptions.clickableIcons).toBe(false);

    const darkOptions = getWebGoogleMapOptions('dark');
    expect(darkOptions.mapId).toBeUndefined();
    expect(darkOptions.styles).toEqual(DARK_MAP_STYLES);

    // Optional Cloud Map ID path omits client JSON styles cleanly.
    const cloudOptions = getWebGoogleMapOptions('dark', 'cloud-vector-id');
    expect(cloudOptions.mapId).toBe('cloud-vector-id');
    expect(cloudOptions.styles).toBeUndefined();

    // Ensure globals.css never hides .gm-style-cc or Google watermark (ToS Section 3.2.3(b)).
    const cssText = fs.readFileSync(
      path.resolve(__dirname, '..', 'app', 'globals.css'),
      'utf8'
    );
    expect(cssText).not.toMatch(/\.gm-style-cc\s*\{[^}]*display\s*:\s*none/i);
  });

  it('produces contrast-cased route polylines and accessible category stop markers', () => {
    const lightRoute = getRoutePolylineStyle('light', 'primary');
    expect(lightRoute.strokeColor).toBe('#2F5D56');
    expect(lightRoute.casingColor).toBe('#FFFFFF');
    expect(lightRoute.casingWidth).toBeGreaterThan(lightRoute.strokeWidth);

    const darkRoute = getRoutePolylineStyle('dark', 'primary');
    expect(darkRoute.strokeColor).toBe('#78B3A8');
    expect(darkRoute.casingColor).toBe('#111A18');

    const altLight = getRoutePolylineStyle('light', 'alternate');
    const altDark = getRoutePolylineStyle('dark', 'alternate');
    expect(altLight.strokeColor).toBe('#C86D51');
    expect(altDark.strokeColor).toBe('#E08B70');

    const selectedFood = getMapMarkerStyle('Food', 'dark', true);
    expect(selectedFood.fill).toBe('#9E4714');
    expect(selectedFood.fg).toBe('#FFFFFF');
    expect(selectedFood.selectedHalo).toBe('#78B3A8');
    expect(selectedFood.scale).toBeGreaterThan(1);

    const svg = buildMarkerSvg({
      label: 3,
      category: 'Attraction',
      scheme: 'light',
      selected: true,
    });
    expect(svg).toContain('#5B3FA8');
    expect(svg).toContain('>3<');
    expect(buildMarkerSvgDataUrl({ label: 1, category: 'Hotel' })).toMatch(
      /^data:image\/svg\+xml;charset=UTF-8,/
    );
  });

  it.each(MAP_THEME_CONTRAST_PAIRS)(
    'meets WCAG 2.1 AA ($minRatio:1) for $name ($fg on $bg)',
    ({ fg, bg, minRatio }) => {
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minRatio);
    }
  );

  it('keeps Light and Dark map contrast manifests symmetric', () => {
    expect(LIGHT_MAP_THEME.declutteredPoiTypes).toEqual(
      DARK_MAP_THEME.declutteredPoiTypes
    );
    expect(
      MAP_THEME_CONTRAST_PAIRS.filter((p) => p.scheme === 'light').length
    ).toBe(
      MAP_THEME_CONTRAST_PAIRS.filter((p) => p.scheme === 'dark').length
    );
  });
});
