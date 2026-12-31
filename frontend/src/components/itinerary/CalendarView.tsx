'use client';
import { dateForTripDay, nextDayOrder, tripDateRange } from '@/lib/tripDates';
import { useState, useMemo, useRef, useEffect } from 'react';
import { format, addDays, differenceInDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { itineraryApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';

// FullCalendar React imports
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { DateSelectArg, EventClickArg, EventDropArg } from '@fullcalendar/core';
import type { EventResizeDoneArg } from '@fullcalendar/interaction';
import ActivityDetailModal from './ActivityDetailModal';

import { getCategorySolidColor } from '@/lib/designTokens';

interface Props {
  trip: Trip;
  category?: string;
  selectedDay?: number | null;
  onSelectDay?: (day: number) => void;
  userId: string;
  onEditItem: (item: ItineraryItem) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (dayIndex: number, startTime?: string, endTime?: string, dateStr?: string) => void;
}

function localDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function CalendarView({
  trip, category = 'All', selectedDay = null, onSelectDay, onEditItem, onDeleteItem, onAddItem,
}: Props) {
  const { items, setItems, addItem } = useTripStore();
  const [copiedItem, setCopiedItem] = useState<ItineraryItem | null>(null);
  const [detailItem, setDetailItem] = useState<ItineraryItem | null>(null);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const visibleRange = useRef('');
  const calendarRef = useRef<FullCalendar | null>(null);
  const range = tripDateRange(trip);

  const tripStartDateStr = useMemo(() => {
    if (trip.startDate) {
      return trip.startDate.substring(0, 10);
    }
    const d = new Date();
    return localDateString(d);
  }, [trip.startDate]);

  const tripStartDate = useMemo(() => {
    return new Date(tripStartDateStr + 'T00:00:00');
  }, [tripStartDateStr]);

  const tripEndDate = useMemo(() => {
    const raw = trip.endDate?.substring(0, 10);
    if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return new Date(raw + 'T00:00:00');
    }
    const maxItemDay = items.reduce((max, i) => Math.max(max, i.dayIndex), 0);
    return addDays(tripStartDate, Math.max(6, maxItemDay + 1));
  }, [trip.endDate, tripStartDate, items]);

  const focusDate = useMemo(() => selectedDay !== null && selectedDay < (range?.days ?? Infinity)
    ? addDays(tripStartDate, selectedDay) : null, [selectedDay, range?.days, tripStartDate]);

  useEffect(() => {
    const calendar = calendarRef.current?.getApi();
    if (calendar && focusDate && localDateString(calendar.getDate()) !== localDateString(focusDate)) {
      calendar.gotoDate(focusDate);
    }
  }, [focusDate]);

  const events = useMemo(() => {
    return items.filter(item => category === 'All' || item.category === category).map(item => {
      const itemDate = addDays(tripStartDate, item.dayIndex);
      const dateStr = format(itemDate, 'yyyy-MM-dd');

      let start = dateStr;
      let end = dateStr;
      let allDay = true;

      if (item.startTime) {
        start = `${dateStr}T${item.startTime.slice(0, 5)}:00`;
        allDay = false;

        if (item.endTime) {
          end = `${dateStr}T${item.endTime.slice(0, 5)}:00`;
        } else {
          const parts = item.startTime.split(':');
          let hour = parseInt(parts[0], 10) + 1;
          if (hour >= 24) hour = 23;
          end = `${dateStr}T${String(hour).padStart(2, '0')}:${parts[1]}:00`;
        }
      }

      const backgroundColor = getCategorySolidColor(item.category);

      return {
        id: item.id,
        title: item.title,
        start,
        end,
        allDay,
        backgroundColor,
        borderColor: backgroundColor,
        textColor: '#ffffff',
        extendedProps: {
          item,
        },
      };
    });
  }, [items, tripStartDate, category]);

  const dayIndexFromDate = (date: Date) => {
    const dA = new Date(localDateString(date) + 'T00:00:00');
    const dB = new Date(tripStartDateStr + 'T00:00:00');
    return differenceInDays(dA, dB);
  };

  const handleEventDrop = async (info: EventDropArg) => {
    const event = info.event;
    const item = event.extendedProps.item as ItineraryItem;
    if (!event.start) {
      info.revert();
      return;
    }

    const newDayIndex = dayIndexFromDate(event.start);
    if (newDayIndex < 0 || (range && newDayIndex >= range.days)) { info.revert(); return; }
    const date = dateForTripDay(trip, newDayIndex) || null;
    const order = newDayIndex === item.dayIndex ? item.order : nextDayOrder(items, newDayIndex, item.id);
    const newStartTime = event.allDay ? null : format(event.start, 'HH:mm');
    const newEndTime = event.allDay || !event.end ? null : format(event.end, 'HH:mm');

    const previous = items;
    setItems(
      items.map(i =>
        i.id === item.id
          ? {
              ...i,
              dayIndex: newDayIndex,
              date, order,
              startTime: newStartTime,
              endTime: newEndTime,
            }
          : i
      )
    );

    try {
      await itineraryApi.update(item.id, {
        dayIndex: newDayIndex,
        date, order,
        startTime: newStartTime,
        endTime: newEndTime,
      });
    } catch (err) {
      console.error('Failed to save drag drop change:', err);
      setItems(previous);
      info.revert();
    }
  };

  const handleEventResize = async (info: EventResizeDoneArg) => {
    const event = info.event;
    const item = event.extendedProps.item as ItineraryItem;
    if (!event.start || !event.end) {
      info.revert();
      return;
    }

    const newEndTime = format(event.end, 'HH:mm');
    const previous = items;
    setItems(items.map(i => (i.id === item.id ? { ...i, endTime: newEndTime } : i)));

    try {
      await itineraryApi.update(item.id, {
        endTime: newEndTime,
      });
    } catch (err) {
      console.error('Failed to save resize change:', err);
      setItems(previous);
      info.revert();
    }
  };

  const handleEventClick = (info: EventClickArg) => {
    const item = info.event.extendedProps.item as ItineraryItem;
    onSelectDay?.(item.dayIndex);
    setDetailItem(item);
  };

  const handleDateSelect = (selectInfo: DateSelectArg) => {
    const calendarApi = selectInfo.view.calendar;
    calendarApi.unselect();

    const start = selectInfo.start;
    const dateAStr = localDateString(start);
    const dayIdx = dayIndexFromDate(start);
    if (dayIdx < 0 || (range && dayIdx >= range.days)) return;

    onSelectDay?.(dayIdx);
    if (copiedItem) {
      const timeStr = selectInfo.allDay ? undefined : formatTime(start);

      if (confirm(`Paste copied activity "${copiedItem.title}" here?`)) {
        setPasteError(null);
        const pasteData = {
          tripId: copiedItem.tripId,
          title: `${copiedItem.title} (Copy)`,
          location: copiedItem.location || undefined,
          lat: copiedItem.lat ?? undefined,
          lng: copiedItem.lng ?? undefined,
          placeId: copiedItem.placeId || undefined,
          date: range ? dateAStr : null,
          startTime: timeStr || copiedItem.startTime || undefined,
          endTime: copiedItem.endTime || undefined,
          timeZone: copiedItem.timeZone || undefined,
          timeZoneManual: copiedItem.timeZoneManual || undefined,
          category: copiedItem.category || 'Attraction',
          budget: copiedItem.budget ?? null,
          budgetCurrency: copiedItem.budgetCurrency ?? null,
          status: copiedItem.status || 'Planned',
          order: items.filter(i => i.dayIndex === dayIdx).length,
          dayIndex: dayIdx,
          notes: copiedItem.notes || undefined,
        };
        itineraryApi
          .create(pasteData)
          .then(res => {
            addItem(res.data);
            setCopiedItem(null);
          })
          .catch(err => {
            console.error(err);
            setPasteError('Could not paste activity. Try again.');
          });
        return;
      }
    }

    const startTimeStr = selectInfo.allDay ? undefined : formatTime(selectInfo.start);
    const endTimeStr = selectInfo.allDay ? undefined : formatTime(selectInfo.end);
    onAddItem(dayIdx, startTimeStr, endTimeStr, dateAStr);
  };

  // Open near the first appointment even on days that only have afternoon stops.
  const firstVisit = events.filter(event => !event.allDay && event.extendedProps.item.dayIndex === (selectedDay ?? 0))
    .map(event => event.start.slice(11, 16)).sort()[0];
  const scrollHour = firstVisit ? Math.max(0, Number(firstVisit.slice(0, 2)) - 1) : 8;
  const span = Math.min(range?.days ?? 3, 3);
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const today = new Date();
  const showToday = today >= tripStartDate && today < addDays(tripEndDate, 1);
  return (
    <div className="flex flex-col bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm min-w-0 h-[clamp(20rem,44vh,26rem)] p-2 sm:p-3 fc-theme relative xl:sticky xl:top-24 xl:h-[calc(100dvh-17rem)] xl:min-h-[26rem]">
      <style jsx global>{`
        .fc-theme .fc {
          height: 100%;
          font-family: inherit;
          --fc-border-color: var(--border-subtle);
          --fc-page-bg-color: var(--surface);
          --fc-neutral-bg-color: var(--surface-subtle);
          --fc-list-event-hover-bg-color: var(--accent-soft);
          --fc-today-bg-color: var(--accent-dim);
          color: var(--text-primary);
        }
        /* FullCalendar measures these tables in pixels. Constrain them during viewport changes. */
        .fc-theme .fc-col-header,
        .fc-theme .fc-daygrid-body,
        .fc-theme .fc-timegrid-body,
        .fc-theme .fc-scrollgrid-sync-table,
        .fc-theme .fc-timegrid-body table {
          max-width: 100%;
        }
        .fc-theme .fc-header-toolbar {
          margin-bottom: 0.75rem !important;
          flex-wrap: wrap !important;
          gap: 0.5rem !important;
        }
        .fc-theme .fc-toolbar-chunk {
          display: flex !important;
          flex-wrap: wrap !important;
          gap: 0.5rem !important;
        }
        .fc-theme .fc-button-group {
          gap: 0.5rem;
        }
        .fc-theme .fc-toolbar .fc-button {
          margin-inline-start: 0 !important;
          min-height: 2.75rem;
          min-width: 2.75rem;
        }
        .fc-theme .fc-toolbar-title {
          font-size: 1.1rem !important;
          font-weight: 700 !important;
          color: var(--text-primary) !important;
        }
        .fc-theme .fc-col-header-cell-cushion,
        .fc-theme .fc-timegrid-slot-label-cushion,
        .fc-theme .fc-daygrid-day-number {
          color: var(--text-secondary) !important;
        }
        .fc-theme .selected-day {
          background: var(--accent-soft);
        }
        .fc-theme .fc-toolbar-chunk:nth-child(2) {
          order: -1;
          flex-basis: 100%;
          justify-content: center;
        }
        @media (max-width: 640px) {
          .fc-theme .fc-col-header-cell-cushion {
            display: block;
            padding: 0.25rem 0;
          }
          .fc-theme .fc-timegrid-axis,
          .fc-theme .fc-timegrid-slot-label {
            font-size: 0.75rem;
          }
          .fc-theme .fc-toolbar-title {
            font-size: 0.95rem !important;
          }
          .fc-theme .fc-header-toolbar {
            margin-bottom: 0.75rem !important;
            justify-content: center;
          }
          .fc-theme .fc .fc-timegrid-slot { height: 1.1rem; }
          .fc-theme .fc-button-group { gap: 0.2rem; }
          .fc-theme .fc-toolbar .fc-button { padding: 0.25rem; }
          .fc-theme .fc-header-toolbar { gap: 0.25rem !important; }
        }
        .fc-theme .fc-button-primary {
          background-color: var(--input-bg) !important;
          border-color: var(--border) !important;
          color: var(--text-primary) !important;
          font-weight: 600 !important;
          font-size: 0.75rem !important;
          border-radius: 0.75rem !important;
          text-transform: capitalize !important;
        }
        .fc-theme .fc-button-primary:hover {
          background-color: var(--accent-soft) !important;
          border-color: var(--accent-primary) !important;
          color: var(--accent-soft-fg) !important;
        }
        .fc-theme .fc-button-active {
          background-color: var(--accent-primary) !important;
          border-color: var(--accent-primary) !important;
          color: var(--accent-primary-fg) !important;
        }
        .fc-theme .fc-event {
          border-radius: 0.5rem !important;
          padding: 2px 4px !important;
          box-shadow: var(--shadow-xs);
          font-size: 0.75rem !important;
          font-weight: 600 !important;
          cursor: pointer;
        }
        .fc-theme .fc-highlight {
          background: var(--accent-dim) !important;
        }
      `}</style>

      {(copiedItem || pasteError) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs">
          <p className="text-[var(--text-secondary)]">
            {pasteError
              ? pasteError
              : `Copied “${copiedItem?.title}”. Select an empty slot to paste, or dismiss.`}
          </p>
          <button
            type="button"
            className="font-semibold text-[var(--text-primary)] hover:underline"
            onClick={() => {
              setCopiedItem(null);
              setPasteError(null);
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {items.length === 0 && (
        <div className="mb-3 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-card)] px-3 py-2 text-xs text-[var(--text-muted)]">
          No activities yet — click or drag on the calendar to add one.
        </div>
      )}

      <FullCalendar
        ref={calendarRef}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={span === 1 || narrow ? 'timeGridDay' : 'timeGridTrip'}
        views={{
          timeGridTrip: { type: 'timeGrid', duration: { days: span }, buttonText: span + ' days' },
        }}
        navLinks
        navLinkDayClick={date => {
          const day = dayIndexFromDate(date);
          if (day >= 0 && (!range || day < range.days)) onSelectDay?.(day);
        }}
        datesSet={({ start, end, view }) => {
          // FullCalendar also emits datesSet when React refreshes its options.
          // Only navigation to a new interval should move the agenda.
          const interval = start.getTime() + '/' + end.getTime();
          const moved = visibleRange.current && visibleRange.current !== interval;
          visibleRange.current = interval;
          if (moved && (view.type === 'timeGridDay' || (focusDate && (focusDate < start || focusDate >= end)))) {
            const day = Math.max(0, dayIndexFromDate(start));
            if (day !== selectedDay) onSelectDay?.(day);
          }
        }}
        dayCellClassNames={({ date }) => dayIndexFromDate(date) === selectedDay ? ['selected-day'] : []}
        dayHeaderContent={({ date, text, view }) => (
          <>
            <span className="hidden sm:inline">{text}</span>
            <span className="flex flex-col items-center text-[10px] leading-4 sm:hidden">
              {format(date, 'EEE')}
              {view.type !== 'dayGridMonth' && (
                <span className="text-xs font-bold tabular-nums">{format(date, 'd')}</span>
              )}
            </span>
          </>
        )}
        headerToolbar={{
          left: showToday ? 'prev,next today' : 'prev,next',
          center: 'title',
          right: span === 1 || narrow ? 'dayGridMonth,timeGridWeek,timeGridDay'
            : 'dayGridMonth,timeGridWeek,timeGridTrip,timeGridDay',
        }}
        initialDate={tripStartDate}
        validRange={{
          start: tripStartDate,
          end: addDays(tripEndDate, 1),
        }}
        events={events}
        editable={true}
        selectable={true}
        selectMirror={true}
        dayMaxEvents={true}
        nowIndicator={true}
        windowResizeDelay={0}
        slotDuration="00:30:00"
        scrollTime={String(scrollHour).padStart(2, '0') + ':00:00'}
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
        eventClick={handleEventClick}
        select={handleDateSelect}
        height="100%"
      />

      {detailItem && (
        <ActivityDetailModal
          item={detailItem}
          tripStartDate={tripStartDate}
          tripName={trip.name}
          tripStartDateStr={tripStartDateStr}
          onClose={() => setDetailItem(null)}
          onEdit={() => {
            onEditItem(detailItem);
            setDetailItem(null);
          }}
          onDelete={() => {
            onDeleteItem(detailItem.id);
            setDetailItem(null);
          }}
          onCopy={() => {
            setCopiedItem(detailItem);
            setPasteError(null);
            setDetailItem(null);
          }}
        />
      )}
    </div>
  );
}
