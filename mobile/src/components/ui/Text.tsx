import {
  Text as RNText,
  type TextProps as RNTextProps,
  type TextStyle,
} from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography } from '@/theme/tokens';

type TextVariant = keyof typeof typography;

type AppTextProps = RNTextProps & {
  variant?: TextVariant;
  color?: string;
  style?: TextStyle | TextStyle[];
};

/** Themed text using Clash Display (headings) / Satoshi (body). */
export function Text({
  variant = 'body',
  color,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.textPrimary;

  return (
    <RNText
      style={[typography[variant], { color: resolvedColor }, style]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
