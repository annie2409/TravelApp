/**
 * WanderSync 5-Layer Map SDK Design System (Web)
 *
 * Mirrored 1:1 with `mobile/src/theme/mapTheme.ts` and enforced in CI:
 * - Layer 1: Base Cartography Palette — Light ("Warm Linen & Coastal Sage") & Dark ("Botanical Night Pine")
 * - Layer 2: POI & Transit Decluttering — hides noisy commercial POIs so trip stops are the hero
 * - Layer 3: Custom Design-System Markers & Day Stop Badges — semantic category tokens + selection halo
 * - Layer 4: Route Polylines & Direction Segments — contrast-cased primary & alternate strokes
 * - Layer 5: Decluttered Map Chrome, Controls & Callout Padding — ToS-compliant bottom-right refinement
 */

import {
  contrastRatio,
  semanticThemes,
  type CategoryToneTokens,
  type ColorScheme,
  type SemanticContrastPair,
} from './designTokens.ts';

export type MapCategoryKey =
  | 'Attraction'
  | 'Food'
  | 'Hotel'
  | 'Shopping'
  | 'Transport'
  | 'Other';

export interface MapStyleStyler {
  color?: string;
  visibility?: 'on' | 'off' | 'simplified';
  weight?: number;
}

export interface MapStyleRule {
  featureType?: string;
  elementType?: string;
  stylers: MapStyleStyler[];
}

export interface MapCartographyPalette {
  land: string;
  manMade: string;
  manMadeStroke: string;
  parkFill: string;
  parkLabel: string;
  waterFill: string;
  waterLabel: string;
  waterLabelHalo: string;
  roadLocalFill: string;
  roadArterialFill: string;
  roadCasing: string;
  highwayFill: string;
  highwayCasing: string;
  highwayControlledCasing: string;
  transitLine: string;
  transitStationLabel: string;
  adminBorder: string;
  labelPrimary: string;
  labelSecondary: string;
  labelHalo: string;
}

export interface MapRouteTokens {
  primaryStroke: string;
  primaryCasing: string;
  alternateStroke: string;
  alternateCasing: string;
  strokeWidth: number;
  casingWidth: number;
  dashPattern: readonly [number, number];
}

export interface MapMarkerTokens {
  categories: Record<MapCategoryKey, CategoryToneTokens>;
  pinBorder: string;
  selectedHalo: string;
  selectedHaloFill: string;
}

export interface MapChromeTokens {
  controlBg: string;
  controlHoverBg: string;
  controlFg: string;
  controlMutedFg: string;
  controlBorder: string;
  activePillBg: string;
  activePillFg: string;
  calloutBg: string;
  calloutSubtleBg: string;
  calloutBorder: string;
}

export interface MapEdgePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface WanderSyncMapTheme {
  scheme: ColorScheme;
  name: string;
  cartography: MapCartographyPalette;
  declutteredPoiTypes: readonly string[];
  preservedFeatureTypes: readonly string[];
  markers: MapMarkerTokens;
  route: MapRouteTokens;
  chrome: MapChromeTokens;
  padding: {
    default: MapEdgePadding;
    withSelectedCard: MapEdgePadding;
  };
}

export const DECLUTTERED_POI_TYPES = [
  'poi.business',
  'poi.medical',
  'poi.government',
  'poi.place_of_worship',
  'poi.school',
  'poi.sports_complex',
] as const;

export const PRESERVED_MAP_FEATURE_TYPES = [
  'poi.park',
  'transit.station',
] as const;

/**
 * Google Maps Platform ToS-compliant UI decluttering options (Section 3.2.3(b)).
 * Preserves the required Google watermark and copyright notice while stripping
 * default controls, keyboard-shortcuts button, Street View, Map/Satellite toggle,
 * fullscreen button, camera widget, and accidental base-map POI click hijacking.
 */
export const DECLUTTERED_WEB_MAP_UI_OPTIONS = {
  disableDefaultUI: true,
  keyboardShortcuts: false,
  clickableIcons: false,
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: false,
  zoomControl: false,
  cameraControl: false,
  rotateControl: false,
  scaleControl: false,
} as const;

export function normalizeMapScheme(
  scheme?: ColorScheme | string | null
): ColorScheme {
  return scheme === 'dark' ? 'dark' : 'light';
}

