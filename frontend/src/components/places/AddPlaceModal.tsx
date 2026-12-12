'use client';
// src/components/places/AddPlaceModal.tsx
import { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import PlaceSearch from '@/components/map/PlaceSearch';
import { getApiErrorMessage, placesApi } from '@/lib/api';
import { resolvePlaceFromInput } from '@/lib/placeOptions';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { Place, PlaceResult } from '@/types';

interface Props {
  onClose: () => void;
  onCreated: (place: Place) => void;
}

type Tab = 'url' | 'manual';

const CATEGORIES = ['Restaurant', 'Hotel', 'Attraction', 'Café', 'Bar', 'Museum', 'Park', 'Shopping', 'Other'];

export default function AddPlaceModal({ onClose, onCreated }: Props) {
  const [tab, setTab] = useState<Tab>('url');

  // URL tab state
  const [url, setUrl] = useState('');
  const [hintName, setHintName] = useState('');
  const [resolvedPreviewAddress, setResolvedPreviewAddress] = useState('');
  const [urlError, setUrlError] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);

  // Manual tab state (coordinates & Google Place ID stay hidden from UI)
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(null);
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [manualError, setManualError] = useState('');
  const [manualLoading, setManualLoading] = useState(false);

  // Auto-preview place name & address when pasting a Google Maps link
  useEffect(() => {
    const trimmed = url.trim();
    if (!trimmed || !isGoogleMapsUrlInput(trimmed)) {
      setResolvedPreviewAddress('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const resolved = await resolvePlaceFromInput(trimmed, controller.signal).catch(
        () => null
      );
      if (controller.signal.aborted || !resolved) return;
      setHintName((prev) => (prev.trim() ? prev : resolved.name));
      setResolvedPreviewAddress(resolved.address || resolved.name);
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setUrlLoading(true);
    setUrlError('');
    try {
      const hint: Record<string, unknown> = {};
      if (hintName.trim()) hint.name = hintName.trim();
      const res = await placesApi.importUrl({
        url: url.trim(),
        hint: Object.keys(hint).length ? hint : undefined,
      });
      onCreated(res.data);
      onClose();
    } catch (err: unknown) {
      setUrlError(getApiErrorMessage(err, 'Could not import this place.'));
    } finally {
      setUrlLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualLoading(true);
    setManualError('');
    try {
      let finalName = name.trim();
      let finalAddress = address.trim();
      let finalLat =
        selectedPlace && Number.isFinite(selectedPlace.lat)
          ? selectedPlace.lat
          : undefined;
      let finalLng =
        selectedPlace && Number.isFinite(selectedPlace.lng)
          ? selectedPlace.lng
          : undefined;
      let finalGooglePlaceId = selectedPlace?.placeId || undefined;

      const lookupInput = finalAddress || finalName;
      if (
        lookupInput &&
        (finalLat == null ||
          finalLng == null ||
          isGoogleMapsUrlInput(finalAddress))
      ) {
        const resolved = await resolvePlaceFromInput(lookupInput).catch(() => null);
        if (resolved) {
          if (!finalName && resolved.name) finalName = resolved.name;
          if (isGoogleMapsUrlInput(finalAddress)) {
            finalAddress = resolved.address || resolved.name;
          }
          if (resolved.lat != null && resolved.lng != null) {
            finalLat = resolved.lat;
            finalLng = resolved.lng;
          }
          if (!finalGooglePlaceId && resolved.placeId) {
            finalGooglePlaceId = resolved.placeId;
          }
        }
      }

      if (!finalName) {
        setManualError('Name is required.');
        setManualLoading(false);
        return;
      }

      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const res = await placesApi.create({
        name: finalName,
        address: finalAddress || undefined,
        lat: finalLat,
        lng: finalLng,
        googlePlaceId: finalGooglePlaceId,
        category: category || undefined,
        tags: tagList.length ? tagList : undefined,
      });
      onCreated(res.data);
      onClose();
    } catch (err: unknown) {
      setManualError(getApiErrorMessage(err, 'Something went wrong. Please try again.'));
    } finally {
      setManualLoading(false);
    }
  };

  return (
    <Modal title="Add a Place" onClose={onClose} width="max-w-lg">
      {/* Tabs */}
      <div className="segmented flex w-full mb-5">
        {(['url', 'manual'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`segmented-item flex-1 py-1.5 text-sm ${
              tab === t ? 'segmented-item-active' : ''
            }`}
          >
            {t === 'url' ? 'Paste URL' : 'Manual'}
          </button>
        ))}
      </div>

      {tab === 'url' ? (
        <form onSubmit={handleUrlSubmit} className="space-y-3">
          {urlError && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
              {urlError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Google Maps URL *
            </label>
            <textarea
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.google.com/maps/place/… or https://maps.app.goo.gl/…"
              rows={3}
              required
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500 resize-none"
            />
            {resolvedPreviewAddress && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Resolved: {resolvedPreviewAddress}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Place name (optional)
            </label>
            <input
              type="text"
              value={hintName}
              onChange={(e) => setHintName(e.target.value)}
              placeholder="Auto-filled from link when available"
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={urlLoading || !url.trim()} className="btn-primary disabled:opacity-50">
              {urlLoading ? 'Importing…' : 'Import'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleManualSubmit} className="space-y-3">
          {manualError && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
              {manualError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Place name"
              required={!isGoogleMapsUrlInput(address)}
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Address</label>
            <PlaceSearch
              label="Address"
              value={address}
              placeholder="Search for an address or paste a Google Maps link"
              onChange={(value) => {
                setAddress(value);
                setSelectedPlace(null);
              }}
              onSelect={(place) => {
                setSelectedPlace(place);
                setAddress(place.address || place.name);
                setName((prev) => (prev.trim() ? prev : place.name));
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
              <option value="">Select category…</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Tags</label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="michelin, romantic, outdoor (comma-separated)"
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button
              type="submit"
              disabled={manualLoading || (!name.trim() && !isGoogleMapsUrlInput(address))}
              className="btn-primary disabled:opacity-50"
            >
              {manualLoading ? 'Saving…' : 'Add Place'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
