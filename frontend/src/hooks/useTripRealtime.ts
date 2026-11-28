'use client';

import { useEffect } from 'react';
import { subscribeSupabaseTrip } from '@/lib/supabaseRealtime';
import { useAuthStore } from '@/lib/stores/authStore';

export function useTripRealtime(tripId: string) {
  const user = useAuthStore(state => state.user);

  useEffect(() => {
    if (user) return subscribeSupabaseTrip(tripId, user, error => console.error('Live updates:', error));
  }, [tripId, user]);
}
