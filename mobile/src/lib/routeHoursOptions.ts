import { getSupabase } from '@/lib/supabase';
import { requestPlaceHours } from './placeHours';
import type { RouteHoursOptions } from './smartSequence';
import { placesApi } from './api/places';

// Invoked only by a planning action. Opening hours stay local to that request.
export async function routeHoursOptions(tripId: string): Promise<RouteHoursOptions> {
  return {
    places: await placesApi.list().then(res => res.data).catch(() => []),
    loadHours: async ids => {
      const origin = process.env.EXPO_PUBLIC_WEB_ORIGIN?.trim().replace(/\/$/, '');
      if (!origin) return;
      const { data } = await getSupabase().auth.getSession();
      return requestPlaceHours(origin, tripId, ids, data.session?.access_token);
    },
  };
}
