import { placeGroups, type Group } from '@/lib/placeGroups';

const icons: Record<Group, string> = {
  Attraction: 'M3 20h18M5 17V9m5 8V9m4 8V9m5 8V9M2 7l10-5 10 5H2Z',
  Food: 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 6-4 10h4m0-10v18',
  Hotel: 'M3 19V5m18 14v-7a3 3 0 0 0-3-3h-6v6M3 15h18M9 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  Shopping: 'M5 7h14l2 14H3L5 7Zm4 2V6a3 3 0 1 1 6 0v3',
  Other: 'M6 3h12v18l-6-4-6 4V3Z',
};

export function PlaceGroup({ group, count }: { group: Group; count: number }) {
  const tone = '--cat-' + group.toLowerCase();
  return (
    <h3 className="flex items-center gap-2.5 font-display text-lg font-semibold">
      <span className="grid size-9 place-items-center rounded-xl"
        style={{ color: 'var(' + tone + '-fg)', background: 'var(' + tone + '-bg)' }}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={icons[group]} />
        </svg>
      </span>
      {placeGroups[group]}
      <span className="text-sm font-medium tabular-nums text-[var(--text-secondary)]">{count}</span>
    </h3>
  );
}

export function groupLayout(count: number) {
  if (count < 2) return '';
  return 'grid items-start gap-5 sm:grid-cols-2' + (count > 2 ? ' xl:grid-cols-3' : '');
}
