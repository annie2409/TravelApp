import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const usesSupabase = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase';

let client: SupabaseClient | undefined;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Please contact support.');
  client = createClient(url, key);
  return client;
}
