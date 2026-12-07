/**
 * Expo / React Native entry: wire expo-crypto into the WebCrypto polyfill so
 * Supabase PKCE uses S256 (Expo Go + native Android/iOS).
 */
import * as ExpoCrypto from 'expo-crypto';

import {
  algorithmName,
  ensureWebCrypto,
  toUint8Array,
  type SubtleDigest,
} from '@/lib/crypto/webCryptoPolyfillCore';

function createExpoSubtleDigest(): SubtleDigest {
  return async (algorithm, data) => {
    const name = algorithmName(algorithm).toUpperCase().replace(/\s+/g, '');
    if (name !== 'SHA-256' && name !== 'SHA256') {
      throw new Error(`Unsupported digest algorithm: ${algorithmName(algorithm)}`);
    }
    const bytes = toUint8Array(data);
    return ExpoCrypto.digest(
      ExpoCrypto.CryptoDigestAlgorithm.SHA256,
      // expo-crypto typings expect ArrayBuffer-backed views; RN Uint8Array is fine at runtime
      bytes as Uint8Array<ArrayBuffer>
    );
  };
}

export {
  ensureWebCrypto,
  generateS256Challenge,
  pkceChallengeMethod,
} from '@/lib/crypto/webCryptoPolyfillCore';

const result = ensureWebCrypto({
  getRandomValues: ExpoCrypto.getRandomValues.bind(
    ExpoCrypto
  ) as <T extends ArrayBufferView>(array: T) => T,
  digest: createExpoSubtleDigest(),
});

if (__DEV__) {
  console.log(
    '[crypto] webcrypto polyfill',
    'installed=',
    result.installed,
    'hasSubtleDigest=',
    result.hasSubtleDigest
  );
}