function buildMapChrome(scheme: ColorScheme): MapChromeTokens {
  const s = semanticThemes[scheme];
  return {
    controlBg: s.surface,
    controlHoverBg: s.surfaceSubtle,
    controlFg: s.textPrimary,
    controlMutedFg: s.textSecondary,
    controlBorder: s.border,
    activePillBg: s.accentPrimary,
    activePillFg: s.accentPrimaryFg,
    calloutBg: s.surface,
    calloutSubtleBg: s.canvas,
    calloutBorder: s.borderSubtle,
  };
}

export const LIGHT_MAP_THEME: WanderSyncMapTheme = {
  scheme: 'light',
  name: 'Warm Linen & Coastal Sage',
  cartography: {
    land: '#F0EEEA',
    manMade: '#F7F5F0',
    manMadeStroke: '#E7E3DC',
    parkFill: '#DCEBE6',
    parkLabel: '#28524C',
    waterFill: '#C8DFDC',
    waterLabel: '#385E59',
    waterLabelHalo: '#EAF3F1',
    roadLocalFill: '#FAF8F5',
    roadArterialFill: '#FFFFFF',
    roadCasing: '#D8D1C7',
    highwayFill: '#F3E1DA',
    highwayCasing: '#B58472',
    highwayControlledCasing: '#C86D51',
    transitLine: '#BFD3CE',
    transitStationLabel: '#28524C',
    adminBorder: '#CFC7BC',
    labelPrimary: '#384B47',
    labelSecondary: '#516560',
    labelHalo: '#F7F5F0',
  },
  declutteredPoiTypes: DECLUTTERED_POI_TYPES,
  preservedFeatureTypes: PRESERVED_MAP_FEATURE_TYPES,
  markers: {
    categories: semanticThemes.light.category,
    pinBorder: '#FFFFFF',
    selectedHalo: semanticThemes.light.focusRing,
    selectedHaloFill: 'rgba(47, 93, 86, 0.22)',
  },
  route: {
    primaryStroke: '#2F5D56',
    primaryCasing: '#FFFFFF',
    alternateStroke: '#C86D51',
    alternateCasing: '#FFFFFF',
    strokeWidth: 4,
    casingWidth: 7,
    dashPattern: [8, 6],
  },
  chrome: buildMapChrome('light'),
  padding: {
    default: { top: 60, right: 56, bottom: 28, left: 16 },
    withSelectedCard: { top: 60, right: 56, bottom: 168, left: 16 },
  },
};

export const DARK_MAP_THEME: WanderSyncMapTheme = {
  scheme: 'dark',
  name: 'Botanical Night Pine',
  cartography: {
    land: '#111A18',
    manMade: '#16221F',
    manMadeStroke: '#1E2E2A',
    parkFill: '#182D28',
    parkLabel: '#8AC4B9',
    waterFill: '#0B1416',
    waterLabel: '#6F8F8A',
    waterLabelHalo: '#0B1416',
    roadLocalFill: '#1E2E2A',
    roadArterialFill: '#253833',
    roadCasing: '#141F1C',
    highwayFill: '#35231E',
    highwayCasing: '#6B4338',
    highwayControlledCasing: '#7D4E40',
    transitLine: '#243B35',
    transitStationLabel: '#8AC4B9',
    adminBorder: '#2B3E39',
    labelPrimary: '#C8D4D0',
    labelSecondary: '#8FA39D',
    labelHalo: '#111A18',
  },
  declutteredPoiTypes: DECLUTTERED_POI_TYPES,
  preservedFeatureTypes: PRESERVED_MAP_FEATURE_TYPES,
  markers: {
    categories: semanticThemes.dark.category,
    pinBorder: '#111A18',
    selectedHalo: semanticThemes.dark.focusRing,
    selectedHaloFill: 'rgba(120, 179, 168, 0.28)',
  },
  route: {
    primaryStroke: '#78B3A8',
    primaryCasing: '#111A18',
    alternateStroke: '#E08B70',
    alternateCasing: '#111A18',
    strokeWidth: 4,
    casingWidth: 7,
    dashPattern: [8, 6],
  },
  chrome: buildMapChrome('dark'),
  padding: {
    default: { top: 60, right: 56, bottom: 28, left: 16 },
    withSelectedCard: { top: 60, right: 56, bottom: 168, left: 16 },
  },
};

export const MAP_THEMES: Record<ColorScheme, WanderSyncMapTheme> = {
  light: LIGHT_MAP_THEME,
  dark: DARK_MAP_THEME,
};

