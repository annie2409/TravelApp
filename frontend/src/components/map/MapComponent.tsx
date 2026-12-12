'use client';
import { useEffect, useRef, useState, useMemo } from 'react';
import { ItineraryItem } from '@/types';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { useTripStore } from '@/lib/stores/tripStore';
import { format, addDays } from 'date-fns';
import GooglePlaceModal from './GooglePlaceModal';
import { getCategorySolidColor, getStatusBadgeClasses } from '@/lib/designTokens';
import { googleMapsLoader, isGoogleMapsAuthFailed } from '@/lib/maps';
import { useThemeStore } from '@/lib/stores/themeStore';

const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#182421' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#111A18' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#98ABA5' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#8AC4B9' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1D332D' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#243632' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#141F1C' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0E1920' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6F9690' }] },
];

interface Props {
  items: ItineraryItem[];
  tripId: string;
  tripStartDate?: string | null;
}

const mapContainerStyle = {
  width: '100%',
  height: '100%',
};

export default function MapComponent({ items, tripStartDate }: Props) {
  const scheme = useThemeStore((s) => s.scheme);
  const [isLoaded, setIsLoaded] = useState(false);
  const [mapKeyUnavailable, setMapKeyUnavailable] = useState(false);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || isGoogleMapsAuthFailed()) {
      setMapKeyUnavailable(true);
      return;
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
    };
  }, []);

  const mapRef = useRef<google.maps.Map | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<ItineraryItem | null>(null);
  const [selectedPlaceInfo, setSelectedPlaceInfo] = useState<ItineraryItem | null>(null);

  const tripStartDateObj = useMemo(() => {
    if (!tripStartDate) return null;
    const datePart = tripStartDate.split('T')[0];
    return new Date(datePart + 'T00:00:00');
  }, [tripStartDate]);

  const focusedItemId = useTripStore(s => s.focusedItemId);
  const setFocusedItemId = useTripStore(s => s.setFocusedItemId);

  const locatedItems = useMemo(() => {
    return items.filter(i => i.lat !== undefined && i.lat !== null && i.lng !== undefined && i.lng !== null);
  }, [items]);

  const defaultCenter = useMemo(() => {
    if (locatedItems.length > 0) {
      return { lat: locatedItems[0].lat!, lng: locatedItems[0].lng! };
    }
    return { lat: 35.6762, lng: 139.6503 }; // Tokyo default fallback
  }, [locatedItems]);

  // Focus map on selected activity when redirected
  useEffect(() => {
    if (isLoaded && mapRef.current && focusedItemId) {
      const item = locatedItems.find(i => i.id === focusedItemId);
      if (item && item.lat !== undefined && item.lat !== null && item.lng !== undefined && item.lng !== null) {
        mapRef.current.panTo({ lat: item.lat, lng: item.lng });
        mapRef.current.setZoom(16);
        setSelectedMarker(item);
        setFocusedItemId(null);
      }
    }
  }, [isLoaded, focusedItemId, locatedItems, setFocusedItemId]);

  // Adjust zoom & fit bounds when items are loaded
  useEffect(() => {
    if (isLoaded && mapRef.current && locatedItems.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      locatedItems.forEach(item => {
        bounds.extend({ lat: item.lat!, lng: item.lng! });
      });
      mapRef.current.fitBounds(bounds);
      
      // If only one item, don't zoom in too close
      if (locatedItems.length === 1) {
        mapRef.current.setZoom(14);
      }
    }
  }, [isLoaded, locatedItems]);

  const handleMapLoad = (map: google.maps.Map) => {
    mapRef.current = map;
  };

  const getMarkerIcon = (category?: string | null) => {
    if (typeof window === 'undefined' || !window.google) return undefined;
    const color = getCategorySolidColor(category);
    return {
      path: window.google.maps.SymbolPath.CIRCLE,
      scale: 12,
      fillColor: color,
      fillOpacity: 1,
      strokeColor: '#ffffff',
      strokeWeight: 2,
    };
  };

  const getMapsUrl = (item: ItineraryItem) => {
    if (item.placeId) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}&query_place_id=${item.placeId}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}`;
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Interactive Trip Map</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          {locatedItems.length} activity location{locatedItems.length !== 1 ? 's' : ''} mapped
        </p>
      </div>

      {/* Map Container */}
      <div className="relative rounded-2xl overflow-hidden border border-[var(--border-subtle)] h-[min(520px,65vh)] bg-[var(--surface)]">
        {mapKeyUnavailable ? (
          <div className="w-full h-full bg-[var(--surface)] flex flex-col items-center justify-center p-6 text-center gap-2">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Interactive map preview unavailable
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-sm">
              {locatedItems.length > 0
                ? `${locatedItems.length} stop${locatedItems.length !== 1 ? 's' : ''} saved with map coordinates below.`
                : 'Add activity locations to build your trip route.'}
            </p>
          </div>
        ) : !isLoaded ? (
          <div className="w-full h-full bg-[var(--surface)] flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <GoogleMap
            mapContainerStyle={mapContainerStyle}
            center={defaultCenter}
            zoom={12}
            onLoad={handleMapLoad}
            options={{
              disableDefaultUI: false,
              zoomControl: true,
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: false,
              styles: scheme === 'dark' ? DARK_MAP_STYLES : undefined,
            }}
          >
            {locatedItems.map(item => (
              <Marker
                key={item.id}
                position={{ lat: item.lat!, lng: item.lng! }}
                onClick={() => setSelectedMarker(item)}
                icon={getMarkerIcon(item.category)}
                title={item.title}
              />
            ))}

            {selectedMarker && (
              <InfoWindow
                position={{ lat: selectedMarker.lat!, lng: selectedMarker.lng! }}
                onCloseClick={() => setSelectedMarker(null)}
              >
                <InfoWindowContent
                  selectedMarker={selectedMarker}
                  tripStartDateObj={tripStartDateObj}
                  onViewInfo={setSelectedPlaceInfo}
                />
              </InfoWindow>
            )}
          </GoogleMap>
        )}

        {isLoaded && locatedItems.length === 0 && (
          <div className="absolute bottom-4 left-3 right-3 sm:left-1/2 sm:right-auto sm:transform sm:-translate-x-1/2 bg-[var(--surface)]/95 backdrop-blur-sm border border-[var(--border)] px-4 py-2.5 rounded-xl shadow-lg pointer-events-none z-10 flex items-center gap-2 max-w-full sm:max-w-md">
            <span className="text-sm shrink-0">📍</span>
            <p className="text-[11px] text-[var(--text-primary)] font-bold tracking-tight">No activity locations mapped yet. Add locations to see them here.</p>
          </div>
        )}
      </div>

      {/* Actionable List under map */}
      {locatedItems.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {locatedItems.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => {
                setSelectedMarker(item);
                mapRef.current?.panTo({ lat: item.lat!, lng: item.lng! });
                mapRef.current?.setZoom(15);
              }}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                selectedMarker?.id === item.id
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--border)] bg-[var(--surface)]'
              }`}
            >
              <div
                style={{ backgroundColor: getCategorySolidColor(item.category) }}
                className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center flex-shrink-0"
              >
                {idx + 1}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">{item.title}</p>
                <p className="text-[10px] text-[var(--text-muted)] truncate">{item.location}</p>
              </div>
            </button>
          ))}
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

