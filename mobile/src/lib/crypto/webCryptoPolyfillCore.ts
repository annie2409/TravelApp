/**
 * Installable WebCrypto surface for Supabase PKCE (S256).
 * Kept free of expo-crypto so Node unit tests can inject digesters.
 */

export type SubtleDigest = (
  algorithm: AlgorithmIdentifier,
  data: BufferSource
) => Promise<ArrayBuffer>;

export type WebCryptoInstallApi = {
  getRandomValues: <T extends ArrayBufferView>(array: T) => T;
  digest: SubtleDigest;
};

export function algorithmName(algorithm: AlgorithmIdentifier): string {
  if (typeof algorithm === 'string') return algorithm;
  if (
    algorithm &&
    typeof algorithm === 'object' &&
    'name' in algorithm &&
    typeof (algorithm as { name: unknown }).name === 'string'
  ) {
    return (algorithm as { name: string }).name;
  }
  return '';
}

export function toUint8Array(data: BufferSource): Uint8Array {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/** Mirror of auth-js selection: challenge === verifier → plain, else s256. */
export function pkceChallengeMethod(
  verifier: string,
  challenge: string
): 'plain' | 's256' {
  return verifier === challenge ? 'plain' : 's256';
}

/**
 * Base64url(SHA-256(verifier)) the same way `@supabase/auth-js` does after
 * `crypto.subtle.digest('SHA-256', …)`.
 */
export async function generateS256Challenge(
  verifier: string,
  digest: SubtleDigest
): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const hash = await digest('SHA-256', encoded);
  const bytes = new Uint8Array(hash);
  const binary = Array.from(bytes, (c) => String.fromCharCode(c)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Ensure `globalThis.crypto.getRandomValues` and `globalThis.crypto.subtle.digest`
 * exist so supabase-js selects `code_challenge_method=s256`.
 */
export function ensureWebCrypto(api: WebCryptoInstallApi): {
  installed: boolean;
  hasSubtleDigest: boolean;
} {
  const g = globalThis as typeof globalThis & {
    crypto?: {
      getRandomValues?: <T extends ArrayBufferView>(array: T) => T;
      subtle?: { digest?: SubtleDigest };
    };
  };

  const existing = g.crypto;
  const hasSubtleDigest =
    typeof existing?.subtle?.digest === 'function' &&
    typeof existing?.getRandomValues === 'function';

  if (hasSubtleDigest) {
    return { installed: false, hasSubtleDigest: true };
  }

  const subtle = { digest: api.digest };

  if (existing) {
    if (typeof existing.getRandomValues !== 'function') {
      Object.defineProperty(existing, 'getRandomValues', {
        value: api.getRandomValues,
        configurable: true,
        writable: true,
      });
    }
    if (typeof existing.subtle?.digest !== 'function') {
      Object.defineProperty(existing, 'subtle', {
        value: subtle,
        configurable: true,
        writable: true,
      });
    }
  } else {
    Object.defineProperty(g, 'crypto', {
      value: {
        getRandomValues: api.getRandomValues,
        subtle,
      },
      configurable: true,
      writable: true,
    });
  }

  return {
    installed: true,
    hasSubtleDigest: typeof g.crypto?.subtle?.digest === 'function',
  };
}
