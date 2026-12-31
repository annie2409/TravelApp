'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GoogleMap, Marker, Polyline } from '@react-google-maps/api';
import { addDays, format } from 'date-fns';
import { ItineraryItem } from '@/types';
import { useTripStore } from '@/lib/stores/tripStore';
import { useThemeStore } from '@/lib/stores/themeStore';
import {
  getCategoryBadgeClasses,
  getCategorySolidColor,
  getStatusBadgeClasses,
} from '@/lib/designTokens';
import {
  buildMarkerSvgDataUrl,
  getMapStyles,
  getMapTheme,
  getRoutePolylineStyle,
  getWebGoogleMapOptions,
  type WanderSyncMapTheme,
} from '@/lib/mapTheme';
import {
  googleMapsLoader,
  isGoogleMapsAuthFailed,
  onGoogleMapsAuthFailure,
} from '@/lib/maps';
import GooglePlaceModal from './GooglePlaceModal';
import SmartSequence from './SmartSequence';
import type { TransportModeName } from '@/lib/services/dayRoutePlanner';
import type { SequenceEntry } from '@/lib/services/smartSequence';

interface Props {
  items: ItineraryItem[];
  tripId: string;
  tripStartDate?: string | null;
  initialDay?: number;
  embedded?: boolean;
  defaultMode?: TransportModeName;
  onReorder?: (entries: SequenceEntry[]) => void;
}

const mapContainerStyle = {
  width: '100%',
  height: '100%',
};

