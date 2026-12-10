'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { searchPlaceOptions, type PlaceOption } from '@/lib/placeOptions';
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
  placeholder = 'Search for a place...',
  id,
  label = 'Location',
}: Props) {
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [options, setOptions] = useState<PlaceOption[]>([]);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<object>({});
  const session = useRef<google.maps.places.AutocompleteSessionToken | null>(
    null,
  );

  useEffect(() => {
    const current = {};
    request.current = current;
    const controller = new AbortController();
    setOptions([]);
    setActive(-1);
    setError('');
    setLoading(false);
    if (
      !focused ||
      value.trim().length < 2 ||
      /^https?:\/\//i.test(value.trim())
    )
      return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchPlaceOptions(
          value,
          session,
          controller.signal,
        );
        if (current !== request.current) return;
        setOptions(results);
        if (!results.length)
          setError('No matching locations. Try adding a city or country.');
      } catch {
        if (current === request.current)
          setError(
            'Location suggestions are temporarily unavailable. You can still enter a location.',
          );
      } finally {
        if (current === request.current) setLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
      request.current = {};
    };
  }, [value, focused]);

  const select = async (option: PlaceOption) => {
    const current = {};
    request.current = current;
    setLoading(true);
    setError('');
    try {
      const place = await option.resolve();
      if (current !== request.current) return;
      onChange(place.address);
      onSelect?.(place);
      setOptions([]);
      setFocused(false);
    } catch (err) {
      if (current === request.current)
        setError(
          err instanceof Error
            ? err.message
            : 'Could not select this location.',
        );
    } finally {
      if (current === request.current) setLoading(false);
    }
  };

  return (
    <div>
      <input
        id={id}
        className="input"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={options.length > 0}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-busy={loading}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          request.current = {};
          setFocused(true);
          onChange(event.target.value);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          request.current = {};
          session.current = null;
          setFocused(false);
        }}
        autoComplete="off"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setFocused(false);
            setOptions([]);
          }
          if (event.key === 'ArrowDown' && options.length) {
            event.preventDefault();
            setActive((index) => (index + 1) % options.length);
          }
          if (event.key === 'ArrowUp' && options.length) {
            event.preventDefault();
            setActive((index) =>
              index < 0
                ? options.length - 1
                : (index + options.length - 1) % options.length,
            );
          }
          if (event.key === 'Enter' && active >= 0 && options[active]) {
            event.preventDefault();
            void select(options[active]);
          }
        }}
      />
      {options.length > 0 && (
        <div className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] shadow-lg">
          <ul
            id={listId}
            role="listbox"
            aria-label={`${label} suggestions`}
            className="max-h-52 overflow-y-auto"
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
                  className={`w-full px-3 py-3 text-left text-sm hover:bg-sand-100 ${index === active ? 'bg-sand-100' : ''}`}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => void select(option)}
                >
                  {option.label}
                </button>
              </li>
            ))}
          </ul>
          <div className="px-3 py-2 text-xs text-[var(--text-muted)]">
            {options[0].source === 'google' ? (
              <Image
                src="https://maps.gstatic.com/mapfiles/api-3/images/powered-by-google-on-white3.png"
                width={120}
                height={18}
                alt="Powered by Google"
                unoptimized
              />
            ) : (
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © OpenStreetMap contributors
              </a>
            )}
          </div>
        </div>
      )}
      {loading && (
        <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
          Finding locations…
        </p>
      )}
      {error && (
        <p role="status" className="mt-1 text-xs text-[var(--text-muted)]">
          {error}
        </p>
      )}
    </div>
  );
}
