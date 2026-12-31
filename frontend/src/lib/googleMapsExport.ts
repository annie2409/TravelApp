import { transferMinutes, type Transfer } from './services/dayRoutePlanner.ts';

export interface GoogleMapsTripInput {
  id?: string;
  name?: string | null;
  destination?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface GoogleMapsItemInput extends Transfer {
  id: string;
  title: string;
  location?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  dayIndex: number;
  order?: number | null;
  startTime?: string | null;
  endTime?: string | null;
  category?: string | null;
  status?: string | null;
  notes?: string | null;
  transportMode?: string | null;
}

export interface ExportableMapStop extends Transfer {
  id: string;
  title: string;
  location: string | null;
  lat: number | null;
  lng: number | null;
  hasCoords: boolean;
  googlePlaceId: string | null;
  dayIndex: number;
  order: number;
  startTime: string | null;
  endTime: string | null;
  category: string | null;
  status: string | null;
  notes: string | null;
  transportMode: string | null;
}

export interface GoogleMapsRouteChunk {
  index: number;
  startStopNumber: number;
  endStopNumber: number;
  label: string;
  transferLabel?: string;
  stops: ExportableMapStop[];
  url: string;
}

export interface DayGoogleMapsExport {
  dayIndex: number;
  dayNumber: number;
  isoDate: string;
  dateLabel: string;
  stops: ExportableMapStop[];
  primaryUrl: string;
  chunks: GoogleMapsRouteChunk[];
}

export interface TripGoogleMapsExportPlan {
  totalItems: number;
  totalStops: number;
  skippedWithoutLocation: number;
  exceedsSingleRouteLimit: boolean;
  showPerDayRoutes: boolean;
  primaryUrl: string | null;
  tripChunks: GoogleMapsRouteChunk[];
  days: DayGoogleMapsExport[];
  kmlFilename: string;
}

export type GoogleTravelMode = 'walking' | 'driving' | 'bicycling' | 'transit';

/**
 * Universal Google Maps Directions URLs support up to 10 total stops
 * (origin + up to 8 waypoints + destination) across web, iOS, and Android.
 */
export const MAX_GOOGLE_MAPS_STOPS = 10;

export const GOOGLE_MY_MAPS_URL = 'https://www.google.com/maps/d/';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SYNTHETIC_PLACE_ID_RE = /^(?:osm|query|coords|place):/i;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Parse trip start as a local calendar day without UTC date-only shift. */
export function parseTripStartLocal(startDate?: string | null): Date {
  const raw = startDate?.substring(0, 10);
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDaysLocal(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatShortDateLabel(date: Date): string {
  return `${SHORT_WEEKDAYS[date.getDay()]}, ${SHORT_MONTHS[date.getMonth()]} ${date.getDate()}`;
}

export function isGooglePlaceId(placeId?: string | null): string | null {
  const trimmed = placeId?.trim();
  if (!trimmed) return null;
  if (UUID_RE.test(trimmed)) return null;
  if (SYNTHETIC_PLACE_ID_RE.test(trimmed)) return null;
  if (/\s/.test(trimmed)) return null;
  return trimmed;
}

export function hasValidCoordinates(
  lat?: number | null,
  lng?: number | null
): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

function formatCoord(value: number): string {
  return Number(value.toFixed(6)).toString();
}

function coordPair(lat: number, lng: number): string {
  return `${formatCoord(lat)},${formatCoord(lng)}`;
}

function timeToMinutes(time?: string | null): number {
  if (!time) return Number.POSITIVE_INFINITY;
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return Number.POSITIVE_INFINITY;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return Number.POSITIVE_INFINITY;
  }
  return hours * 60 + minutes;
}

export function toExportableStops(
  items: GoogleMapsItemInput[]
): ExportableMapStop[] {
  const out: ExportableMapStop[] = [];

  for (const item of items) {
    const location = item.location?.trim() || null;
    const hasCoords = hasValidCoordinates(item.lat, item.lng);
    const googlePlaceId = isGooglePlaceId(item.placeId);

    if (!hasCoords && !location && !googlePlaceId) {
      continue;
    }

    out.push({
      id: item.id,
      title: item.title?.trim() || location || 'Activity',
      location,
      lat: hasCoords ? item.lat! : null,
      lng: hasCoords ? item.lng! : null,
      hasCoords,
      googlePlaceId,
      dayIndex: Math.max(0, item.dayIndex ?? 0),
      order: item.order ?? 0,
      startTime: item.startTime?.trim() || null,
      endTime: item.endTime?.trim() || null,
      category: item.category?.trim() || null,
      status: item.status?.trim() || null,
      notes: item.notes?.trim() || null,
      transportMode: item.transportMode?.trim() || null,
      travelKind: item.travelKind,
      travelMinutes: item.travelMinutes,
      travelToId: item.travelToId,
    });
  }

  return out.sort((a, b) => {
    if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
    if (a.order !== b.order) return a.order - b.order;
    return timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
  });
}

export function mapTransportModeToGoogleTravelMode(
  mode?: string | null,
  stopCount = 2
): GoogleTravelMode | null {
  const normalized = mode?.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized === 'walking') return 'walking';
  if (normalized === 'driving' || normalized === 'taxi / ride share') {
    return 'driving';
  }
  if (normalized === 'cycling' || normalized === 'bicycling') {
    return 'bicycling';
  }
  if (normalized === 'public transport' || normalized === 'transit' ||
      normalized === 'train' || normalized === 'bus') {
    // Google Maps Directions rejects transit mode when intermediate waypoints exist.
    return stopCount <= 2 ? 'transit' : null;
  }
  return null;
}

function transferKind(from: ExportableMapStop, to?: ExportableMapStop) {
  return to && from.dayIndex === to.dayIndex && transferMinutes(from, to) != null
    ? from.travelKind : null;
}

function formatStopValue(
  stop: ExportableMapStop,
  withPlaceId: boolean
): string {
  if (withPlaceId) {
    return (
      stop.location ||
      (stop.hasCoords ? coordPair(stop.lat!, stop.lng!) : stop.title)
    );
  }
  if (stop.hasCoords) {
    return coordPair(stop.lat!, stop.lng!);
  }
  return stop.location || stop.title;
}

/** Build a Google Maps Search URL for a single stop (opens native app on iOS/Android). */
export function buildGoogleMapsSingleStopUrl(stop: ExportableMapStop): string {
  const hasPlaceId = Boolean(stop.googlePlaceId);
  const query = formatStopValue(stop, hasPlaceId);
  const params = new URLSearchParams({
    api: '1',
    query,
  });
  if (stop.googlePlaceId) {
    params.set('query_place_id', stop.googlePlaceId);
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/**
 * Build a Google Maps URL for 1..10 stops:
 * - 1 stop: `maps/search/?api=1&query=...` (+ `query_place_id`)
 * - 2..10 stops: `maps/dir/?api=1&origin=...&destination=...` (+ `waypoints`, `*_place_id`, `travelmode`)
 */
export function buildGoogleMapsRouteUrl(
  stops: ExportableMapStop[],
  options?: { travelMode?: string | null }
): string | null {
  if (stops.length === 0) return null;
  if (stops.length === 1) {
    return buildGoogleMapsSingleStopUrl(stops[0]);
  }

  const capped = stops.slice(0, MAX_GOOGLE_MAPS_STOPS);
  const origin = capped[0];
  const destination = capped[capped.length - 1];
  const waypoints = capped.slice(1, -1);
  // A named transfer needs its own link. Never substitute a driving route.
  if (waypoints.length && capped.some((stop, i) => transferKind(stop, capped[i + 1]))) return null;
  const kind = waypoints.length ? null : transferKind(origin, destination);
  if (kind && !mapTransportModeToGoogleTravelMode(kind)) {
    return buildGoogleMapsSingleStopUrl(destination);
  }

  const params = new URLSearchParams({ api: '1' });
  params.set('origin', formatStopValue(origin, Boolean(origin.googlePlaceId)));
  if (origin.googlePlaceId) {
    params.set('origin_place_id', origin.googlePlaceId);
  }

  params.set(
    'destination',
    formatStopValue(destination, Boolean(destination.googlePlaceId))
  );
  if (destination.googlePlaceId) {
    params.set('destination_place_id', destination.googlePlaceId);
  }

  if (waypoints.length > 0) {
    const allHavePlaceIds = waypoints.every((w) => Boolean(w.googlePlaceId));
    params.set(
      'waypoints',
      waypoints.map((w) => formatStopValue(w, allHavePlaceIds)).join('|')
    );
    if (allHavePlaceIds) {
      params.set(
        'waypoint_place_ids',
        waypoints.map((w) => w.googlePlaceId!).join('|')
      );
    }
  }

  const resolvedMode = mapTransportModeToGoogleTravelMode(
    kind ?? options?.travelMode ?? origin.transportMode,
    capped.length
  );
  if (resolvedMode) {
    params.set('travelmode', resolvedMode);
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Each Maps URL accepts one mode. Transit also requires a direct pair of stops. */
export function chunkStopsForGoogleMaps(
  stops: ExportableMapStop[],
  options?: { travelMode?: string | null; prefix?: string }
): GoogleMapsRouteChunk[] {
  const chunks: GoogleMapsRouteChunk[] = [];
  const modeAt = (index: number) => options?.travelMode ?? stops[index].transportMode;
  for (let start = 0; start < stops.length;) {
    const kind = transferKind(stops[start], stops[start + 1]);
    const mode = modeAt(start);
    const limit = kind || mapTransportModeToGoogleTravelMode(mode) === 'transit' ? 2 : MAX_GOOGLE_MAPS_STOPS;
    let end = Math.min(start + 1, stops.length - 1);
    while (end < stops.length - 1 && end - start + 1 < limit) {
      const nextMode = modeAt(end);
      if (transferKind(stops[end], stops[end + 1]) || (nextMode && nextMode !== mode)) break;
      end++;
    }

    const slice = stops.slice(start, end + 1);
    const prefix = options?.prefix ? `${options.prefix} · ` : '';
    const pinOnly = kind && !mapTransportModeToGoogleTravelMode(kind);
    if (pinOnly && start === 0) {
      chunks.push({
        index: 0, startStopNumber: 1, endStopNumber: 1,
        label: prefix + 'Departure pin · Stop 1',
        stops: [stops[0]], url: buildGoogleMapsSingleStopUrl(stops[0]),
      });
    }
    const transferLabel = kind
      ? `${kind} · ${stops[start].travelMinutes} min · ${pinOnly ? 'Arrival pin · Stop' : 'Transit to stop'} ${end + 1}`
      : undefined;
    const part = `Part ${chunks.length + 1} (Stops ${start + 1}–${end + 1})` +
      (mode ? ` · ${mode}` : '');
    const count = `${slice.length} ${slice.length === 1 ? 'stop' : 'stops'}`;
    const single = options?.prefix ? `${options.prefix} (${count})` :
      slice.length === 1 ? 'Open in Google Maps' : `Open Route in Google Maps (${count})`;
    chunks.push({
      index: chunks.length,
      startStopNumber: start + 1,
      endStopNumber: end + 1,
      label: transferLabel ? prefix + transferLabel : slice.length === stops.length ? single : prefix + part,
      transferLabel,
      stops: slice,
      url: buildGoogleMapsRouteUrl(slice, options)!,
    });
    if (end === stops.length - 1) break;
    start = end; // Hand off at the previous link's destination.
  }
  return chunks;
}

export function tripKmlFilename(trip: GoogleMapsTripInput): string {
  const slug = (trip.name || 'trip')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const datePart =
    trip.startDate && /^\d{4}-\d{2}-\d{2}/.test(trip.startDate)
      ? trip.startDate.substring(0, 10)
      : formatIsoDate(new Date());
  return `${slug || 'trip'}-${datePart}.kml`;
}

/** Build the complete trip export plan (primary route, connected legs, and per-day routes). */
export function buildTripGoogleMapsExportPlan(
  trip: GoogleMapsTripInput,
  items: GoogleMapsItemInput[]
): TripGoogleMapsExportPlan {
  const stops = toExportableStops(items);
  const tripStart = parseTripStartLocal(trip.startDate);
  const tripChunks = chunkStopsForGoogleMaps(stops);

  const byDay = new Map<number, ExportableMapStop[]>();
  for (const stop of stops) {
    const list = byDay.get(stop.dayIndex) ?? [];
    list.push(stop);
    byDay.set(stop.dayIndex, list);
  }

  const days: DayGoogleMapsExport[] = [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([dayIndex, dayStops]) => {
      const date = addDaysLocal(tripStart, dayIndex);
      const dayNumber = dayIndex + 1;
      const chunks = chunkStopsForGoogleMaps(dayStops, {
        prefix: `Day ${dayNumber}`,
      });
      return {
        dayIndex,
        dayNumber,
        isoDate: formatIsoDate(date),
        dateLabel: formatShortDateLabel(date),
        stops: dayStops,
        primaryUrl: chunks[0].url,
        chunks,
      };
    });

  return {
    totalItems: items.length,
    totalStops: stops.length,
    skippedWithoutLocation: Math.max(0, items.length - stops.length),
    exceedsSingleRouteLimit: tripChunks.length > 1,
    showPerDayRoutes: days.length > 1 || stops.length > MAX_GOOGLE_MAPS_STOPS,
    primaryUrl: tripChunks[0]?.url ?? null,
    tripChunks,
    days,
    kmlFilename: tripKmlFilename(trip),
  };
}

/** Escape arbitrary user strings for strict XML 1.0 / KML 2.2 safety. */
export function escapeKmlXml(value: string): string {
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// KML uses aabbggrr hex color ordering.
const KML_CATEGORY_COLORS: Record<string, string> = {
  Attraction: 'ff953d5e',
  Food: 'ff1551b8',
  Hotel: 'ffa0561e',
  Shopping: 'ff62229d',
  Transport: 'ff565d2f',
  Other: 'ff535847',
};

function categoryStyleId(category?: string | null): string {
  const key = category && KML_CATEGORY_COLORS[category] ? category : 'Other';
  return `wandersync-${key.toLowerCase()}`;
}

/**
 * Generate a standards-compliant OGC KML 2.2 document for Google My Maps (`google.com/maps/d/`),
 * grouped into `<Folder>` layers per Trip Day with titles, times, categories, notes, and coordinates/addresses.
 */
export function buildTripGoogleMyMapsKml(
  trip: GoogleMapsTripInput,
  items: GoogleMapsItemInput[]
): string {
  const plan = buildTripGoogleMapsExportPlan(trip, items);
  const tripName = trip.name?.trim() || 'Trip';
  const docSummary = [
    trip.destination?.trim() ? `Destination: ${trip.destination.trim()}` : null,
    trip.startDate?.substring(0, 10)
      ? `Dates: ${trip.startDate.substring(0, 10)}${
          trip.endDate?.substring(0, 10)
            ? ` to ${trip.endDate.substring(0, 10)}`
            : ''
        }`
      : null,
    'Exported from WanderSync for Google My Maps',
  ]
    .filter(Boolean)
    .join(' · ');

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeKmlXml(tripName)}</name>`,
    `    <description>${escapeKmlXml(docSummary)}</description>`,
  ];

  for (const [category, aabbggrr] of Object.entries(KML_CATEGORY_COLORS)) {
    lines.push(`    <Style id="wandersync-${category.toLowerCase()}">`);
    lines.push('      <IconStyle>');
    lines.push(`        <color>${aabbggrr}</color>`);
    lines.push('        <scale>1.05</scale>');
    lines.push('      </IconStyle>');
    lines.push('    </Style>');
  }

  for (const day of plan.days) {
    const folderTitle = `Day ${day.dayNumber} — ${day.dateLabel} (${day.isoDate})`;
    lines.push('    <Folder>');
    lines.push(`      <name>${escapeKmlXml(folderTitle)}</name>`);

    for (const stop of day.stops) {
      const timeRange =
        [stop.startTime, stop.endTime].filter(Boolean).join(' – ') || 'All day';
      const displayName = stop.startTime
        ? `${stop.startTime} · ${stop.title}`
        : stop.title;

      const descLines = [
        `Day ${day.dayNumber} (${day.isoDate}) · ${timeRange}`,
        stop.category ? `Category: ${stop.category}` : null,
        stop.status ? `Status: ${stop.status}` : null,
        stop.location ? `Location: ${stop.location}` : null,
        stop.notes ? `Notes: ${stop.notes}` : null,
      ].filter((part): part is string => Boolean(part));

      lines.push('      <Placemark>');
      lines.push(`        <name>${escapeKmlXml(displayName)}</name>`);
      lines.push(`        <styleUrl>#${categoryStyleId(stop.category)}</styleUrl>`);
      lines.push(
        `        <description>${escapeKmlXml(descLines.join('\n'))}</description>`
      );

      if (stop.location && !stop.hasCoords) {
        lines.push(`        <address>${escapeKmlXml(stop.location)}</address>`);
      }

      lines.push('        <ExtendedData>');
      lines.push(
        `          <Data name="Day"><value>${escapeKmlXml(`Day ${day.dayNumber} (${day.isoDate})`)}</value></Data>`
      );
      lines.push(
        `          <Data name="Time"><value>${escapeKmlXml(timeRange)}</value></Data>`
      );
      if (stop.category) {
        lines.push(
          `          <Data name="Category"><value>${escapeKmlXml(stop.category)}</value></Data>`
        );
      }
      if (stop.status) {
        lines.push(
          `          <Data name="Status"><value>${escapeKmlXml(stop.status)}</value></Data>`
        );
      }
      if (stop.location) {
        lines.push(
          `          <Data name="Location"><value>${escapeKmlXml(stop.location)}</value></Data>`
        );
      }
      if (stop.notes) {
        lines.push(
          `          <Data name="Notes"><value>${escapeKmlXml(stop.notes)}</value></Data>`
        );
      }
      if (stop.googlePlaceId) {
        lines.push(
          `          <Data name="GooglePlaceId"><value>${escapeKmlXml(stop.googlePlaceId)}</value></Data>`
        );
      }
      lines.push('        </ExtendedData>');

      if (stop.hasCoords) {
        // KML Point coordinates order is longitude,latitude,altitude.
        lines.push('        <Point>');
        lines.push(
          `          <coordinates>${formatCoord(stop.lng!)},${formatCoord(stop.lat!)},0</coordinates>`
        );
        lines.push('        </Point>');
      }

      lines.push('      </Placemark>');
    }

    lines.push('    </Folder>');
  }

  lines.push('  </Document>');
  lines.push('</kml>');
  return lines.join('\n') + '\n';
}

/** Trigger a browser download of the Google My Maps `.kml` file and return its filename. */
export function downloadTripGoogleMyMapsKml(
  trip: GoogleMapsTripInput,
  items: GoogleMapsItemInput[]
): string {
  const kml = buildTripGoogleMyMapsKml(trip, items);
  const filename = tripKmlFilename(trip);
  const blob = new Blob([kml], {
    type: 'application/vnd.google-earth.kml+xml;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return filename;
}
