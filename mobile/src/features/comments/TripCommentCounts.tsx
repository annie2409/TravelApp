import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';

import { commentsApi } from '@/lib/api/comments';
import {
  emitTripCommentsRead,
  TRIP_COMMENTS_CHANGED,
  TRIP_COMMENTS_READ,
} from '@/lib/realtime/tripRealtime';
import type { CommentCounts, CommentKind } from '@/types/collab';

type CountsByThread = ReadonlyMap<string, CommentCounts>;
const CountsContext = createContext<CountsByThread | null>(null);

export function useCommentCounts(kind: CommentKind, targetId: string) {
  const counts = useContext(CountsContext);
  // Only a successful response can tell us a missing thread is empty.
  return counts?.get(`${kind}:${targetId}`) ?? { total: counts ? 0 : undefined, unread: 0 };
}

export function refreshCommentCounts(tripId: string) {
  emitTripCommentsRead(tripId);
}

export function TripCommentCounts({
  tripId,
  children,
}: {
  tripId: string;
  children: ReactNode;
}) {
  const [counts, setCounts] = useState<CountsByThread | null>(null);
  const sequenceRef = useRef(0);

  const refresh = useCallback(() => {
    const request = ++sequenceRef.current;
    void commentsApi
      .counts(tripId)
      .then(({ data }) => {
        if (request === sequenceRef.current) {
          setCounts(
            new Map(data.map((row) => [`${row.kind}:${row.targetId}`, row]))
          );
        }
      })
      .catch((error) => console.error('Could not refresh comment counts', error));
  }, [tripId]);

  useEffect(() => {
    refresh();
    const onChange = (id: string) => {
      if (id === tripId) refresh();
    };
    const subChanged = DeviceEventEmitter.addListener(
      TRIP_COMMENTS_CHANGED,
      onChange
    );
    const subRead = DeviceEventEmitter.addListener(TRIP_COMMENTS_READ, onChange);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      sequenceRef.current += 1;
      subChanged.remove();
      subRead.remove();
      appSub.remove();
    };
  }, [tripId, refresh]);

  return (
    <CountsContext.Provider value={counts}>{children}</CountsContext.Provider>
  );
}
