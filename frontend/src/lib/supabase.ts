import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const usesSupabase = () => process.env.NEXT_PUBLIC_BACKEND === 'supabase';

let client: SupabaseClient | undefined;
let emailSender: SupabaseClient | undefined;

function publicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured. Please contact support.');
  return { url, key };
}

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const { url, key } = publicConfig();
  client = createClient(url, key, {
    auth: {
      flowType: 'pkce',
      // The callback explicitly exchanges the code so a failed exchange can never reuse a cached session.
      detectSessionInUrl: false,
    },
  });
  return client;
}

// Sending a magic link must not bind it to the browser that requested it.
export function getMagicLinkSender(): SupabaseClient {
  if (!emailSender) {
    const { url, key } = publicConfig();
    emailSender = createClient(url, key, {
      auth: {
        flowType: 'implicit',
        storageKey: 'wandersync-mail-sender',
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return emailSender;
}
