'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabaseCommentsApi, type CommentCounts } from '@/lib/supabaseApi';

type CountsByThread = ReadonlyMap<string, CommentCounts>;
const CountsContext = createContext<CountsByThread | null>(null);

export function useCommentCounts(kind: CommentCounts['kind'], targetId: string) {
  const counts = useContext(CountsContext);
  // Only a successful response can tell us a missing thread is empty.
  return counts?.get(`${kind}:${targetId}`) ?? { total: counts ? 0 : undefined, unread: 0 };
}

export function refreshCommentCounts(tripId: string) {
  window.dispatchEvent(new CustomEvent('trip-comments-read', { detail: tripId }));
}

export default function TripCommentCounts({ tripId, children }: { tripId: string; children: ReactNode }) {
  const [counts, setCounts] = useState<CountsByThread | null>(null);

  useEffect(() => {
    let sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void supabaseCommentsApi.counts(tripId).then(({ data }) => {
        if (request === sequence) setCounts(new Map(data.map(row => [`${row.kind}:${row.targetId}`, row])));
      }).catch(error => console.error('Could not refresh comment counts', error));
    };
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail === tripId) refresh();
    };
    window.addEventListener('trip-comments-changed', onChange);
    window.addEventListener('trip-comments-read', onChange);
    window.addEventListener('focus', refresh);
    refresh();
    return () => {
      sequence++;
      window.removeEventListener('trip-comments-changed', onChange);
      window.removeEventListener('trip-comments-read', onChange);
      window.removeEventListener('focus', refresh);
    };
  }, [tripId]);

  return <CountsContext.Provider value={counts}>{children}</CountsContext.Provider>;
}
