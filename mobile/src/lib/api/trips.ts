import { record, result, rpcString } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type { CreateTripInput, Trip, TripMember } from '@/types/trip';
import type { User } from '@/types/user';

const profileColumns = 'id,email,name,avatar';
const tripColumns = `*,owner:users!trips_ownerId_fkey(${profileColumns}),members:trip_members(*,user:users(${profileColumns})),itineraryItems:itinerary_items(count),messages:messages(count)`;

type TripRow = Trip & {
  itineraryItems: { count: number }[];
  messages: { count: number }[];
};

function tripRow(row: TripRow): Trip {
  return {
    ...row,
    _count: {
      itineraryItems: row.itineraryItems?.[0]?.count ?? 0,
      messages: row.messages?.[0]?.count ?? 0,
    },
  };
}

/** Mobile parity with web `supabaseTripsApi`. */
export const tripsApi = {
  list: async () => {
    const { data } = await result(
      getSupabase()
        .from('trips')
        .select(tripColumns)
        .order('updatedAt', { ascending: false })
        .returns<TripRow[]>()
    );
    return { data: data.map(tripRow) };
  },

  get: async (id: string) => {
    const { data } = await result(
      getSupabase()
        .from('trips')
        .select(tripColumns)
        .eq('id', id)
        .single<TripRow>()
    );
    return { data: tripRow(data) };
  },

  create: async (payload: CreateTripInput) => {
    const id = await rpcString('create_trip', { payload });
    return tripsApi.get(id);
  },

  update: (id: string, data: unknown) =>
    result(
      getSupabase()
        .from('trips')
        .update(record(data))
        .eq('id', id)
        .select('*')
        .single<Trip>()
    ),

  delete: (id: string) =>
    result(getSupabase().from('trips').delete().eq('id', id)),

  join: async (inviteCode: string) => {
    const data = await rpcString('join_trip', { invite_code: inviteCode });
    return { data: { tripId: data } };
  },

  members: (id: string) =>
    result(
      getSupabase()
        .from('trip_members')
        .select(`*,user:users(${profileColumns})`)
        .eq('tripId', id)
        .returns<TripMember[]>()
    ),
};

export type { Trip, TripMember, User };
