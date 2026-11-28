/** Shared Supabase query helper — mirrors web `frontend/src/lib/supabaseApi.ts`. */
export async function result<T>(
  query: PromiseLike<{
    data: T | null;
    error: { message: string; code?: string } | null;
  }>
): Promise<{ data: T }> {
  const { data, error } = await query;
  if (error) {
    if (error.code === '42501') throw new Error('You do not have permission to do that.');
    if (error.code === '23505') throw new Error('This record already exists.');
    throw new Error(error.message);
  }
  return { data: data as T };
}

export async function rpcString(
  name: string,
  args: Record<string, unknown>
): Promise<string> {
  const { getSupabase } = await import('@/lib/supabase');
  const { data } = await result<unknown>(getSupabase().rpc(name, args));
  if (typeof data !== 'string') throw new Error('Unexpected database response.');
  return data;
}

export function record(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Invalid form data.');
  }
  return data as Record<string, unknown>;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return fallback;
}
