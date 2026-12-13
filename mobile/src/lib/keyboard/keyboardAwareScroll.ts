/**
 * Pure geometry and scroll-offset helpers so every single-line and multiline
 * TextInput across screens and modals stays clearly visible above the software
 * keyboard on both Android (including edge-to-edge & <Modal>) and iOS.
 */

export const IOS_KEYBOARD_COMFORT_GAP = 16;
export const ANDROID_KEYBOARD_COMFORT_GAP = 56;
export const IOS_MODAL_BACKDROP_BUFFER = 0;
export const ANDROID_MODAL_BACKDROP_BUFFER = 20;
export const DEFAULT_INPUT_TOP_CLEARANCE = 28;
export const DEFAULT_INPUT_BOTTOM_CLEARANCE = 76;
export const DEFAULT_CARET_BOTTOM_CLEARANCE = 36;
export const DEFAULT_CARET_LINE_HEIGHT = 22;
export const MODAL_KEYBOARD_SCROLL_RUNWAY = 72;
export const SCREEN_KEYBOARD_EXTRA_PADDING = 64;

function finiteNonNegative(value: number, fallback: number = 0): number {
  return Number.isFinite(value) ? Math.max(0, value) : fallback;
}

/**
 * Computes how many px of a container extend below the software keyboard's top
 * edge. Handles both unresized windows (iOS, Android <Modal>, Android
 * edge-to-edge) and already-resized windows (legacy Android adjustResize)
 * without double-counting.
 */
export function computeContainerKeyboardOverlap(params: {
  containerTopY: number;
  containerHeight: number;
  keyboardHeight: number;
  keyboardScreenY: number | null;
}): number {
  const kbHeight = finiteNonNegative(params.keyboardHeight);
  if (kbHeight <= 0) return 0;

  const hasValidContainer =
    Number.isFinite(params.containerTopY) &&
    Number.isFinite(params.containerHeight) &&
    params.containerHeight > 0;

  if (
    hasValidContainer &&
    params.keyboardScreenY != null &&
    Number.isFinite(params.keyboardScreenY) &&
    params.keyboardScreenY > 0
  ) {
    const containerBottomY = params.containerTopY + params.containerHeight;
    return Math.max(0, Math.min(kbHeight, containerBottomY - params.keyboardScreenY));
  }

  return kbHeight;
}

/**
 * Computes the effective unobstructed Y coordinate (in window space) above the
 * keyboard, subtracting platform-specific IME chrome comfort clearance.
 */
export function computeEffectiveKeyboardTopY(params: {
  windowHeight: number;
  keyboardHeight: number;
  keyboardScreenY: number | null;
  platformOS: string;
}): number | null {
  const kbHeight = finiteNonNegative(params.keyboardHeight);
  if (kbHeight <= 0) return null;

  const winH = finiteNonNegative(params.windowHeight);
  const rawTopY =
    params.keyboardScreenY != null &&
    Number.isFinite(params.keyboardScreenY) &&
    params.keyboardScreenY > 0
      ? params.keyboardScreenY
      : Math.max(0, winH - kbHeight);

  const comfortGap =
    params.platformOS === 'android'
      ? ANDROID_KEYBOARD_COMFORT_GAP
      : IOS_KEYBOARD_COMFORT_GAP;

  return Math.max(0, rawTopY - comfortGap);
}

export type ModalSheetKeyboardLayout = {
  backdropBottomPadding: number;
  maxSheetHeight: number;
  sheetBottomPadding: number;
};

/**
 * Computes explicit pixel layout constraints for a bottom-sheet <Modal> so:
 * 1) On Android & iOS, the sheet lifts cleanly above the software keyboard.
 * 2) Explicit pixel maxHeight prevents Yoga's percentage maxHeight from
 *    overflowing above the top safe area when backdrop paddingBottom grows.
 */
