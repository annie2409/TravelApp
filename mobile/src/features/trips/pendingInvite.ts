import AsyncStorage from '@react-native-async-storage/async-storage';

const INVITE_KEY = 'wandersync.pending_invite';
const DESTINATION_KEY = 'wandersync.pending_destination';

export type PendingDestination =
  | { kind: 'invite'; code: string; tripName?: string | null }
  | { kind: 'share'; token: string; tripName?: string | null };

export async function stashPendingInvite(
  code: string,
  tripName?: string | null
): Promise<void> {
  const trimmed = code.trim();
  if (!trimmed) return;
  await AsyncStorage.setItem(INVITE_KEY, trimmed);
  await stashPendingDestination({
    kind: 'invite',
    code: trimmed,
    tripName: tripName ?? null,
  });
}

export async function readPendingInvite(): Promise<string | null> {
  return AsyncStorage.getItem(INVITE_KEY);
}

export async function clearPendingInvite(): Promise<void> {
  await AsyncStorage.multiRemove([INVITE_KEY, DESTINATION_KEY]);
}

export async function stashPendingDestination(
  destination: PendingDestination
): Promise<void> {
  await AsyncStorage.setItem(DESTINATION_KEY, JSON.stringify(destination));
}

export async function readPendingDestination(): Promise<PendingDestination | null> {
  const raw = await AsyncStorage.getItem(DESTINATION_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<PendingDestination>;
      if (parsed.kind === 'invite' && typeof parsed.code === 'string' && parsed.code.trim()) {
        return {
          kind: 'invite',
          code: parsed.code.trim(),
          tripName: typeof parsed.tripName === 'string' ? parsed.tripName : null,
        };
      }
      if (parsed.kind === 'share' && typeof parsed.token === 'string' && parsed.token.trim()) {
        return {
          kind: 'share',
          token: parsed.token.trim(),
          tripName: typeof parsed.tripName === 'string' ? parsed.tripName : null,
        };
      }
    } catch {
      // fall through to legacy invite key
    }
  }
  const legacyCode = await AsyncStorage.getItem(INVITE_KEY);
  if (legacyCode?.trim()) {
    return { kind: 'invite', code: legacyCode.trim(), tripName: null };
  }
  return null;
}

export async function clearPendingDestination(): Promise<void> {
  await AsyncStorage.multiRemove([INVITE_KEY, DESTINATION_KEY]);
}

export {
  extractInviteCode,
  extractShareToken,
  parseTripLinkInput,
} from './inviteLink';