export function buildMapStyles(theme: WanderSyncMapTheme): MapStyleRule[] {
  const c = theme.cartography;

  const poiHideRules: MapStyleRule[] = theme.declutteredPoiTypes.map(
    (featureType) => ({
      featureType,
      stylers: [{ visibility: 'off' }],
    })
  );

  return [
    // Layer 1: Base land, man-made blocks, water, parks, roads & typography
    { elementType: 'geometry', stylers: [{ color: c.land }] },
    { elementType: 'labels.text.fill', stylers: [{ color: c.labelPrimary }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: c.labelHalo }] },

    {
      featureType: 'administrative',
      elementType: 'geometry.stroke',
      stylers: [{ color: c.adminBorder }],
    },
    {
      featureType: 'administrative.locality',
      elementType: 'labels.text.fill',
      stylers: [{ color: c.labelPrimary }],
    },
    {
      featureType: 'administrative.neighborhood',
      elementType: 'labels.text.fill',
      stylers: [{ color: c.labelSecondary }],
    },

    {
      featureType: 'landscape.natural',
      elementType: 'geometry',
      stylers: [{ color: c.land }],
    },
    {
      featureType: 'landscape.man_made',
      elementType: 'geometry.fill',
      stylers: [{ color: c.manMade }],
    },
    {
      featureType: 'landscape.man_made',
      elementType: 'geometry.stroke',
      stylers: [{ color: c.manMadeStroke }],
    },

    // Layer 2: POI & Transit decluttering (keep parks + subtle transit stations)
    {
      featureType: 'poi',
      elementType: 'labels.icon',
      stylers: [{ visibility: 'off' }],
    },
    {
      featureType: 'poi',
      elementType: 'labels.text.fill',
      stylers: [{ color: c.labelSecondary }],
    },
    ...poiHideRules,
    {
      featureType: 'poi.park',
      elementType: 'geometry.fill',
      stylers: [{ visibility: 'on' }, { color: c.parkFill }],
    },
    {
      featureType: 'poi.park',
      elementType: 'labels.text.fill',
      stylers: [{ visibility: 'on' }, { color: c.parkLabel }],
    },
    {
      featureType: 'poi.park',
      elementType: 'labels.text.stroke',
      stylers: [{ color: c.labelHalo }],
    },

    // Roads & highways
    {
      featureType: 'road',
      elementType: 'geometry.fill',
      stylers: [{ color: c.roadArterialFill }],
    },
    {
      featureType: 'road',
      elementType: 'geometry.stroke',
      stylers: [{ color: c.roadCasing }],
    },
    {
      featureType: 'road',
      elementType: 'labels.text.fill',
      stylers: [{ color: c.labelSecondary }],
    },
    {
      featureType: 'road',
      elementType: 'labels.text.stroke',
      stylers: [{ color: c.labelHalo }],
    },
    {
      featureType: 'road',
      elementType: 'labels.icon',
      stylers: [{ visibility: 'off' }],
    },
    {
      featureType: 'road.local',
      elementType: 'geometry.fill',
      stylers: [{ color: c.roadLocalFill }],
    },
    {
      featureType: 'road.arterial',
      elementType: 'geometry.fill',
      stylers: [{ color: c.roadArterialFill }],
    },
    {
      featureType: 'road.highway',
      elementType: 'geometry.fill',
      stylers: [{ color: c.highwayFill }],
    },
    {
      featureType: 'road.highway',
      elementType: 'geometry.stroke',
      stylers: [{ color: c.highwayCasing }],
    },
    {
      featureType: 'road.highway.controlled_access',
      elementType: 'geometry.fill',
      stylers: [{ color: c.highwayFill }],
    },
    {
      featureType: 'road.highway.controlled_access',
      elementType: 'geometry.stroke',
      stylers: [{ color: c.highwayControlledCasing }],
    },

    // Transit lines & stations (kept legible for travelers)
    {
      featureType: 'transit.line',
      elementType: 'geometry.fill',
      stylers: [{ color: c.transitLine }],
    },
    {
      featureType: 'transit.station',
      elementType: 'labels.icon',
      stylers: [{ visibility: 'simplified' }],
    },
    {
      featureType: 'transit.station',
      elementType: 'labels.text.fill',
      stylers: [{ visibility: 'on' }, { color: c.transitStationLabel }],
    },
    {
      featureType: 'transit.station',
      elementType: 'labels.text.stroke',
      stylers: [{ color: c.labelHalo }],
    },

    // Coastal sage-mist / abyssal harbor water
    {
      featureType: 'water',
      elementType: 'geometry.fill',
      stylers: [{ color: c.waterFill }],
    },
    {
      featureType: 'water',
      elementType: 'labels.text.fill',
      stylers: [{ color: c.waterLabel }],
    },
    {
      featureType: 'water',
      elementType: 'labels.text.stroke',
      stylers: [{ color: c.waterLabelHalo }],
    },
  ];
}

