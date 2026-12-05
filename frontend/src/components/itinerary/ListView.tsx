'use client';
import TripComments from '@/components/trip/TripComments';
import React, { useState, useMemo, useEffect } from 'react';
import { format, addDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { fetchDayStopNotes, getApiErrorMessage, itineraryApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';
import { googleMapsLoader } from '@/lib/maps';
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

interface Props {
  trip: Trip;
  userId: string;
  onEditItem: (item: ItineraryItem) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (dayIndex: number, startTime?: string, endTime?: string, dateStr?: string) => void;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Attraction: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  Food: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  Hotel: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  Shopping: { bg: 'bg-pink-50', text: 'text-pink-700', border: 'border-pink-200' },
  Transport: { bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
  Other: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' },
};

export default function ListView({ trip, userId, onEditItem, onDeleteItem, onAddItem }: Props) {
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

  const tripStartDate = useMemo(() => {
    return trip.startDate ? new Date(trip.startDate) : new Date();
  }, [trip.startDate]);

  const maxDaysCount = useMemo(() => {
    const maxItemDay = items.reduce((max, i) => Math.max(max, i.dayIndex), 0);
    return Math.max(5, maxItemDay + 1);
  }, [items]);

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
    for (let d = 0; d < maxDaysCount; d++) {
      grouped[d] = [];
    }
    filteredItems.forEach(item => {
      if (grouped[item.dayIndex]) {
        grouped[item.dayIndex].push(item);
      }
    });
    // Sort each day's items chronologically
    Object.keys(grouped).forEach(key => {
      const idx = parseInt(key, 10);
      grouped[idx].sort((a, b) => {
        const timeToMinutes = (t?: string | null) => {
          if (!t) return 9999;
          const parts = t.split(':');
          return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        };
        const aMins = timeToMinutes(a.startTime);
        const bMins = timeToMinutes(b.startTime);
        if (aMins !== bMins) return aMins - bMins;
        return a.order - b.order;
      });
    });
    return grouped;
  }, [filteredItems, maxDaysCount]);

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
      notes: item.notes || undefined,
      category: item.category || 'Attraction',
      budget: item.budget || 0,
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
    e.preventDefault();
    const itemId = e.dataTransfer.getData('text/plain');
    const item = items.find(i => i.id === itemId);
    if (!item || item.dayIndex === targetDayIndex) return;

    // Optimistically update Day Index
    setItems(items.map(i => i.id === itemId ? { ...i, dayIndex: targetDayIndex } : i));

    try {
      await itineraryApi.update(itemId, { dayIndex: targetDayIndex });
    } catch (err) {
      console.error(err);
      setItems(items);
    }
  };

  const getMapsUrl = (item: ItineraryItem) => {
    if (item.placeId) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}&query_place_id=${item.placeId}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location || '')}`;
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
    <div className="space-y-6">
      {/* Filters bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-primary)]/40">
        <div className="min-w-0 w-full sm:flex-1 flex items-center gap-1.5 overflow-x-auto overscroll-x-contain pb-1 sm:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="text-xs font-bold text-[var(--text-muted)] mr-1 shrink-0">Filter:</span>
          {['All', 'Attraction', 'Food', 'Hotel', 'Shopping', 'Transport', 'Other'].map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategoryFilter(category)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                selectedCategoryFilter === category
                  ? 'bg-sand-400 text-ink-950 border-sand-500 shadow-sm'
                  : 'bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text-primary)]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        <button
          onClick={() => onAddItem(0)}
          className="btn-primary text-xs px-3 py-2 rounded-xl shadow-sm self-start sm:self-auto"
        >
          + Add Activity
        </button>
      </div>

      {planMessage ? (
        <div className="text-xs text-[#2c3a37] bg-sand-100/80 border border-sand-200 rounded-xl px-3 py-2">
          {planMessage}
          <button
            type="button"
            className="ml-2 underline text-[var(--text-muted)]"
            onClick={() => setPlanMessage(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Notion Days List */}
      <div className="space-y-4">
        {Array.from({ length: maxDaysCount }).map((_, index) => {
          const dayIndex = index;
          const dayDate = addDays(tripStartDate, dayIndex);
          const dayItems = daysGrouped[dayIndex] || [];
          const isCollapsed = collapsedDays[dayIndex] || false;

          return (
            <div
              key={dayIndex}
              onDragOver={e => e.preventDefault()}
              onDrop={e => handleDrop(e, dayIndex)}
              className={`border border-[var(--border)] rounded-2xl overflow-hidden transition-all bg-[var(--bg-card)] ${
                dayItems.length === 0 ? 'border-dashed border-[var(--border)]/70' : ''
              }`}
            >
              {/* Day Header Block */}
              <div
                onClick={() => toggleCollapse(dayIndex)}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-4 cursor-pointer hover:bg-[var(--bg-primary)]/30 select-none border-b border-[var(--border)]/50"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs text-[var(--text-muted)] transform transition-transform duration-200 font-bold shrink-0">
                    {isCollapsed ? '▶' : '▼'}
                  </span>
                  <span className="text-sm font-bold text-[#2c3a37] uppercase tracking-wider bg-sand-200/50 px-2.5 py-0.5 rounded-lg shrink-0">
                    Day {dayIndex + 1}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-muted)] truncate">
                    <span className="sm:hidden">{format(dayDate, 'EEE, MMM d')}</span>
                    <span className="hidden sm:inline">{format(dayDate, 'eeee, MMMM d, yyyy')}</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2" onClick={e => e.stopPropagation()}>
                  {dayItems.length >= 2 ? (
                    <>
                      <select
                        aria-label={`Transport mode for day ${dayIndex + 1}`}
                        value={dayModes[dayIndex] || DEFAULT_TRANSPORT_MODE}
                        onChange={(e) =>
                          handleDayModeChange(dayIndex, e.target.value as TransportModeName)
                        }
                        className="text-[11px] font-semibold border border-[var(--border)] rounded-lg px-2 py-1.5 bg-white text-[#2c3a37]"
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
                        className="text-xs font-semibold text-[#2c3a37] bg-sand-200/70 hover:bg-sand-200 px-2.5 py-1.5 rounded-lg transition-all disabled:opacity-60"
                      >
                        {planningDay === dayIndex ? 'Planning…' : 'Plan day route'}
                      </button>
                    </>
                  ) : null}
                  <button
                    onClick={() => onAddItem(dayIndex)}
                    className="text-xs font-semibold text-sand-500 hover:bg-sand-100 px-2.5 py-1.5 rounded-lg transition-all"
                  >
                    + Add
                  </button>
                </div>
              </div>

              {/* Day Contents */}
              {!isCollapsed && (
                <div className="p-4 space-y-3">
                  {dayItems.length === 0 ? (
                    <p className="text-xs text-center text-[var(--text-muted)] py-4">
                      Drag activities here or click Add to plan this day.
                    </p>
                  ) : (
                    dayItems.map((item, idx) => {
                      const color = CATEGORY_COLORS[item.category || 'Attraction'] || CATEGORY_COLORS.Other;
                      const nextItem = dayItems[idx + 1];
                      return (
                        <React.Fragment key={item.id}>
                          <div
                            draggable
                            onDragStart={e => handleDragStart(e, item.id)}
                            className="flex flex-col sm:flex-row items-start gap-4 p-4 border border-[var(--border)]/80 hover:border-[var(--border-light)] rounded-xl transition-all hover:shadow-sm bg-white relative group cursor-grab active:cursor-grabbing"
                          >
                          {/* Checkbox status marker */}
                          <div className="flex items-center mt-1">
                            <input
                              type="checkbox"
                              checked={item.status === 'Completed'}
                              onChange={() => handleToggleStatus(item)}
                              className="w-4 h-4 rounded border-gray-300 text-sand-500 focus:ring-sand-400 cursor-pointer"
                            />
                          </div>

                          {/* Body */}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <h4 className={`text-sm font-bold text-[#2c3a37] leading-snug truncate ${
                                item.status === 'Completed' ? 'line-through opacity-50' : ''
                              }`}>
                                {item.title}
                              </h4>
                              
                              {/* Category badge */}
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${color.bg} ${color.text} ${color.border}`}>
                                {item.category || 'Attraction'}
                              </span>

                              {/* Status badge */}
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border ${
                                item.status === 'Completed'
                                  ? 'bg-green-50 text-green-700 border-green-200'
                                  : item.status === 'Booked'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : 'bg-yellow-50 text-yellow-700 border-yellow-200'
                              }`}>
                                {item.status || 'Planned'}
                              </span>
                            </div>

                            {/* Details list */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-1.5 text-xs text-[var(--text-muted)]">
                              {(item.startTime || item.endTime) && (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[var(--text-secondary)]">Time:</span>
                                  <span>{item.startTime || 'All Day'}{item.endTime ? ` – ${item.endTime}` : ''}</span>
                                </div>
                              )}

                              {item.location && (
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-semibold text-[var(--text-secondary)]">Location:</span>
                                  <span
                                    onClick={() => handleLocationClick(item)}
                                    className="truncate cursor-pointer hover:underline hover:text-sand-500 transition-colors"
                                    title="Show on map"
                                  >
                                    {item.location}
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleLocationClick(item);
                                    }}
                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-white bg-sand-400 hover:bg-sand-300 px-2 py-0.5 rounded-md transition-all ml-1.5 flex-shrink-0"
                                  >
                                    📍 Open in Maps
                                  </button>
                                </div>
                              )}

                              {item.budget !== undefined && item.budget !== null && (
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[var(--text-secondary)]">Budget:</span>
                                  <span>${item.budget}</span>
                                </div>
                              )}
                            </div>

                            {item.notes && (
                              <p className="text-xs text-[var(--text-muted)] mt-2 italic border-l-2 border-sand-300 pl-2 bg-[#f0eee8]/35 py-1 pr-1 rounded-r-md">
                                {item.notes}
                              </p>
                            )}

                            {/* Creator tag */}
                            {item.createdBy && (
                              <div className="flex items-center gap-1.5 mt-2.5">
                                <div className="w-3.5 h-3.5 rounded-full bg-sand-700 flex items-center justify-center text-[8px] text-sand-200 font-bold">
                                  {item.createdBy.name ? item.createdBy.name[0].toUpperCase() : '?'}
                                </div>
                                <span className="text-[10px] text-[var(--text-muted)]">Added by {item.createdBy.name || 'Unknown'}</span>
                              </div>
                            )}
                            <TripComments kind="activity" tripId={trip.id} targetId={item.id} />
                          </div>

                          {/* Action menu — always visible on touch; hover-reveal on desktop */}
                          <div className="absolute right-2 top-2 flex items-center gap-0.5 sm:opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 pl-1 rounded-lg">
                            <button
                              onClick={() => onEditItem(item)}
                              className="min-w-9 min-h-9 p-2 rounded-md text-[var(--text-muted)] hover:text-sand-500 hover:bg-gray-100 transition-colors"
                              title="Edit"
                              aria-label="Edit activity"
                            >
                              ✎
                            </button>
                            <button
                              onClick={() => handleDuplicate(item)}
                              className="min-w-9 min-h-9 p-2 rounded-md text-[var(--text-muted)] hover:text-sand-500 hover:bg-gray-100 transition-colors"
                              title="Duplicate"
                              aria-label="Duplicate activity"
                            >
                              📋
                            </button>
                            <button
                              onClick={() => onDeleteItem(item.id)}
                              className="min-w-9 min-h-9 p-2 rounded-md text-[var(--text-muted)] hover:text-red-500 hover:bg-gray-100 transition-colors"
                              title="Delete"
                              aria-label="Delete activity"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                        {nextItem && (
                          <TravelCard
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

function TravelCard({ currentActivity, nextActivity }: TravelCardProps) {
  const { updateItem } = useTripStore();
  const [loading, setLoading] = useState(false);
  const [routeEstimate, setRouteEstimate] = useState<RouteEstimate | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const selectedMode = currentActivity.transportMode || 'Walking';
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
      <div className="flex items-center justify-center py-2 px-4 border border-dashed border-[var(--border)] rounded-xl bg-slate-50/20 text-[10px] text-[var(--text-muted)] ml-6">
        No travel estimate available.
      </div>
    );
  }

  return (
    <div className="relative py-2.5 my-1.5 px-4 flex flex-col md:flex-row md:items-center justify-between gap-3 border-l-2 border-dashed border-sand-300 ml-6 pl-4 bg-slate-50/40 hover:bg-slate-50/80 rounded-r-xl transition-all">
      <div className="flex items-center gap-3 flex-wrap">
        {/* Dropdown container */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-1.5 text-xs font-bold text-sand-700 hover:text-sand-800 bg-white hover:bg-sand-50 border border-sand-200 px-3 py-1.5 rounded-lg shadow-sm transition-all select-none"
          >
            {modeOption.label} <span className="text-[10px] text-sand-400">▼</span>
          </button>
          
          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute left-0 mt-1.5 w-52 rounded-xl border border-[var(--border)] bg-white shadow-xl py-1 z-20">
                {TRANSPORT_MODES.map(mode => (
                  <button
                    key={mode.value}
                    onClick={() => handleModeChange(mode.value)}
                    className={`w-full text-left px-3.5 py-2 text-xs transition-colors hover:bg-sand-50/60 flex items-center gap-2 ${
                      selectedMode === mode.value ? 'font-bold text-sand-600 bg-sand-50/80' : 'text-[var(--text-secondary)]'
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
            <div className="w-3.5 h-3.5 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
            <span>Calculating fastest route...</span>
          </div>
        ) : routeEstimate?.unavailable ? (
          <div className="flex items-center gap-2 text-xs flex-wrap">
            <span className="text-[var(--text-muted)] text-[11px]">
              {routeEstimate.fallbackMessage || 'Route estimate is unavailable for these locations.'}
            </span>
            <a
              href={routeEstimate.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-sand-600 hover:text-sand-700 bg-white hover:bg-sand-100 border border-sand-200 px-2 py-0.5 rounded-md transition-colors text-[11px] shadow-xs"
            >
              🧭 Open in Google Maps ↗
            </a>
          </div>
        ) : (
          routeEstimate && (
            <div className="flex items-center gap-2 text-xs flex-wrap">
              {routeEstimate.duration && (
                <span className="font-bold text-slate-800 text-xs">
                  {routeEstimate.duration}
                </span>
              )}

              {routeEstimate.summary && (
                <span className={`px-2 py-0.5 font-semibold text-[11px] rounded-md border ${
                  routeEstimate.isFallbackEstimate
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-sand-100/70 text-sand-800 border-sand-200'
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
                className="inline-flex items-center gap-1 font-semibold text-sand-600 hover:text-sand-700 bg-white hover:bg-sand-50 border border-sand-200 px-2 py-0.5 rounded-md transition-colors text-[11px] ml-1 shadow-xs"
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
            ? 'bg-green-50/50 text-green-700 border-green-200/50'
            : 'bg-amber-50/50 text-amber-700 border-amber-200/50'
        }`}>
          {scheduleWarning.message}
        </span>
      )}
    </div>
  );
}
