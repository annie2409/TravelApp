import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { refreshCachedActiveTrip } from '@/features/offline/syncActiveTrip';

/**
 * On foreground, refresh the durable active-trip cache when the network allows.
 * Mount once near the app root; does not touch auth/collab/map cores.
 */
export function ActiveTripRefresh() {
  const busy = useRef(false);

  useEffect(() => {
    const run = () => {
      if (busy.current) return;
      busy.current = true;
      void refreshCachedActiveTrip()
        .catch(() => undefined)
        .finally(() => {
          busy.current = false;
        });
    };

    const onChange = (next: AppStateStatus) => {
      if (next === 'active') run();
    };

    const sub = AppState.addEventListener('change', onChange);
    if (AppState.currentState === 'active') run();

    return () => sub.remove();
  }, []);

  return null;
}
