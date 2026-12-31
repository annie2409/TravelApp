import { result } from '@/lib/api/result';
import { getAuthRedirectUrl } from '@/lib/supabase';
import { getSupabase } from '@/lib/supabase';
import type { ProfileUpdateInput } from '@/features/auth/profileForm';
import type { User } from '@/types/user';

const profileColumns = 'id,email,name,avatar';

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

export const profileApi = {
  update: async (data: ProfileUpdateInput) => {
    const user = await supabaseProfile();
    if (data.email !== user.email.toLowerCase()) {
      const { error } = await getSupabase().auth.updateUser(
        { email: data.email },
        { emailRedirectTo: getAuthRedirectUrl() }
      );
      if (error) throw error;
    }

    if (data.photo !== undefined) {
      const { data: profile, error } = await getSupabase()
        .rpc('save_profile_photo', { profile_name: data.name, photo_base64: data.photo })
        .single<User>();
      if (error || !profile) throw new Error('Could not save your profile photo. Please try again.');
      return { data: profile };
    }
    return result(
      getSupabase()
        .from('users')
        .update({ name: data.name })
        .eq('id', user.id)
        .select(profileColumns)
        .single<User>()
    );
  },
};
