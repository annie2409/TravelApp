import { Image, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useAvatarSource } from '@/lib/useAvatarSource';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { name: string; avatar?: string | null; size: number };

export function Avatar({ name, avatar, size }: Props) {
  const { colors } = useTheme();
  const { src, onError } = useAvatarSource(avatar);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  const label = `Profile photo for ${name}`;
  if (src) {
    return (
      <Image source={{ uri: src }} style={shape} onError={onError}
        accessibilityLabel={label} accessibilityIgnoresInvertColors />
    );
  }

  const parts = name.trim().split(/\s+/);
  const initials = parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2);
  return (
    <View accessibilityRole="image" accessibilityLabel={label}
      style={{ ...shape, backgroundColor: colors.accentPrimary, alignItems: 'center', justifyContent: 'center' }}>
      <Text color={colors.onAccent} variant="subheading" maxFontSizeMultiplier={1.25}
        style={{ fontSize: size * 0.38, lineHeight: size * 0.5 }}>
        {initials.toUpperCase() || '?'}
      </Text>
    </View>
  );
}
