const RETURN_STORAGE_KEY = 'wandersync-auth-return-to';
const LEGACY_PENDING_INVITE_KEY = 'pending_invite';
const RETURN_TTL_MS = 30 * 60 * 1000; // 30 minutes across OAuth / email magic-link tabs

export type AuthMode = 'signup' | 'login';
export type AuthIntent = 'share-request' | 'invite-join';

export interface AuthReturnContext {
  nextPath: string;
  mode?: AuthMode;
  tripName?: string | null;
  intent?: AuthIntent;
  savedAt: number;
}

const DISALLOWED_PREFIXES = ['/login', '/auth/callback', '/verify'];

/**
 * Validate a same-origin relative return path and block open-redirect payloads.
 */
export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, 'https://wandersync.local');
    if (parsed.origin !== 'https://wandersync.local') return null;
    if (
      DISALLOWED_PREFIXES.some(
        (prefix) =>
          parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`)
      )
    ) {
      return null;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export function inferIntentFromNextPath(nextPath: string | null): AuthIntent | undefined {
  if (!nextPath) return undefined;
  if (nextPath.startsWith('/share/')) return 'share-request';
  if (nextPath.startsWith('/join/')) return 'invite-join';
  return undefined;
}

export function buildLoginHref(options: {
  nextPath: string;
  mode?: AuthMode;
  tripName?: string | null;
  intent?: AuthIntent;
}): string {
  const safeNext = sanitizeNextPath(options.nextPath);
  if (!safeNext) return '/login';
  const params = new URLSearchParams();
  params.set('next', safeNext);
  if (options.mode) params.set('mode', options.mode);
  if (options.tripName?.trim()) params.set('trip', options.tripName.trim().slice(0, 120));
  const intent = options.intent ?? inferIntentFromNextPath(safeNext);
  if (intent) params.set('intent', intent);
  return `/login?${params.toString()}`;
}

export function stashAuthReturnContext(input: {
  nextPath: string | null | undefined;
  mode?: AuthMode;
  tripName?: string | null;
  intent?: AuthIntent;
}): AuthReturnContext | null {
  const safeNext = sanitizeNextPath(input.nextPath);
  if (!safeNext || typeof window === 'undefined') return null;

  const payload: AuthReturnContext = {
    nextPath: safeNext,
    mode: input.mode,
    tripName: input.tripName?.trim() || null,
    intent: input.intent ?? inferIntentFromNextPath(safeNext),
    savedAt: Date.now(),
  };
  const serialized = JSON.stringify(payload);
  try {
    window.sessionStorage.setItem(RETURN_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }
  try {
    window.localStorage.setItem(RETURN_STORAGE_KEY, serialized);
  } catch {
    // ignore storage quota errors
  }
  return payload;
}

function readStoredContext(): AuthReturnContext | null {
  if (typeof window === 'undefined') return null;

  const sources: Storage[] = [];
  try {
    sources.push(window.sessionStorage);
  } catch {}
  try {
    sources.push(window.localStorage);
  } catch {}

  for (const storage of sources) {
    try {
      const raw = storage.getItem(RETURN_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<AuthReturnContext>;
      const safeNext = sanitizeNextPath(parsed.nextPath);
      const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
      if (!safeNext || Date.now() - savedAt > RETURN_TTL_MS) {
        storage.removeItem(RETURN_STORAGE_KEY);
        continue;
      }
      return {
        nextPath: safeNext,
        mode: parsed.mode === 'signup' || parsed.mode === 'login' ? parsed.mode : undefined,
        tripName: typeof parsed.tripName === 'string' ? parsed.tripName : null,
        intent:
          parsed.intent === 'share-request' || parsed.intent === 'invite-join'
            ? parsed.intent
            : inferIntentFromNextPath(safeNext),
        savedAt,
      };
    } catch {
      // ignore malformed storage entries
    }
  }

  try {
    const legacyCode = window.sessionStorage.getItem(LEGACY_PENDING_INVITE_KEY)?.trim();
    if (legacyCode) {
      const legacyNext = sanitizeNextPath(`/join/${encodeURIComponent(legacyCode)}`);
      if (legacyNext) {
        return {
          nextPath: legacyNext,
          intent: 'invite-join',
          savedAt: Date.now(),
        };
      }
    }
  } catch {}

  return null;
}

export function peekAuthReturnContext(searchNext?: string | null): AuthReturnContext | null {
  const explicitNext = sanitizeNextPath(searchNext);
  const stored = readStoredContext();
  if (explicitNext) {
    return {
      nextPath: explicitNext,
      mode: stored?.nextPath === explicitNext ? stored.mode : undefined,
      tripName: stored?.nextPath === explicitNext ? stored.tripName : null,
      intent: inferIntentFromNextPath(explicitNext) ?? stored?.intent,
      savedAt: Date.now(),
    };
  }
  return stored;
}

export function clearAuthReturnContext(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(RETURN_STORAGE_KEY);
    window.sessionStorage.removeItem(LEGACY_PENDING_INVITE_KEY);
  } catch {}
  try {
    window.localStorage.removeItem(RETURN_STORAGE_KEY);
  } catch {}
}

export function consumeAuthReturnPath(searchNext?: string | null): string {
  const ctx = peekAuthReturnContext(searchNext);
  clearAuthReturnContext();
  return ctx?.nextPath ?? '/dashboard';
}
