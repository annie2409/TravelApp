import { record, result } from '@/lib/api/result';
import { supabaseProfile } from '@/lib/api/profile';
import { getSupabase } from '@/lib/supabase';
import type { CreateSuggestionInput, Suggestion } from '@/types/collab';

const profileColumns = 'id,email,name,avatar';
const suggestionColumns = `*,user:users(${profileColumns}),votes(*,user:users(${profileColumns}))`;

/** Mobile parity with web `supabaseVotingApi`. */
export const votingApi = {
  list: (tripId: string) =>
    result(
      getSupabase()
        .from('suggestions')
        .select(suggestionColumns)
        .eq('tripId', tripId)
        .order('score', { ascending: false })
        .returns<Suggestion[]>()
    ),

  create: async (data: CreateSuggestionInput) => {
    const profile = await supabaseProfile();
    return result(
      getSupabase()
        .from('suggestions')
        .insert({ ...record(data), userId: profile.id })
        .select(suggestionColumns)
        .single<Suggestion>()
    );
  },

  vote: async (id: string, value: 1 | -1) => {
    await result(
      getSupabase().rpc('cast_vote', { suggestion_id: id, vote_value: value })
    );
    return result(
      getSupabase()
        .from('suggestions')
        .select(suggestionColumns)
        .eq('id', id)
        .single<Suggestion>()
    );
  },

  delete: (id: string) =>
    result(getSupabase().from('suggestions').delete().eq('id', id)),
};
