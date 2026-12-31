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
    photo: '/9j/2Q==',
  }),
  {
    data: {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      photo: '/9j/2Q==',
    },
  }
);

assert.deepEqual(
  normalizeProfileForm({
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    photo: null,
  }),
  {
    data: {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      photo: null,
    },
  }
);

assert.equal(
  normalizeProfileForm({ name: 'Ada', email: 'ada@example.com' }).data.photo,
  undefined,
  'A name-only edit must leave the stored photo unchanged'
);

assert.equal(
  normalizeProfileForm({ name: '', email: 'ada@example.com', photo: undefined }).error,
  'Name is required'
);
assert.equal(
  normalizeProfileForm({ name: 'Ada', email: 'not-an-email', photo: undefined }).error,
  'Enter a valid email'
);

console.log('ok - profile form normalization');
