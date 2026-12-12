import {
  Text as RNText,
  StyleSheet,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';

import { theme, typography } from '@/theme/tokens';

type TextVariant = keyof typeof typography;

type AppTextProps = RNTextProps & {
  variant?: TextVariant;
  color?: string;
  style?: TextStyle | TextStyle[];
};

/** Themed text using Clash Display (headings) / Satoshi (body). */
export function Text({
  variant = 'body',
  color = theme.colors.textPrimary,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <RNText
      style={[typography[variant], { color }, style]}
      {...rest}
    >
      {children}
    </RNText>
  );
}

export const textStyles = StyleSheet.create({
  muted: { color: theme.colors.textMuted },
  secondary: { color: theme.colors.textSecondary },
  accent: { color: theme.colors.accentText },
});
