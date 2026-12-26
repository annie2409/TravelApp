/**
 * Unit & contract tests for cross-platform keyboard-aware modal sheet layout,
 * overlap detection, multiline caret tracking, and ScrollView target offset
 * calculation across every mobile typing surface.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mobileRoot = path.resolve(__dirname, '..');

const modPath = path.join(
  mobileRoot,
  'src/lib/keyboard/keyboardAwareScroll.ts'
);
const {
  ANDROID_KEYBOARD_COMFORT_GAP,
  ANDROID_MODAL_BACKDROP_BUFFER,
  DEFAULT_INPUT_BOTTOM_CLEARANCE,
  DEFAULT_INPUT_TOP_CLEARANCE,
  IOS_KEYBOARD_COMFORT_GAP,
  IOS_MODAL_BACKDROP_BUFFER,
  computeContainerKeyboardOverlap,
  computeEffectiveKeyboardTopY,
  computeModalSheetKeyboardLayout,
  computeTargetScrollYForInput,
  estimateMultilineCaretOffsetY,
} = await import(pathToFileURL(modPath).href);

// 1. Container overlap across iOS, Android edge-to-edge/<Modal>, and shrunk Android windows
assert.equal(
  computeContainerKeyboardOverlap({
    containerTopY: 0,
    containerHeight: 852,
    keyboardHeight: 0,
    keyboardScreenY: null,
  }),
  0
);

// iOS full-screen modal backdrop (852pt tall, 336pt keyboard starting at y=516)
assert.equal(
  computeContainerKeyboardOverlap({
    containerTopY: 0,
    containerHeight: 852,
    keyboardHeight: 336,
    keyboardScreenY: 516,
  }),
  336
);

// Android Pixel 6 <Modal> where Dialog window stays full-height (892dp, keyboard 332dp at y=560)
assert.equal(
  computeContainerKeyboardOverlap({
    containerTopY: 0,
    containerHeight: 892,
    keyboardHeight: 332,
    keyboardScreenY: 560,
  }),
  332
);

// Android Activity where adjustResize already shrunk container to y=560 -> 0 overlap (no double shrink)
assert.equal(
  computeContainerKeyboardOverlap({
    containerTopY: 0,
    containerHeight: 560,
    keyboardHeight: 332,
    keyboardScreenY: 560,
  }),
  0
);

// ScrollView starting below a 120px header in an unshrunk 892px window
assert.equal(
  computeContainerKeyboardOverlap({
    containerTopY: 120,
    containerHeight: 772,
    keyboardHeight: 332,
    keyboardScreenY: 560,
  }),
  332
);

// 2. Effective keyboard top Y includes platform IME comfort clearance
assert.equal(
  computeEffectiveKeyboardTopY({
    windowHeight: 852,
    keyboardHeight: 0,
    keyboardScreenY: null,
    platformOS: 'ios',
  }),
  null
);
assert.equal(
  computeEffectiveKeyboardTopY({
    windowHeight: 852,
    keyboardHeight: 336,
    keyboardScreenY: 516,
    platformOS: 'ios',
  }),
  516 - IOS_KEYBOARD_COMFORT_GAP
);
assert.equal(
  computeEffectiveKeyboardTopY({
    windowHeight: 892,
    keyboardHeight: 332,
    keyboardScreenY: 560,
    platformOS: 'android',
  }),
  560 - ANDROID_KEYBOARD_COMFORT_GAP
);

// 3. Modal sheet layout clamps explicit pixel maxSheetHeight above keyboard & below top safe area
const restingIosModal = computeModalSheetKeyboardLayout({
  windowHeight: 852,
  containerTopY: 0,
  containerHeight: 852,
  keyboardHeight: 0,
  keyboardScreenY: null,
  safeAreaTop: 59,
  safeAreaBottom: 34,
  platformOS: 'ios',
  maxHeightRatio: 0.9,
});
assert.equal(restingIosModal.backdropBottomPadding, 0);
assert.equal(restingIosModal.sheetBottomPadding, 34);
assert.equal(restingIosModal.maxSheetHeight, Math.round(852 * 0.9));

const activeIosModal = computeModalSheetKeyboardLayout({
  windowHeight: 852,
  containerTopY: 0,
  containerHeight: 852,
  keyboardHeight: 336,
  keyboardScreenY: 516,
  safeAreaTop: 59,
  safeAreaBottom: 34,
  platformOS: 'ios',
  maxHeightRatio: 0.9,
});
assert.equal(
  activeIosModal.backdropBottomPadding,
  336 + IOS_MODAL_BACKDROP_BUFFER
);
assert.equal(
  activeIosModal.maxSheetHeight,
  852 - (336 + IOS_MODAL_BACKDROP_BUFFER) - (59 + 12)
);
assert.ok(
  activeIosModal.maxSheetHeight + activeIosModal.backdropBottomPadding + 59 <= 852,
  'Active iOS modal sheet must never overflow above safeAreaTop'
);

const activeAndroidModal = computeModalSheetKeyboardLayout({
  windowHeight: 892,
  containerTopY: 0,
  containerHeight: 892,
  keyboardHeight: 332,
  keyboardScreenY: 560,
  safeAreaTop: 36,
  safeAreaBottom: 24,
  platformOS: 'android',
  maxHeightRatio: 0.9,
});
assert.equal(
  activeAndroidModal.backdropBottomPadding,
  332 + ANDROID_MODAL_BACKDROP_BUFFER
);
assert.equal(
  activeAndroidModal.maxSheetHeight,
  892 - (332 + ANDROID_MODAL_BACKDROP_BUFFER) - (36 + 12)
);

// 4. Add Activity "Notes" field obscured behind keyboard -> scrolls cleanly into view
const scrollForObscuredNotes = computeTargetScrollYForInput({
  currentScrollY: 0,
  scrollViewportTopY: 160,
  scrollViewportHeight: 340, // visible bottom = 500
  effectiveKeyboardTopY: 504,
  inputTopY: 590, // Notes sits below the fold at y=590..662
  inputHeight: 72,
});
assert.equal(
  scrollForObscuredNotes,
  590 + 72 + DEFAULT_INPUT_BOTTOM_CLEARANCE - 500
);

// Already visible top input ("Activity Name") does not trigger unnecessary scroll
assert.equal(
  computeTargetScrollYForInput({
    currentScrollY: 0,
    scrollViewportTopY: 160,
    scrollViewportHeight: 340,
    effectiveKeyboardTopY: 504,
    inputTopY: 195,
    inputHeight: 44,
  }),
  null
);

// Input partially scrolled above top edge scrolls back down so its label + text are visible
assert.equal(
  computeTargetScrollYForInput({
    currentScrollY: 220,
    scrollViewportTopY: 160,
    scrollViewportHeight: 340,
    effectiveKeyboardTopY: 504,
    inputTopY: 150,
    inputHeight: 44,
  }),
  220 + (150 - DEFAULT_INPUT_TOP_CLEARANCE - 160)
);

// 5. Multiline growth: as user types more lines in Notes, ScrollView keeps scrolling down
const afterThreeNewLines = computeTargetScrollYForInput({
  currentScrollY: 198,
  scrollViewportTopY: 160,
  scrollViewportHeight: 340, // visible bottom = 500
  effectiveKeyboardTopY: 504,
  inputTopY: 392,
  inputHeight: 138, // grew from 72 -> 138 (+66px = 3 lines), bottom now 530 > 500
  caretOffsetY: estimateMultilineCaretOffsetY({
    text: 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5',
    selectionEnd: 34,
    inputHeight: 138,
  }),
});
assert.equal(
  afterThreeNewLines,
  198 + (392 + 138 + DEFAULT_INPUT_BOTTOM_CLEARANCE - 500)
);

// 6. Very tall multiline Notes (taller than visible viewport above keyboard):
//    typing at end keeps bottom line visible; moving cursor to top scrolls back up.
const longNote = Array.from(
  { length: 16 },
  (_, i) => `Stop detail line ${i + 1} with reservations`
).join('\n');
const tallInputHeight = 380; // taller than 300px visible viewport

const endCaretOffset = estimateMultilineCaretOffsetY({
  text: longNote,
  selectionEnd: longNote.length,
  inputHeight: tallInputHeight,
});
assert.ok(endCaretOffset > 300, 'Caret at end of tall note resolves near bottom');

const scrollToBottomCaret = computeTargetScrollYForInput({
  currentScrollY: 200,
  scrollViewportTopY: 180,
  scrollViewportHeight: 300, // visible bottom = 480
  effectiveKeyboardTopY: 480,
  inputTopY: 210, // bottom is 590 (110px behind keyboard!)
  inputHeight: tallInputHeight,
  caretOffsetY: endCaretOffset,
});
assert.ok(
  scrollToBottomCaret !== null && scrollToBottomCaret > 300,
  'Tall multiline note scrolls down so bottom active line clears keyboard'
);

const startCaretOffset = estimateMultilineCaretOffsetY({
  text: longNote,
  selectionEnd: 0,
  inputHeight: tallInputHeight,
});
assert.equal(startCaretOffset, 10);

const scrollToTopCaret = computeTargetScrollYForInput({
  currentScrollY: 360,
  scrollViewportTopY: 180,
  scrollViewportHeight: 300,
  effectiveKeyboardTopY: 480,
  inputTopY: 50, // top of note scrolled 130px above viewport top
  inputHeight: tallInputHeight,
  caretOffsetY: startCaretOffset,
});
assert.ok(
  scrollToTopCaret !== null && scrollToTopCaret < 360,
  'Moving cursor to line 1 of tall note scrolls back up into view'
);

// 7. Contract check: shared components exist and every typing surface uses keyboard-aware primitives
for (const rel of [
  'src/components/keyboard/KeyboardAwareScrollView.tsx',
  'src/components/keyboard/KeyboardAwareModalSheet.tsx',
  'src/components/keyboard/KeyboardAwareTextInput.tsx',
  'src/hooks/useKeyboardMetrics.ts',
]) {
  assert.ok(
    fs.existsSync(path.join(mobileRoot, rel)),
    `Expected ${rel} to exist`
  );
}

const modalSheetSurfaces = [
  'src/features/itinerary/ItemFormModal.tsx',
  'src/features/trips/CreateTripModal.tsx',
  'src/features/trips/JoinTripModal.tsx',
  'src/features/voting/VotingPanel.tsx',
];
for (const rel of modalSheetSurfaces) {
  const src = fs.readFileSync(path.join(mobileRoot, rel), 'utf8');
  assert.ok(
    src.includes('KeyboardAwareModalSheet') &&
      src.includes('KeyboardAwareScrollView'),
    `${rel} must use KeyboardAwareModalSheet + KeyboardAwareScrollView`
  );
  assert.ok(
    !src.includes("Platform.OS === 'ios' ? 'padding' : undefined"),
    `${rel} must not use Android-noop KeyboardAvoidingView`
  );
}

const scrollSurfaces = [
  'src/components/Screen.tsx',
  'src/features/auth/ProfileScreen.tsx',
  'src/features/trips/SharedTripScreen.tsx',
  'src/features/itinerary/ItineraryPanel.tsx',
  'src/features/places/AddPlaceModal.tsx',
  'src/features/places/PlaceDetailScreen.tsx',
];
for (const rel of scrollSurfaces) {
  const src = fs.readFileSync(path.join(mobileRoot, rel), 'utf8');
  assert.ok(
    src.includes('KeyboardAwareScrollView'),
    `${rel} must use KeyboardAwareScrollView`
  );
}

const addPlace = fs.readFileSync(path.join(mobileRoot, 'src/features/places/AddPlaceModal.tsx'), 'utf8');
const form = addPlace.slice(addPlace.indexOf('<KeyboardAwareScrollView'), addPlace.indexOf('</KeyboardAwareScrollView>'));
for (const name of ['MapsImportReview', 'YoutubeImportForm']) {
  assert.ok(form.includes('<' + name), name + ' must be inside the Add Place scroll view');
  const src = fs.readFileSync(path.join(mobileRoot, 'src/features/places', name + '.tsx'), 'utf8');
  assert.ok(src.includes('KeyboardAwareTextInput'), name + ' must use keyboard-aware inputs');
}

// Preserve PR #59/#61 flush Chat composer contract
const chatSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/chat/ChatPanel.tsx'),
  'utf8'
);
assert.ok(
  chatSrc.includes('useKeyboardBottomInset'),
  'ChatPanel must preserve flush useKeyboardBottomInset composer'
);

console.log('test-keyboard-aware-scroll: ok');
