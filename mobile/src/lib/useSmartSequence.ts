import { getSupabase } from '@/lib/supabase';
import { requestPlaceHours } from './placeHours';
import { useEffect, useRef, useState } from 'react';
import { itineraryApi } from './api/itinerary';
import { placesApi } from './api/places';
import { readDayModeOverride, readTripDefaultMode } from './planDayRouteForItems';
import { planSmartSequence, sequenceDays, type SequenceEntry } from './smartSequence';

type Change = Awaited<ReturnType<typeof planSmartSequence>>;

export function useSmartSequence(
  tripId: string,
  tripStartDate: string | null | undefined,
  days: ReturnType<typeof sequenceDays>,
  onReorder: (entries: SequenceEntry[]) => void
) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [last, setLast] = useState<Change>();
  const active = useRef(false);
  const pending = useRef(false);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function run(restore = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      const change = restore ? last : await planSmartSequence(days, {
        tripStartDate,
        places: await placesApi.list().then(res => res.data).catch(() => []),
        dayMode: day => readDayModeOverride(tripId, day),
        tripMode: readTripDefaultMode(tripId),
        loadHours: async ids => {
          const origin = process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim().replace(/\/$/, '');
          if (!origin) return;
          const { data } = await getSupabase().auth.getSession();
          return requestPlaceHours(origin, tripId, ids, data.session?.access_token);
        },
      });
      if (!change || !active.current) return;
      if (change.updates.length) {
        const expected = restore ? change.updates : change.undo;
        const next = restore ? change.undo : change.updates;
        // A collaborator may have moved a stop while routes were loading or before Undo.
        const { data } = await itineraryApi.list(tripId);
        if (!active.current) return;
        const affected = new Set(expected.map(item => item.dayIndex));
        const current = new Map(data.filter(item => affected.has(item.dayIndex)).map(item => [item.id, item]));
        if (current.size !== expected.length || expected.some(item => {
          const row = current.get(item.id);
          return row?.dayIndex !== item.dayIndex || row.order !== item.order;
        })) {
          setLast(undefined);
          setMessage('The itinerary changed. Reopen the map and try again.');
          return;
        }
        const moved = next.filter(item => current.get(item.id)?.order !== item.order);
        await itineraryApi.reorder(moved);
        onReorder(moved);
        setLast(restore ? undefined : change);
      }
      setMessage(restore ? 'Previous stop order restored.' : change.message);
    } catch {
      setMessage('Could not save the stop order. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return { busy, message, canUndo: Boolean(last), run };
}
