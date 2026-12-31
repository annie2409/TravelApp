import { useId } from 'react';

const icons = {
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  copy: 'M8 8h13v13H8zM4 16H3V3h13v1',
  dates: 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M8 15h3',
  share: 'M9 11l6-4M9 13l6 4M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  invite: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M19 8v6m-3-3h6',
  maps: 'M12 21s-7-6-7-11a7 7 0 1 1 14 0c0 5-7 11-7 11ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
};

interface Props {
  icon: keyof typeof icons;
  label: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
}

export default function TripAction({ icon, label, description, onClick, disabled }: Props) {
  const hint = useId();
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={hint}
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] p-3 text-left enabled:hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:text-[var(--disabled-fg)]"
    >
      <svg className="shrink-0 text-[var(--accent-text)]" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[icon]} />
      </svg>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span id={hint} className="mt-1 block text-xs leading-relaxed text-[var(--text-secondary)]">{description}</span>
      </span>
    </button>
  );
}
