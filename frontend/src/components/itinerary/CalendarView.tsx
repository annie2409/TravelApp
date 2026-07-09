'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { format, addDays, differenceInDays } from 'date-fns';
import { ItineraryItem, Trip } from '@/types';
import { itineraryApi } from '@/lib/api';
import { useTripStore } from '@/lib/stores/tripStore';

// FullCalendar React imports
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import ActivityDetailModal from './ActivityDetailModal';

interface Props {
  trip: Trip;
  userId: string;
  onEditItem: (item: ItineraryItem) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (dayIndex: number, startTime?: string, endTime?: string, dateStr?: string) => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  Attraction: '#9d77f3', // soft purple
  Food: '#f38e4a',       // soft orange
  Hotel: '#4a8df3',      // soft blue
  Shopping: '#f36fa9',   // soft pink
  Transport: '#2cbda1',  // soft green
  Other: '#6b7280',      // soft gray
};

export default function CalendarView({ trip, userId, onEditItem, onDeleteItem, onAddItem }: Props) {
  const { items, setItems, addItem } = useTripStore();
  const [copiedItem, setCopiedItem] = useState<ItineraryItem | null>(null);
  const [detailItem, setDetailItem] = useState<ItineraryItem | null>(null);
  const calendarRef = useRef<FullCalendar | null>(null);

  const tripStartDateStr = useMemo(() => {
    if (trip.startDate) {
      return trip.startDate.substring(0, 10);
    }
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [trip.startDate]);

  const tripStartDate = useMemo(() => {
    return new Date(tripStartDateStr + 'T00:00:00');
  }, [tripStartDateStr]);

  const maxDaysCount = useMemo(() => {
    const maxItemDay = items.reduce((max, i) => Math.max(max, i.dayIndex), 0);
    return Math.max(5, maxItemDay + 1);
  }, [items]);

  // Format events list for FullCalendar
  const events = useMemo(() => {
    return items.map(item => {
      const itemDate = addDays(tripStartDate, item.dayIndex);
      const dateStr = format(itemDate, 'yyyy-MM-dd');
      
      let start = dateStr;
      let end = dateStr;
      let allDay = true;
      
      if (item.startTime) {
        start = `${dateStr}T${item.startTime}:00`;
        allDay = false;
        
        if (item.endTime) {
          end = `${dateStr}T${item.endTime}:00`;
        } else {
          // Default to 1 hour after start
          const parts = item.startTime.split(':');
          let hour = parseInt(parts[0], 10) + 1;
          if (hour >= 24) hour = 23;
          end = `${dateStr}T${String(hour).padStart(2, '0')}:${parts[1]}:00`;
        }
      }
      
      const backgroundColor = CATEGORY_COLORS[item.category || 'Attraction'] || CATEGORY_COLORS.Other;
      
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
  }, [items, tripStartDate]);

  // Drag & drop update handler
  const handleEventDrop = async (info: any) => {
    const event = info.event;
    const item = event.extendedProps.item as ItineraryItem;
    if (!event.start) return;

    // Timezone-safe local calendar day index calculation
    const getLocalDateString = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const dateAStr = getLocalDateString(event.start);
    const dateBStr = getLocalDateString(tripStartDate);
    const dA = new Date(dateAStr + 'T00:00:00');
    const dB = new Date(dateBStr + 'T00:00:00');
    const newDayIndex = Math.max(0, differenceInDays(dA, dB));

    const newStartTime = event.allDay ? null : format(event.start, 'HH:mm');
    const newEndTime = (event.allDay || !event.end) ? null : format(event.end, 'HH:mm');

    // Optimistic update in store
    const updatedItems = items.map(i =>
      i.id === item.id
        ? {
            ...i,
            dayIndex: newDayIndex,
            startTime: newStartTime,
            endTime: newEndTime,
          }
        : i
    );
    setItems(updatedItems);

    try {
      await itineraryApi.update(item.id, {
        dayIndex: newDayIndex,
        startTime: newStartTime,
        endTime: newEndTime,
      });
    } catch (err) {
      console.error('Failed to save drag drop change:', err);
      setItems(items); // Rollback
    }
  };

  // Resize duration update handler
  const handleEventResize = async (info: any) => {
    const event = info.event;
    const item = event.extendedProps.item as ItineraryItem;
    if (!event.start || !event.end) return;

    const newEndTime = format(event.end, 'HH:mm');

    // Optimistic update in store
    const updatedItems = items.map(i =>
      i.id === item.id ? { ...i, endTime: newEndTime } : i
    );
    setItems(updatedItems);

    try {
      await itineraryApi.update(item.id, {
        endTime: newEndTime,
      });
    } catch (err) {
      console.error('Failed to save resize change:', err);
      setItems(items); // Rollback
    }
  };

  // Click activity to see details
  const handleEventClick = (info: any) => {
    const item = info.event.extendedProps.item as ItineraryItem;
    setDetailItem(item);
  };

  // Click empty slot helper
  const handleDateSelect = (selectInfo: any) => {
    const calendarApi = selectInfo.view.calendar;
    calendarApi.unselect(); // clear selection

    const start = selectInfo.start;
    const getLocalDateString = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const dateAStr = getLocalDateString(start);
    const dA = new Date(dateAStr + 'T00:00:00');
    const dB = new Date(tripStartDateStr + 'T00:00:00');
    const dayIdx = Math.max(0, differenceInDays(dA, dB));

    if (copiedItem) {
      const hours = start.getHours();
      const minutes = start.getMinutes();
      const timeStr = selectInfo.allDay ? undefined : `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
      
      if (confirm(`Paste copied activity "${copiedItem.title}" here?`)) {
        const pasteData = {
          tripId: copiedItem.tripId,
          title: `${copiedItem.title} (Copy)`,
          location: copiedItem.location || undefined,
          lat: copiedItem.lat || undefined,
          lng: copiedItem.lng || undefined,
          placeId: copiedItem.placeId || undefined,
          date: copiedItem.date || undefined,
          startTime: timeStr || copiedItem.startTime || undefined,
          endTime: copiedItem.endTime || undefined,
          category: copiedItem.category || 'Attraction',
          budget: copiedItem.budget || 0,
          status: copiedItem.status || 'Planned',
          order: copiedItem.order + 1,
          dayIndex: dayIdx,
        };
        itineraryApi.create(pasteData).then(res => {
          addItem(res.data);
        }).catch(console.error);
        return;
      }
    }

    const formatTime = (d: Date) => {
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    const startTimeStr = selectInfo.allDay ? undefined : formatTime(selectInfo.start);
    const endTimeStr = selectInfo.allDay ? undefined : formatTime(selectInfo.end);

    onAddItem(dayIdx, startTimeStr, endTimeStr, dateAStr);
  };

  return (
    <div className="flex flex-col bg-white border border-[var(--border)] rounded-2xl overflow-hidden shadow-sm h-[80vh] p-4 fc-theme">
      <style jsx global>{`
        .fc-theme .fc {
          height: 100%;
          font-family: inherit;
        }
        .fc-theme .fc-header-toolbar {
          margin-bottom: 1rem !important;
        }
        .fc-theme .fc-toolbar-title {
          font-size: 1.1rem !important;
          font-weight: 700 !important;
          color: #2c3a37 !important;
        }
        .fc-theme .fc-button-primary {
          background-color: #f0eee8 !important;
          border-color: #d6cbbf !important;
          color: #2c3a37 !important;
          font-weight: 600 !important;
          font-size: 0.75rem !important;
          border-radius: 0.75rem !important;
          text-transform: capitalize !important;
        }
        .fc-theme .fc-button-primary:hover {
          background-color: #d2e0d3 !important;
          border-color: #97b3ae !important;
        }
        .fc-theme .fc-button-active {
          background-color: #97b3ae !important;
          border-color: #97b3ae !important;
          color: #ffffff !important;
        }
        .fc-theme .fc-event {
          border-radius: 0.5rem !important;
          padding: 2px 4px !important;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
          font-size: 0.75rem !important;
          font-weight: 600 !important;
        }
      `}</style>
      <FullCalendar
        ref={calendarRef}
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay',
        }}
        initialDate={tripStartDate}
        events={events}
        editable={true}
        selectable={true}
        selectMirror={true}
        dayMaxEvents={true}
        nowIndicator={true}
        slotDuration="00:30:00"
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
        eventClick={handleEventClick}
        select={handleDateSelect}
      />

      {detailItem && (
        <ActivityDetailModal
          item={detailItem}
          tripStartDate={tripStartDate}
          onClose={() => setDetailItem(null)}
          onEdit={() => {
            onEditItem(detailItem);
            setDetailItem(null);
          }}
          onDelete={() => {
            onDeleteItem(detailItem.id);
            setDetailItem(null);
          }}
        />
      )}
    </div>
  );
}
