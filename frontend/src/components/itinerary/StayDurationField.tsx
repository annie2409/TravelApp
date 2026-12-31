import { useId } from 'react';
import { formatMinutes } from '@/lib/dayOverview';
import { STAY_PRESETS, type stayDuration } from '@/lib/stayDuration';

type Props = {
  stay: ReturnType<typeof stayDuration>;
  onChange: (minutes: string) => void;
};

export default function StayDurationField({ stay, onChange }: Props) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>Stay duration (minutes)</label>
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="w-24 grow">
          <input id={id} inputMode="numeric" className="input min-h-11" placeholder="Custom"
            value={stay.value} onChange={e => onChange(e.target.value)}
            aria-invalid={!!stay.error} aria-describedby={id + '-status'} />
        </div>
        {STAY_PRESETS.map(minutes => (
          <button key={minutes} type="button" aria-pressed={stay.value === String(minutes)}
            className="btn-secondary min-h-11 min-w-11 flex-1 whitespace-nowrap px-2 text-xs aria-pressed:border-[var(--accent-primary)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--accent-soft-fg)]"
            onClick={() => onChange(String(minutes))}>
            {formatMinutes(minutes)}
          </button>
        ))}
      </div>
      <p id={id + '-status'} aria-live="polite" className={'mt-1 text-xs ' +
        (stay.error ? 'text-[var(--status-danger-fg)]' : 'text-[var(--text-muted)]')}>
        {stay.error || stay.hint}
      </p>
    </div>
  );
}
