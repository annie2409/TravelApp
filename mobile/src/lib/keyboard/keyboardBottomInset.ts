/**
 * Bottom padding so composers stay above the software keyboard.
 *
 * Android edge-to-edge + SoftInput.adjustResize often fails to resize the
 * window, so we pad from Keyboard metrics instead of relying on layout alone.
 * Safe-area bottom is already applied by SafeAreaView — subtract it so we do
 * not double-count when the keyboard is closed or partially overlapping.
 */

export function keyboardBottomPadding(
  keyboardHeight: number,
  safeAreaBottom: number
): number {
  const height = Number.isFinite(keyboardHeight) ? Math.max(0, keyboardHeight) : 0;
  const safe = Number.isFinite(safeAreaBottom) ? Math.max(0, safeAreaBottom) : 0;
  if (height <= 0) return 0;
  return Math.max(0, height - safe);
}

/** Vertical offset for KeyboardAvoidingView nested under a safe-area screen. */
export function chatKeyboardVerticalOffset(
  platformOS: string,
  topInset: number
): number {
  const top = Number.isFinite(topInset) ? Math.max(0, topInset) : 0;
  // iOS KAV measures from the screen top; chat sits under the status bar.
  // Android padding is driven by keyboardBottomPadding instead.
  if (platformOS === 'ios') return top;
  return 0;
}
