import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/keyboard';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type ScreenProps = PropsWithChildren<{
  inset?: boolean;
  scroll?: boolean;
}>;

export function Screen({ children, inset = true, scroll = false }: ScreenProps) {
  const styles = useThemedStyles(createStyles);
  const bodyStyle = [inset && styles.inset, !scroll && styles.fill];

  return (
    <SafeAreaView style={styles.safeArea}>
      {scroll ? (
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.scrollContent, bodyStyle]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </KeyboardAwareScrollView>
      ) : (
        <View style={[styles.fill, bodyStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: AppTheme) => ({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  fill: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  inset: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingVertical: theme.spacing.lg,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: theme.colors.background,
  },
});
