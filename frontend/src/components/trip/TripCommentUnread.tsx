'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { usesSupabase } from '@/lib/supabase';
import { supabaseCommentsApi } from '@/lib/supabaseApi';

const UnreadContext = createContext<ReadonlyMap<string, number> | null>(null);

export function useUnreadComments(kind: 'activity' | 'suggestion', targetId: string) {
  return useContext(UnreadContext)?.get(`${kind}:${targetId}`) ?? 0;
}

export function refreshUnreadComments(tripId: string) {
  window.dispatchEvent(new CustomEvent('trip-comments-read', { detail: tripId }));
}

export default function TripCommentUnread({ tripId, children }: { tripId: string; children: ReactNode }) {
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());

  useEffect(() => {
    if (!usesSupabase()) return;
    let sequence = 0;
    const refresh = () => {
      const request = ++sequence;
      void supabaseCommentsApi.unread(tripId).then(({ data }) => {
        if (request === sequence) setCounts(new Map(data.map(row => [`${row.kind}:${row.targetId}`, row.count])));
      }).catch(error => console.error('Could not refresh unread comments', error));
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

  return <UnreadContext.Provider value={counts}>{children}</UnreadContext.Provider>;
}
