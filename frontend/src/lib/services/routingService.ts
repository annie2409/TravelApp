// frontend/src/lib/services/routingService.ts

export interface LocationPoint {
  lat: number;
  lng: number;
}

export interface RouteEstimate {
  transportMode: string;
  googleMode: string;
  duration: string | null; // e.g. "≈ 30 min"
  durationMinutes: number | null; // e.g. 30
  distance: string | null; // e.g. "6.5 km"
  summary: string | null; // e.g. "Train + Metro", "Fastest available route", or "Estimated"
  isFallbackEstimate: boolean; // true if generated via intelligent fallback
  unavailable: boolean; // true only if coordinates/routes fail completely
  fallbackMessage?: string;
  googleMapsUrl: string;
}

/**
 * Normalizes Google Maps vehicle types into simple user-facing vehicle names.
 */
function parseVehicleType(vehicleType?: string, vehicleName?: string): string {
  const type = (vehicleType || '').toUpperCase();
  const name = (vehicleName || '').toLowerCase();

  if (type.includes('SUBWAY') || type.includes('METRO') || name.includes('metro') || name.includes('subway')) {
    return 'Metro';
  }
  if (type.includes('TRAIN') || type.includes('RAIL') || type.includes('MONORAIL') || name.includes('train') || name.includes('rail')) {
    return 'Train';
  }
  if (type.includes('BUS') || name.includes('bus')) {
    return 'Bus';
  }
  if (type.includes('TRAM') || type.includes('FUNICULAR') || type.includes('CABLE') || name.includes('tram')) {
    return 'Tram';
  }
  if (type.includes('FERRY') || name.includes('ferry') || name.includes('boat')) {
    return 'Ferry';
  }

  if (vehicleName) {
    return vehicleName.charAt(0).toUpperCase() + vehicleName.slice(1);
  }

  return 'Transit';
}

/**
 * Formats duration text to include the '≈' prefix as specified in requirements.
 */
function formatDurationText(rawText: string): string {
  if (!rawText) return '';
  const cleaned = rawText.replace(/mins?/, 'min').replace(/hours?/, 'hr');
  return cleaned.startsWith('≈') ? cleaned : `≈ ${cleaned}`;
}

/**
 * Extracts minutes integer from duration for schedule conflict checks.
 */
export function parseDurationMinutes(text: string | null): number | null {
  if (!text) return null;
  let mins = 0;
  const hourMatch = text.match(/(\d+)\s*h/i);
  const minMatch = text.match(/(\d+)\s*m/i);

  if (hourMatch) mins += parseInt(hourMatch[1], 10) * 60;
  if (minMatch) mins += parseInt(minMatch[1], 10);

  if (mins === 0) {
    const rawNum = text.match(/\d+/);
    if (rawNum) mins = parseInt(rawNum[0], 10);
  }

  return mins || null;
}

/**
 * Helper to fetch driving route fallback when direct public transport route is unavailable.
 */
