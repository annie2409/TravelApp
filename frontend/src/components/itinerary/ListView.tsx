'use client';
import { useState, useMemo } from 'react';
import { format, addDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { itineraryApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';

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

  return (
    <div className="space-y-6">
      {/* Filters bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 border border-[var(--border)] rounded-2xl bg-[var(--bg-primary)]/40">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs font-bold text-[var(--text-muted)] mr-2">Filter:</span>
          {['All', 'Attraction', 'Food', 'Hotel', 'Shopping', 'Transport', 'Other'].map(category => (
            <button
              key={category}
              onClick={() => setSelectedCategoryFilter(category)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all border ${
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
          className="btn-primary text-xs px-3 py-1.5 rounded-xl shadow-sm"
        >
          + Add Activity
        </button>
      </div>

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
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-[var(--bg-primary)]/30 select-none border-b border-[var(--border)]/50"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[var(--text-muted)] transform transition-transform duration-200 font-bold">
                    {isCollapsed ? '▶' : '▼'}
                  </span>
                  <span className="text-sm font-bold text-[#2c3a37] uppercase tracking-wider bg-sand-200/50 px-2.5 py-0.5 rounded-lg">
                    Day {dayIndex + 1}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    {format(dayDate, 'eeee, MMMM d, yyyy')}
                  </span>
                </div>

                <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                  <button
                    onClick={() => onAddItem(dayIndex)}
                    className="text-xs font-semibold text-sand-500 hover:bg-sand-100 px-2.5 py-1 rounded-lg transition-all"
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
                    dayItems.map(item => {
                      const color = CATEGORY_COLORS[item.category || 'Attraction'] || CATEGORY_COLORS.Other;
                      return (
                        <div
                          key={item.id}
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
                            <div className="flex items-center gap-1.5 mt-2.5">
                              <div className="w-3.5 h-3.5 rounded-full bg-sand-700 flex items-center justify-center text-[8px] text-sand-200 font-bold">
                                {item.createdBy.name[0].toUpperCase()}
                              </div>
                              <span className="text-[10px] text-[var(--text-muted)]">Added by {item.createdBy.name}</span>
                            </div>
                          </div>

                          {/* Hover action menu */}
                          <div className="absolute right-3 top-3 flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity bg-white pl-2">
                            <button
                              onClick={() => onEditItem(item)}
                              className="p-1 rounded-md text-[var(--text-muted)] hover:text-sand-500 hover:bg-gray-100 transition-colors"
                              title="Edit"
                            >
                              ✎
                            </button>
                            <button
                              onClick={() => handleDuplicate(item)}
                              className="p-1 rounded-md text-[var(--text-muted)] hover:text-sand-500 hover:bg-gray-100 transition-colors"
                              title="Duplicate"
                            >
                              📋
                            </button>
                            <button
                              onClick={() => onDeleteItem(item.id)}
                              className="p-1 rounded-md text-[var(--text-muted)] hover:text-red-500 hover:bg-gray-100 transition-colors"
                              title="Delete"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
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
