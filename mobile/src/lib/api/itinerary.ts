import { supabaseProfile } from '@/lib/api/profile';
import { record, result } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type {
  ItineraryItem,
  ItineraryItemInput,
  ReorderEntry,
} from '@/types/itinerary';

const profileColumns = 'id,email,name,avatar';
const itemColumns = `*,createdBy:users(${profileColumns})`;

function itemData(data: unknown): Record<string, unknown> {
  const value = { ...record(data) };
  if (value.date === '') value.date = null;
  return value;
}

/** Mobile parity with web `supabaseItineraryApi`. */
export const itineraryApi = {
  list: (tripId: string) =>
    result(
      getSupabase()
        .from('itinerary_items')
        .select(itemColumns)
        .eq('tripId', tripId)
        .order('dayIndex')
        .order('order')
        .returns<ItineraryItem[]>()
    ),

  create: async (data: ItineraryItemInput) =>
    result(
      getSupabase()
        .from('itinerary_items')
        .insert({
          ...itemData(data),
          createdById: (await supabaseProfile()).id,
        })
        .select(itemColumns)
        .single<ItineraryItem>()
    ),

  update: (id: string, data: ItineraryItemInput) =>
    result(
      getSupabase()
        .from('itinerary_items')
        .update(itemData(data))
        .eq('id', id)
        .select(itemColumns)
        .single<ItineraryItem>()
    ),

  delete: (id: string) =>
    result(getSupabase().from('itinerary_items').delete().eq('id', id)),

  reorder: (items: ReorderEntry[]) =>
    result(getSupabase().rpc('reorder_itinerary', { items })),
};
