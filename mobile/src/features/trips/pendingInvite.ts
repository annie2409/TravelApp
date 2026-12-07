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

export { extractInviteCode } from './inviteLink';