export const LIGHT_MAP_STYLES: MapStyleRule[] = buildMapStyles(LIGHT_MAP_THEME);
export const DARK_MAP_STYLES: MapStyleRule[] = buildMapStyles(DARK_MAP_THEME);

export function getMapTheme(
  scheme?: ColorScheme | string | null
): WanderSyncMapTheme {
  return MAP_THEMES[normalizeMapScheme(scheme)];
}

export function getMapStyles(
  scheme?: ColorScheme | string | null
): MapStyleRule[] {
  return normalizeMapScheme(scheme) === 'dark'
    ? DARK_MAP_STYLES
    : LIGHT_MAP_STYLES;
}

export function normalizeMapCategory(
  category?: string | null
): MapCategoryKey {
  if (!category) return 'Attraction';
  if (
    category === 'Attraction' ||
    category === 'Food' ||
    category === 'Hotel' ||
    category === 'Shopping' ||
    category === 'Transport' ||
    category === 'Other'
  ) {
    return category;
  }
  return 'Other';
}

export interface ResolvedMapMarkerStyle {
  categoryKey: MapCategoryKey;
  fill: string;
  fg: string;
  softBg: string;
  softFg: string;
  softBorder: string;
  pinBorder: string;
  selectedHalo: string;
  selectedHaloFill: string;
  scale: number;
}

export function getMapMarkerStyle(
  category?: string | null,
  scheme?: ColorScheme | string | null,
  selected = false
): ResolvedMapMarkerStyle {
  const theme = getMapTheme(scheme);
  const categoryKey = normalizeMapCategory(category);
  const cat = theme.markers.categories[categoryKey];
  return {
    categoryKey,
    fill: cat.solid,
    fg: cat.solidFg,
    softBg: cat.softBg,
    softFg: cat.softFg,
    softBorder: cat.softBorder,
    pinBorder: theme.markers.pinBorder,
    selectedHalo: theme.markers.selectedHalo,
    selectedHaloFill: theme.markers.selectedHaloFill,
    scale: selected ? 1.16 : 1,
  };
}

export interface ResolvedRoutePolylineStyle {
  strokeColor: string;
  casingColor: string;
  strokeWidth: number;
  casingWidth: number;
  dashPattern: readonly [number, number];
}

export function getRoutePolylineStyle(
  scheme?: ColorScheme | string | null,
  variant: 'primary' | 'alternate' = 'primary'
): ResolvedRoutePolylineStyle {
  const route = getMapTheme(scheme).route;
  return {
    strokeColor:
      variant === 'alternate' ? route.alternateStroke : route.primaryStroke,
    casingColor:
      variant === 'alternate' ? route.alternateCasing : route.primaryCasing,
    strokeWidth: route.strokeWidth,
    casingWidth: route.casingWidth,
    dashPattern: route.dashPattern,
  };
}

/**
 * Builds an SVG teardrop/badge stop marker using WanderSync category tokens
 * and active selection halo.
 */
export function buildMarkerSvg(options: {
  label: string | number;
  category?: string | null;
  scheme?: ColorScheme | string | null;
  selected?: boolean;
}): string {
  const { label, category, scheme, selected = false } = options;
  const style = getMapMarkerStyle(category, scheme, selected);
  const safeLabel = String(label)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const haloMarkup = selected
    ? `<circle cx="22" cy="19" r="19" fill="${style.selectedHaloFill}" stroke="${style.selectedHalo}" stroke-width="2" />`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="52" viewBox="0 0 44 52" fill="none">${haloMarkup}<path d="M22 4C13.716 4 7 10.716 7 19c0 10.35 12.62 24.45 14.08 26.04a1.25 1.25 0 0 0 1.84 0C24.38 43.45 37 29.35 37 19c0-8.284-6.716-15-15-15Z" fill="${style.fill}" stroke="${style.pinBorder}" stroke-width="2.5"/><circle cx="22" cy="19" r="10.5" fill="${style.fill}"/><text x="22" y="23" text-anchor="middle" fill="${style.fg}" font-family="Satoshi, -apple-system, BlinkMacSystemFont, sans-serif" font-size="11.5" font-weight="700">${safeLabel}</text></svg>`;
}

export function buildMarkerSvgDataUrl(options: {
  label: string | number;
  category?: string | null;
  scheme?: ColorScheme | string | null;
  selected?: boolean;
}): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
    buildMarkerSvg(options)
  )}`;
}

