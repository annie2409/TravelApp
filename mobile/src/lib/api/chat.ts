import { result } from '@/lib/api/result';
import { supabaseProfile } from '@/lib/api/profile';
import { getSupabase } from '@/lib/supabase';
import type { Message } from '@/types/collab';

const profileColumns = 'id,email,name,avatar';
const messageColumns = `*,user:users(${profileColumns})`;

/** Mobile parity with web `supabaseChatApi`. */
export const chatApi = {
  messages: async (tripId: string, params?: { limit?: number; before?: string }) => {
    let query = getSupabase()
      .from('messages')
      .select(messageColumns)
      .eq('tripId', tripId)
      .order('createdAt', { ascending: false })
      .limit(Math.max(1, Math.min(params?.limit ?? 50, 200)));
    if (params?.before) query = query.lt('createdAt', params.before);
    const { data } = await result(query.returns<Message[]>());
    return { data: data.reverse() };
  },

  send: async (tripId: string, content: string) => {
    const profile = await supabaseProfile();
    return result(
      getSupabase()
        .from('messages')
        .insert({ tripId, content: content.trim(), userId: profile.id })
        .select(messageColumns)
        .single<Message>()
    );
  },
};
