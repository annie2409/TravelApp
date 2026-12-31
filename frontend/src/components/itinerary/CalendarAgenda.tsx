'use client';
import { dateForTripDay, nextDayOrder, tripDateRange } from '@/lib/tripDates';
import { tripDays } from '@/lib/placeGroups';
import { parseTripStartLocal } from '@/lib/googleMapsExport';
import { formatActivityBudget } from '@/lib/activityCurrencies';
import Avatar from '@/components/ui/Avatar';
import TripComments from '@/components/trip/TripComments';
import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { format, addDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { resolveActivityTimeZone } from '@/lib/activityTimeZone';
import { fetchDayStopNotes, getApiErrorMessage, itineraryApi } from '@/lib/api';
import { buildGoogleCalendarEventUrl } from '@/lib/googleCalendar';
import { useTripStore } from '@/lib/stores/tripStore';
import { routeHoursOptions } from '@/lib/services/routeHoursOptions';
import { googleMapsLoader } from '@/lib/maps';
import TravelLeg from './TravelLeg';
import MapComponent from '@/components/map/MapComponent';
import { useStopHearts } from './useStopHearts';
import { located } from '@/lib/legMinutes';
import TripOverview, { CategoryIcon, DayMapButton } from './TripOverview';
import { formatMinutes, stayMinutes } from '@/lib/dayOverview';
import {
  type TransportModeName,
  DEFAULT_TRANSPORT_MODE,
} from '@/lib/services/dayRoutePlanner';
import {
  planDayRouteForItems,
  planToItemUpdates,
} from '@/lib/services/planDayRouteForItems';

import {
  CATEGORY_BADGE_CLASSES,
  getCategoryBadgeClasses,
  getStatusBadgeClasses,
} from '@/lib/designTokens';

const CalendarView = dynamic(() => import('./CalendarView'), {
  ssr: false,
  loading: () => <div className="h-80 animate-pulse rounded-2xl bg-[var(--surface-subtle)] xl:h-[65vh]" />,
});

interface Props {
  sideMap?: boolean;
  defaultMode?: TransportModeName;
  exportButton?: React.ReactNode;
  mapButton?: React.ReactNode;
  onShowDayMap?: (day: number) => void;
  estimates?: React.RefObject<Map<string, number>>;
  trip: Trip;
  userId: string;
  onEditItem: (item: ItineraryItem) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (dayIndex: number, startTime?: string, endTime?: string, dateStr?: string) => void;
}

export default function CalendarAgenda({
  sideMap = false, defaultMode = DEFAULT_TRANSPORT_MODE, estimates, trip, userId, mapButton, exportButton, onShowDayMap, onEditItem, onDeleteItem, onAddItem,
}: Props) {
  const { items, setItems, addItem, setFocusedItemId, setActiveTab } = useTripStore();
  const renderHeart = useStopHearts(userId, trip.id);
  const [collapsedDays, setCollapsedDays] = useState<Record<number, boolean>>({});
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [planningDay, setPlanningDay] = useState<number | null>(null);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  const handleLocationClick = (item: ItineraryItem) => {
    if (item.lat !== undefined && item.lat !== null && item.lng !== undefined && item.lng !== null) {
      setFocusedItemId(item.id);
      if (!sideMap) setActiveTab('map');
    }
  };

  const range = tripDateRange(trip);
  const tripStartDate = useMemo(() => parseTripStartLocal(trip.startDate), [trip.startDate]);
  const [activeDay, setActiveDay] = useState<number | null | 'overview'>(null);
  const stripRef = React.useRef<HTMLDivElement>(null);
  const days = useMemo(() => tripDays(trip.startDate, trip.endDate, items, 5), [trip.startDate, trip.endDate, items]);
  const selectedDay = typeof activeDay === 'number' && days.includes(activeDay) ? activeDay : null;

  // Toggle day collapse
  const toggleCollapse = (dayIdx: number) => {
    setCollapsedDays(prev => ({ ...prev, [dayIdx]: !prev[dayIdx] }));
  };

  // Compute adjacency before filtering, so a hidden stop never creates a false leg.
  const allDays = useMemo(() => {
    const grouped: Record<number, ItineraryItem[]> = {};
    for (const d of days) {
      grouped[d] = [];
    }
    items.forEach(item => {
      if (grouped[item.dayIndex]) {
        grouped[item.dayIndex].push(item);
      }
    });
    Object.keys(grouped).forEach(key => {
      const idx = parseInt(key, 10);
      grouped[idx].sort((a, b) => a.order - b.order || (a.startTime || '99:99').localeCompare(b.startTime || '99:99'));
    });
    return grouped;
  }, [items, days]);
  const daysGrouped = useMemo(() => Object.fromEntries(
    days.map(day => [day, selectedCategoryFilter === 'All'
      ? allDays[day]
      : allDays[day].filter(item => item.category === selectedCategoryFilter)])
  ), [days, allDays, selectedCategoryFilter]);
  const filteredCount = days.reduce((total, day) => total + daysGrouped[day].length, 0);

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
      lat: item.lat ?? undefined,
      lng: item.lng ?? undefined,
      placeId: item.placeId || undefined,
      date: item.date || undefined,
      startTime: item.startTime || undefined,
      endTime: item.endTime || undefined,
      timeZone: item.timeZone || undefined,
      timeZoneManual: item.timeZoneManual ?? undefined,
      notes: item.notes || undefined,
      category: item.category || 'Attraction',
      budget: item.budget ?? null,
      budgetCurrency: item.budgetCurrency ?? null,
      status: item.status || 'Planned',
      order: nextDayOrder(items, item.dayIndex),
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
      const { plan, skippedWithoutCoords, modeLabel } = await planDayRouteForItems({
        dayIndex,
        ...await routeHoursOptions(trip.id),
        tripStartDate: trip.startDate,
        items,
        defaultMode,
      });

      if (plan.stops.length < 2) {
        setPlanMessage(
          plan.warnings[0] || 'Need at least two stops with coordinates to optimise order.'
        );
        return;
      }

      const conflict = plan.stops.find(stop => stop.hoursViolation);
      if (conflict) {
        setPlanMessage(`Day unchanged. Check opening hours for ${conflict.title}. ` +
          plan.warnings.filter(warning => warning.includes('Google Maps')).join(' '));
        return;
      }

      const summary = [
        `Suggested order (${modeLabel}): ${plan.stops.map((s) => s.title).join(' → ')}`,
        `Travel ≈ ${plan.totalTravelMin} min` +
          (plan.totalWaitMin ? `, wait ≈ ${plan.totalWaitMin} min` : ''),
        plan.feasible ? null : 'Some opening-hours or day-window constraints could not be fully met.',
        ...plan.warnings.slice(0, 3),
        'Apply this order and visit times?',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (!window.confirm(summary)) return;

      const { reorder, times } = planToItemUpdates(plan, dayIndex, skippedWithoutCoords);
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
          ? `Day ${dayIndex + 1} route applied (${modeLabel}).`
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

  const openDay = (day: number | null) => {
    setActiveDay(day);
    if (day === null) return;
    setCollapsedDays(prev => ({ ...prev, [day]: false }));
    if (activeDay === 'overview') {
      const button = stripRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    }
  };

  const overview = activeDay === 'overview';
  const tabStyle = (active: boolean) =>
    'flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ' +
    (active ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
      : 'bg-[var(--surface)] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]');
  const strip = (
    <div ref={stripRef} role="group" aria-label="Itinerary days" className="flex gap-2 overflow-x-auto pb-1">
      <button type="button" aria-pressed={overview} className={tabStyle(overview)}
        onClick={() => { setActiveDay('overview'); setSelectedCategoryFilter('All'); }}>
        <svg width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 16 16">
          <path d="M1.5 1.5h5v5h-5zM9.5 1.5h5v5h-5zM1.5 9.5h5v5h-5zM9.5 9.5h5v5h-5z" />
        </svg>
        Overview
      </button>
      {[null, ...days].map(day => {
        const label = day === null ? 'All days' : 'Day ' + (day + 1);
        const count = day === null ? filteredCount : daysGrouped[day].length;
        const active = !overview && selectedDay === day;
        return (
          <button key={day ?? 'all'} type="button" data-day={day} aria-pressed={active}
            aria-label={`${label} (${count})`} onClick={() => openDay(day)} className={tabStyle(active)}>
            <span className="text-left">
              {label}
              {day !== null && range && day < range.days && (
                <span className="block text-xs font-normal">{format(addDays(tripStartDate, day), 'EEE, MMM d')}</span>
              )}
            </span>
            <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-black/10 px-1 text-xs font-medium tabular-nums">
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );

  const mappedDay = selectedDay === null ? items : allDays[selectedDay];
  const showGrid = range && !overview;
  const split = sideMap || showGrid;

  return (
    <div className="min-w-0 space-y-3 sm:space-y-4">
      <div className="flex items-center gap-2 sm:gap-3">
        <h2 className="sr-only">Trip Itinerary</h2>
        {overview ? <span className="flex-1 font-semibold">Overview</span> : (
          <>
            <select
              aria-label="Filter activities by category"
              value={selectedCategoryFilter}
              onChange={event => setSelectedCategoryFilter(event.target.value)}
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 text-xs font-medium text-[var(--text-primary)] min-[375px]:px-3 min-[375px]:text-sm xl:hidden"
            >
              <option value="All">All categories</option>
              {Object.keys(CATEGORY_BADGE_CLASSES).map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
            <div className="hidden xl:flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="text-xs font-bold text-[var(--text-secondary)] mr-1 shrink-0">Show</span>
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

          </>
        )}
        {mapButton}
        <button
          disabled={Boolean(range && selectedDay !== null && selectedDay >= range.days)}
          onClick={() => onAddItem(selectedDay ?? 0)}
          className="btn-primary shrink-0 text-xs px-2 min-h-11 py-2 rounded-xl sm:px-3"
        >
          + Add Activity
        </button>
        {exportButton}
      </div>

      {strip}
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

      <div className={split
        ? 'grid min-w-0 grid-cols-1 items-start gap-4 ' + (sideMap
          ? 'lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'
          : 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]')
        : 'mx-auto max-w-4xl'}>
        {showGrid && !sideMap && (
          <CalendarView
            key={range.start + '/' + range.end}
            trip={trip}
            userId={userId}
            selectedDay={selectedDay}
            onSelectDay={openDay}
            category={selectedCategoryFilter}
            onEditItem={onEditItem}
            onDeleteItem={onDeleteItem}
            onAddItem={onAddItem}
          />
        )}
        {overview ? (
          <TripOverview trip={trip} days={days} allDays={allDays} defaultMode={defaultMode}
            onOpenDay={openDay} onShowDayMap={sideMap ? openDay : onShowDayMap} />
        ) : !items.length && selectedDay === null ? (
          <EmptyState onAdd={() => onAddItem(0)} />
        ) : (
          <section aria-label="Daily agenda" className="min-w-0 space-y-4">
            {(selectedDay === null ? days : [selectedDay]).map((dayIndex) => {
              const dayDate = addDays(tripStartDate, dayIndex);
              const dayItems = daysGrouped[dayIndex] || [];
              const stopIndex = new Map(allDays[dayIndex].map((item, index) => [item.id, index]));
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

                    {allDays[dayIndex].length >= 2 && (
                      <button
                        type="button"
                        disabled={planningDay !== null}
                        onClick={() => void handlePlanDayRoute(dayIndex)}
                        className="btn-soft col-span-2 row-start-2 min-h-11 rounded-lg px-3 py-2 text-xs"
                      >
                        {planningDay === dayIndex ? 'Planning…' : 'Plan day route'}
                      </button>
                    )}
                    <div className="col-start-2 row-start-1 flex items-center">
                      {(!sideMap || selectedDay !== dayIndex) && allDays[dayIndex].some(located) &&
                        <DayMapButton day={dayIndex} onShowDayMap={sideMap ? openDay : onShowDayMap} />}
                      <button
                        type="button"
                        disabled={Boolean(range && dayIndex >= range.days)}
                        onClick={() => onAddItem(dayIndex)}
                        className="btn-ghost min-h-11 rounded-lg px-2 py-2 text-xs"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Day Contents */}
                  {!isCollapsed && (
                    <div className="p-3 sm:p-4">
                      {dayItems.length === 0 ? (
                        <p className="text-xs text-center text-[var(--text-muted)] py-4">
                          {allDays[dayIndex].length ? 'No activities match this category.' : 'Drag activities here or click Add to plan this day.'}
                        </p>
                      ) : (
                        dayItems.map((item, idx) => {
                          const heart = renderHeart(item);
                          const actionSpace = sideMap ? (heart ? 'pr-10' : '') : heart ? 'pr-10 sm:pr-44' : 'sm:pr-36';
                          const stay = stayMinutes(item);
                          const categoryClasses = getCategoryBadgeClasses(item.category);
                          const statusClasses = getStatusBadgeClasses(item.status);
                          const index = stopIndex.get(item.id)!;
                          const nextItem = dayItems[idx + 1];
                          const adjacent = nextItem && nextItem === allDays[dayIndex][index + 1];
                          return (
                            <React.Fragment key={item.id}>
                              <div
                                draggable
                                onDragStart={e => handleDragStart(e, item.id)}
                                onDrop={e => void handleCardDrop(e, item)}
                                className="group relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3 transition-colors hover:border-[var(--border)] cursor-grab active:cursor-grabbing"
                              >
                                <div className="flex flex-col items-center">
                                  <span className="grid size-7 place-items-center rounded-full bg-[var(--accent-primary)] text-sm font-bold text-[var(--accent-primary-fg)]">
                                    {index + 1}
                                  </span>
                                  <label className="grid h-11 w-7 cursor-pointer place-items-center">
                                    <input
                                      type="checkbox"
                                      checked={item.status === 'Completed'}
                                      onChange={() => handleToggleStatus(item)}
                                      aria-label={`Mark ${item.title} as ${item.status === 'Completed' ? 'planned' : 'completed'}`}
                                      className="size-4 cursor-pointer rounded accent-[var(--accent-primary)]"
                                    />
                                  </label>
                                </div>

                                <div className="min-w-0">
                                  <div className={`flex min-h-7 flex-wrap items-center gap-x-2 text-sm font-bold tabular-nums text-[var(--accent-text)] ${actionSpace}`}>
                                    <span>
                                      {item.startTime || item.endTime
                                        ? `${item.startTime || 'Until'}${item.endTime ? `${item.startTime ? ' – ' : ' '}${item.endTime}` : ''}`
                                        : 'All Day'}
                                    </span>
                                    {stay !== null && <span className="text-xs font-semibold">· {formatMinutes(stay)} stay</span>}
                                    {(item.startTime || item.endTime || item.timeZoneManual) && (
                                      <span className="break-all text-xs font-normal text-[var(--text-muted)]">
                                        {resolveActivityTimeZone(item).timeZone}
                                      </span>
                                    )}
                                  </div>
                                  <h4 className={`mt-1 break-words text-base font-bold leading-snug ${actionSpace} ${item.status === 'Completed'
                                    ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                                    {item.title}
                                  </h4>
                                  {item.location && (
                                    <button
                                      type="button"
                                      disabled={item.lat == null || item.lng == null}
                                      onClick={() => handleLocationClick(item)}
                                      className="mt-1 block max-w-full truncate text-left text-xs text-[var(--text-secondary)] enabled:hover:underline"
                                      title={item.location}
                                    >
                                      {item.location}
                                    </button>
                                  )}
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <span className={`badge ${categoryClasses}`}>
                                      <CategoryIcon category={item.category} />{item.category || 'Attraction'}
                                    </span>
                                    <span className={statusClasses}>{item.status || 'Planned'}</span>
                                    {item.budget != null && (
                                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                                        {formatActivityBudget(item.budget, item.budgetCurrency)}
                                      </span>
                                    )}
                                  </div>
                                  {heart}
                                  {item.notes && (
                                    <p className="break-words text-xs text-[var(--text-secondary)] mt-2 italic border-l-2 border-[var(--accent-primary)] pl-2.5 bg-[var(--input-bg)] py-1 pr-2 rounded-r-md">
                                      {item.notes}
                                    </p>
                                  )}
                                </div>
                                <div className="col-span-2 mt-1 flex flex-wrap items-center text-xs font-semibold text-[var(--accent-text)] sm:col-span-1 sm:col-start-2 sm:gap-x-3">
                                  {item.location && (
                                    <a href={getMapsUrl(item)} target="_blank" rel="noopener noreferrer"
                                      title="Open in Google Maps"
                                      className="inline-flex size-11 items-center justify-center hover:underline sm:h-9 sm:w-auto">
                                      <svg width="17" height="17" className="sm:hidden" aria-hidden="true"
                                        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
                                        <circle cx="12" cy="10" r="3" />
                                      </svg>
                                      <span className="max-sm:sr-only">Google Maps ↗</span>
                                    </a>
                                  )}
                                  <a
                                    href={buildGoogleCalendarEventUrl(item, { tripName: trip.name, tripStartDate: trip.startDate })}
                                    target="_blank" rel="noopener noreferrer"
                                    data-testid={`gcal-export-${item.id}`}
                                    title="Add to Google Calendar"
                                    className="inline-flex size-11 items-center justify-center hover:underline sm:h-9 sm:w-auto"
                                  >
                                    <svg width="17" height="17" className="sm:hidden" aria-hidden="true"
                                      viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                                      <rect x="3" y="5" width="18" height="16" rx="2" />
                                      <path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5" />
                                    </svg>
                                    <span className="max-sm:sr-only">Google Calendar ↗</span>
                                  </a>
                                  <div className="order-first flex w-full flex-wrap items-center justify-between gap-x-1 sm:contents">
                                    <TripComments inline kind="activity" tripId={trip.id} targetId={item.id} />
                                    {item.createdBy && (
                                      <div className="flex min-w-0 max-w-full items-center gap-1.5 font-normal text-[var(--text-muted)]">
                                        <Avatar name={item.createdBy.name || '?'} avatar={item.createdBy.avatar} size="xs" />
                                        <span className="truncate"><span className="max-sm:sr-only">Added by </span>{item.createdBy.name || 'Unknown'}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div className={sideMap ? "ml-auto flex" : `ml-auto flex sm:absolute sm:top-1 sm:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity ${heart ? 'sm:right-12' : 'sm:right-2'}`}>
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
                              </div>
                              {adjacent ? (
                                <TravelLeg
                                  key={nextItem.id}
                                  estimates={estimates}
                                  defaultMode={defaultMode}
                                  from={item}
                                  to={nextItem}
                                />
                              ) : nextItem ? <div className="h-3" /> : null}
                            </React.Fragment>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
        {sideMap && (
          <aside aria-label="Itinerary map"
            className="sticky top-20 hidden max-h-[calc(100dvh-6rem)] min-w-0 space-y-3 overflow-y-auto lg:block">
            <h3 className="flex min-h-11 items-center font-display font-semibold text-[var(--text-primary)]">
              {selectedDay === null ? 'All days' : `Day ${selectedDay + 1}`} map
            </h3>
            {mappedDay.some(located) ? (
              <MapComponent embedded items={mappedDay} tripId={trip.id} tripStartDate={trip.startDate} />
            ) : (
              <p className="card p-5 text-sm text-[var(--text-secondary)]">Add a stop with a location to see it on the map.</p>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="text-center px-4 py-10 sm:py-16 border border-dashed border-[var(--border)] rounded-2xl bg-[var(--bg-card)]">
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[var(--bg-primary)]/50 mb-4 border border-[var(--border)]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-sand-500">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2M12 12h.01M12 16h.01M8 12h.01M8 16h.01"/>
        </svg>
      </div>
      <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] mb-1">No activities planned</h3>
      <p className="text-xs text-[var(--text-muted)] mb-5 max-w-sm mx-auto">
        Start scheduling sights, meals, and bookings to build your complete itinerary.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button onClick={onAdd} className="btn-primary text-xs px-4 py-2">
          Create First Activity
        </button>
      </div>
    </div>
  );
}
