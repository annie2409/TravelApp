'use client';
// src/components/itinerary/AddItemModal.tsx
import StayDurationField from './StayDurationField';
import { stayDuration } from '@/lib/stayDuration';
import BudgetFields from '@/components/itinerary/BudgetFields';
import { parseActivityBudget } from '@/lib/activityCurrencies';
import OpeningStatusBadge from '@/components/map/OpeningStatusBadge';
import ActivityTimeZoneControl from '@/components/itinerary/ActivityTimeZoneControl';
import { useState, useEffect, useMemo } from 'react';
import { resolveActivityTimeZone } from '@/lib/activityTimeZone';
import { itineraryApi, getApiErrorMessage } from '@/lib/api';
import PlaceSearch from '@/components/map/PlaceSearch';
import { isGoogleMapsAuthFailed } from '@/lib/maps';
import { resolvePlaceFromInput } from '@/lib/placeOptions';
import {
  ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE,
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
  resolveActivityTitle,
  type SelectedPlaceSnapshot,
} from '@/lib/placeParser';
import { savedActivityFields } from '@/lib/placeGroups';
import SavedPlacePicker from '@/components/places/SavedPlacePicker';
import { Place, PlaceResult } from '@/types';
import Modal from '@/components/ui/Modal';
import { useTripStore } from '@/lib/stores/tripStore';
import { activityDateError, dateDayIndex, dateForTripDay, nextDayOrder, tripDateRange, type TripDates } from '@/lib/tripDates';

interface Props {
  userId?: string;
  tripId: string;
  trip?: TripDates | null;
  dayIndex: number;
  defaultOrder: number;
  initialPlace?: Place;
  prefilledStartTime?: string;
  prefilledEndTime?: string;
  prefilledDate?: string;
  onClose: () => void;
}

