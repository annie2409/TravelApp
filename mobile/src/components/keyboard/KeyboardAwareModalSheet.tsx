import {
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Platform,
  Pressable,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ModalKeyboardSheetContext } from '@/components/keyboard/KeyboardAwareScrollContext';
import { useKeyboardMetrics } from '@/hooks/useKeyboardMetrics';
import { computeModalSheetKeyboardLayout } from '@/lib/keyboard/keyboardAwareScroll';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type KeyboardAwareModalSheetProps = {
  children: ReactNode;
  onBackdropPress: () => void;
  sheetStyle?: StyleProp<ViewStyle>;
  maxHeightRatio?: number;
};

/**
 * Bottom-sheet container for React Native `<Modal transparent>` that reliably
 * lifts the sheet above the software keyboard on BOTH Android (where native
 * Dialog windows ignore Activity adjustResize / KAV undefined) and iOS, while
 * clamping `maxHeight` in explicit pixels so tall sheets never overflow above
 * the top safe area.
 */
export function KeyboardAwareModalSheet({
  children,
  onBackdropPress,
  sheetStyle,
  maxHeightRatio = 0.9,
}: KeyboardAwareModalSheetProps) {
  const styles = useThemedStyles(createStyles);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { keyboardHeight, keyboardScreenY } = useKeyboardMetrics();

  const backdropRef = useRef<ComponentRef<typeof View>>(null);
  const [containerBounds, setContainerBounds] = useState<{
    topY: number;
    height: number;
  }>({ topY: 0, height: 0 });

  const handleBackdropLayout = (event: LayoutChangeEvent) => {
    const layoutHeight = event.nativeEvent.layout.height;
    backdropRef.current?.measureInWindow((_x, y, _w, measuredH) => {
      const resolvedH = measuredH > 0 ? measuredH : layoutHeight;
      setContainerBounds((prev) => {
        if (
          Math.abs(prev.topY - y) < 1 &&
          Math.abs(prev.height - resolvedH) < 1
        ) {
          return prev;
        }
        return { topY: y, height: resolvedH };
      });
    });
  };

  const layout = useMemo(
    () =>
      computeModalSheetKeyboardLayout({
        windowHeight,
        containerTopY: containerBounds.topY,
        containerHeight: containerBounds.height || windowHeight,
        keyboardHeight,
        keyboardScreenY,
        safeAreaTop: insets.top,
        safeAreaBottom: insets.bottom,
        platformOS: Platform.OS,
        maxHeightRatio,
      }),
    [
      windowHeight,
      containerBounds.topY,
      containerBounds.height,
      keyboardHeight,
      keyboardScreenY,
      insets.top,
      insets.bottom,
      maxHeightRatio,
    ]
  );

  return (
    <ModalKeyboardSheetContext.Provider value={true}>
      <View
        ref={backdropRef}
        onLayout={handleBackdropLayout}
        style={[
          styles.backdrop,
          layout.backdropBottomPadding > 0
            ? { paddingBottom: layout.backdropBottomPadding }
            : null,
        ]}
      >
        <Pressable style={styles.dismiss} onPress={onBackdropPress} />
        <View
          style={[
            styles.sheet,
            sheetStyle,
            {
              maxHeight: layout.maxSheetHeight,
              paddingBottom: layout.sheetBottomPadding,
            },
          ]}
        >
          {children}
        </View>
      </View>
    </ModalKeyboardSheetContext.Provider>
  );
}

const createStyles = (theme: AppTheme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end' as const,
    backgroundColor: theme.colors.scrim,
  },
  dismiss: {
    flex: 1,
    minHeight: 24,
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing['2xl'],
  },
});
