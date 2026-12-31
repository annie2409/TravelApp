'use client';

import { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '@/lib/designTokens';
import { useThemeStore } from '@/lib/stores/themeStore';

const OPTIONS: { id: ThemeMode; label: string; hint: string }[] = [
  { id: 'system', label: 'System', hint: 'Match device setting' },
  { id: 'light', label: 'Light', hint: 'Warm linen & botanical sage' },
  { id: 'dark', label: 'Dark', hint: 'Deep botanical pine' },
];

function ModeIcon({ mode, size = 14 }: { mode: ThemeMode; size?: number }) {
  if (mode === 'light') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }
  if (mode === 'dark') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

interface AppearanceControlProps {
  variant?: 'segmented' | 'compact';
  className?: string;
}

export default function AppearanceControl({
  variant = 'compact',
  className = '',
}: AppearanceControlProps) {
  const mode = useThemeStore((s) => s.mode);
  const scheme = useThemeStore((s) => s.scheme);
  const setMode = useThemeStore((s) => s.setMode);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (variant === 'segmented') {
    const activeMeta = OPTIONS.find((o) => o.id === mode) ?? OPTIONS[0];
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div
          role="radiogroup"
          aria-label="Appearance"
          className="segmented flex w-full"
        >
          {OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(opt.id)}
                className={`segmented-item flex-1 inline-flex items-center justify-center gap-1 px-1 min-h-11 sm:min-h-9 ${
                  active ? 'segmented-item-active' : ''
                }`}
              >
                <ModeIcon mode={opt.id} size={13} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          {activeMeta.hint}
          {mode === 'system' ? ` (currently ${scheme})` : ''}
        </p>
      </div>
    );
  }

  return (
    <div className={`sm:relative ${className}`} ref={containerRef}>
      <button
        type="button"
        aria-label="Appearance"
        aria-expanded={open}
        title={`Appearance: ${OPTIONS.find((o) => o.id === mode)?.label ?? 'System'}`}
        onClick={() => setOpen((prev) => !prev)}
        className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-colors shrink-0"
      >
        <ModeIcon mode={mode === 'system' ? scheme : mode} size={16} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Appearance settings"
          className="absolute right-4 sm:right-0 top-full mt-2 w-[min(17rem,calc(100vw-3rem))] card p-3 shadow-lg z-50 animate-slide-up space-y-2"
        >
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Appearance
            </span>
            <span className="text-[11px] text-[var(--text-muted)] capitalize">
              {scheme}
            </span>
          </div>
          <div
            role="radiogroup"
            aria-label="Appearance"
            className="segmented flex w-full"
          >
            {OPTIONS.map((opt) => {
              const active = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setMode(opt.id);
                    setOpen(false);
                  }}
                  className={`segmented-item flex-1 inline-flex items-center justify-center gap-1 min-h-11 sm:min-h-9 px-1 ${
                    active ? 'segmented-item-active' : ''
                  }`}
                >
                  <ModeIcon mode={opt.id} size={12} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
