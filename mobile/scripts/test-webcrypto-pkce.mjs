/**
 * Unit tests for WebCrypto PKCE polyfill helpers (S256).
 * Uses Node's webcrypto as the digester stand-in for expo-crypto.
 */
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const corePath = new URL('../src/lib/crypto/webCryptoPolyfillCore.ts', import.meta.url);

// Load TS via strip-types (runner uses --experimental-strip-types)
const {
  ensureWebCrypto,
  generateS256Challenge,
  pkceChallengeMethod,
  algorithmName,
} = await import(pathToFileURL(corePath.pathname).href);

function nodeSubtleDigest(algorithm, data) {
  const name =
    typeof algorithm === 'string'
      ? algorithm
      : algorithm && typeof algorithm === 'object' && 'name' in algorithm
        ? algorithm.name
        : '';
  assert.equal(String(name).toUpperCase().replace(/\s+/g, ''), 'SHA-256');
  const bytes =
    data instanceof ArrayBuffer
      ? Buffer.from(data)
      : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const hash = createHash('sha256').update(bytes).digest();
  return Promise.resolve(hash.buffer.slice(hash.byteOffset, hash.byteOffset + hash.byteLength));
}

// --- algorithmName ---
assert.equal(algorithmName('SHA-256'), 'SHA-256');
assert.equal(algorithmName({ name: 'SHA-256' }), 'SHA-256');

// --- generateS256Challenge vs known vector ---
const verifier = 'test-verifier-abcdefghijklmnopqrstuvwxyz012345';
const challenge = await generateS256Challenge(verifier, nodeSubtleDigest);
assert.notEqual(challenge, verifier);
assert.equal(pkceChallengeMethod(verifier, challenge), 's256');
assert.equal(pkceChallengeMethod(verifier, verifier), 'plain');

// Match auth-js encoding: btoa of raw SHA-256 bytes, base64url
const raw = createHash('sha256').update(verifier, 'utf8').digest();
const binary = Array.from(raw, (c) => String.fromCharCode(c)).join('');
const expected = Buffer.from(binary, 'binary')
  .toString('base64')
  .replace(/\+/g, '-')
  .replace(/\//g, '_')
  .replace(/=+$/, '');
assert.equal(challenge, expected);

// --- ensureWebCrypto installs when subtle missing ---
const saved = globalThis.crypto;
Object.defineProperty(globalThis, 'crypto', {
  value: undefined,
  configurable: true,
  writable: true,
});

const installed = ensureWebCrypto({
  getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
  digest: nodeSubtleDigest,
});
assert.equal(installed.installed, true);
assert.equal(installed.hasSubtleDigest, true);
assert.equal(typeof globalThis.crypto.subtle.digest, 'function');

const again = ensureWebCrypto({
  getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
  digest: nodeSubtleDigest,
});
assert.equal(again.installed, false);

// Round-trip through polyfilled subtle the way auth-js does
const viaSubtle = await generateS256Challenge(
  verifier,
  globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle)
);
assert.equal(viaSubtle, expected);
assert.equal(pkceChallengeMethod(verifier, viaSubtle), 's256');

// Restore
Object.defineProperty(globalThis, 'crypto', {
  value: saved,
  configurable: true,
  writable: true,
});

console.log('ok - webcrypto pkce polyfill (S256) cases passed');
// silence unused
void require;
