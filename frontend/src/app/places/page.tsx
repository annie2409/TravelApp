'use client';
// src/app/places/page.tsx
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/stores/authStore';
import { placeListsApi, placesApi } from '@/lib/api';
import { Place, PlaceList as PlaceListRecord } from '@/types';
import PlacesGrid from '@/components/places/PlaceList';
import AddPlaceModal from '@/components/places/AddPlaceModal';
import MapsImportModal from '@/components/places/MapsImportModal';
import PlaceDetailDrawer from '@/components/places/PlaceDetailDrawer';
import YoutubeImportModal from '@/components/places/YoutubeImportModal';
import AppearanceControl from '@/components/ui/AppearanceControl';

export default function PlacesPage() {
  const router = useRouter();
  const { user, isLoading, hydrate } = useAuthStore();

  const [places, setPlaces] = useState<Place[]>([]);
  const [allPlaces, setAllPlaces] = useState<Place[]>([]);
  const [lists, setLists] = useState<PlaceListRecord[]>([]);
  const [activeListId, setActiveListId] = useState<string>('all');
  const [listPlaceIds, setListPlaceIds] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showYoutube, setShowYoutube] = useState(false);
  const [showMapsImport, setShowMapsImport] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate auth on mount
  useEffect(() => { hydrate(); }, []);

  // Redirect if not authed
  useEffect(() => {
    if (!isLoading && !user) router.push('/login');
  }, [user, isLoading]);

  const applyFilters = useCallback((source: Place[], q: string, ids: Set<string> | null) => {
    const query = q.trim().toLowerCase();
    return source.filter((p) => {
      if (ids && !ids.has(p.id)) return false;
      if (!query) return true;
      return [p.name, p.address, ...(p.notes ?? []).map((n) => n.body)].some((v) =>
        v?.toLowerCase().includes(query)
      );
    });
  }, []);

  const fetchPlaces = useCallback(async () => {
    setLoading(true);
    try {
      const [placeRes, listRes] = await Promise.all([placesApi.list(), placeListsApi.list()]);
      setAllPlaces(placeRes.data);
      setLists(listRes.data);
      setPlaces(applyFilters(placeRes.data, search, listPlaceIds));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [applyFilters, listPlaceIds, search]);

  // Fetch places once user is available
  useEffect(() => {
    if (user) void fetchPlaces();
  }, [user]);

  // Debounced search / list filter
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPlaces(applyFilters(allPlaces, search, listPlaceIds));
    }, 200);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [search, listPlaceIds, allPlaces, applyFilters]);

  const handleListChange = async (value: string) => {
    setActiveListId(value);
    if (value === 'all') {
      setListPlaceIds(null);
      return;
    }
    try {
      const res = await placeListsApi.placeIds(value);
      setListPlaceIds(new Set(res.data));
    } catch (e) {
      console.error(e);
      setListPlaceIds(new Set());
    }
  };

  const handleCreated = (place: Place) => {
    setAllPlaces((prev) => [place, ...prev]);
  };

  const handleUpdated = (updated: Place) => {
    setAllPlaces((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleDeleted = (id: string) => {
    setAllPlaces((prev) => prev.filter((p) => p.id !== id));
    setSelectedId(null);
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-sand-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)]">
      {/* Nav */}
      <nav className="border-b border-[var(--border-subtle)] bg-[var(--canvas)] backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="min-w-10 min-h-10 w-10 h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
              aria-label="Back to dashboard"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <svg width="20" height="20" viewBox="0 0 32 32" fill="none" className="text-[var(--accent-primary)]">
                <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.5"/>
                <path d="M8 16 C8 10 16 6 16 6 C16 6 24 10 24 16 C24 22 16 26 16 26 C16 26 8 22 8 16Z" stroke="currentColor" strokeWidth="1.5" fill="none"/>
              </svg>
              <span className="font-display font-semibold text-[var(--accent-text)] tracking-tight">WanderSync</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <AppearanceControl variant="compact" />
            <span className="text-xs font-medium text-[var(--text-secondary)]">{user.name}</span>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-10">
        {/* Header */}
        <div className="flex flex-col gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[var(--text-primary)] tracking-tight">
              My Saved Places
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {places.length} {places.length === 1 ? 'place' : 'places'} saved
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <select
                value={activeListId}
                onChange={(e) => void handleListChange(e.target.value)}
                className="px-3 py-2.5 min-h-11 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--focus-ring-alpha)] w-full sm:w-auto"
                aria-label="Filter by list"
              >
                <option value="all">All places</option>
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-xs">
                <svg
                  width="14" height="14"
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                >
                  <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                </svg>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search places…"
                  className="pl-9 pr-4 py-2.5 min-h-11 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-2 focus:ring-[var(--focus-ring-alpha)] w-full"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowMapsImport(true)}
                className="btn-secondary whitespace-nowrap min-h-11"
              >
                Import Maps
              </button>
              <button onClick={() => setShowYoutube(true)} className="btn-warm whitespace-nowrap min-h-11">
                YouTube
              </button>
              <button onClick={() => setShowAdd(true)} className="btn-primary whitespace-nowrap min-h-11">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 5v14M5 12h14"/>
                </svg>
                Add place
              </button>
            </div>
          </div>
        </div>

        <PlacesGrid places={places} loading={loading} onSelect={(id) => setSelectedId(id)} />
      </main>

      {showAdd && (
        <AddPlaceModal
          onClose={() => setShowAdd(false)}
          onCreated={(place) => { handleCreated(place); setShowAdd(false); }}
        />
      )}

      {showMapsImport && (
        <MapsImportModal
          onClose={() => setShowMapsImport(false)}
          onImported={(imported) => {
            setAllPlaces((prev) => [...imported, ...prev]);
            void fetchPlaces();
          }}
        />
      )}

      {showYoutube && (
        <YoutubeImportModal
          onClose={() => setShowYoutube(false)}
          onImported={(imported) => {
            setAllPlaces((prev) => [...imported, ...prev]);
            void fetchPlaces();
          }}
        />
      )}

      {selectedId && (
        <PlaceDetailDrawer
          placeId={selectedId}
          onClose={() => setSelectedId(null)}
          onUpdated={handleUpdated}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}
