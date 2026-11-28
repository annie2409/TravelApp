import { result } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type { User } from '@/types/user';

/** Same RPC web uses for createdById on itinerary inserts. */
export async function supabaseProfile(): Promise<User> {
  const { data } = await result<unknown>(getSupabase().rpc('my_profile'));
  if (!Array.isArray(data) || !data[0]) {
    throw new Error('Unable to load your account. Please sign in again.');
  }
  const profile = data[0] as Partial<User>;
  if (
    typeof profile.id !== 'string' ||
    typeof profile.email !== 'string' ||
    typeof profile.name !== 'string'
  ) {
    throw new Error('Invalid account profile.');
  }
  return {
    id: profile.id,
    email: profile.email,
    name: profile.name,
    avatar: profile.avatar,
  };
}
