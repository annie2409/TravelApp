import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type ComponentRef,
} from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  KeyboardAwareScrollContext,
  ModalKeyboardSheetContext,
  type FocusedInputMeta,
  type KeyboardAwareScrollController,
  type MeasurableNode,
} from '@/components/keyboard/KeyboardAwareScrollContext';
import { useKeyboardMetrics } from '@/hooks/useKeyboardMetrics';
import {
  MODAL_KEYBOARD_SCROLL_RUNWAY,
  SCREEN_KEYBOARD_EXTRA_PADDING,
  computeEffectiveKeyboardTopY,
  computeTargetScrollYForInput,
  estimateMultilineCaretOffsetY,
} from '@/lib/keyboard/keyboardAwareScroll';
import { keyboardBottomPadding } from '@/lib/keyboard/keyboardBottomInset';

export type KeyboardAwareScrollViewProps = ScrollViewProps & {
  /** Extra scroll runway (px) added below content while keyboard is open. */
  extraKeyboardScrollPadding?: number;
};

function getCurrentlyFocusedMeasurable(): MeasurableNode | null {
  const focused = TextInput.State?.currentlyFocusedInput?.();
  if (focused && typeof focused.measureInWindow === 'function') {
    return focused;
  }
  return null;
}

/**
 * Drop-in replacement for React Native `ScrollView` that:
 * 1) Pads bottom scroll content for the live software keyboard on full screens
 *    (or adds comfortable scroll runway inside `KeyboardAwareModalSheet`).
 * 2) Defaults `keyboardShouldPersistTaps="handled"` so submit CTAs and
 *    autocomplete items work on the first tap while typing.
 * 3) Measures the focused `TextInput` (and active caret line on growing
 *    multiline inputs) against the unobstructed viewport above the keyboard and
 *    smoothly scrolls it into view on focus, keyboard open/resize, multiline
 *    line wraps, and cursor movement.
 */
export type ScrollViewRef = ComponentRef<typeof ScrollView>;

export const KeyboardAwareScrollView = forwardRef<
  ScrollViewRef,
  KeyboardAwareScrollViewProps
