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
import type { CommentKind } from '@/types/collab';

const UnreadContext = createContext<ReadonlyMap<string, number> | null>(null);

export function useUnreadComments(kind: CommentKind, targetId: string) {
  return useContext(UnreadContext)?.get(`${kind}:${targetId}`) ?? 0;
}

export function refreshUnreadComments(tripId: string) {
  emitTripCommentsRead(tripId);
}

export function TripCommentUnread({
  tripId,
  children,
}: {
  tripId: string;
  children: ReactNode;
}) {
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(new Map());
  const sequenceRef = useRef(0);

  const refresh = useCallback(() => {
    const request = ++sequenceRef.current;
    void commentsApi
      .unread(tripId)
      .then(({ data }) => {
        if (request === sequenceRef.current) {
          setCounts(
            new Map(data.map((row) => [`${row.kind}:${row.targetId}`, row.count]))
          );
        }
      })
      .catch((error) => console.error('Could not refresh unread comments', error));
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
    <UnreadContext.Provider value={counts}>{children}</UnreadContext.Provider>
  );
}