export function computeModalSheetKeyboardLayout(params: {
  windowHeight: number;
  containerTopY: number;
  containerHeight: number;
  keyboardHeight: number;
  keyboardScreenY: number | null;
  safeAreaTop: number;
  safeAreaBottom: number;
  platformOS: string;
  maxHeightRatio?: number;
  minSheetHeight?: number;
  restingBottomPadding?: number;
  activeBottomPadding?: number;
}): ModalSheetKeyboardLayout {
  const winH = finiteNonNegative(params.windowHeight, 800);
  const effectiveContainerH =
    Number.isFinite(params.containerHeight) && params.containerHeight > 0
      ? params.containerHeight
      : winH;
  const safeTop = finiteNonNegative(params.safeAreaTop);
  const safeBottom = finiteNonNegative(params.safeAreaBottom);
  const ratio =
    params.maxHeightRatio != null &&
    Number.isFinite(params.maxHeightRatio) &&
    params.maxHeightRatio > 0 &&
    params.maxHeightRatio <= 1
      ? params.maxHeightRatio
      : 0.9;
  const minSheetH = finiteNonNegative(params.minSheetHeight ?? 200, 200);
  const restingBottom = finiteNonNegative(params.restingBottomPadding ?? 28, 28);
  const activeBottom = finiteNonNegative(params.activeBottomPadding ?? 12, 12);

  const kbHeight = finiteNonNegative(params.keyboardHeight);
  if (kbHeight <= 0) {
    const topClearance = Math.max(safeTop + 12, 24);
    const maxSheetHeight = Math.max(
      minSheetH,
      Math.min(Math.round(effectiveContainerH * ratio), effectiveContainerH - topClearance)
    );
    return {
      backdropBottomPadding: 0,
      maxSheetHeight,
      sheetBottomPadding: Math.max(safeBottom, restingBottom),
    };
  }

  const overlap = computeContainerKeyboardOverlap({
    containerTopY: params.containerTopY,
    containerHeight: effectiveContainerH,
    keyboardHeight: kbHeight,
    keyboardScreenY: params.keyboardScreenY,
  });

  const platformBuffer =
    params.platformOS === 'android'
      ? ANDROID_MODAL_BACKDROP_BUFFER
      : params.platformOS === 'ios'
        ? IOS_MODAL_BACKDROP_BUFFER
        : 0;
  const backdropBottomPadding = overlap + platformBuffer;

  const topGuard = Math.max(safeTop + 12, 24);
  const availableAboveKeyboard =
    effectiveContainerH - backdropBottomPadding - topGuard;

  return {
    backdropBottomPadding,
    maxSheetHeight: Math.max(minSheetH, Math.floor(availableAboveKeyboard)),
    sheetBottomPadding: activeBottom,
  };
}

/**
 * Estimates the vertical offset (px from top of TextInput) of the active caret
 * line inside a multiline TextInput so typing at the end or editing in the
 * middle of a tall note keeps the active line visible above the keyboard.
 */
export function estimateMultilineCaretOffsetY(params: {
  text: string;
  selectionEnd: number | null | undefined;
  inputHeight: number;
  lineHeight?: number;
  topPadding?: number;
  bottomPadding?: number;
  approxCharsPerLine?: number;
}): number {
  const height = finiteNonNegative(params.inputHeight);
  const lineH = finiteNonNegative(params.lineHeight ?? DEFAULT_CARET_LINE_HEIGHT, 22);
  const topPad = finiteNonNegative(params.topPadding ?? 10, 10);
  const bottomPad = finiteNonNegative(params.bottomPadding ?? 10, 10);
  const charsPerLine = Math.max(12, Math.floor(params.approxCharsPerLine ?? 38));

  const value = params.text ?? '';
  if (!value || height <= topPad + bottomPad + lineH) {
    return topPad;
  }

  const maxCaretOffset = Math.max(topPad, height - bottomPad - lineH);
  const sel =
    params.selectionEnd == null || !Number.isFinite(params.selectionEnd)
      ? value.length
      : Math.max(0, Math.min(value.length, Math.floor(params.selectionEnd)));

  if (sel >= value.length) {
    return maxCaretOffset;
  }
  if (sel <= 0) {
    return topPad;
  }

  const countVisualLines = (segment: string): number => {
    const paragraphs = segment.split('\n');
    let total = 0;
    for (const p of paragraphs) {
      total += Math.max(1, Math.ceil(p.length / charsPerLine));
    }
    return Math.max(1, total);
  };

  const totalLines = countVisualLines(value);
  if (totalLines <= 1) {
    return topPad;
  }

  const linesBefore = countVisualLines(value.slice(0, sel));
  const ratio = Math.max(0, Math.min(1, (linesBefore - 1) / (totalLines - 1)));
  return topPad + ratio * (maxCaretOffset - topPad);
}

