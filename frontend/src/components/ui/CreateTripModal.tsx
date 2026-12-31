'use client';
// src/components/ui/CreateTripModal.tsx
import { useState } from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { tripsApi } from '@/lib/api';
import PlaceSearch from '@/components/map/PlaceSearch';
import { resolvePlaceFromInput } from '@/lib/placeOptions';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { Trip } from '@/types';
import Modal from './Modal';

interface Props {
  onClose: () => void;
  onCreate: (trip: Trip) => void;
}

export default function CreateTripModal({ onClose, onCreate }: Props) {
  const [form, setForm] = useState({
    name: '',
    description: '',
    destination: '',
    startDate: '',
    endDate: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const dateError = form.startDate && form.endDate && form.endDate <= form.startDate
    ? 'End date must be after start date. Please choose a later end date or an earlier start date.'
    : '';
  const endMin = form.startDate ? format(addDays(parseISO(form.startDate), 1), 'yyyy-MM-dd') : undefined;
  const startMax = form.endDate ? format(addDays(parseISO(form.endDate), -1), 'yyyy-MM-dd') : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Trip name is required');
    if (dateError) return;
    setError('');
    setLoading(true);
    try {
      let destination = form.destination.trim();
      if (destination && isGoogleMapsUrlInput(destination)) {
        const resolved = await resolvePlaceFromInput(destination).catch(() => null);
        if (resolved) {
          destination = resolved.address || resolved.name;
        }
      }
      const res = await tripsApi.create({ ...form, destination });
      onCreate(res.data);
    } catch {
      setError('Failed to create trip');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="New Trip" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Trip Name *</label>
          <input
            className="input"
            placeholder="e.g. Paris Summer 2025"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            required
            autoFocus
          />
        </div>

        <div>
          <label className="label">Destination</label>
          <PlaceSearch
            label="Destination"
            placeholder="e.g. Paris, France"
            value={form.destination}
            onChange={destination => setForm(f => ({ ...f, destination }))}
          />
        </div>

        <div className="grid min-[420px]:grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="trip-start-date">Start Date</label>
            <input
              className="input min-w-0 min-h-11"
              type="date"
              id="trip-start-date"
              max={startMax}
              aria-invalid={Boolean(dateError)}
              aria-describedby={dateError ? "trip-date-error" : undefined}
              value={form.startDate}
              onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))}
            />
          </div>
          <div>
            <label className="label" htmlFor="trip-end-date">End Date</label>
            <input
              className="input min-w-0 min-h-11"
              type="date"
              id="trip-end-date"
              min={endMin}
              aria-invalid={Boolean(dateError)}
              aria-describedby={dateError ? "trip-date-error" : undefined}
              value={form.endDate}
              onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
            />
          </div>
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            className="input resize-none"
            rows={2}
            placeholder="What's this trip about?"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
          />
        </div>

        {dateError && <p id="trip-date-error" role="alert" className="text-sm font-medium text-[var(--status-danger-fg)]">{dateError}</p>}
        {error && <p className="text-sm font-medium text-[var(--status-danger-fg)]">{error}</p>}

        <div className="flex gap-2 justify-end pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Creating...' : 'Create Trip'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