export default function AddItemModal({
  userId,
  tripId,
  trip,
  dayIndex,
  defaultOrder,
  initialPlace,
  prefilledStartTime,
  prefilledEndTime,
  prefilledDate,
  onClose,
}: Props) {
  const { addItem, items } = useTripStore();
  const range = tripDateRange(trip);
  const initial = initialPlace && savedActivityFields(initialPlace);
  const initialCategory: string = initial?.category ?? 'Attraction';
  const [form, setForm] = useState({
    title: initial?.title ?? '',
    location: initial?.location ?? '',
    lat: initial?.lat,
    lng: initial?.lng,
    placeId: initial?.placeId ?? '',
    date: trip ? (prefilledDate && !activityDateError(trip, prefilledDate) ? prefilledDate : dateForTripDay(trip, dayIndex)) : prefilledDate || '',
    startTime: prefilledStartTime || '',
    endTime: prefilledEndTime || '',
    notes: '',
    category: initialCategory,
    status: 'Planned',
  });
  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const stay = stayDuration(form.startTime, form.endTime, durationDraft);
  const [budgetEnabled, setBudgetEnabled] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlaceSnapshot | null>(
    initial ? { name: initial.title, location: initial.location } : null
  );
  const [manualTimeZone, setManualTimeZone] = useState<string | null>(null);
  const [timeZoneManual, setTimeZoneManual] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const resolvedTz = useMemo(
    () =>
      resolveActivityTimeZone({
        lat: form.lat ?? null,
        lng: form.lng ?? null,
        location: form.location,
        timeZone: timeZoneManual ? manualTimeZone : null,
        timeZoneManual,
      }),
    [form.lat, form.lng, form.location, manualTimeZone, timeZoneManual]
  );

  const autoPreviewTz = useMemo(
    () =>
      resolveActivityTimeZone({
        lat: form.lat ?? null,
        lng: form.lng ?? null,
        location: form.location,
        timeZoneManual: false,
      }).timeZone,
    [form.lat, form.lng, form.location]
  );

  const handleSavedPlace = (place: Place) => {
    const fields = savedActivityFields(place, form.title, selectedPlace?.name);
    setSelectedPlace({ name: place.name, location: fields.location });
    setForm(current => ({ ...current, ...fields }));
    setError('');
  };

  const handlePlaceSelect = (place: PlaceResult) => {
    const nextLocation = place.address || place.name;
    setSelectedPlace({
      name: place.name,
      location: nextLocation,
    });
    setError('');
    setForm(f => ({
      ...f,
      title: f.title.trim() ? f.title : place.name,
      location: nextLocation,
      lat: Number.isFinite(place.lat) ? place.lat : undefined,
      lng: Number.isFinite(place.lng) ? place.lng : undefined,
      placeId: place.placeId || '',
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stay.error) return;
    if (!form.title.trim() && !form.location.trim()) {
      setError(ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE);
      return;
    }
    const invalidDate = activityDateError(trip, form.date);
    if (invalidDate) { setError(invalidDate); return; }
    const selectedDay = range ? dateDayIndex(range.start, form.date) : dayIndex;
    const amount = budgetEnabled ? budgetAmount : '';
    const budget = parseActivityBudget(amount, budgetCurrency);
    if (budget.error) { setError(budget.error); return; }
    setLoading(true);
    setError('');
    try {
      const nextForm = { ...form, endTime: stay.endTime };
      const locTrimmed = nextForm.location.trim();
      const isMapsLinkOrPlaceId =
        Boolean(locTrimmed) &&
        (isGoogleMapsUrlInput(locTrimmed) || /^ChIJ[\w-]+$/.test(locTrimmed));
      let resolvedLinkName: string | undefined;

      if (
        locTrimmed &&
        (nextForm.lat == null ||
          nextForm.lng == null ||
          isMapsLinkOrPlaceId)
      ) {
        const resolved = await resolvePlaceFromInput(locTrimmed).catch(() => null);
        if (resolved) {
          if (isMapsLinkOrPlaceId) {
            resolvedLinkName = resolved.name;
            nextForm.location = resolved.address || resolved.name;
          }
          if (resolved.lat != null && resolved.lng != null) {
            nextForm.lat = resolved.lat;
            nextForm.lng = resolved.lng;
          }
          if (!nextForm.placeId && resolved.placeId) {
            nextForm.placeId = resolved.placeId;
          }
        } else if (isGoogleMapsUrlInput(locTrimmed)) {
          const parsed = parseGoogleMapsUrl(locTrimmed);
          if (parsed.name) {
            resolvedLinkName = parsed.name;
            nextForm.location = parsed.name;
          }
          if (parsed.lat != null && parsed.lng != null) {
            nextForm.lat = parsed.lat;
            nextForm.lng = parsed.lng;
          }
          if (!nextForm.placeId && parsed.googlePlaceId) {
            nextForm.placeId = parsed.googlePlaceId;
          }
        }
      }

      const finalTitle = resolveActivityTitle({
        title: nextForm.title,
        location: nextForm.location,
        selectedPlace,
        resolvedLinkName,
      });
      if (!finalTitle) {
        setError(ACTIVITY_NAME_OR_LOCATION_REQUIRED_MESSAGE);
        setLoading(false);
        return;
      }

      nextForm.title = finalTitle;
      nextForm.location = nextForm.location.trim();

      const finalTz = resolveActivityTimeZone({
        lat: nextForm.lat ?? null,
        lng: nextForm.lng ?? null,
        location: nextForm.location,
        timeZone: timeZoneManual ? manualTimeZone : null,
        timeZoneManual,
      });

      const res = await itineraryApi.create({
        tripId,
        dayIndex: selectedDay,
        order: selectedDay === dayIndex ? defaultOrder : nextDayOrder(items, selectedDay),
        ...nextForm,
        budget: budget.budget,
        budgetCurrency: budget.budgetCurrency,
        timeZone: finalTz.timeZone,
        timeZoneManual: finalTz.isManual,
      });
      addItem(res.data);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add activity'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Add Activity" onClose={onClose}>
      {userId && (
        <SavedPlacePicker userId={userId} tripId={tripId} onSelect={handleSavedPlace} />
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="add-activity-title" className="label">
            Activity Name
          </label>
          <input
            id="add-activity-title"
            className="input"
            placeholder="e.g. Visit Eiffel Tower"
            value={form.title}
            onChange={e => {
              setError('');
              setForm(f => ({ ...f, title: e.target.value }));
            }}
          />
        </div>

        <div>
          <label htmlFor="add-activity-location" className="label">Location</label>
          <PlaceSearch
            id="add-activity-location"
            label="Location"
            onSelect={handlePlaceSelect}
            value={form.location}
            onChange={v => {
              setSelectedPlace(null);
              setError('');
              setForm(f => ({
                ...f,
                location: v,
                lat: undefined,
                lng: undefined,
                placeId: '',
              }));
            }}
          />
        </div>

        {form.placeId && (
          <OpeningHoursSection
            key={form.placeId}
            placeId={form.placeId}
            locationName={form.location}
            title={form.title}
            date={form.date}
            startTime={form.startTime}
            endTime={stay.endTime}
          />
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 min-w-0 sm:col-span-1">
            <label htmlFor="add-activity-date" className="label">Date</label>
            <input
              id="add-activity-date"
              className="input"
              type="date"
              min={range?.start}
              max={range?.end}
              required={Boolean(range)}
              disabled={Boolean(trip && !range)}
              value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="add-activity-start" className="label">Start</label>
            <input
              id="add-activity-start"
              className="input"
              type="time"
              value={form.startTime}
              onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))}
            />
          </div>
          <div>
            <label htmlFor="add-activity-end" className="label">End</label>
            <input
              id="add-activity-end"
              className="input"
              type="time"
              value={stay.endTime}
              onChange={e => {
                setDurationDraft(null);
                setForm(f => ({ ...f, endTime: e.target.value }));
              }}
            />
          </div>
        </div>

        {form.startTime && <StayDurationField stay={stay} onChange={setDurationDraft} />}

        {trip && !range && <p className="text-xs text-[var(--text-muted)]">Set trip dates to schedule activities.</p>}

        <ActivityTimeZoneControl
          timeZone={resolvedTz.timeZone}
          source={resolvedTz.source}
          referenceDate={form.date}
          autoTimeZonePreview={autoPreviewTz}
          onSelectManual={(tz) => {
            setManualTimeZone(tz);
            setTimeZoneManual(true);
          }}
          onResetToAuto={() => {
            setManualTimeZone(null);
            setTimeZoneManual(false);
          }}
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Category</label>
            <select
              className="input pr-8"
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
            >
              <option value="Attraction">Attraction</option>
              <option value="Food">Food</option>
              <option value="Hotel">Hotel</option>
              <option value="Shopping">Shopping</option>
              <option value="Transport">Transport</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="input pr-8"
              value={form.status}
              onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
            >
              <option value="Planned">Planned</option>
              <option value="Booked">Booked</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        <BudgetFields enabled={budgetEnabled}
            onEnabledChange={setBudgetEnabled}
            amount={budgetAmount} currency={budgetCurrency}
            onAmountChange={setBudgetAmount}
            onCurrencyChange={setBudgetCurrency} />

        <div>
          <label className="label">Notes</label>
          <textarea
            className="input resize-none"
            rows={3}
            placeholder="Any notes or details..."
            value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-[var(--status-danger-fg)]">
            {error}
          </p>
        )}

        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={loading || !!stay.error} className="btn-primary">
            {loading ? 'Adding...' : 'Add Activity'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface OpeningHoursSectionProps {
  placeId: string;
  locationName: string;
  title: string;
  date?: string;
  startTime?: string;
  endTime?: string;
}

const hoursDetailsCache = new Map<string, {
  isOpen?: boolean;
  weekdayText?: string[];
  periods?: google.maps.places.PlaceOpeningHoursPeriod[];
}>();

export function OpeningHoursSection({
  placeId,
  locationName,
  title,
  date,
  startTime,
  endTime,
}: OpeningHoursSectionProps) {
  const [hours, setHours] = useState<{
    isOpen?: boolean;
    weekdayText?: string[];
    periods?: google.maps.places.PlaceOpeningHoursPeriod[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.google || isGoogleMapsAuthFailed()) return;

    const fetchDetails = (id: string) => {
      if (hoursDetailsCache.has(id)) {
        setHours(hoursDetailsCache.get(id)!);
        return;
      }

      setLoading(true);
      setError('');
      try {
        const service = new google.maps.places.PlacesService(document.createElement('div'));
        service.getDetails(
          {
            placeId: id,
            fields: ['opening_hours', 'utc_offset_minutes'],
          },
          (place, status) => {
            if (status === google.maps.places.PlacesServiceStatus.OK && place?.opening_hours) {
              const hoursData = {
                isOpen: place.opening_hours.isOpen?.(),
                weekdayText: place.opening_hours.weekday_text,
                periods: place.opening_hours.periods,
              };
              hoursDetailsCache.set(id, hoursData);
              setHours(hoursData);
            } else {
              setError('Opening hours are not available for this location.');
            }
            setLoading(false);
          }
        );
      } catch (e) {
        console.error(e);
        setError('Opening hours are not available for this location.');
        setLoading(false);
      }
    };

    const resolveAndFetch = () => {
      const query = locationName || title;
      if (!query) {
        setError('Opening hours are not available for this location.');
        return;
      }
      setLoading(true);
      setError('');
      try {
        const service = new google.maps.places.PlacesService(document.createElement('div'));
        service.findPlaceFromQuery(
          {
            query,
            fields: ['place_id'],
          },
          (results, status) => {
            if (status === google.maps.places.PlacesServiceStatus.OK && results?.[0]?.place_id) {
              fetchDetails(results[0].place_id);
            } else {
              setError('Opening hours are not available for this location.');
              setLoading(false);
            }
          }
        );
      } catch (e) {
        console.error(e);
        setError('Opening hours are not available for this location.');
        setLoading(false);
      }
    };

    if (placeId) {
      fetchDetails(placeId);
    } else {
      resolveAndFetch();
    }
  }, [placeId, locationName, title]);

  const getTodayHours = (weekdayText?: string[]) => {
    if (!weekdayText) return null;
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayIndex = new Date().getDay();
    const todayName = dayNames[todayIndex];
    const found = weekdayText.find(text => text.toLowerCase().includes(todayName.toLowerCase()));
    if (found) {
      const idx = found.indexOf(': ');
      return idx !== -1 ? found.substring(idx + 2) : found;
    }
    const standardIndex = todayIndex === 0 ? 6 : todayIndex - 1;
    const fallback = weekdayText[standardIndex];
    if (fallback) {
      const idx = fallback.indexOf(': ');
      return idx !== -1 ? fallback.substring(idx + 2) : fallback;
    }
    return null;
  };

  const todayHours = useMemo(() => getTodayHours(hours?.weekdayText), [hours]);

  const validation = useMemo(() => {
    if (!date || !startTime || !hours?.periods) return null;

    // Parse date to day of week (0 = Sunday, 1 = Monday, etc.)
    const parsedDate = new Date(date + 'T00:00:00');
    if (isNaN(parsedDate.getTime())) return null;
    const dayOfWeek = parsedDate.getDay();

    const timeToMinutes = (t: string) => {
      const clean = t.replace(':', '');
      const hrs = parseInt(clean.substring(0, 2), 10);
      const mins = parseInt(clean.substring(2, 4), 10);
      return hrs * 60 + mins;
    };

    const userStartMin = timeToMinutes(startTime);
    let userEndMin = endTime ? timeToMinutes(endTime) : userStartMin + 60;
    
    // If userEndMin is before userStartMin, it means it ends the next day
    if (userEndMin < userStartMin) {
      userEndMin += 1440;
    }

    // Helper to format minutes from midnight of selected day to 12h time string
    const formatMinutesTo12Hour = (totalMins: number) => {
      // Normalize to positive minutes within a day
      const minsInDay = ((totalMins % 1440) + 1440) % 1440;
      let hrs = Math.floor(minsInDay / 60);
      const mins = String(minsInDay % 60).padStart(2, '0');
      const ampm = hrs >= 12 ? 'PM' : 'AM';
      hrs = hrs % 12;
      hrs = hrs ? hrs : 12;
      return `${hrs}:${mins} ${ampm}`;
    };

    // Project all periods into relative minutes from midnight of the selected day
    const projectedPeriods: { open: number; close: number }[] = [];

    // Check if it's 24 hours open (single period with no close or open=close)
    const is24Hours = hours.periods.length === 1 && 
      hours.periods[0].open.day === 0 && 
      hours.periods[0].open.time === '0000' && 
      (!hours.periods[0].close || (hours.periods[0].close.day === 0 && hours.periods[0].close.time === '0000'));

    if (is24Hours) {
      return {
        status: 'success',
        message: '🟢 Your planned visit is within the opening hours.',
      };
    }

    for (const period of hours.periods) {
      const openDay = period.open.day;
      const openTime = timeToMinutes(period.open.time);
      const closeDay = period.close ? period.close.day : openDay;
      const closeTime = period.close ? timeToMinutes(period.close.time) : openTime + 1440;

      // Compute duration of period
      let duration = 0;
      if (closeDay >= openDay) {
        duration = (closeDay - openDay) * 1440 + closeTime - openTime;
      } else {
        duration = (closeDay + 7 - openDay) * 1440 + closeTime - openTime;
      }

      // Base relative open time from midnight of the selected day
      const relOpenBase = (openDay - dayOfWeek) * 1440 + openTime;

      // Project for previous week, current week, and next week to cover repeats
      for (const offset of [-7, 0, 7]) {
        const openProj = relOpenBase + offset * 1440;
        const closeProj = openProj + duration;
        projectedPeriods.push({ open: openProj, close: closeProj });
      }
    }

    // 1. Check if the venue is open at all on the selected date (i.e. overlaps [0, 1440])
    const overlapsSelectedDay = projectedPeriods.some(
      (p) => p.open < 1440 && p.close > 0
    );

    if (!overlapsSelectedDay) {
      return {
        status: 'error',
        message: '❌ This location is closed on the selected day.',
      };
    }

    // 2. Check if user's range fits inside any projected period
    const matchingPeriod = projectedPeriods.find(
      (p) => userStartMin >= p.open && userEndMin <= p.close
    );

    if (matchingPeriod) {
      return {
        status: 'success',
        message: '🟢 Your planned visit is within the opening hours.',
      };
    }

    // 3. Otherwise, find the best warning message
    // Find a period that starts on this day (overlap > 0)
    const activePeriodsToday = projectedPeriods.filter(
      (p) => p.open < 1440 && p.close > 0
    );

    // Sort by opening time
    activePeriodsToday.sort((a, b) => a.open - b.open);

    if (activePeriodsToday.length > 0) {
      // If user starts before the first active period today opens
      const firstPeriod = activePeriodsToday[0];
      if (userStartMin < firstPeriod.open) {
        return {
          status: 'warning',
          message: `⚠️ This activity starts before the venue opens. Opening Time: ${formatMinutesTo12Hour(firstPeriod.open)}`,
        };
      }

      // Find the period that contains the start time, but user ends after it closes
      const containingStart = activePeriodsToday.find(
        (p) => userStartMin >= p.open && userStartMin < p.close
      );

      if (containingStart) {
        return {
          status: 'warning',
          message: `⚠️ This activity finishes after the venue closes. Closing Time: ${formatMinutesTo12Hour(containingStart.close)}`,
        };
      }
    }

    // General fallback warning
    return {
      status: 'warning',
      message: '⚠️ This activity is outside the venue\'s opening hours.',
    };
  }, [date, startTime, endTime, hours]);

  if (loading) {
    return (
      <div className="p-3 border border-dashed border-[var(--border)] rounded-xl bg-[var(--input-bg)] flex items-center justify-center gap-2">
        <div className="w-4 h-4 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
        <span className="text-[10px] text-[var(--text-muted)]">Loading opening hours...</span>
      </div>
    );
  }

  if (error || !hours) {
    return (
      <div className="p-3 border border-dashed border-[var(--border)] rounded-xl bg-[var(--input-bg)]">
        <p className="text-[10px] text-[var(--text-muted)] italic">
          📍 {error || 'Opening hours are not available for this location.'}
        </p>
      </div>
    );
  }

  const getValidationBg = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]';
      case 'error':
        return 'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]';
      case 'warning':
      default:
        return 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]';
    }
  };

  return (
    <div className="p-3.5 border border-[var(--border)] rounded-2xl bg-[var(--input-bg)] space-y-2.5">
      {/* Header Status */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          📍 Opening Hours
        </span>
        <OpeningStatusBadge isOpen={hours.isOpen} />
      </div>

      {/* Today's Hours */}
      {todayHours && (
        <div className="text-[11px] text-[var(--text-secondary)]">
          <span className="font-semibold">{"Today's Hours: "}</span>
          <span className="font-bold text-[var(--text-primary)]">{todayHours}</span>
        </div>
      )}

      {/* Weekly Hours Accordion */}
      {hours.weekdayText && (
        <details className="group">
          <summary className="text-[10px] font-bold text-[var(--accent-text)] cursor-pointer list-none flex items-center gap-1 select-none hover:underline">
            <span>📅</span> View Weekly Opening Hours
          </summary>
          <div className="mt-2 space-y-1 pl-4 border-l border-[var(--border)] text-[10px] text-[var(--text-secondary)] transition-all">
            {hours.weekdayText.map((day, i) => (
              <div key={i} className="flex justify-between py-0.5 max-w-[220px]">
                <span className="font-medium">{day.split(': ')[0]}</span>
                <span className="font-semibold text-[var(--text-primary)]">{day.split(': ')[1]}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Schedule Validation Warning */}
      {validation && (
        <div className={`p-2 rounded-xl border text-[10px] font-bold leading-relaxed ${getValidationBg(validation.status)}`}>
          {validation.message}
        </div>
      )}
    </div>
  );
}
