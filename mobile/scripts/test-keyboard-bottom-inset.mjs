/**
 * Unit tests for chat keyboard bottom padding helpers.
 */
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const modPath = new URL(
  '../src/lib/keyboard/keyboardBottomInset.ts',
  import.meta.url
);
const { keyboardBottomPadding, chatKeyboardVerticalOffset } = await import(
  pathToFileURL(modPath.pathname).href
);

assert.equal(keyboardBottomPadding(0, 34), 0);
assert.equal(keyboardBottomPadding(-10, 34), 0);
assert.equal(keyboardBottomPadding(300, 34), 266);
assert.equal(keyboardBottomPadding(20, 34), 0);
assert.equal(keyboardBottomPadding(34, 34), 0);
assert.equal(keyboardBottomPadding(Number.NaN, 10), 0);

assert.equal(chatKeyboardVerticalOffset('ios', 47), 47);
assert.equal(chatKeyboardVerticalOffset('ios', -1), 0);
assert.equal(chatKeyboardVerticalOffset('android', 47), 0);
assert.equal(chatKeyboardVerticalOffset('web', 10), 0);

console.log('test-keyboard-bottom-inset: ok');