function calculateDuration(startStr?: string | null, endStr?: string | null): string | null {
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

interface InfoWindowContentProps {
  selectedMarker: ItineraryItem;
  tripStartDateObj: Date | null;
  onViewInfo: (item: ItineraryItem) => void;
}

function InfoWindowContent({ selectedMarker, tripStartDateObj, onViewInfo }: InfoWindowContentProps) {
  const itemDate = tripStartDateObj ? addDays(tripStartDateObj, selectedMarker.dayIndex) : null;
  const duration = calculateDuration(selectedMarker.startTime, selectedMarker.endTime);
  const formattedStart = selectedMarker.startTime ? formatTime12Hour(selectedMarker.startTime) : null;
  const formattedEnd = selectedMarker.endTime ? formatTime12Hour(selectedMarker.endTime) : null;

  return (
    <div className="p-3 min-w-[240px] max-w-[280px] text-[var(--text-primary)] space-y-3">
      {/* Category & Status Row */}
      <div className="flex items-center justify-between gap-2">
        <span className="badge-sage">
          🏷️ {selectedMarker.category || 'Attraction'}
        </span>
        <span className={getStatusBadgeClasses(selectedMarker.status)}>
          {selectedMarker.status || 'Planned'}
        </span>
      </div>

      {/* Title & Location */}
      <div className="space-y-0.5">
        <h4 className="font-extrabold text-sm text-[var(--text-primary)] leading-snug">{selectedMarker.title}</h4>
        {selectedMarker.location && (
          <p className="text-[10px] text-[var(--text-muted)] leading-tight">{selectedMarker.location}</p>
        )}
      </div>

      {/* Date, Time, Duration Details */}
      <div className="bg-[var(--canvas)] border border-[var(--border-subtle)] rounded-xl p-2.5 space-y-1.5 text-[10px] text-[var(--text-secondary)] font-medium">
        {itemDate && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs">📅</span>
            <span>Day {selectedMarker.dayIndex + 1} — {format(itemDate, 'eee, MMM d')}</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <span className="text-xs">⏰</span>
          <span>
            {formattedStart ? (
              `${formattedStart}${formattedEnd ? ` – ${formattedEnd}` : ''}`
            ) : (
              'All Day'
            )}
          </span>
        </div>
        {duration && (
          <div className="flex items-center gap-1.5 text-[var(--accent-text)] font-semibold">
            <span className="text-xs">⏱️</span>
            <span>Est. Duration: {duration}</span>
          </div>
        )}
      </div>

      {/* Notes Block */}
      {selectedMarker.notes && (
        <div className="text-[10px] text-[var(--status-warning-fg)] leading-relaxed italic bg-[var(--status-warning-bg)] border-l-2 border-[var(--status-warning-border)] pl-2 py-0.5">
          &ldquo;{selectedMarker.notes}&rdquo;
        </div>
      )}

      {/* Participants (Future support) */}
      <div className="text-[9px] text-[var(--text-muted)] font-bold flex items-center gap-1">
        <span>👥</span>
        <span>Participants: (Coming Soon)</span>
      </div>

      {/* Action Button */}
      <button
        onClick={() => onViewInfo(selectedMarker)}
        className="btn-primary w-full text-[11px] py-2 rounded-lg"
      >
        ℹ️ View Place Information
      </button>
    </div>
  );
}