>(function KeyboardAwareScrollView(
  {
    children,
    style,
    contentContainerStyle,
    keyboardShouldPersistTaps = 'handled',
    automaticallyAdjustKeyboardInsets = false,
    extraKeyboardScrollPadding,
    onScroll,
    onLayout,
    onContentSizeChange,
    onFocusCapture,
    onBlurCapture,
    scrollEventThrottle = 16,
    ...rest
  },
  forwardedRef
) {
  const insideModalSheet = useContext(ModalKeyboardSheetContext);
  const { height: windowHeight } = useWindowDimensions();
  const { bottom: safeAreaBottom } = useSafeAreaInsets();
  const { keyboardHeight, keyboardScreenY, isKeyboardVisible } =
    useKeyboardMetrics();

  const scrollRef = useRef<ScrollViewRef>(null);
  useImperativeHandle(forwardedRef, () => scrollRef.current as ScrollViewRef);

  const scrollOffsetYRef = useRef(0);
  const lastTargetScrollRef = useRef<{ y: number; at: number } | null>(null);
  const viewportHeightRef = useRef(0);
  const hasFocusedDescendantRef = useRef(false);
  const focusedNodeRef = useRef<MeasurableNode | null>(null);
  const focusedMetaRef = useRef<FocusedInputMeta | null>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  const effectiveKeyboardTopY = useMemo(
    () =>
      computeEffectiveKeyboardTopY({
        windowHeight,
        keyboardHeight,
        keyboardScreenY,
        platformOS: Platform.OS,
      }),
    [windowHeight, keyboardHeight, keyboardScreenY]
  );

  const effectiveKeyboardTopYRef = useRef<number | null>(effectiveKeyboardTopY);
  effectiveKeyboardTopYRef.current = effectiveKeyboardTopY;

  const ensureFocusedInputVisible = useCallback((animated: boolean = true) => {
    if (!hasFocusedDescendantRef.current) return;

    const activeGlobalInput = getCurrentlyFocusedMeasurable();
    const targetNode = focusedNodeRef.current ?? activeGlobalInput;
    if (!targetNode) return;

    // Guard against scrolling a background screen when a modal took focus.
    if (
      focusedNodeRef.current &&
      activeGlobalInput &&
      focusedNodeRef.current !== activeGlobalInput
    ) {
      return;
    }

    const scrollInstance = scrollRef.current;
    const nativeScroll =
      scrollInstance?.getNativeScrollRef?.() ??
      (scrollInstance as unknown as MeasurableNode | null);

    if (!nativeScroll || typeof nativeScroll.measureInWindow !== 'function') {
      return;
    }

    nativeScroll.measureInWindow((_sx, scrollTopY, _sw, measuredScrollH) => {
      const scrollViewportHeight =
        measuredScrollH > 0 ? measuredScrollH : viewportHeightRef.current;
      if (scrollViewportHeight <= 0) return;

      targetNode.measureInWindow((_ix, inputTopY, _iw, inputHeight) => {
        if (inputHeight <= 0) return;

        const meta = focusedMetaRef.current;
        const caretOffsetY = meta?.multiline
          ? estimateMultilineCaretOffsetY({
              text: meta.text,
              selectionEnd: meta.selectionEnd,
              inputHeight,
            })
          : null;

        const nextScrollY = computeTargetScrollYForInput({
          currentScrollY: scrollOffsetYRef.current,
          scrollViewportTopY: scrollTopY,
          scrollViewportHeight,
          effectiveKeyboardTopY: effectiveKeyboardTopYRef.current,
          inputTopY,
          inputHeight,
          caretOffsetY,
        });

        if (nextScrollY != null) {
          const now = Date.now();
          const prev = lastTargetScrollRef.current;
          if (
            prev &&
            now - prev.at < 220 &&
            Math.abs(prev.y - nextScrollY) < 4
          ) {
            return;
          }
          lastTargetScrollRef.current = { y: nextScrollY, at: now };
          scrollRef.current?.scrollTo({ y: nextScrollY, animated });
        }
      });
    });
  }, []);

  const scheduleScrollCheck = useCallback(
    (withSettlePass: boolean = false) => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        ensureFocusedInputVisible(true);
      });

      if (withSettlePass) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          ensureFocusedInputVisible(true);
        }, 160);
      }
    },
    [ensureFocusedInputVisible]
  );

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      clearTimeout(settleTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (isKeyboardVisible && hasFocusedDescendantRef.current) {
      scheduleScrollCheck(true);
    }
  }, [isKeyboardVisible, keyboardHeight, keyboardScreenY, scheduleScrollCheck]);

  const controller = useMemo<KeyboardAwareScrollController>(
    () => ({
      notifyInputFocused: (node, meta) => {
        hasFocusedDescendantRef.current = true;
        focusedNodeRef.current = node ?? getCurrentlyFocusedMeasurable();
        focusedMetaRef.current = meta;
        scheduleScrollCheck(true);
      },
      notifyInputUpdated: (node, meta) => {
        if (!hasFocusedDescendantRef.current) return;
        if (node && focusedNodeRef.current && node !== focusedNodeRef.current) {
          return;
        }
        if (node) focusedNodeRef.current = node;
        focusedMetaRef.current = meta;
        scheduleScrollCheck(false);
      },
      notifyInputBlurred: (node) => {
        if (node && focusedNodeRef.current === node) {
          focusedNodeRef.current = null;
          focusedMetaRef.current = null;
        }
      },
    }),
    [scheduleScrollCheck]
  );

  const flattenedContent = StyleSheet.flatten(contentContainerStyle) ?? {};
  const basePaddingBottom =
    typeof flattenedContent.paddingBottom === 'number'
      ? flattenedContent.paddingBottom
      : typeof flattenedContent.paddingVertical === 'number'
        ? flattenedContent.paddingVertical
        : typeof flattenedContent.padding === 'number'
          ? flattenedContent.padding
          : 0;

  const dynamicKeyboardPadding = useMemo(() => {
    if (!isKeyboardVisible || keyboardHeight <= 0) return 0;
    if (insideModalSheet) {
      return extraKeyboardScrollPadding ?? MODAL_KEYBOARD_SCROLL_RUNWAY;
    }
    return (
      keyboardBottomPadding(keyboardHeight, safeAreaBottom) +
      (extraKeyboardScrollPadding ?? SCREEN_KEYBOARD_EXTRA_PADDING)
    );
  }, [
    isKeyboardVisible,
    keyboardHeight,
    insideModalSheet,
    safeAreaBottom,
    extraKeyboardScrollPadding,
  ]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    const prevHeight = viewportHeightRef.current;
    viewportHeightRef.current = nextHeight;
    if (
      hasFocusedDescendantRef.current &&
      Math.abs(nextHeight - prevHeight) > 1
    ) {
      scheduleScrollCheck(false);
    }
    onLayout?.(event);
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetYRef.current = event.nativeEvent.contentOffset.y;
    onScroll?.(event);
  };

  const handleContentSizeChange = (width: number, height: number) => {
    if (hasFocusedDescendantRef.current) {
      scheduleScrollCheck(false);
    }
    onContentSizeChange?.(width, height);
  };

  return (
    <KeyboardAwareScrollContext.Provider value={controller}>
      <ScrollView
        ref={scrollRef}
        style={[insideModalSheet && styles.modalScroll, style]}
        contentContainerStyle={[
          contentContainerStyle,
          dynamicKeyboardPadding > 0
            ? { paddingBottom: basePaddingBottom + dynamicKeyboardPadding }
            : null,
        ]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        automaticallyAdjustKeyboardInsets={automaticallyAdjustKeyboardInsets}
        scrollEventThrottle={scrollEventThrottle}
        onLayout={handleLayout}
        onScroll={handleScroll}
        onContentSizeChange={handleContentSizeChange}
        onFocusCapture={(event) => {
          hasFocusedDescendantRef.current = true;
          if (!focusedNodeRef.current) {
            focusedNodeRef.current = getCurrentlyFocusedMeasurable();
          }
          scheduleScrollCheck(true);
          onFocusCapture?.(event);
        }}
        onBlurCapture={(event) => {
          requestAnimationFrame(() => {
            const active = getCurrentlyFocusedMeasurable();
            if (!active) {
              hasFocusedDescendantRef.current = false;
              focusedNodeRef.current = null;
              focusedMetaRef.current = null;
            }
          });
          onBlurCapture?.(event);
        }}
        {...rest}
      >
        {children}
      </ScrollView>
    </KeyboardAwareScrollContext.Provider>
  );
});

const styles = StyleSheet.create({
  modalScroll: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
