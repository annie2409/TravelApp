import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'wandersync.pending_invite';

export async function stashPendingInvite(code: string): Promise<void> {
  const trimmed = code.trim();
  if (!trimmed) return;
  await AsyncStorage.setItem(KEY, trimmed);
}

export async function readPendingInvite(): Promise<string | null> {
  return AsyncStorage.getItem(KEY);
}

export async function clearPendingInvite(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Extract invite code from a path, URL, or raw code. */
export function extractInviteCode(value: string): string {
  const urlMatch = value.match(/\/join\/([A-Za-z0-9_-]+)/i);
  if (urlMatch?.[1]) return urlMatch[1];
  return value.trim();
}
