'use client';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import {
  resolvePlaceFromInput,
  searchPlaceOptions,
  type PlaceOption,
} from '@/lib/placeOptions';
import { isGoogleMapsUrlInput } from '@/lib/placeParser';
import { useThemeStore } from '@/lib/stores/themeStore';
import type { PlaceResult } from '@/types';

interface Props {
  onSelect?: (place: PlaceResult) => void;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  label?: string;
}

export default function PlaceSearch({
  onSelect,
  value,
  onChange,
  placeholder = 'Search for a place or paste a Google Maps link...',
  id,
  label = 'Location',
}: Props) {
  const listId = useId();
  const scheme = useThemeStore((s) => s.scheme);
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerDownOutside = useRef(false);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<PlaceOption[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [resolvingLink, setResolvingLink] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const requestSeq = useRef(0);
  const suppressNextSearch = useRef(false);
  const session = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const callbacksRef = useRef({ onChange, onSelect });
  callbacksRef.current = { onChange, onSelect };

  const dismiss = useCallback(() => {
    session.current = null;
    setOpen(false);
    setActive(-1);
  }, []);

  useEffect(() => {
    const isOutside = (target: EventTarget | null) =>
      target instanceof Node && !containerRef.current?.contains(target);
    const trackPress = (event: PointerEvent) => {
      if (event.isPrimary) {
        pointerDownOutside.current = event.button === 0 && isOutside(event.target);
      }
    };
    const clearPress = () => {
      pointerDownOutside.current = false;
    };
    const cancelPress = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      if (pointerDownOutside.current && isOutside(document.activeElement)) {
        dismiss();
      }
      clearPress();
    };
    const finishClick = (event: MouseEvent) => {
      clearPress();
      if (isOutside(event.target)) dismiss();
    };
    document.addEventListener('pointerdown', trackPress, true);
    document.addEventListener('pointercancel', cancelPress, true);
    document.addEventListener('keydown', clearPress, true);
    document.addEventListener('click', finishClick, true);
    return () => {
      document.removeEventListener('pointerdown', trackPress, true);
      document.removeEventListener('pointercancel', cancelPress, true);
      document.removeEventListener('keydown', clearPress, true);
      document.removeEventListener('click', finishClick, true);
    };
  }, [dismiss]);

  // Auto-resolve pasted Google Maps links (full, @lat,lng/query, or maps.app.goo.gl / goo.gl/maps)
  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setResolvingLink(false);
      setStatusMessage('');
      return;
    }
    if (!isGoogleMapsUrlInput(trimmed)) {
      setResolvingLink(false);
      return;
    }

    const seq = ++requestSeq.current;
    const controller = new AbortController();
    setOptions([]);
    setOpen(false);
    setActive(-1);
    setLoading(false);
    setResolvingLink(true);
    setStatusMessage('');

    const timer = setTimeout(async () => {
      try {
        const resolved = await resolvePlaceFromInput(trimmed, controller.signal);
        if (seq !== requestSeq.current) return;
        if (!resolved) {
          setStatusMessage(
            'Could not resolve that Google Maps link. Try typing the place name instead.'
          );
          return;
        }
        suppressNextSearch.current = true;
        const humanAddress = resolved.address || resolved.name;
        callbacksRef.current.onChange(humanAddress);
        if (resolved.lat != null && resolved.lng != null) {
          callbacksRef.current.onSelect?.({
            placeId: resolved.placeId,
            name: resolved.name,
            address: humanAddress,
            lat: resolved.lat,
            lng: resolved.lng,
          });
        } else if (callbacksRef.current.onSelect) {
          // Even when coordinates could not be reverse-looked-up, pass name & placeId if available
          callbacksRef.current.onSelect({
            placeId: resolved.placeId,
            name: resolved.name,
            address: humanAddress,
            lat: NaN,
            lng: NaN,
          });
        }
        setStatusMessage('Location imported from Google Maps.');
      } catch {
        if (seq === requestSeq.current) {
          setStatusMessage(
            'Could not resolve that Google Maps link. Try typing the place name instead.'
          );
        }
      } finally {
        if (seq === requestSeq.current) {
          setResolvingLink(false);
        }
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  // Debounced search-as-you-type suggestions
  useEffect(() => {
    if (suppressNextSearch.current) {
      suppressNextSearch.current = false;
      return;
    }

    const trimmed = value.trim();
    if (
      !open ||
      trimmed.length < 2 ||
      isGoogleMapsUrlInput(trimmed) ||
      /^https?:\/\//i.test(trimmed)
    ) {
      if (trimmed.length < 2) {
        setOptions([]);
        setActive(-1);
        setLoading(false);
      }
      return;
    }

    const seq = ++requestSeq.current;
    const controller = new AbortController();
    setStatusMessage('');

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchPlaceOptions(trimmed, session, controller.signal);
        if (seq !== requestSeq.current) return;
        setOptions(results);
        setActive(-1);
        if (results.length === 0) {
          setStatusMessage('No matching locations. Try adding a city or country.');
        }
      } catch {
        if (seq === requestSeq.current) {
          setOptions([]);
          setStatusMessage(
            'Location suggestions are temporarily unavailable. You can still enter a location.'
          );
        }
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  const select = async (option: PlaceOption) => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setStatusMessage('');
    try {
      const place = await option.resolve();
      if (seq !== requestSeq.current) return;
      suppressNextSearch.current = true;
      onChange(place.address);
      onSelect?.(place);
      setOptions([]);
      setOpen(false);
      setActive(-1);
    } catch (err) {
      if (seq === requestSeq.current) {
        setStatusMessage(
          err instanceof Error ? err.message : 'Could not select this location.'
        );
      }
    } finally {
      if (seq === requestSeq.current) {
        setLoading(false);
      }
    }
  };

  const showDropdown = open && options.length > 0;

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        // Collapsing the inline list during a press can move the click target before release.
        if (!pointerDownOutside.current && !event.currentTarget.contains(event.relatedTarget)) {
          dismiss();
        }
      }}
    >
      <input
        id={id}
        className="input"
        type="text"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={listId}
        aria-activedescendant={
          showDropdown && active >= 0 ? `${listId}-${active}` : undefined
        }
        aria-busy={loading || resolvingLink}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          requestSeq.current += 1;
          setStatusMessage('');
          setOpen(true);
          onChange(event.target.value);
        }}
        onFocus={() => {
          setOpen(true);
        }}
        autoComplete="off"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && (showDropdown || statusMessage)) {
            event.stopPropagation();
            setOpen(false);
            setOptions([]);
            setActive(-1);
            return;
          }
          if (event.key === 'ArrowDown' && options.length > 0) {
            event.preventDefault();
            setOpen(true);
            setActive((idx) => (idx + 1) % options.length);
            return;
          }
          if (event.key === 'ArrowUp' && options.length > 0) {
            event.preventDefault();
            setOpen(true);
            setActive((idx) =>
              idx <= 0 ? options.length - 1 : (idx - 1) % options.length
            );
            return;
          }
          if (event.key === 'Enter' && showDropdown && active >= 0 && options[active]) {
            event.preventDefault();
            void select(options[active]);
          }
        }}
      />

      {showDropdown && (
        <div className="mt-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg overflow-hidden">
          <ul
            id={listId}
            role="listbox"
            aria-label={`${label} suggestions`}
            className="max-h-56 overflow-y-auto divide-y divide-[var(--border-subtle)]"
          >
            {options.map((option, index) => (
              <li
                key={option.id}
                role="option"
                id={`${listId}-${index}`}
                aria-selected={index === active}
              >
                <button
                  type="button"
                  disabled={loading}
                  aria-label={option.label}
                  className={`w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--accent-soft)] ${
                    index === active ? 'bg-[var(--accent-soft)]' : ''
                  }`}
                  onMouseDown={(event) => event.preventDefault()}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => void select(option)}
                >
                  <span
                    className={`block text-sm font-medium truncate ${
                      index === active
                        ? 'text-[var(--accent-soft-fg)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {option.name}
                  </span>
                  {option.label !== option.name && (
                    <span className="block text-xs text-[var(--text-muted)] truncate">
                      {option.label}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div className="px-3.5 py-1.5 bg-[var(--input-bg)] border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] flex items-center justify-between">
            {options[0].source === 'google' ? (
              <Image
                src={
                  scheme === 'dark'
                    ? 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-non-white3.png'
                    : 'https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-white3.png'
                }
                width={110}
                height={16}
                alt="Powered by Google"
                unoptimized
              />
            ) : (
              <span>Suggestions © OpenStreetMap contributors</span>
            )}
            {loading && <span>Updating…</span>}
          </div>
        </div>
      )}

      {resolvingLink && (
        <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
          Importing place from Google Maps link…
        </p>
      )}
      {!resolvingLink && loading && !showDropdown && (
        <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
          Finding locations…
        </p>
      )}
      {!resolvingLink && !loading && statusMessage && (
        <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
