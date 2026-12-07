/**
 * Executable checks for mobile profile edit normalization.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const helperPath = new URL('../src/features/auth/profileForm.ts', import.meta.url);
const { normalizeProfileForm } = await import(pathToFileURL(helperPath.pathname).href);

assert.deepEqual(
  normalizeProfileForm({
    name: '  Ada Lovelace  ',
    email: ' ADA@EXAMPLE.COM ',
    avatar: ' https://example.com/avatar.png ',
  }),
  {
    data: {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      avatar: 'https://example.com/avatar.png',
    },
  }
);

assert.deepEqual(
  normalizeProfileForm({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    avatar: '   ',
  }),
  {
    data: {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      avatar: null,
    },
  }
);

assert.equal(
  normalizeProfileForm({ name: '', email: 'ada@example.com', avatar: '' }).error,
  'Name is required'
);
assert.equal(
  normalizeProfileForm({ name: 'Ada', email: 'not-an-email', avatar: '' }).error,
  'Enter a valid email'
);

console.log('ok - profile form normalization');
