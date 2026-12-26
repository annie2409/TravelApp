'use client';
import { useState } from 'react';
import { tripsApi, getApiErrorMessage } from '@/lib/api';
import { addCalendarDaysYmd, extractYmd } from '@/lib/googleCalendar';
import { dateDayIndex, tripDateRange } from '@/lib/tripDates';
import type { Trip, ItineraryItem } from '@/types';
import Modal from './Modal';

export default function EditTripDatesModal({ trip, items, onClose, onSaved }: {
  trip: Trip;
  items: ItineraryItem[];
  onClose: () => void;
  onSaved: (trip: Trip) => void;
}) {
  const [start, setStart] = useState(extractYmd(trip.startDate) ?? '');
  const [end, setEnd] = useState(extractYmd(trip.endDate) ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const range = tripDateRange({ startDate: start, endDate: end });
  const outside = range ? items.filter(item => item.dayIndex < 0 || item.dayIndex >= range.days).length : 0;
  const validation = !range ? 'Choose a start and end date, with the end on or after the start.' :
    outside ? `${outside} existing activit${outside === 1 ? 'y would' : 'ies would'} fall outside the new trip. Move those activities or choose a longer range before saving.` : '';

  function changeStart(value: string) {
    // Moving the start normally moves the whole trip, preserving the duration.
    const days = start && end && start <= end ? dateDayIndex(start, end) : null;
    if (value && days !== null) setEnd(addCalendarDaysYmd(value, days));
    setStart(value);
    setError('');
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (validation || saving) return;
    setError('');
    setSaving(true);
    try {
      const response = await tripsApi.update(trip.id, { startDate: start, endDate: end });
      onSaved({ ...trip, ...response.data });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update trip dates. Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Edit trip dates" onClose={saving ? () => {} : onClose}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-sm text-[var(--text-secondary)]">Choose the dates for your trip. Existing activities stay on the same trip day, with their times and details unchanged. Changing the start date moves the itinerary, not your actual reservations.</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="edit-trip-start-date">Start date</label>
            <input id="edit-trip-start-date" className="input" type="date" required value={start} onChange={e => changeStart(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="edit-trip-end-date">End date</label>
            <input id="edit-trip-end-date" className="input" type="date" required min={start || undefined} value={end} onChange={e => { setEnd(e.target.value); setError(''); }} />
          </div>
        </div>
        {range && <p className="text-xs font-medium text-[var(--text-muted)]">{range.days} {range.days === 1 ? 'day' : 'days'} · {items.length} activities</p>}
        {(validation || error) && <p role="alert" className="text-sm text-[var(--status-danger-fg)]">{error || validation}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving || Boolean(validation)}>{saving ? 'Saving…' : 'Save dates'}</button>
        </div>
      </form>
    </Modal>
  );
}
