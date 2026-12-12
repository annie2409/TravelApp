'use client';
// src/components/ui/Modal.tsx
import { useEffect } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: string;
}

export default function Modal({ title, onClose, children, width = 'max-w-md' }: Props) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-0 sm:px-4 py-0 sm:py-6">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />
      {/* Panel */}
      <div className={`relative w-full ${width} max-h-[92vh] sm:max-h-[90vh] overflow-y-auto card p-5 sm:p-6 shadow-lg animate-slide-up rounded-b-none sm:rounded-2xl`}>
        <div className="flex items-center justify-between mb-5 gap-3">
          <h3 className="font-display text-lg font-semibold text-[var(--text-primary)] tracking-tight min-w-0 truncate">
            {title}
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="min-w-10 min-h-10 w-10 h-10 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] transition-all shrink-0"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