/**
 * Builds Google Maps JS API v3 `MapOptions`.
 *
 * IMPORTANT: In Google Maps JS API, passing `mapId` silently disables the
 * client-side `styles` JSON array unless styles are configured in Google Cloud
 * Console. When `cloudMapId` is omitted (default), `mapId` is never set so our
 * version-controlled Light & Dark `styles` JSON array always renders cleanly.
 */
export function getWebGoogleMapOptions(
  scheme?: ColorScheme | string | null,
  cloudMapId?: string | null
): google.maps.MapOptions {
  const normalized = normalizeMapScheme(scheme);
  const theme = getMapTheme(normalized);
  const trimmedMapId = cloudMapId?.trim() || '';

  if (trimmedMapId) {
    return {
      ...DECLUTTERED_WEB_MAP_UI_OPTIONS,
      backgroundColor: theme.cartography.land,
      gestureHandling: 'greedy',
      mapId: trimmedMapId,
      colorScheme: normalized === 'dark' ? 'DARK' : 'LIGHT',
    } as google.maps.MapOptions;
  }

  return {
    ...DECLUTTERED_WEB_MAP_UI_OPTIONS,
    backgroundColor: theme.cartography.land,
    gestureHandling: 'greedy',
    styles: getMapStyles(normalized) as google.maps.MapTypeStyle[],
  };
}

export function buildMapThemeContrastPairs(
  theme: WanderSyncMapTheme
): readonly SemanticContrastPair[] {
  const s = theme.scheme;
  const c = theme.cartography;
  const p = (
    name: string,
    fg: string,
    bg: string,
    minRatio: 4.5 | 3.0,
    kind: 'normal-text' | 'large-text-or-ui'
  ): SemanticContrastPair => ({
    scheme: s,
    name: `[map-${s}] ${name}`,
    fg,
    bg,
    minRatio,
    kind,
  });

  return [
    p('labelPrimary on land', c.labelPrimary, c.land, 4.5, 'normal-text'),
    p('labelSecondary on land', c.labelSecondary, c.land, 4.5, 'normal-text'),
    p('parkLabel on parkFill', c.parkLabel, c.parkFill, 4.5, 'normal-text'),
    p('waterLabel on waterFill', c.waterLabel, c.waterFill, 4.5, 'normal-text'),
    p('transitStationLabel on land', c.transitStationLabel, c.land, 4.5, 'normal-text'),
    p(
      'route.primaryStroke on route.primaryCasing',
      theme.route.primaryStroke,
      theme.route.primaryCasing,
      3.0,
      'large-text-or-ui'
    ),
    p(
      'route.primaryStroke on land',
      theme.route.primaryStroke,
      c.land,
      3.0,
      'large-text-or-ui'
    ),
    p(
      'route.alternateStroke on route.alternateCasing',
      theme.route.alternateStroke,
      theme.route.alternateCasing,
      3.0,
      'large-text-or-ui'
    ),
    p(
      'chrome.controlFg on chrome.controlBg',
      theme.chrome.controlFg,
      theme.chrome.controlBg,
      4.5,
      'normal-text'
    ),
    p(
      'chrome.controlBorder on chrome.controlBg',
      theme.chrome.controlBorder,
      theme.chrome.controlBg,
      3.0,
      'large-text-or-ui'
    ),
    p(
      'chrome.activePillFg on chrome.activePillBg',
      theme.chrome.activePillFg,
      theme.chrome.activePillBg,
      4.5,
      'normal-text'
    ),
  ];
}

export const MAP_THEME_CONTRAST_PAIRS: readonly SemanticContrastPair[] = [
  ...buildMapThemeContrastPairs(LIGHT_MAP_THEME),
  ...buildMapThemeContrastPairs(DARK_MAP_THEME),
];

export { contrastRatio };
