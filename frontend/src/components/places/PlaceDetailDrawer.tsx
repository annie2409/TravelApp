'use client';
// src/components/places/PlaceDetailDrawer.tsx
import { useState, useEffect } from 'react';
import Modal from '@/components/ui/Modal';
import PlaceSearch from '@/components/map/PlaceSearch';
import { getApiErrorMessage, placesApi } from '@/lib/api';
import { resolvePlaceFromInput } from '@/lib/placeOptions';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { Place, PlaceResult } from '@/types';
import NoteList from './NoteList';

interface Props {
  placeId: string;
  onClose: () => void;
  onUpdated: (place: Place) => void;
  onDeleted: (id: string) => void;
}

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
type Day = typeof DAYS[number];

interface HourRow {
  open: string;
  close: string;
}

const CATEGORIES = ['Restaurant', 'Hotel', 'Attraction', 'Café', 'Bar', 'Museum', 'Park', 'Shopping', 'Other'];

function defaultHours(): Record<Day, HourRow> {
  return Object.fromEntries(DAYS.map((d) => [d, { open: '09:00', close: '18:00' }])) as Record<Day, HourRow>;
}

export default function PlaceDetailDrawer({ placeId, onClose, onUpdated, onDeleted }: Props) {
  const [place, setPlace] = useState<Place | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  // Editable fields
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<PlaceResult | null>(null);
  const [category, setCategory] = useState('');
  const [overrideHours, setOverrideHours] = useState(false);
  const [hours, setHours] = useState<Record<Day, HourRow>>(defaultHours());

  useEffect(() => {
    loadPlace();
  }, [placeId]);

  const loadPlace = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await placesApi.get(placeId);
      const p: Place = res.data;
      setPlace(p);
      setName(p.name);
      setAddress(p.address ?? '');
      setSelectedLocation(null);
      setCategory(p.category ?? '');
      setOverrideHours(!!p.hoursOverride);
      if (p.openingHours && p.openingHours.length > 0) {
        const mapped = defaultHours();
        for (const h of p.openingHours) {
          mapped[h.weekday] = { open: h.open, close: h.close };
        }
        setHours(mapped);
      }
    } catch (e) {
      console.error(e);
      setError('Failed to load place.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!place) return;
    setSaving(true);
    setError('');
    try {
      let nextAddress = address.trim();
      let coordPatch: Record<string, unknown> = {};
      if (selectedLocation) {
        coordPatch = {
          lat: Number.isFinite(selectedLocation.lat) ? selectedLocation.lat : null,
          lng: Number.isFinite(selectedLocation.lng) ? selectedLocation.lng : null,
          googlePlaceId: selectedLocation.placeId || null,
        };
      } else if (nextAddress !== (place.address ?? '')) {
        if (!nextAddress) {
          coordPatch = { lat: null, lng: null, googlePlaceId: null };
        } else {
          const resolved = await resolvePlaceFromInput(nextAddress).catch(() => null);
          if (resolved) {
            if (isGoogleMapsUrlInput(nextAddress)) {
              nextAddress = resolved.address || resolved.name;
            }
            coordPatch = {
              lat: resolved.lat ?? null,
              lng: resolved.lng ?? null,
              googlePlaceId: resolved.placeId || null,
            };
          } else {
            coordPatch = { lat: null, lng: null, googlePlaceId: null };
          }
        }
      }
      const payload: Record<string, unknown> = {
        name: name.trim(),
        address: nextAddress || null,
        ...coordPatch,
        category: category || null,
      };
      if (overrideHours) {
        payload.openingHours = DAYS.map((d) => ({
          weekday: d,
          open: hours[d].open,
          close: hours[d].close,
        }));
      }
      const res = await placesApi.update(place.id, payload);
      onUpdated(res.data);
      setPlace(res.data);
    } catch (e: unknown) {
      setError(getApiErrorMessage(e, 'Failed to save.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!place) return;
    if (!confirm(`Delete "${place.name}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await placesApi.delete(place.id);
      onDeleted(place.id);
      onClose();
    } catch (e) {
      console.error(e);
      setError('Failed to delete place.');
    } finally {
      setDeleting(false);
    }
  };

  const setHourField = (day: Day, field: 'open' | 'close', value: string) => {
    setHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }));
  };

  return (
    <Modal title={place?.name ?? 'Place Details'} onClose={onClose} width="max-w-2xl">
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error && !place ? (
        <p className="text-sm text-[var(--status-danger-fg)] py-8 text-center">{error}</p>
      ) : place ? (
        <div className="space-y-4 sm:space-y-6">
          {error && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Basic fields */}
          <section className="space-y-3">
            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">Details</h4>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-sand-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Address</label>
              <PlaceSearch
                label="Address"
                value={address}
                onChange={(value) => {
                  setAddress(value);
                  setSelectedLocation(null);
                }}
                onSelect={(loc) => {
                  setSelectedLocation(loc);
                  setAddress(loc.address || loc.name);
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-sand-500"
              >
                <option value="">None</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </section>

          {/* Opening hours override */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <input
                id="override-hours"
                type="checkbox"
                checked={overrideHours}
                onChange={(e) => setOverrideHours(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border)] bg-[var(--input-bg)]"
              />
              <label htmlFor="override-hours" className="text-sm font-medium text-[var(--text-secondary)]">
                Override opening hours
              </label>
            </div>
            {overrideHours && (
              <div className="rounded-lg border border-[var(--border)] overflow-hidden">
                <table className="w-full table-fixed text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-primary)]">
                      <th className="w-12 sm:w-20 text-left px-2 sm:px-3 py-2 text-xs font-medium text-[var(--text-muted)]">Day</th>
                      <th className="text-left px-1 sm:px-3 py-2 text-xs font-medium text-[var(--text-muted)]">Opens</th>
                      <th className="text-left px-1 sm:px-3 py-2 text-xs font-medium text-[var(--text-muted)]">Closes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((day, idx) => (
                      <tr key={day} className={idx % 2 === 0 ? 'bg-[var(--bg-card)]' : 'bg-[var(--bg-primary)]'}>
                        <td className="px-2 sm:px-3 py-2 text-[var(--text-secondary)] capitalize font-medium">{day}</td>
                        <td className="px-1 sm:px-3 py-1.5">
                          <input
                            type="time"
                            aria-label={`${day} opens`}
                            value={hours[day].open}
                            onChange={(e) => setHourField(day, 'open', e.target.value)}
                            className="w-full min-w-0 min-h-11 sm:min-h-9 bg-transparent border border-[var(--border)] rounded px-1 sm:px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-sand-500"
                          />
                        </td>
                        <td className="px-1 sm:px-3 py-1.5">
                          <input
                            type="time"
                            aria-label={`${day} closes`}
                            value={hours[day].close}
                            onChange={(e) => setHourField(day, 'close', e.target.value)}
                            className="w-full min-w-0 min-h-11 sm:min-h-9 bg-transparent border border-[var(--border)] rounded px-1 sm:px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-sand-500"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Notes */}
          <section>
            <NoteList placeId={place.id} />
          </section>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[var(--border)]">
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="btn-danger min-h-11 text-sm"
            >
              {deleting ? 'Deleting…' : 'Delete Place'}
            </button>
            <div className="grid grid-cols-2 sm:flex gap-2">
              <button onClick={onClose} className="btn-ghost min-h-11">Cancel</button>
              <button onClick={handleSave} disabled={saving || !name.trim()} className="btn-primary min-h-11 disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