function fetchDrivingFallback(
  directionsService: google.maps.DirectionsService,
  origin: LocationPoint,
  destination: LocationPoint
): Promise<{ driveMins: number | null; distanceText: string | null }> {
  return new Promise((resolve) => {
    directionsService.route(
      {
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (res, status) => {
        if (status === 'OK' && res?.routes?.[0]?.legs?.[0]) {
          const leg = res.routes[0].legs[0];
          const driveMins = leg.duration?.value
            ? Math.round(leg.duration.value / 60)
            : parseDurationMinutes(leg.duration?.text || null);
          resolve({
            driveMins,
            distanceText: leg.distance?.text || null,
          });
        } else {
          resolve({ driveMins: null, distanceText: null });
        }
      }
    );
  });
}

/**
 * Main travel route calculation service with intelligent fallback for public transport.
 */
export async function calculateTravelRoute(
  origin: LocationPoint,
  destination: LocationPoint,
  mode: string = 'Public Transport'
): Promise<RouteEstimate> {
  const modeMap: Record<string, { googleMode: string; param: string }> = {
    'Walking': { googleMode: 'WALKING', param: 'walking' },
    'Public Transport': { googleMode: 'TRANSIT', param: 'transit' },
    'Driving': { googleMode: 'DRIVING', param: 'driving' },
    'Taxi / Ride Share': { googleMode: 'DRIVING', param: 'driving' },
    'Cycling': { googleMode: 'BICYCLING', param: 'bicycling' },
  };

  const selected = modeMap[mode] || modeMap['Public Transport'];
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&travelmode=${selected.param}`;

  if (typeof window === 'undefined' || !window.google || !window.google.maps) {
    return {
      transportMode: mode,
      googleMode: selected.googleMode,
      duration: null,
      durationMinutes: null,
      distance: null,
      summary: null,
      isFallbackEstimate: false,
      unavailable: true,
      fallbackMessage: 'Route estimate is unavailable for these locations.',
      googleMapsUrl,
    };
  }

  const directionsService = new google.maps.DirectionsService();
  const googleMode = (google.maps.TravelMode as any)[selected.googleMode] || google.maps.TravelMode.TRANSIT;

  return new Promise<RouteEstimate>((resolve) => {
    directionsService.route(
      {
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode: googleMode,
        provideRouteAlternatives: mode === 'Public Transport',
      },
      async (result, status) => {
        if (status === 'OK' && result?.routes && result.routes.length > 0) {
          // Find the fastest route by duration
          let fastestRoute = result.routes[0];
          let minDurationValue = fastestRoute.legs[0]?.duration?.value ?? Infinity;

          for (let i = 1; i < result.routes.length; i++) {
            const legDuration = result.routes[i].legs[0]?.duration?.value ?? Infinity;
            if (legDuration < minDurationValue) {
              minDurationValue = legDuration;
              fastestRoute = result.routes[i];
            }
          }

          const leg = fastestRoute.legs[0];
          const rawDurationText = leg.duration?.text || '';
          const durationFormatted = formatDurationText(rawDurationText);
          const durationMins = leg.duration?.value ? Math.round(leg.duration.value / 60) : parseDurationMinutes(rawDurationText);
          const distanceText = leg.distance?.text || null;

          let summary: string | null = null;

          if (mode === 'Public Transport') {
            const vehicleTypes: string[] = [];

            if (leg.steps) {
              leg.steps.forEach((step) => {
                const stepMode = step.travel_mode;
                const transitDetails = (step as any).transit_details || (step as any).transit;

                if (String(stepMode).toUpperCase() === 'TRANSIT' || transitDetails) {
                  const line = transitDetails?.line;
                  const vehicle = line?.vehicle;
                  const typeName = parseVehicleType(vehicle?.type, vehicle?.name || line?.vehicle_type);

                  if (typeName && (vehicleTypes.length === 0 || vehicleTypes[vehicleTypes.length - 1] !== typeName)) {
                    vehicleTypes.push(typeName);
                  }
                }
              });
            }

            if (vehicleTypes.length > 0) {
              summary = vehicleTypes.join(' + ');
            } else {
              summary = 'Fastest available route';
            }
          } else {
            summary = 'Fastest available route';
          }

          resolve({
            transportMode: mode,
            googleMode: selected.googleMode,
            duration: durationFormatted,
            durationMinutes: durationMins,
            distance: distanceText,
            summary,
            isFallbackEstimate: false,
            unavailable: false,
            googleMapsUrl,
          });
        } else if (mode === 'Public Transport') {
          // Intelligent Fallback for Public Transport when direct transit routes return no result
          const { driveMins, distanceText } = await fetchDrivingFallback(directionsService, origin, destination);

          if (driveMins !== null && driveMins > 0) {
            // Formula: driveMins * 1.45 + 5 mins buffer for transfers/wait
            const estMins = Math.max(5, Math.round(driveMins * 1.45 + 5));
            const durationFormatted = `≈ ${estMins} min`;

            resolve({
              transportMode: mode,
              googleMode: selected.googleMode,
              duration: durationFormatted,
              durationMinutes: estMins,
              distance: distanceText,
              summary: 'Estimated',
              isFallbackEstimate: true,
              unavailable: false,
              googleMapsUrl,
            });
          } else {
            resolve({
              transportMode: mode,
              googleMode: selected.googleMode,
              duration: null,
              durationMinutes: null,
              distance: null,
              summary: null,
              isFallbackEstimate: false,
              unavailable: true,
              fallbackMessage: 'Route estimate is unavailable for these locations.',
              googleMapsUrl,
            });
          }
        } else {
          // Non-transit mode unavailable
          resolve({
            transportMode: mode,
            googleMode: selected.googleMode,
            duration: null,
            durationMinutes: null,
            distance: null,
            summary: null,
            isFallbackEstimate: false,
            unavailable: true,
            fallbackMessage: 'Route estimate is unavailable for these locations.',
            googleMapsUrl,
          });
        }
      }
    );
  });
}
