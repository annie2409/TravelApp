'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTripStore } from '@/lib/stores/tripStore';
import AppearanceControl from '@/components/ui/AppearanceControl';
import GoogleMapsExportModal from '@/components/itinerary/GoogleMapsExportModal';
import type { ItineraryItem, Trip } from '@/types';

const CalendarView = dynamic(
  () => import('@/components/itinerary/CalendarView'),
  { ssr: false }
);

const owner = {
  id: 'preview-user',
  name: 'Preview User',
  email: 'preview@example.com',
  avatar: null,
};

const trip: Trip = {
  id: 'preview-trip',
  name: 'Kyoto Week',
  destination: 'Kyoto',
  startDate: '2026-04-01',
  endDate: '2026-04-05',
  inviteCode: 'PREVIEW',
  ownerId: owner.id,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  owner,
  members: [],
};

const previewItems: ItineraryItem[] = [
  {
    id: 'p1',
    tripId: trip.id,
    createdById: owner.id,
    title: 'Fushimi Inari',
    location: 'Kyoto',
    startTime: '09:00',
    endTime: '11:00',
    order: 0,
    dayIndex: 0,
    category: 'Attraction',
    status: 'Planned',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: owner,
  },
  {
    id: 'p2',
    tripId: trip.id,
    createdById: owner.id,
    title: 'Nishiki Market lunch',
    location: 'Nishiki',
    startTime: '12:30',
    endTime: '13:30',
    order: 1,
    dayIndex: 0,
    category: 'Food',
    status: 'Planned',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: owner,
  },
  {
    id: 'p3',
    tripId: trip.id,
    createdById: owner.id,
    title: 'Arashiyama',
    location: 'Arashiyama',
    startTime: '10:00',
    endTime: '14:00',
    order: 0,
    dayIndex: 1,
    category: 'Attraction',
    status: 'Booked',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    createdBy: owner,
  },
];

/**
 * Local-only preview for calendar + Google Maps export without auth.
 * Available whenever NODE_ENV is development (npm run dev).
 */
export default function CalendarPreviewPage() {
  const setItems = useTripStore((s) => s.setItems);
  const [showExport, setShowExport] = useState(false);

  useEffect(() => {
    setItems(previewItems);
    return () => setItems([]);
  }, [setItems]);

  if (process.env.NODE_ENV === 'production') {
    return (
      <main className="p-8">
        <p>Calendar preview is only available in local development.</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] p-6 space-y-4">
      <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Calendar preview</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Dev-only mock trip — exercises FullCalendar + Export to Google Maps
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AppearanceControl variant="compact" />
          <button
            type="button"
            className="btn-secondary text-xs px-3 py-1.5"
            onClick={() => setShowExport(true)}
          >
            Export to Google Maps
          </button>
        </div>
      </div>
      <div className="max-w-4xl mx-auto">
        <CalendarView
          trip={trip}
          userId={owner.id}
          onEditItem={() => undefined}
          onDeleteItem={() => undefined}
          onAddItem={() => undefined}
        />
      </div>
      {showExport && (
        <GoogleMapsExportModal
          trip={trip}
          items={previewItems}
          onClose={() => setShowExport(false)}
        />
      )}
    </main>
  );
}
