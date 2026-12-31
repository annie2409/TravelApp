'use client';
// src/components/places/AddPlaceModal.tsx
import { inferCategory } from '@/lib/placeGroups';
import { MapsImportReview } from './MapsImportReview';
import type { MapsImportCandidate } from '@/lib/mapsImport';
import YoutubeImportForm from './YoutubeImportForm';
import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/ui/Modal';
import PlaceSearch from '@/components/map/PlaceSearch';
import { fetchMapsListImport, getApiErrorMessage, placesApi } from '@/lib/api';
import { resolvePlaceFromInput } from '@/lib/placeOptions';
import { myMapsUrl, previewMapLink, type MapPreview } from '@/lib/mapImport';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { Place, PlaceResult } from '@/types';

interface Props {
  onClose: () => void;
  tripImport?: boolean;
  onImported: (places: Place[]) => void | Promise<void>;
  onCreated: (place: Place) => void | Promise<void>;
}

const sources = { url: 'Google Maps', youtube: 'YouTube', manual: 'Manual' };
type Tab = keyof typeof sources;

const CATEGORIES = ['Restaurant', 'Hotel', 'Attraction', 'Café', 'Bar', 'Museum', 'Park', 'Shopping', 'Other'];

export default function AddPlaceModal({ onClose, onCreated, onImported, tripImport = false }: Props) {
  const [tab, setTab] = useState<Tab>('url');

  // URL tab state
  const [savedPlace, setSavedPlace] = useState<Place | null>(null);
  const [url, setUrl] = useState('');
  const [hintName, setHintName] = useState('');
  const [resolvedPreviewAddress, setResolvedPreviewAddress] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [loading, setLoading] = useState(false);
  const collectionUrl = myMapsUrl(url);
  const [review, setReview] = useState<{
    candidates: MapsImportCandidate[];
    warnings: string[];
  } | null>(null);

  // Manual tab state (coordinates & Google Place ID stay hidden from UI)
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<PlaceResult | null>(null);
  const [linkCategory, setLinkCategory] = useState('');
  const [linkTypes, setLinkTypes] = useState<string[]>();
  const suggested = inferCategory(hintName, linkTypes);
  const manualSuggestion = inferCategory(name, selectedPlace?.types);
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [manualError, setManualError] = useState('');

  // Auto-preview place name & address when pasting a Google Maps link
  const preview = useRef<{ input: string; request: Promise<MapPreview | null> } | null>(null);

  useEffect(() => {
    const input = url.trim();
    if (!input || collectionUrl) return;
    const controller = new AbortController();
    const request = previewMapLink(input, resolvePlaceFromInput, controller.signal).catch(() => null);
    preview.current = { input, request };
    void request.then((resolved) => {
      if (controller.signal.aborted) return;
      setLookingUp(false);
      if (!resolved) return;
      setLinkTypes(resolved.types);
      setHintName((prev) => prev.trim() ? prev : resolved.name);
      setResolvedPreviewAddress(resolved.address || resolved.name);
    });
    return () => {
      controller.abort();
      preview.current = null;
    };
  }, [url, collectionUrl]);

  function changeUrl(value: string) {
    setLookingUp(isGoogleMapsUrlInput(value));
    setHintName('');
    setLinkCategory('');
    setLinkTypes(undefined);
    setUrlError('');
    setResolvedPreviewAddress('');
    setUrl(value);
  }

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setUrlError('');
    try {
      if (collectionUrl) {
        const data = await fetchMapsListImport(collectionUrl);
        if (!Array.isArray(data.candidates) || !data.candidates.length) {
          throw new Error('No places found. Check that the map is public.');
        }
        setReview({ candidates: data.candidates, warnings: data.warnings ?? [] });
        return;
      }
      const hint: Record<string, unknown> = {};
      if (linkCategory) hint.category = linkCategory;
      if (hintName.trim()) hint.name = hintName.trim();
      const place = savedPlace ?? (await placesApi.importUrl({
        reuseExisting: tripImport,
        url: url.trim(),
        preview: preview.current?.input === url.trim() ? preview.current.request : undefined,
        hint: Object.keys(hint).length ? hint : undefined,
      })).data;
      try {
        await onCreated(place);
      } catch {
        setSavedPlace(place);
        setUrlError('Saved in My Saved Places. Retry to add it to this trip.');
        return;
      }
      onClose();
    } catch (err: unknown) {
      setUrlError(getApiErrorMessage(err, 'Could not import this place.'));
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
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
      let types = selectedPlace?.types;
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
          types = resolved.types;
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
        setLoading(false);
        return;
      }

      const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const res = await placesApi.create({
        name: finalName,
        address: finalAddress || undefined,
        lat: finalLat,
        lng: finalLng,
        googlePlaceId: finalGooglePlaceId,
        category: category || inferCategory(finalName, types),
        tags: tagList.length ? tagList : undefined,
      });
      onCreated(res.data);
      onClose();
    } catch (err: unknown) {
      setManualError(getApiErrorMessage(err, 'Something went wrong. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={tripImport ? 'Import from Google Maps' : 'Add a Place'} onClose={() => { if (!loading) onClose(); }} width="max-w-xl">
      {tripImport ? (
        <p className="mb-4 text-sm text-[var(--text-secondary)]">
          Save privately to this trip and My Saved Places.
        </p>
      ) : (
        <div className="segmented flex items-stretch w-full mb-4">
          {(Object.keys(sources) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              disabled={loading}
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={`segmented-item min-h-11 sm:min-h-9 px-1 sm:px-3 flex-auto sm:flex-1 text-xs sm:text-sm ${
                tab === t ? 'segmented-item-active' : ''
              }`}
            >
              {sources[t]}
            </button>
          ))}
        </div>
      )}

      {tab === 'youtube' ? (
        <YoutubeImportForm
          loading={loading}
          setLoading={setLoading}
          onClose={onClose}
          onImported={onImported}
        />
      ) : tab === 'url' && review ? (
        <MapsImportReview
          {...review}
          tripImport={tripImport}
          loading={loading}
          setLoading={setLoading}
          onBack={() => setReview(null)}
          onClose={onClose}
          onImported={onImported}
        />
      ) : tab === 'url' ? (
        <form onSubmit={handleUrlSubmit} className="space-y-3">
          {urlError && (
            <div className="text-sm text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg px-3 py-2">
              {urlError}
            </div>
          )}
          <div>
            <label htmlFor="map-url" className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Place or public My Maps URL *
            </label>
            <textarea
              id="map-url"
              value={url}
              onChange={(e) => changeUrl(e.target.value)}
              disabled={loading || !!savedPlace}
              placeholder="Paste a Google Maps or Apple Maps link"
              rows={3}
              required
              className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500 resize-none"
            />
            {!collectionUrl && lookingUp && <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">Looking up place…</p>}
            {resolvedPreviewAddress && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Resolved: {resolvedPreviewAddress}
              </p>
            )}
          </div>
          {!collectionUrl && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Place name (optional)
              </label>
              <input
                type="text"
                disabled={loading || !!savedPlace}
                value={hintName}
                onChange={(e) => setHintName(e.target.value)}
                placeholder="Auto-filled from link when available"
                className="w-full bg-[var(--bg-primary)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-sand-500"
              />
            </div>
          )}
          {!collectionUrl && (
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Category
              <select className="input mt-1" value={linkCategory} disabled={loading || !!savedPlace}
                onChange={(e) => setLinkCategory(e.target.value)}>
                <option value="">{suggested ? 'Auto · ' + suggested : 'Auto'}</option>
                {CATEGORIES.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={loading} onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={loading || !url.trim()} className="btn-primary disabled:opacity-50">
              {collectionUrl ? (loading ? 'Fetching…' : 'Fetch places') : (loading ? 'Importing…' : savedPlace ? 'Retry adding to trip' : tripImport ? 'Save to trip' : 'Import')}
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
              <option value="">{manualSuggestion ? 'Auto · ' + manualSuggestion : 'Auto'}</option>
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
              disabled={loading || (!name.trim() && !isGoogleMapsUrlInput(address))}
              className="btn-primary disabled:opacity-50"
            >
              {loading ? 'Saving…' : 'Add Place'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