export default function MapComponent({ embedded = false, initialDay, items, tripId, tripStartDate, defaultMode, onReorder }: Props) {
  const scheme = useThemeStore((s) => s.scheme);
  const [isLoaded, setIsLoaded] = useState(false);
  const [mapKeyUnavailable, setMapKeyUnavailable] = useState(false);
  const [activeDay, setActiveDay] = useState<'all' | number>(initialDay ?? 'all');
  const [previewZoom, setPreviewZoom] = useState(1);

  const mapTheme = useMemo(() => getMapTheme(scheme), [scheme]);
  const mapOptions = useMemo(
    () =>
      getWebGoogleMapOptions(
        scheme,
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID
      ),
    [scheme]
  );
  const routeStyle = useMemo(
    () =>
      getRoutePolylineStyle(
        scheme,
        activeDay === 'all' ? 'primary' : 'alternate'
      ),
    [scheme, activeDay]
  );

  useEffect(() => {
    const unsubscribe = onGoogleMapsAuthFailure(() => {
      setMapKeyUnavailable(true);
    });

    if (
      !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
      isGoogleMapsAuthFailed()
    ) {
      setMapKeyUnavailable(true);
      return unsubscribe;
    }

    let active = true;
    googleMapsLoader
      .load()
      .then(() => {
        if (!active) return;
        if (isGoogleMapsAuthFailed()) {
          setMapKeyUnavailable(true);
        } else {
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (active) setMapKeyUnavailable(true);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const mapRef = useRef<google.maps.Map | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<ItineraryItem | null>(
    null
  );
  const [selectedPlaceInfo, setSelectedPlaceInfo] =
    useState<ItineraryItem | null>(null);

  const tripStartDateObj = useMemo(() => {
    if (!tripStartDate) return null;
    const datePart = tripStartDate.split('T')[0];
    return new Date(`${datePart}T00:00:00`);
  }, [tripStartDate]);

  const focusedItemId = useTripStore((s) => s.focusedItemId);
  const setFocusedItemId = useTripStore((s) => s.setFocusedItemId);

  const locatedItems = useMemo(() => {
    return items
      .filter(
        (i): i is ItineraryItem & { lat: number; lng: number } =>
          typeof i.lat === 'number' &&
          Number.isFinite(i.lat) &&
          typeof i.lng === 'number' &&
          Number.isFinite(i.lng)
      )
      .sort((a, b) => a.dayIndex - b.dayIndex || a.order - b.order);
  }, [items]);

  const availableDays = useMemo(() => {
    return Array.from(new Set(locatedItems.map((i) => i.dayIndex))).sort(
      (a, b) => a - b
    );
  }, [locatedItems]);

  useEffect(() => {
    if (activeDay !== 'all' && !availableDays.includes(activeDay)) {
      setActiveDay('all');
    }
  }, [activeDay, availableDays]);

  const visibleItems = useMemo(() => {
    if (activeDay === 'all') return locatedItems;
    return locatedItems.filter((i) => i.dayIndex === activeDay);
  }, [locatedItems, activeDay]);

  const defaultCenter = useMemo(() => {
    if (visibleItems.length > 0) {
      return { lat: visibleItems[0].lat, lng: visibleItems[0].lng };
    }
    if (locatedItems.length > 0) {
      return { lat: locatedItems[0].lat, lng: locatedItems[0].lng };
    }
    return { lat: 35.6762, lng: 139.6503 };
  }, [visibleItems, locatedItems]);

  const routePath = useMemo(
    () => visibleItems.map((item) => ({ lat: item.lat, lng: item.lng })),
    [visibleItems]
  );

  // Sync initial selection so travelers immediately see the stop preview card
  useEffect(() => {
    if (visibleItems.length === 0) {
      setSelectedMarker(null);
      return;
    }
    setSelectedMarker((prev) => {
      return visibleItems.find(item => item.id === prev?.id) ?? visibleItems[0];
    });
  }, [visibleItems]);

  // Live-update Google Map style array & decluttered UI options on Light/Dark switch
  useEffect(() => {
    if (isLoaded && !mapKeyUnavailable && mapRef.current) {
      mapRef.current.setOptions(mapOptions);
    }
  }, [isLoaded, mapKeyUnavailable, mapOptions]);

  const fitVisibleStops = useCallback(() => {
    setPreviewZoom(1);
    if (
      !isLoaded ||
      mapKeyUnavailable ||
      !mapRef.current ||
      typeof window === 'undefined' ||
      !window.google?.maps
    ) {
      return;
    }
    if (visibleItems.length === 0) {
      mapRef.current.panTo({ lat: 35.6762, lng: 139.6503 });
      mapRef.current.setZoom(12);
      return;
    }
    const bounds = new window.google.maps.LatLngBounds();
    visibleItems.forEach((item) => {
      bounds.extend({ lat: item.lat, lng: item.lng });
    });
    mapRef.current.fitBounds(bounds, mapTheme.padding.default);
    if (visibleItems.length === 1) {
      mapRef.current.setZoom(14);
    }
  }, [isLoaded, mapKeyUnavailable, visibleItems, mapTheme]);

  // Focus map on selected activity when redirected from Itinerary
  useEffect(() => {
    if (!focusedItemId) return;
    const item = locatedItems.find((i) => i.id === focusedItemId);
    if (item) {
      setActiveDay('all');
      setSelectedMarker(item);
      if (isLoaded && !mapKeyUnavailable && mapRef.current) {
        mapRef.current.panTo({ lat: item.lat, lng: item.lng });
        mapRef.current.setZoom(15);
      }
      setFocusedItemId(null);
    }
  }, [
    isLoaded,
    mapKeyUnavailable,
    focusedItemId,
    locatedItems,
    setFocusedItemId,
  ]);

  useEffect(() => {
    if (isLoaded && !mapKeyUnavailable && visibleItems.length > 0) {
      fitVisibleStops();
    }
  }, [isLoaded, mapKeyUnavailable, visibleItems, fitVisibleStops]);

  const handleMapLoad = (map: google.maps.Map) => {
    mapRef.current = map;
    map.setOptions({
      ...mapOptions,
      styles: getMapStyles(scheme) as google.maps.MapTypeStyle[],
    });
  };

  const handleZoomBy = (delta: number) => {
    if (isLoaded && !mapKeyUnavailable && mapRef.current) {
      const current = mapRef.current.getZoom() ?? 12;
      mapRef.current.setZoom(Math.min(20, Math.max(3, current + delta)));
      return;
    }
    setPreviewZoom((z) =>
      Math.min(2.2, Math.max(0.75, Number((z + delta * 0.2).toFixed(2))))
    );
  };

  const handleSelectStop = (item: ItineraryItem & { lat: number; lng: number }) => {
    setSelectedMarker(item);
    if (isLoaded && !mapKeyUnavailable && mapRef.current) {
      mapRef.current.panTo({ lat: item.lat, lng: item.lng });
      const currentZoom = mapRef.current.getZoom() ?? 13;
      if (currentZoom < 14) {
        mapRef.current.setZoom(14);
      }
    }
  };

  const getMarkerIcon = (
    item: ItineraryItem,
    stopNumber: number,
    selected: boolean
  ): google.maps.Icon | undefined => {
    if (typeof window === 'undefined' || !window.google?.maps) return undefined;
    const width = selected ? 48 : 40;
    const height = selected ? 56 : 47;
    return {
      url: buildMarkerSvgDataUrl({
        label: stopNumber,
        category: item.category,
        scheme,
        selected,
      }),
      scaledSize: new window.google.maps.Size(width, height),
      anchor: new window.google.maps.Point(width / 2, height - 5),
    };
  };

  const selectedIndex = selectedMarker
    ? visibleItems.findIndex((i) => i.id === selectedMarker.id)
    : -1;

  const stepSelectedStop = (offset: number) => {
    if (visibleItems.length === 0) return;
    const nextIdx =
      selectedIndex < 0
        ? 0
        : (selectedIndex + offset + visibleItems.length) % visibleItems.length;
    handleSelectStop(visibleItems[nextIdx]);
  };

  return (
    <div className="space-y-4">
      {!embedded && <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base sm:text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Interactive Trip Map
        </h2>
        {onReorder && (
          <SmartSequence key={`${tripId}:${activeDay}`} items={items} day={activeDay}
            tripId={tripId} tripStartDate={tripStartDate} defaultMode={defaultMode} onReorder={onReorder} />
        )}
      </div>}

      {/* Map Frame */}
      <div
        data-testid="wandersync-map-frame"
        data-map-scheme={scheme}
        data-map-theme-name={mapTheme.name}
        style={{ backgroundColor: mapTheme.cartography.land }}
        className={`relative rounded-2xl overflow-hidden border border-[var(--border)] shadow-sm ${embedded
          ? 'h-[clamp(240px,calc(100dvh-440px),520px)]' : 'h-[min(480px,54dvh)] min-h-[380px]'}`}
      >
        {mapKeyUnavailable ? (
          <WanderSyncCartographicSurface
            items={visibleItems}
            selectedId={selectedMarker?.id ?? null}
            onSelectStop={handleSelectStop}
            mapTheme={mapTheme}
            routeStyle={routeStyle}
            zoomScale={previewZoom}
          />
        ) : !isLoaded ? (
          <div
            style={{ backgroundColor: mapTheme.cartography.land }}
            className="w-full h-full flex items-center justify-center"
          >
            <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <GoogleMap
            mapContainerStyle={mapContainerStyle}
            center={defaultCenter}
            zoom={12}
            onLoad={handleMapLoad}
            options={mapOptions}
          >
            {routePath.length > 1 && (
              <>
                <Polyline
                  path={routePath}
                  options={{
                    strokeColor: routeStyle.casingColor,
                    strokeOpacity: 0.95,
                    strokeWeight: routeStyle.casingWidth,
                    clickable: false,
                    zIndex: 1,
                  }}
                />
                <Polyline
                  path={routePath}
                  options={{
                    strokeColor: routeStyle.strokeColor,
                    strokeOpacity: 1,
                    strokeWeight: routeStyle.strokeWidth,
                    clickable: false,
                    zIndex: 2,
                  }}
                />
              </>
            )}

            {visibleItems.map((item, idx) => {
              const selected = selectedMarker?.id === item.id;
              return (
                <Marker
                  key={item.id}
                  position={{ lat: item.lat, lng: item.lng }}
                  onClick={() => handleSelectStop(item)}
                  icon={getMarkerIcon(item, idx + 1, selected)}
                  title={`${idx + 1}. ${item.title}`}
                  zIndex={selected ? 20 : idx + 3}
                />
              );
            })}
          </GoogleMap>
        )}

        {/* Layer 5: Floating Day Filter Pills (top-left) */}
        {!embedded && availableDays.length > 0 && (
          <div
            role="group"
            aria-label="Filter map stops by day"
            className="absolute top-3 left-3 right-[4.25rem] z-20 flex items-center gap-2 overflow-x-auto pb-1"
          >
            <button
              type="button"
              onClick={() => setActiveDay('all')}
              aria-pressed={activeDay === 'all'}
              className={`min-h-11 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm whitespace-nowrap transition-colors ${
                activeDay === 'all'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-[var(--accent-primary)]'
                  : 'bg-[var(--surface)]/95 backdrop-blur-md text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              All Days
            </button>
            {availableDays.map((dayIdx) => {
              const isSelected = activeDay === dayIdx;
              return (
                <button
                  key={dayIdx}
                  type="button"
                  onClick={() => setActiveDay(dayIdx)}
                  aria-pressed={isSelected}
                  className={`min-h-11 px-3 py-2 rounded-xl text-xs font-semibold border shadow-sm whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-[var(--accent-primary)]'
                      : 'bg-[var(--surface)]/95 backdrop-blur-md text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  Day {dayIdx + 1}
                </button>
              );
            })}
          </div>
        )}

        {/* Layer 5: Custom WanderSync Zoom & Fit Controls (top-right) */}
        <div
          role="group"
          aria-label="Map camera controls"
          className="absolute top-3 right-3 z-20 flex flex-col gap-2"
        >
          <button
            type="button"
            onClick={fitVisibleStops}
            aria-label="Fit trip to view"
            title="Fit trip to view"
            className="size-11 rounded-xl bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] shadow-sm flex items-center justify-center transition-colors"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
          </button>

          <div className="flex flex-col rounded-xl overflow-hidden bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] shadow-sm">
            <button
              type="button"
              onClick={() => handleZoomBy(1)}
              aria-label="Zoom in"
              title="Zoom in"
              className="size-11 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-center border-b border-[var(--border-subtle)] transition-colors"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => handleZoomBy(-1)}
              aria-label="Zoom out"
              title="Zoom out"
              className="size-11 text-base font-bold text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] flex items-center justify-center transition-colors"
            >
              −
            </button>
          </div>
        </div>

        {(isLoaded || mapKeyUnavailable) && locatedItems.length === 0 && (
          <div className="absolute bottom-6 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] px-4 py-2.5 rounded-xl shadow-md pointer-events-none z-10 flex items-center gap-2 max-w-full sm:max-w-md">
            <span className="text-sm shrink-0" aria-hidden="true">
              📍
            </span>
            <p className="text-xs text-[var(--text-primary)] font-semibold">
              No activity locations mapped yet. Add locations to see them here.
            </p>
          </div>
        )}
      </div>

      {/* Keep the selection outside the map so it never blocks another pin. */}
      {selectedMarker && (
        <SelectedStopCard
          selectedMarker={selectedMarker}
          stopNumber={selectedIndex >= 0 ? selectedIndex + 1 : 1}
          totalStops={visibleItems.length}
          tripStartDateObj={tripStartDateObj}
          onClose={() => setSelectedMarker(null)}
          onPrev={() => stepSelectedStop(-1)}
          onNext={() => stepSelectedStop(1)}
          onViewInfo={setSelectedPlaceInfo}
        />
      )}

      {/* Ordered Stop Sequence Strip */}
      {!embedded && visibleItems.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {visibleItems.map((item, idx) => {
            const isSelected = selectedMarker?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectStop(item)}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] shadow-xs'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border)] bg-[var(--surface)]'
                }`}
              >
                <div
                  style={{
                    backgroundColor: getCategorySolidColor(item.category),
                  }}
                  className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center flex-shrink-0 shadow-xs"
                >
                  {idx + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    Day {item.dayIndex + 1}
                    {item.location ? ` · ${item.location}` : ''}
                  </p>
                </div>
                <span
                  className={`badge text-[9px] px-2 py-0.5 shrink-0 ${getCategoryBadgeClasses(
                    item.category
                  )}`}
                >
                  {item.category || 'Attraction'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {selectedPlaceInfo && (
        <GooglePlaceModal
          placeId={selectedPlaceInfo.placeId}
          locationName={selectedPlaceInfo.location}
          title={selectedPlaceInfo.title}
          onClose={() => setSelectedPlaceInfo(null)}
        />
      )}
    </div>
  );
}

interface CartographicSurfaceProps {
  items: Array<ItineraryItem & { lat: number; lng: number }>;
  selectedId: string | null;
  onSelectStop: (item: ItineraryItem & { lat: number; lng: number }) => void;
  mapTheme: WanderSyncMapTheme;
  routeStyle: ReturnType<typeof getRoutePolylineStyle>;
  zoomScale: number;
}

/**
 * Interactive 5-layer WanderSync cartographic vector canvas rendered when a
 * browser Google Maps JS tile key is unavailable or restricted, guaranteeing
 * identical Light ("Warm Linen & Coastal Sage") & Dark ("Botanical Night Pine")
 * visuals, cased routes, and clickable stop pins in every environment.
 */
function WanderSyncCartographicSurface({
  items,
  selectedId,
  onSelectStop,
  mapTheme,
  routeStyle,
  zoomScale,
}: CartographicSurfaceProps) {
  const c = mapTheme.cartography;

  const projectedStops = useMemo(() => {
    if (items.length === 0) return [];
    if (items.length === 1) {
      return [{ item: items[0], x: 500, y: 245 }];
    }
    let minLat = items[0].lat;
    let maxLat = items[0].lat;
    let minLng = items[0].lng;
    let maxLng = items[0].lng;
    for (const item of items) {
      minLat = Math.min(minLat, item.lat);
      maxLat = Math.max(maxLat, item.lat);
      minLng = Math.min(minLng, item.lng);
      maxLng = Math.max(maxLng, item.lng);
    }
    const latSpan = Math.max(maxLat - minLat, 0.015);
    const lngSpan = Math.max(maxLng - minLng, 0.015);

    return items.map((item) => {
      const normX = (item.lng - minLng) / lngSpan;
      const normY = 1 - (item.lat - minLat) / latSpan;
      const baseX = 240 + normX * 540;
      const baseY = 208 + normY * 204;
      const cx = 510;
      const cy = 310;
      return {
        item,
        x: Math.min(900, Math.max(110, cx + (baseX - cx) * zoomScale)),
        y: Math.min(490, Math.max(202, cy + (baseY - cy) * zoomScale)),
      };
    });
  }, [items, zoomScale]);

  const polylinePoints = projectedStops
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div
      data-testid="wandersync-vector-map-surface"
      className="relative w-full h-full select-none overflow-hidden"
      style={{ backgroundColor: c.land }}
    >
      <svg
        viewBox="0 0 1000 560"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-label="WanderSync themed trip map canvas"
      >
        {/* Layer 1: Base warm-linen / night-pine land */}
        <rect width="1000" height="560" fill={c.land} />

        {/* Urban man-made city blocks */}
        <g fill={c.manMade} stroke={c.manMadeStroke} strokeWidth="1.2">
          <rect x="60" y="70" width="180" height="120" rx="10" />
          <rect x="265" y="65" width="210" height="135" rx="10" />
          <rect x="505" y="75" width="195" height="115" rx="10" />
          <rect x="85" y="220" width="205" height="145" rx="10" />
          <rect x="315" y="225" width="230" height="150" rx="10" />
          <rect x="570" y="215" width="165" height="135" rx="10" />
          <rect x="120" y="395" width="240" height="115" rx="10" />
          <rect x="390" y="400" width="220" height="110" rx="10" />
        </g>

        {/* Botanical-sage / deep-moss parks & reserves (preserved POI layer) */}
        <path
          d="M175 110 C235 92, 315 112, 330 162 C345 210, 278 242, 212 228 C158 216, 132 142, 175 110 Z"
          fill={c.parkFill}
        />
        <path
          d="M525 255 C575 238, 650 258, 662 308 C672 348, 616 376, 558 364 C508 354, 492 282, 525 255 Z"
          fill={c.parkFill}
        />

        {/* Calm coastal sage-mist / abyssal harbor water */}
        <path
          d="M740 0 L1000 0 L1000 560 L635 560 C668 470, 702 418, 690 342 C678 265, 748 205, 735 122 C726 62, 748 28, 740 0 Z"
          fill={c.waterFill}
        />
        <path
          d="M0 495 C180 468, 355 512, 545 485 C625 472, 685 505, 760 560 L0 560 Z"
          fill={c.waterFill}
          opacity="0.88"
        />

        {/* Subtle transit rail line */}
        <path
          d="M40 310 Q 340 275, 695 190"
          fill="none"
          stroke={c.transitLine}
          strokeWidth="3"
          strokeDasharray="6 6"
        />

        {/* Local & arterial road grid with crisp casings */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M0 198 L755 198 M0 375 L700 375 M252 0 L252 515 M492 0 L492 505"
            stroke={c.roadCasing}
            strokeWidth="10"
          />
          <path
            d="M0 198 L755 198 M0 375 L700 375 M252 0 L252 515 M492 0 L492 505"
            stroke={c.roadArterialFill}
            strokeWidth="7"
          />
          <path
            d="M140 50 L680 430 M95 435 L665 110"
            stroke={c.roadCasing}
            strokeWidth="6"
          />
          <path
            d="M140 50 L680 430 M95 435 L665 110"
            stroke={c.roadLocalFill}
            strokeWidth="4"
          />
        </g>

        {/* Warm terracotta-sand / roasted-clay controlled highway */}
        <g fill="none" strokeLinecap="round">
          <path
            d="M-20 118 C220 148, 450 132, 795 295"
            stroke={c.highwayControlledCasing}
            strokeWidth="12"
          />
          <path
            d="M-20 118 C220 148, 450 132, 795 295"
            stroke={c.highwayFill}
            strokeWidth="8"
          />
        </g>

        {/* Decluttered cartographic labels: parks, water & transit stations */}
        <text
          x="238"
          y="172"
          textAnchor="middle"
          fill={c.parkLabel}
          stroke={c.labelHalo}
          strokeWidth="3"
          paintOrder="stroke"
          fontSize="11"
          fontWeight="700"
          letterSpacing="0.8"
        >
          BOTANICAL PARK
        </text>
        <text
          x="590"
          y="314"
          textAnchor="middle"
          fill={c.parkLabel}
          stroke={c.labelHalo}
          strokeWidth="3"
          paintOrder="stroke"
          fontSize="10.5"
          fontWeight="700"
          letterSpacing="0.8"
        >
          HERITAGE GARDEN
        </text>
        <text
          x="865"
          y="265"
          textAnchor="middle"
          fill={c.waterLabel}
          stroke={c.waterLabelHalo}
          strokeWidth="3"
          paintOrder="stroke"
          fontSize="12"
          fontWeight="700"
          letterSpacing="2"
        >
          COASTAL BAY
        </text>
        <g transform="translate(415, 256)">
          <circle
            cx="0"
            cy="0"
            r="4.5"
            fill={c.transitStationLabel}
            stroke={c.labelHalo}
            strokeWidth="2"
          />
          <text
            x="9"
            y="4"
            fill={c.transitStationLabel}
            stroke={c.labelHalo}
            strokeWidth="3"
            paintOrder="stroke"
            fontSize="10.5"
            fontWeight="700"
          >
            Central Station
          </text>
        </g>

      </svg>

      {/* Match the percentage-positioned markers even when the background is cropped. */}
      <svg viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full">
        {projectedStops.length > 1 && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline
              points={polylinePoints}
              stroke={routeStyle.casingColor}
              vectorEffect="non-scaling-stroke"
              strokeWidth={routeStyle.casingWidth + 2}
              opacity="0.96"
            />
            <polyline
              points={polylinePoints}
              stroke={routeStyle.strokeColor}
              vectorEffect="non-scaling-stroke"
              strokeWidth={routeStyle.strokeWidth + 0.5}
              strokeDasharray="10 7"
            />
          </g>
        )}
      </svg>

      {/* Layer 3: Interactive WanderSync Category & Day-Order Stop Pins */}
      {projectedStops.map(({ item, x, y }, idx) => {
        const selected = item.id === selectedId;
        const pinSrc = buildMarkerSvgDataUrl({
          label: idx + 1,
          category: item.category,
          scheme: mapTheme.scheme,
          selected,
        });
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectStop(item)}
            aria-label={`Select stop ${idx + 1}: ${item.title}`}
            style={{
              left: `${(x / 1000) * 100}%`,
              top: `${(y / 560) * 100}%`,
              zIndex: selected ? 18 : idx + 5,
            }}
            className="group absolute -translate-x-1/2 -translate-y-full focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pinSrc}
              alt=""
              width={selected ? 48 : 40}
              height={selected ? 56 : 47}
              className="transition-transform duration-150 group-hover:scale-110 drop-shadow-md"
            />
            <span className="absolute left-1/2 -translate-x-1/2 mt-0.5 block px-2 py-0.5 rounded-md text-[10px] font-bold bg-[var(--surface)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-xs whitespace-nowrap max-w-[140px] truncate">
              {item.title}
            </span>
          </button>
        );
      })}

      {/* Clean bottom-right cartographic notice */}
      <div className="absolute bottom-1.5 right-2.5 z-10 px-2 py-0.5 rounded bg-[var(--surface)]/80 backdrop-blur-sm text-[10px] text-[var(--text-muted)] pointer-events-none">
        WanderSync Cartography
      </div>
    </div>
  );
}

function calculateDuration(
  startStr?: string | null,
  endStr?: string | null
): string | null {
  if (!startStr || !endStr) return null;
  const parseTime = (str: string) => {
    const parts = str.split(':');
    if (parts.length < 2) return null;
    const hours = parseInt(parts[0], 10);
    const minutes = parseInt(parts[1], 10);
    if (isNaN(hours) || isNaN(minutes)) return null;
    return hours * 60 + minutes;
  };
  const startMin = parseTime(startStr);
  const endMin = parseTime(endStr);
  if (startMin === null || endMin === null) return null;
  let diff = endMin - startMin;
  if (diff < 0) diff += 24 * 60;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  let result = '';
  if (hrs > 0) result += `${hrs} hr${hrs > 1 ? 's' : ''}`;
  if (mins > 0) result += `${result ? ' ' : ''}${mins} min${mins > 1 ? 's' : ''}`;
  return result || null;
}

function formatTime12Hour(timeStr?: string | null): string {
  if (!timeStr) return '';
  const parts = timeStr.split(':');
  if (parts.length < 2) return timeStr;
  let hours = parseInt(parts[0], 10);
  const minutes = parts[1];
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
}

function getMapsUrl(item: ItineraryItem): string {
  const query = item.location || item.title;
  if (item.placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      query
    )}&query_place_id=${encodeURIComponent(item.placeId)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    query
  )}`;
}

interface SelectedStopCardProps {
  selectedMarker: ItineraryItem;
  stopNumber: number;
  totalStops: number;
  tripStartDateObj: Date | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onViewInfo: (item: ItineraryItem) => void;
}

function SelectedStopCard({
  selectedMarker,
  stopNumber,
  totalStops,
  tripStartDateObj,
  onClose,
  onPrev,
  onNext,
  onViewInfo,
}: SelectedStopCardProps) {
  const itemDate = tripStartDateObj
    ? addDays(tripStartDateObj, selectedMarker.dayIndex)
    : null;
  const duration = calculateDuration(
    selectedMarker.startTime,
    selectedMarker.endTime
  );
  const formattedStart = selectedMarker.startTime
    ? formatTime12Hour(selectedMarker.startTime)
    : null;
  const formattedEnd = selectedMarker.endTime
    ? formatTime12Hour(selectedMarker.endTime)
    : null;

  return (
    <div
      data-testid="map-selected-stop-card"
      className="min-w-0 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
    >
      {/* Top Row: Stop Badge + Category + Status + Dismiss */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span
            style={{
              backgroundColor: getCategorySolidColor(selectedMarker.category),
            }}
            className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-[11px] font-bold shrink-0"
          >
            {stopNumber}
          </span>
          <span
            className={`badge text-[10px] ${getCategoryBadgeClasses(
              selectedMarker.category
            )}`}
          >
            {selectedMarker.category || 'Attraction'}
          </span>
          <span className={getStatusBadgeClasses(selectedMarker.status)}>
            {selectedMarker.status || 'Planned'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {totalStops > 1 && (
            <>
              <button
                type="button"
                onClick={onPrev}
                aria-label="Previous stop"
                className="size-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={onNext}
                aria-label="Next stop"
                className="size-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
              >
                ›
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stop preview"
            className="size-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Title & Location */}
      <div>
        <h3 className="font-bold text-sm text-[var(--text-primary)] leading-snug">
          {selectedMarker.title}
        </h3>
        {selectedMarker.location && (
          <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
            {selectedMarker.location}
          </p>
        )}
      </div>

      {/* Schedule Metadata */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)] font-medium">
        <span>
          Day {selectedMarker.dayIndex + 1}
          {itemDate ? ` · ${format(itemDate, 'eee, MMM d')}` : ''}
        </span>
        <span>
          {formattedStart
            ? `${formattedStart}${formattedEnd ? ` – ${formattedEnd}` : ''}`
            : 'Flexible time'}
        </span>
        {duration && (
          <span className="text-[var(--accent-text)] font-semibold">
            {duration}
          </span>
        )}
      </div>

      {selectedMarker.notes && (
        <p className="text-[11px] text-[var(--status-warning-fg)] italic bg-[var(--status-warning-bg)] border-l-2 border-[var(--status-warning-border)] pl-2.5 py-1 rounded-r-lg line-clamp-2">
          &ldquo;{selectedMarker.notes}&rdquo;
        </p>
      )}

      {/* Actions */}
      <div className="grid grid-cols-2 items-stretch gap-2 sm:max-w-sm">
        <button
          type="button"
          onClick={() => onViewInfo(selectedMarker)}
          className="btn-primary min-h-11 text-xs py-2 px-2 rounded-xl"
        >
          Place Details
        </button>
        <a
          href={getMapsUrl(selectedMarker)}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary min-h-11 text-xs py-2 px-2 rounded-xl"
        >
          Directions ↗
        </a>
      </div>
    </div>
  );
}
