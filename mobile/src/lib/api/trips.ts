import {
  decodeFallbackShareToken,
  isFallbackShareToken,
} from '@/features/trips/inviteLink';
import { record, result, rpcString } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type {
  CreateTripInput,
  SharedTripPreview,
  Trip,
  TripInvitePreview,
  TripJoinRequest,
  TripMember,
} from '@/types/trip';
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

  copy: (sourceId: string, shareToken?: string) =>
    rpcString('copy_itinerary', { source_id: sourceId, share_token: shareToken ?? null }),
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

  getShared: async (shareToken: string): Promise<{ data: SharedTripPreview }> => {
    if (isFallbackShareToken(shareToken)) {
      const decoded = decodeFallbackShareToken(shareToken);
      if (!decoded) throw new Error('Invalid or expired share link');
      try {
        const { data: sessionData } = await getSupabase().auth.getSession();
        if (sessionData.session) {
          const tripRes = await tripsApi.get(decoded.id);
          if (tripRes.data?.id) {
            return { data: { ...decoded, isMember: true } };
          }
        }
      } catch {
        // Non-members stay on read-only snapshot
      }
      return { data: decoded };
    }
    const { data } = await result<SharedTripPreview>(
      getSupabase().rpc('get_shared_trip', { share_token: shareToken })
    );
    if (!data || typeof data.id !== 'string' || typeof data.name !== 'string') {
      throw new Error('Invalid or expired share link');
    }
    return {
      data: {
        ...data,
        itineraryItems: Array.isArray(data.itineraryItems)
          ? data.itineraryItems
          : [],
      },
    };
  },

  previewInvite: async (
    inviteCode: string
  ): Promise<{ data: TripInvitePreview | null }> => {
    const { data, error } = await getSupabase().rpc('preview_trip_invite', {
      invite_code: inviteCode,
    });
    if (error) {
      if (error.code === 'PGRST202') return { data: null };
      throw new Error(error.message || 'Invalid or expired invite link');
    }
    return { data: (data ?? null) as TripInvitePreview | null };
  },

  requestToJoin: async (
    shareToken: string,
    note?: string
  ): Promise<{
    data: {
      tripId: string;
      requestId?: string;
      status: 'PENDING' | 'ALREADY_MEMBER';
    };
  }> => {
    if (isFallbackShareToken(shareToken)) {
      throw new Error(
        'Trip join requests require the latest database update.'
      );
    }
    const { data, error } = await getSupabase().rpc('request_to_join_trip', {
      share_token: shareToken,
      request_note: note?.trim() ? note.trim() : null,
    });
    if (error) {
      if (error.code === 'PGRST202') {
        throw new Error(
          'Trip join requests require the latest database update.'
        );
      }
      if (error.code === '42501') {
        throw new Error('Please sign in to request edit access.');
      }
      throw new Error(error.message || 'Could not send join request.');
    }
    return {
      data: data as {
        tripId: string;
        requestId?: string;
        status: 'PENDING' | 'ALREADY_MEMBER';
      },
    };
  },

  listJoinRequests: async (
    tripId: string
  ): Promise<{ data: TripJoinRequest[] }> => {
    const { data, error } = await getSupabase().rpc('list_trip_join_requests', {
      trip_id: tripId,
    });
    if (error) {
      if (error.code === 'PGRST202') return { data: [] };
      await result(Promise.resolve({ data, error }));
    }
    return { data: Array.isArray(data) ? (data as TripJoinRequest[]) : [] };
  },

  respondJoinRequest: async (
    requestId: string,
    decision: 'APPROVE' | 'DECLINE'
  ): Promise<{
    data: {
      tripId: string;
      requestId: string;
      status: 'APPROVED' | 'DECLINED';
    };
  }> => {
    const { data } = await result<{
      tripId: string;
      requestId: string;
      status: 'APPROVED' | 'DECLINED';
    }>(
      getSupabase().rpc('respond_trip_join_request', {
        request_id: requestId,
        decision,
      })
    );
    return { data };
  },
};

export type { Trip, TripMember, User };
