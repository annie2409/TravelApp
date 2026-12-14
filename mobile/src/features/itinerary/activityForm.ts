import {
  resolveActivityTimeZone,
} from '../../lib/activityTimeZone.ts';
import {
  ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
  resolveActivityTitle,
  type SelectedPlaceSnapshot,
} from '../../lib/placeParser.ts';
import type { ResolvedMobilePlace } from '../../lib/locationSearch.ts';
import type { ItineraryItemInput } from '../../types/itinerary.ts';

export type ActivityFormValues = {
  editing: boolean;
  title: string;
  location: string;
  lat: number | null;
  lng: number | null;
  placeId: string;
  selectedPlace?: SelectedPlaceSnapshot | null;
  date: string;
  startTime: string;
  endTime: string;
  timeZone?: string | null;
  timeZoneManual?: boolean;
  systemTimeZone?: string | null;
  notes: string;
  category: string;
  status: string;
  budget?: number;
};

export async function prepareMobileActivitySubmission(
  values: ActivityFormValues,
  resolvePlace: (input: string) => Promise<ResolvedMobilePlace | null>
): Promise<{ payload?: ItineraryItemInput; error?: string }> {
  const dateValue = values.date.trim();
  const startValue = values.startTime.trim();
  const endValue = values.endTime.trim();

  if (dateValue && !/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    return { error: 'Date must be YYYY-MM-DD' };
  }
  if (startValue && !/^\d{1,2}:\d{2}$/.test(startValue)) {
    return { error: 'Start time must be HH:mm' };
  }
  if (endValue && !/^\d{1,2}:\d{2}$/.test(endValue)) {
    return { error: 'End time must be HH:mm' };
  }
  if (endValue && !startValue) {
    return { error: 'Add a start time before an end time' };
  }

  if (!values.title.trim() && !values.location.trim()) {
    return { error: ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE };
  }

  let finalLocation = values.location.trim();
  let finalLat = values.lat;
  let finalLng = values.lng;
  let finalPlaceId = values.placeId;
  let resolvedLinkName: string | undefined;

  const isMapsLinkOrPlaceId =
    Boolean(finalLocation) &&
    (isGoogleMapsUrlInput(finalLocation) || /^ChIJ[\w-]+$/.test(finalLocation));

  if (
    finalLocation &&
    (finalLat == null || finalLng == null || isMapsLinkOrPlaceId)
  ) {
    const resolved = await resolvePlace(finalLocation).catch(() => null);
    if (resolved) {
      if (isMapsLinkOrPlaceId) {
        resolvedLinkName = resolved.name;
        finalLocation = resolved.address || resolved.name;
      }
      if (resolved.lat != null && resolved.lng != null) {
        finalLat = resolved.lat;
        finalLng = resolved.lng;
      }
      if (!finalPlaceId && resolved.placeId) {
        finalPlaceId = resolved.placeId;
      }
    } else if (isGoogleMapsUrlInput(finalLocation)) {
      const parsed = parseGoogleMapsUrl(finalLocation);
      if (parsed.name) {
        resolvedLinkName = parsed.name;
        finalLocation = parsed.name;
      }
      if (parsed.lat != null && parsed.lng != null) {
        finalLat = parsed.lat;
        finalLng = parsed.lng;
      }
      if (!finalPlaceId && parsed.googlePlaceId) {
        finalPlaceId = parsed.googlePlaceId;
      }
    }
  }

  const finalTitle = resolveActivityTitle({
    title: values.title,
    location: finalLocation,
    selectedPlace: values.selectedPlace,
    resolvedLinkName,
  });

  if (!finalTitle) {
    return { error: ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE };
  }

  const resolvedTz = resolveActivityTimeZone({
    lat: finalLat,
    lng: finalLng,
    location: finalLocation,
    timeZone: values.timeZone ?? null,
    timeZoneManual: values.timeZoneManual ?? false,
    systemTimeZone: values.systemTimeZone,
  });

  return {
    payload: {
      title: finalTitle,
      location: values.editing ? finalLocation || null : finalLocation || undefined,
      lat: values.editing ? finalLat : finalLat ?? undefined,
      lng: values.editing ? finalLng : finalLng ?? undefined,
      placeId: values.editing ? finalPlaceId || null : finalPlaceId || undefined,
      date: dateValue || undefined,
      startTime: startValue || undefined,
      endTime: endValue || undefined,
      timeZone: resolvedTz.timeZone,
      timeZoneManual: resolvedTz.isManual,
      notes: values.notes.trim() || undefined,
      category: values.category,
      status: values.status,
      ...(values.budget !== undefined ? { budget: values.budget } : {}),
    },
  };
}