export type InputScrollGeometry = {
  currentScrollY: number;
  scrollViewportTopY: number;
  scrollViewportHeight: number;
  effectiveKeyboardTopY: number | null;
  inputTopY: number;
  inputHeight: number;
  caretOffsetY?: number | null;
  caretLineHeight?: number;
  topClearance?: number;
  bottomClearance?: number;
};

/**
 * Computes the next ScrollView `y` offset required to keep the focused input
 * (or active caret line inside a tall multiline input) clearly visible inside
 * the unobstructed viewport above the keyboard. Returns `null` when no scroll
 * adjustment is needed.
 */
export function computeTargetScrollYForInput(
  geom: InputScrollGeometry
): number | null {
  if (
    !Number.isFinite(geom.scrollViewportTopY) ||
    !Number.isFinite(geom.scrollViewportHeight) ||
    geom.scrollViewportHeight <= 0 ||
    !Number.isFinite(geom.inputTopY) ||
    !Number.isFinite(geom.inputHeight) ||
    geom.inputHeight <= 0
  ) {
    return null;
  }

  const currentY = finiteNonNegative(geom.currentScrollY);
  const visibleTopY = geom.scrollViewportTopY;
  const rawBottomY = geom.scrollViewportTopY + geom.scrollViewportHeight;
  const visibleBottomY =
    geom.effectiveKeyboardTopY != null && Number.isFinite(geom.effectiveKeyboardTopY)
      ? Math.min(rawBottomY, geom.effectiveKeyboardTopY)
      : rawBottomY;

  const visibleHeight = visibleBottomY - visibleTopY;
  if (visibleHeight <= 40) {
    return null;
  }

  const topClearance = finiteNonNegative(
    geom.topClearance ?? DEFAULT_INPUT_TOP_CLEARANCE,
    DEFAULT_INPUT_TOP_CLEARANCE
  );
  const bottomClearance = finiteNonNegative(
    geom.bottomClearance ?? DEFAULT_INPUT_BOTTOM_CLEARANCE,
    DEFAULT_INPUT_BOTTOM_CLEARANCE
  );
  const lineHeight = finiteNonNegative(
    geom.caretLineHeight ?? DEFAULT_CARET_LINE_HEIGHT,
    DEFAULT_CARET_LINE_HEIGHT
  );

  const inputTopY = geom.inputTopY;
  const inputBottomY = geom.inputTopY + geom.inputHeight;
  const fullBoxHeight = geom.inputHeight + topClearance + bottomClearance;

  let delta = 0;

  if (fullBoxHeight <= visibleHeight) {
    if (inputBottomY + bottomClearance > visibleBottomY) {
      delta = inputBottomY + bottomClearance - visibleBottomY;
    } else if (inputTopY - topClearance < visibleTopY) {
      delta = inputTopY - topClearance - visibleTopY;
    }
  } else {
    // Tall multiline input exceeds unobstructed viewport height: keep the
    // active caret band in view instead of pinning the top of the box and
    // hiding the bottom lines behind the keyboard.
    const defaultCaretOffset = Math.max(0, geom.inputHeight - lineHeight - 10);
    const clampedCaretOffset = Math.max(
      0,
      Math.min(
        Math.max(0, geom.inputHeight - lineHeight),
        geom.caretOffsetY != null && Number.isFinite(geom.caretOffsetY)
          ? geom.caretOffsetY
          : defaultCaretOffset
      )
    );

    const caretTopY = inputTopY + clampedCaretOffset;
    const caretBottomY = caretTopY + lineHeight;
    const caretTopMargin = Math.min(20, topClearance);
    const caretBottomClearance = Math.min(
      bottomClearance,
      DEFAULT_CARET_BOTTOM_CLEARANCE
    );

    if (caretBottomY + caretBottomClearance > visibleBottomY) {
      delta = caretBottomY + caretBottomClearance - visibleBottomY;
    } else if (caretTopY - caretTopMargin < visibleTopY) {
      delta = caretTopY - caretTopMargin - visibleTopY;
    }
  }

  if (Math.abs(delta) < 2) {
    return null;
  }

  const nextScrollY = Math.max(0, currentY + delta);
  if (Math.abs(nextScrollY - currentY) < 2) {
    return null;
  }

  return Math.round(nextScrollY);
}
