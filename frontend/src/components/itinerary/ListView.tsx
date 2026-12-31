'use client';
import { dateForTripDay, nextDayOrder, tripDateRange } from '@/lib/tripDates';
import { tripDays } from '@/lib/placeGroups';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import { formatActivityBudget } from '@/lib/activityCurrencies';
import TripComments from '@/components/trip/TripComments';
import React, { useState, useMemo, useEffect } from 'react';
import { format, addDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { resolveActivityTimeZone } from '@/lib/activityTimeZone';
import { fetchDayStopNotes, getApiErrorMessage, itineraryApi } from '@/lib/api';
import { buildGoogleCalendarEventUrl } from '@/lib/googleCalendar';
import { useTripStore } from '@/lib/stores/tripStore';
import { googleMapsLoader } from '@/lib/maps';
import { routeKey } from '@/lib/itineraryCalendar';
import { calculateTravelRoute, RouteEstimate } from '@/lib/services/routingService';
import {
  TRANSPORT_MODES as PLANNER_TRANSPORT_MODES,
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/services/dayRoutePlanner';
import {
  planDayRouteForItems,
  planToItemUpdates,
  readDayModeOverride,
  readTripDefaultMode,
  writeDayModeOverride,
  writeTripDefaultMode,
} from '@/lib/services/planDayRouteForItems';

import {
  CATEGORY_BADGE_CLASSES,
  getCategoryBadgeClasses,
  getStatusBadgeClasses,
} from '@/lib/designTokens';

interface Props {
  estimates?: React.RefObject<Map<string, number>>;
  trip: Trip;
  userId: string;
  onEditItem: (item: ItineraryItem) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (dayIndex: number, startTime?: string, endTime?: string, dateStr?: string) => void;
}

export default function ListView({ estimates, trip, userId, onEditItem, onDeleteItem, onAddItem }: Props) {
  const { items, setItems, addItem, setFocusedItemId, setActiveTab } = useTripStore();
  const [collapsedDays, setCollapsedDays] = useState<Record<number, boolean>>({});
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [dayModes, setDayModes] = useState<Record<number, TransportModeName>>({});
  const [planningDay, setPlanningDay] = useState<number | null>(null);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<number, TransportModeName> = {};
    const tripDefault = readTripDefaultMode(trip.id) || DEFAULT_TRANSPORT_MODE;
    for (let d = 0; d < 14; d++) {
      const override = readDayModeOverride(trip.id, d);
      next[d] = (override || tripDefault) as TransportModeName;
    }
    setDayModes(next);
  }, [trip.id]);

  const handleLocationClick = (item: ItineraryItem) => {
    if (item.lat !== undefined && item.lat !== null && item.lng !== undefined && item.lng !== null) {
      setFocusedItemId(item.id);
      setActiveTab('map');
    }
  };

  const range = tripDateRange(trip);
  const tripStartDate = useMemo(() => parseTripStartLocal(trip.startDate), [trip.startDate]);
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const days = useMemo(() => tripDays(trip.startDate, trip.endDate, items, 5), [trip.startDate, trip.endDate, items]);
  const selectedDay = activeDay != null && days.includes(activeDay) ? activeDay : null;

  // Toggle day collapse
  const toggleCollapse = (dayIdx: number) => {
    setCollapsedDays(prev => ({ ...prev, [dayIdx]: !prev[dayIdx] }));
  };

  // Filter items
  const filteredItems = useMemo(() => {
    if (selectedCategoryFilter === 'All') return items;
    return items.filter(item => item.category === selectedCategoryFilter);
  }, [items, selectedCategoryFilter]);

  // Group by dayIndex
  const daysGrouped = useMemo(() => {
    const grouped: Record<number, ItineraryItem[]> = {};
    for (const d of days) {
      grouped[d] = [];
    }
    filteredItems.forEach(item => {
      if (grouped[item.dayIndex]) {
        grouped[item.dayIndex].push(item);
      }
    });
    Object.keys(grouped).forEach(key => {
      const idx = parseInt(key, 10);
      grouped[idx].sort((a, b) => a.order - b.order || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    });
    return grouped;
  }, [filteredItems, days]);

  // Mark completion status
  const handleToggleStatus = async (item: ItineraryItem) => {
    const newStatus = item.status === 'Completed' ? 'Planned' : 'Completed';
    // Optimistic store update
    setItems(items.map(i => i.id === item.id ? { ...i, status: newStatus } : i));
    try {
      await itineraryApi.update(item.id, { status: newStatus });
    } catch (err) {
      console.error(err);
      setItems(items); // Revert
    }
  };

  // Duplicate activity
  const handleDuplicate = async (item: ItineraryItem) => {
    const duplicateData = {
      tripId: item.tripId,
      title: `${item.title} (Copy)`,
      location: item.location || undefined,
      lat: item.lat || undefined,
      lng: item.lng || undefined,
      placeId: item.placeId || undefined,
      date: item.date || undefined,
      startTime: item.startTime || undefined,
      endTime: item.endTime || undefined,
      timeZone: item.timeZone || undefined,
      timeZoneManual: item.timeZoneManual || undefined,
      notes: item.notes || undefined,
      category: item.category || 'Attraction',
      budget: item.budget ?? null,
      budgetCurrency: item.budgetCurrency ?? null,
      status: item.status || 'Planned',
      order: item.order + 1,
      dayIndex: item.dayIndex,
    };
    try {
      const res = await itineraryApi.create(duplicateData);
      addItem(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // Drag and drop event handlers for days
  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('text/plain', itemId);
  };

  const handleDrop = async (e: React.DragEvent, targetDayIndex: number) => {
    if (e.defaultPrevented) return;
    e.preventDefault();
    const itemId = e.dataTransfer.getData('text/plain');
    const item = items.find(i => i.id === itemId);
    if (!item || item.dayIndex === targetDayIndex || (range && targetDayIndex >= range.days)) return;

    const date = dateForTripDay(trip, targetDayIndex) || null;
    const order = nextDayOrder(items, targetDayIndex, itemId);
    setItems(items.map(i => i.id === itemId ? { ...i, dayIndex: targetDayIndex, date, order } : i));

    try {
      await itineraryApi.update(itemId, { dayIndex: targetDayIndex, date, order });
    } catch (err) {
      console.error(err);
      setItems(items);
    }
  };

  const handleCardDrop = async (e: React.DragEvent, target: ItineraryItem) => {
    const itemId = e.dataTransfer.getData('text/plain');
    const source = items.find(i => i.id === itemId);
    if (!source || source.dayIndex !== target.dayIndex) return;
    e.preventDefault();
    if (source.id === target.id) return;

    const dayItems = items.filter(i => i.dayIndex === target.dayIndex)
      .sort((a, b) => a.order - b.order || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    const remaining = dayItems.filter(i => i.id !== source.id);
    const targetIndex = remaining.findIndex(i => i.id === target.id);
    const after = e.clientY > e.currentTarget.getBoundingClientRect().top + e.currentTarget.getBoundingClientRect().height / 2;
    remaining.splice(targetIndex + (after ? 1 : 0), 0, source);
    const updates = remaining.map((item, order) => ({ id: item.id, order, dayIndex: target.dayIndex }));
    setItems(items.map(item => {
      const update = updates.find(u => u.id === item.id);
      return update ? { ...item, order: update.order } : item;
    }));
    try {
      await itineraryApi.reorder(updates);
    } catch (err) {
      console.error(err);
      setItems(items);
      setPlanMessage('Could not save activity order. Please try again.');
    }
  };

  const getMapsUrl = (item: ItineraryItem) => {
    const queryText =
      item.location ||
      (item.lat != null && item.lng != null ? `${item.lat},${item.lng}` : item.title);
    if (item.placeId) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}&query_place_id=${encodeURIComponent(item.placeId)}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`;
  };

  const handleDayModeChange = (dayIndex: number, mode: TransportModeName) => {
    setDayModes((prev) => ({ ...prev, [dayIndex]: mode }));
    writeDayModeOverride(trip.id, dayIndex, mode);
    writeTripDefaultMode(trip.id, mode);
  };

  const handlePlanDayRoute = async (dayIndex: number) => {
    const dayItems = items.filter((i) => i.dayIndex === dayIndex);
    if (dayItems.length < 2) {
      setPlanMessage('Add at least two activities with locations to plan a route.');
      return;
    }
    setPlanningDay(dayIndex);
    setPlanMessage(null);
    try {
      await googleMapsLoader.load().catch(() => null);
      const mode = dayModes[dayIndex] || DEFAULT_TRANSPORT_MODE;
      const { plan, skippedWithoutCoords } = await planDayRouteForItems({
        tripId: trip.id,
        dayIndex,
        tripStartDate,
        items,
        modeOverride: mode,
      });

      if (plan.stops.length < 2) {
        setPlanMessage(
          plan.warnings[0] || 'Need at least two stops with coordinates to optimise order.'
        );
        return;
      }

      const summary = [
        `Suggested order (${mode}): ${plan.stops.map((s) => s.title).join(' → ')}`,
        `Travel ≈ ${plan.totalTravelMin} min` +
          (plan.totalWaitMin ? `, wait ≈ ${plan.totalWaitMin} min` : ''),
        plan.feasible ? null : 'Some opening-hours or day-window constraints could not be fully met.',
        ...plan.warnings.slice(0, 3),
        'Apply this order and visit times?',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (!window.confirm(summary)) return;

      const { reorder, times } = planToItemUpdates(
        plan,
        dayIndex,
        mode,
        skippedWithoutCoords
      );
      const nextItems = items.map((item) => {
        const r = reorder.find((u) => u.id === item.id);
        const t = times.find((u) => u.id === item.id);
        if (!r && !t) return item;
        return {
          ...item,
          ...(r ? { order: r.order, dayIndex: r.dayIndex } : {}),
          ...(t
            ? {
                startTime: t.startTime,
                endTime: t.endTime,
                transportMode: t.transportMode,
              }
            : {}),
        };
      });
      setItems(nextItems);

      await itineraryApi.reorder(reorder);
      await Promise.all(
        times.map((t) =>
          itineraryApi.update(t.id, {
            startTime: t.startTime,
            endTime: t.endTime,
            transportMode: t.transportMode,
          })
        )
      );

      // Optional Gemini free-tier visit notes for stops that still lack notes.
      const needNotes = plan.stops
        .map((s) => nextItems.find((i) => i.id === s.id))
        .filter((i): i is ItineraryItem => Boolean(i && !i.notes?.trim()));
      let geminiNoteCount = 0;
      if (needNotes.length) {
        const { notesById, fallback } = await fetchDayStopNotes(
          needNotes.map((i) => ({
            id: i.id,
            title: i.title,
            location: i.location,
          }))
        );
        if (!fallback && Object.keys(notesById).length) {
          const noteUpdates = Object.entries(notesById).filter(([, body]) => body.trim());
          if (noteUpdates.length) {
            await Promise.all(
              noteUpdates.map(([id, notes]) => itineraryApi.update(id, { notes }))
            );
            setItems(
              nextItems.map((item) =>
                notesById[item.id] && !item.notes?.trim()
                  ? { ...item, notes: notesById[item.id] }
                  : item
              )
            );
            geminiNoteCount = noteUpdates.length;
          }
        }
      }

      setPlanMessage(
        (plan.feasible
          ? `Day ${dayIndex + 1} route applied (${mode}).`
          : `Day ${dayIndex + 1} route applied with warnings — check hours.`) +
          (geminiNoteCount
            ? ` Added ${geminiNoteCount} Gemini visit note${geminiNoteCount === 1 ? '' : 's'}.`
            : '')
      );
    } catch (err) {
      console.error(err);
      setPlanMessage(getApiErrorMessage(err, 'Could not plan day route.'));
    } finally {
      setPlanningDay(null);
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Filters bar */}
      <div className="flex items-center justify-between gap-3">
        <select
          aria-label="Filter activities by category"
          value={selectedCategoryFilter}
          onChange={event => setSelectedCategoryFilter(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-primary)] sm:hidden"
        >
          <option value="All">All categories</option>
          {Object.keys(CATEGORY_BADGE_CLASSES).map(category => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>
        <div className="hidden sm:flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-xs font-bold text-[var(--text-secondary)] mr-1 shrink-0">Filter:</span>
          {['All', ...Object.keys(CATEGORY_BADGE_CLASSES)].map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategoryFilter(category)}
              aria-pressed={selectedCategoryFilter === category}
              className={`chip min-h-10 shrink-0 ${
                selectedCategoryFilter === category ? 'chip-active' : ''
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <button
          disabled={Boolean(range && selectedDay !== null && selectedDay >= range.days)}
          onClick={() => onAddItem(selectedDay ?? 0)}
          className="btn-primary shrink-0 text-xs px-3 min-h-11 py-2 rounded-xl"
        >
          + Add Activity
        </button>
      </div>

      {planMessage ? (
        <div className="text-xs font-medium text-[var(--accent-soft-fg)] bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] rounded-xl px-3 py-2">
          {planMessage}
          <button
            type="button"
            className="ml-2 underline font-semibold text-[var(--accent-text)]"
            onClick={() => setPlanMessage(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {days.length > 1 && (
        <div role="group" aria-label="Itinerary days" className="flex gap-2 overflow-x-auto pb-1">
          {[null, ...days].map((day) => (
            <button key={day ?? 'all'} aria-pressed={selectedDay === day}
              aria-label={(day === null ? 'All days' : 'Day ' + (day + 1)) + ' (' + (day === null ? filteredItems.length : daysGrouped[day].length) + ')'}
              onClick={() => {
                setActiveDay(day);
                if (day !== null) setCollapsedDays((prev) => ({ ...prev, [day]: false }));
              }}
              className={'flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ' +
                (selectedDay === day ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]')}>
              {day === null ? 'All days' : 'Day ' + (day + 1)}
              <span className="grid size-5 place-items-center rounded-full bg-black/10 text-xs font-medium tabular-nums">
                {day === null ? filteredItems.length : daysGrouped[day].length}
              </span>
            </button>
          ))}
        </div>
      )}
      {/* Days List */}
      <div className="space-y-4">
        {(selectedDay === null ? days : [selectedDay]).map((dayIndex) => {
          const dayDate = addDays(tripStartDate, dayIndex);
          const dayItems = daysGrouped[dayIndex] || [];
          const isCollapsed = collapsedDays[dayIndex] || false;

          return (
            <div
              key={dayIndex}
              onDragOver={e => e.preventDefault()}
              onDrop={e => handleDrop(e, dayIndex)}
              className={`border border-[var(--border-subtle)] rounded-2xl overflow-hidden transition-all bg-[var(--surface)] shadow-xs ${
                dayItems.length === 0 ? 'border-dashed' : ''
              }`}
            >
              {/* Day Header Block */}
              <div
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 p-3 sm:flex sm:flex-wrap sm:justify-between hover:bg-[var(--input-bg)] select-none border-b border-[var(--border-subtle)]"
              >
                <button type="button" aria-expanded={!isCollapsed}
                  onClick={() => toggleCollapse(dayIndex)}
                  className="flex min-h-11 min-w-0 items-center gap-2 text-left sm:mr-auto">
                  <span className="text-xs text-[var(--text-secondary)] transform transition-transform duration-200 font-bold shrink-0">
                    {isCollapsed ? '▶' : '▼'}
                  </span>
                  <span className="text-xs font-bold text-[var(--accent-soft-fg)] uppercase tracking-wider bg-[var(--accent-soft)] border border-[var(--accent-soft-border)] px-2.5 py-0.5 rounded-lg shrink-0">
                    Day {dayIndex + 1}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                    <span className="sm:hidden">{range && dayIndex < range.days ? format(dayDate, 'EEE, MMM d') : range ? 'Outside trip dates' : 'Date not set'}</span>
                    <span className="hidden sm:inline">{range && dayIndex < range.days ? format(dayDate, 'eeee, MMMM d, yyyy') : range ? 'Outside trip dates' : 'Date not set'}</span>
                  </span>
                </button>

                {dayItems.length >= 2 && (
                  <div className="col-span-2 row-start-2 flex items-center gap-2">
                      <select
                        aria-label={`Transport mode for day ${dayIndex + 1}`}
                        value={dayModes[dayIndex] || DEFAULT_TRANSPORT_MODE}
                        onChange={(e) =>
                          handleDayModeChange(dayIndex, e.target.value as TransportModeName)
                        }
                        className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-2 text-xs font-semibold text-[var(--text-primary)] sm:flex-none"
                      >
                        {PLANNER_TRANSPORT_MODES.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={planningDay === dayIndex}
                        onClick={() => {
                          void handlePlanDayRoute(dayIndex);
                        }}
                        className="btn-soft min-h-11 shrink-0 rounded-lg px-3 py-2 text-xs"
                      >
                        {planningDay === dayIndex ? 'Planning…' : 'Plan day route'}
                      </button>
                  </div>
                )}
                <button
                  type="button"
                  disabled={Boolean(range && dayIndex >= range.days)}
                  onClick={() => onAddItem(dayIndex)}
                  className="btn-ghost col-start-2 row-start-1 min-h-11 rounded-lg px-2 py-2 text-xs"
                >
                  + Add
                </button>
              </div>

              {/* Day Contents */}
              {!isCollapsed && (
                <div className="space-y-3 p-3 sm:p-4">
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-center text-[var(--text-muted)] py-4">
                      Drag activities here or click Add to plan this day.
                    </p>
                  ) : (
                    dayItems.map((item, idx) => {
                      const categoryClasses = getCategoryBadgeClasses(item.category);
                      const statusClasses = getStatusBadgeClasses(item.status);
                      const nextItem = dayItems[idx + 1];
                      return (
                        <React.Fragment key={item.id}>
                          <div
                            draggable
                            onDragStart={e => handleDragStart(e, item.id)}
                            onDrop={e => void handleCardDrop(e, item)}
                            className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 p-3 border border-[var(--border-subtle)] hover:border-[var(--border)] rounded-xl transition-all hover:shadow-xs bg-[var(--surface)] group cursor-grab active:cursor-grabbing"
                          >
                          {/* Checkbox status marker */}
                          <div className="flex min-h-11 items-center gap-2">
                            <span className="grid size-6 place-items-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent-soft-fg)]">
                              {idx + 1}
                            </span>
                            <input
                              type="checkbox"
                              checked={item.status === 'Completed'}
                              onChange={() => handleToggleStatus(item)}
                              aria-label={`Mark ${item.title} as ${item.status === 'Completed' ? 'planned' : 'completed'}`}
                              className="w-4 h-4 rounded border-[var(--border)] cursor-pointer"
                            />
                          </div>

                          {/* Body */}
                          <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                            <div className="mb-2 flex flex-wrap items-center gap-2 sm:min-h-11 sm:pr-36">
                              <h4 className={`text-sm font-bold text-[var(--text-primary)] leading-snug break-words max-w-full ${
                                item.status === 'Completed' ? 'line-through text-[var(--text-muted)]' : ''
                              }`}>
                                {item.title}
                              </h4>
                              
                              {/* Category badge */}
                              <span className={`badge ${categoryClasses}`}>
                                {item.category || 'Attraction'}
                              </span>

                              {/* Status badge */}
                              <span className={statusClasses}>
                                {item.status || 'Planned'}
                              </span>
                            </div>

                            {/* Details list */}
                            <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 text-xs text-[var(--text-secondary)]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-[var(--text-primary)]">Time:</span>
                                <span>
                                  {item.startTime || item.endTime
                                    ? `${item.startTime || 'All Day'}${item.endTime ? ` – ${item.endTime}` : ''}`
                                    : 'All Day'}
                                </span>
                                {(item.startTime || item.endTime || item.timeZoneManual) && (
                                  <span className="text-[10px] font-medium text-[var(--text-muted)]">
                                    ·{' '}
                                    {
                                      resolveActivityTimeZone({
                                        lat: item.lat,
                                        lng: item.lng,
                                        location: item.location,
                                        timeZone: item.timeZone,
                                        timeZoneManual: item.timeZoneManual,
                                      }).timeZone
                                    }
                                  </span>
                                )}
                                <a
                                  href={buildGoogleCalendarEventUrl(item, {
                                    tripName: trip.name,
                                    tripStartDate: trip.startDate,
                                  })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  data-testid={`gcal-export-${item.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex min-h-9 items-center gap-1 text-[11px] font-bold text-[var(--accent-soft-fg)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft-hover)] border border-[var(--accent-soft-border)] px-2 py-0.5 rounded-md transition-all shrink-0"
                                >
                                  📅 Google Calendar
                                </a>
                              </div>

                              {item.location && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[var(--text-primary)]">Location:</span>
                                  <span
                                    onClick={() => handleLocationClick(item)}
                                    className="max-w-full truncate cursor-pointer hover:underline hover:text-[var(--accent-text)] transition-colors"
                                    title="Show on map"
                                  >
                                    {item.location}
                                  </span>
                                  <a
                                    href={getMapsUrl(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex min-h-9 items-center gap-1 text-[11px] font-bold text-[var(--accent-soft-fg)] bg-[var(--accent-soft)] hover:bg-[var(--accent-soft-hover)] border border-[var(--accent-soft-border)] px-2 py-0.5 rounded-md transition-all shrink-0"
                                  >
                                    📍 Open in Google Maps
                                  </a>
                                </div>
                              )}

                              {item.budget !== undefined && item.budget !== null && (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[var(--text-primary)]">Budget:</span>
                                  <span>{formatActivityBudget(item.budget, item.budgetCurrency)}</span>
                                </div>
                              )}
                            </div>

                            {item.notes && (
                              <p className="text-xs text-[var(--text-secondary)] mt-2 italic border-l-2 border-[var(--accent-primary)] pl-2.5 bg-[var(--input-bg)] py-1 pr-2 rounded-r-md">
                                {item.notes}
                              </p>
                            )}

                            {/* Creator tag */}
                            {item.createdBy && (
                              <div className="flex items-center gap-1.5 mt-2.5">
                                <div className="w-4 h-4 rounded-full bg-[var(--accent-primary)] flex items-center justify-center text-[9px] text-[var(--accent-primary-fg)] font-bold">
                                  {item.createdBy.name ? item.createdBy.name[0].toUpperCase() : '?'}
                                </div>
                                <span className="text-[11px] text-[var(--text-muted)]">Added by {item.createdBy.name || 'Unknown'}</span>
                              </div>
                            )}
                            <TripComments kind="activity" tripId={trip.id} targetId={item.id} />
                          </div>

                          {/* Action menu — always visible on touch; hover-reveal on desktop */}
                          <div className="col-start-2 row-start-1 flex justify-self-end items-center gap-1 sm:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
                            <button
                              onClick={() => onEditItem(item)}
                              className="grid size-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--surface-subtle)] transition-colors"
                              title="Edit"
                              aria-label="Edit activity"
                            >
                              <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 5l5 5M4 15l12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1 1-6Z" />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDuplicate(item)}
                              className="grid size-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--surface-subtle)] transition-colors"
                              title="Duplicate"
                              aria-label="Duplicate activity"
                            >
                              <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 9h11v12H9zM15 6V3H4v12h2" />
                              </svg>
                            </button>
                            <button
                              onClick={() => onDeleteItem(item.id)}
                              className="grid size-11 place-items-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] transition-colors"
                              title="Delete"
                              aria-label="Delete activity"
                            >
                              <svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none"
                                stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 6h18m-12 0V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7" />
                              </svg>
                            </button>
                          </div>
                        </div>
                        {nextItem && (
                          <TravelCard
                            estimates={estimates}
                            defaultMode={dayModes[dayIndex] || DEFAULT_TRANSPORT_MODE}
                            currentActivity={item}
                            nextActivity={nextItem}
                          />
                        )}
                      </React.Fragment>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface TravelCardProps {
  estimates?: Props["estimates"];
  defaultMode: TransportModeName;
  currentActivity: ItineraryItem;
  nextActivity: ItineraryItem;
}

// Mappings for UI display
const TRANSPORT_MODES = [
  { value: 'Walking', label: '🚶 Walking', googleMode: 'WALKING' },
  { value: 'Public Transport', label: '🚇 Public Transport', googleMode: 'TRANSIT' },
  { value: 'Driving', label: '🚗 Driving', googleMode: 'DRIVING' },
  { value: 'Taxi / Ride Share', label: '🚕 Taxi / Ride Share', googleMode: 'DRIVING' },
  { value: 'Cycling', label: '🚴 Cycling', googleMode: 'BICYCLING' },
];

function TravelCard({ estimates, defaultMode, currentActivity, nextActivity }: TravelCardProps) {
  const { updateItem } = useTripStore();
  const [loading, setLoading] = useState(false);
  const [routeEstimate, setRouteEstimate] = useState<RouteEstimate | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const key = routeKey(currentActivity, nextActivity);
  const selectedMode = currentActivity.transportMode || defaultMode;
  const modeOption = TRANSPORT_MODES.find(m => m.value === selectedMode) || TRANSPORT_MODES[0];

  const hasLocations = 
    currentActivity.lat !== undefined && currentActivity.lat !== null &&
    currentActivity.lng !== undefined && currentActivity.lng !== null &&
    nextActivity.lat !== undefined && nextActivity.lat !== null &&
    nextActivity.lng !== undefined && nextActivity.lng !== null;

  useEffect(() => {
    if (!hasLocations) return;

    let active = true;
    const fetchDirections = async () => {
      setLoading(true);
      try {
        await googleMapsLoader.load();
        if (!active) return;
        
        let departureDate: Date | undefined;
        if (currentActivity.date) {
          const baseDate = new Date(currentActivity.date);
          const timeStr = currentActivity.endTime || currentActivity.startTime;
          if (timeStr) {
            const [h, m] = timeStr.split(':').map(Number);
            if (!isNaN(h) && !isNaN(m)) {
              baseDate.setHours(h, m, 0, 0);
            }
          } else {
            baseDate.setHours(10, 0, 0, 0);
          }
          departureDate = baseDate;
        }

        const estimate = await calculateTravelRoute(
          { lat: currentActivity.lat!, lng: currentActivity.lng! },
          { lat: nextActivity.lat!, lng: nextActivity.lng! },
          selectedMode,
          departureDate
        );

        if (active) {
          if (estimate.durationMinutes) estimates?.current.set(key, estimate.durationMinutes);
          setRouteEstimate(estimate);
          setLoading(false);
        }
      } catch (e) {
        if (active) {
          const modeParam = selectedMode === 'Public Transport' ? 'transit' : 'walking';
          setRouteEstimate({
            transportMode: selectedMode,
            googleMode: 'TRANSIT',
            duration: null,
            durationMinutes: null,
            distance: null,
            summary: null,
            isFallbackEstimate: false,
            unavailable: true,
            fallbackMessage: 'Public transport estimate is unavailable for this route. You can still view transit directions in Google Maps.',
            googleMapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${currentActivity.lat},${currentActivity.lng}&destination=${nextActivity.lat},${nextActivity.lng}&travelmode=${modeParam}`,
          });
          setLoading(false);
        }
      }
    };

    fetchDirections();

    return () => {
      active = false;
    };
  }, [
    estimates,
    key,
    currentActivity.lat,
    currentActivity.lng, 
    nextActivity.lat, 
    nextActivity.lng, 
    selectedMode, 
    hasLocations,
    currentActivity.date,
    currentActivity.endTime,
    currentActivity.startTime
  ]);

  // Schedule Validation
  const scheduleWarning = useMemo(() => {
    if (!currentActivity.endTime || !nextActivity.startTime || !routeEstimate?.duration) return null;

    const timeToMinutes = (t: string) => {
      const parts = t.split(':');
      return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    };

    const prevEnd = timeToMinutes(currentActivity.endTime);
    const nextStart = timeToMinutes(nextActivity.startTime);
    const travelMins = routeEstimate.durationMinutes || 10;

    const minutesAllocated = nextStart - prevEnd;

    const formatMinutesTo12Hour = (totalMins: number) => {
      const minsInDay = ((totalMins % 1440) + 1440) % 1440;
      let hrs = Math.floor(minsInDay / 60);
      const mins = String(minsInDay % 60).padStart(2, '0');
      const ampm = hrs >= 12 ? 'PM' : 'AM';
      hrs = hrs % 12;
      hrs = hrs ? hrs : 12;
      return `${hrs}:${mins} ${ampm}`;
    };

    if (minutesAllocated < travelMins) {
      return {
        status: 'error',
        message: `⚠️ You need approx ${routeEstimate.duration} to travel. Only ${minutesAllocated < 0 ? 0 : minutesAllocated} mins allocated. You may arrive late.`,
      };
    }

    const arrivalMins = prevEnd + travelMins;
    const spareMins = nextStart - arrivalMins;

    return {
      status: 'success',
      message: `✅ Arrival: ${formatMinutesTo12Hour(arrivalMins)} (Starts: ${formatMinutesTo12Hour(nextStart)}). ${spareMins} mins spare.`,
    };
  }, [currentActivity.endTime, nextActivity.startTime, routeEstimate]);

  const handleModeChange = async (newMode: string) => {
    setDropdownOpen(false);
    updateItem({
      ...currentActivity,
      transportMode: newMode,
    });
    try {
      await itineraryApi.update(currentActivity.id, { transportMode: newMode });
    } catch (e) {
      console.error('Failed to update transport mode', e);
    }
  };

  if (!hasLocations) {
    return (
      <div className="flex items-center justify-center py-2 px-4 border border-dashed border-[var(--border)] rounded-xl bg-[var(--surface-subtle)] text-[10px] text-[var(--text-muted)] ml-6">
        No travel estimate available.
      </div>
    );
  }

  return (
    <div className="relative py-2.5 my-1.5 px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-l-2 border-dashed border-[var(--accent-soft-border)] ml-6 pl-4 bg-[var(--input-bg)] hover:bg-[var(--canvas)] rounded-r-xl transition-all">
      <div className="flex items-center gap-3 flex-wrap">
        {/* Dropdown container */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] border border-[var(--border)] px-3 py-1.5 rounded-lg shadow-xs transition-all select-none"
          >
            {modeOption.label} <span className="text-[10px] text-[var(--text-muted)]">▼</span>
          </button>
          
          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute left-0 mt-1.5 w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg py-1 z-20">
                {TRANSPORT_MODES.map(mode => (
                  <button
                    key={mode.value}
                    onClick={() => handleModeChange(mode.value)}
                    className={`w-full text-left px-3.5 py-2 text-xs transition-colors hover:bg-[var(--accent-soft)] flex items-center gap-2 ${
                      selectedMode === mode.value ? 'font-bold text-[var(--accent-soft-fg)] bg-[var(--accent-soft)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Travel Info details */}
        {loading ? (
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <div className="w-3.5 h-3.5 border-2 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin" />
            <span>Calculating fastest route...</span>
          </div>
        ) : routeEstimate?.unavailable ? (
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <span className="text-[var(--text-secondary)] text-[11px]">
              {routeEstimate.fallbackMessage || 'Route estimate is unavailable for these locations.'}
            </span>
            <a
              href={routeEstimate.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:text-[var(--accent-soft-fg)] bg-[var(--surface)] hover:bg-[var(--accent-soft)] border border-[var(--border)] px-2 py-0.5 rounded-md transition-colors text-[11px] shadow-xs"
            >
              🧭 Open in Google Maps ↗
            </a>
          </div>
        ) : (
          routeEstimate && (
            <div className="flex items-center gap-2 text-xs flex-wrap">
              {routeEstimate.duration && (
                <span className="font-bold text-[var(--text-primary)] text-xs">
                  {routeEstimate.duration}
                </span>
              )}

              {routeEstimate.summary && (
                <span className={`px-2 py-0.5 font-semibold text-[11px] rounded-md border ${
                  routeEstimate.isFallbackEstimate
                    ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]'
                    : 'bg-[var(--accent-soft)] text-[var(--accent-soft-fg)] border-[var(--accent-soft-border)]'
                }`}>
                  {routeEstimate.summary}
                </span>
              )}

              {routeEstimate.distance && (
                <span className="text-[var(--text-secondary)] font-medium text-[11px]">
                  • {routeEstimate.distance}
                </span>
              )}

              <a
                href={routeEstimate.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-text)] hover:text-[var(--accent-soft-fg)] bg-[var(--surface)] hover:bg-[var(--accent-soft)] border border-[var(--border)] px-2 py-0.5 rounded-md transition-colors text-[11px] ml-1 shadow-xs"
              >
                🧭 Open in Google Maps ↗
              </a>
            </div>
          )
        )}
      </div>

      {/* Schedule Validation Notification */}
      {scheduleWarning && (
        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border ${
          scheduleWarning.status === 'success'
            ? 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]'
            : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]'
        }`}>
          {scheduleWarning.message}
        </span>
      )}
    </div>
  );
}
