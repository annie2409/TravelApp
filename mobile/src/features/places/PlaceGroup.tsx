import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { placeGroups, type Group } from '@/lib/placeGroups';

const icons: Record<Group, string> = {
  Attraction: 'M3 20h18M5 17V9m5 8V9m4 8V9m5 8V9M2 7l10-5 10 5H2Z',
  Food: 'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 6-4 10h4m0-10v18',
  Hotel: 'M3 19V5m18 14v-7a3 3 0 0 0-3-3h-6v6M3 15h18M9 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  Shopping: 'M5 7h14l2 14H3L5 7Zm4 2V6a3 3 0 1 1 6 0v3',
  Other: 'M6 3h12v18l-6-4-6 4V3Z',
};

export function PlaceGroup({ group, count }: { group: Group; count: number }) {
  const { colors, spacing, radii } = useTheme();
  const tone = colors.category[group];
  return (
    <View accessible accessibilityRole="header"
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm }}>
      <View style={{ backgroundColor: tone.softBg, borderRadius: radii.md, padding: spacing.sm }}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={icons[group]} fill="none" stroke={tone.softFg} strokeWidth={1.8}
            strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <Text variant="subheading" style={{ flexShrink: 1 }}>{placeGroups[group]}</Text>
      <Text variant="caption" color={colors.textSecondary}>{count}</Text>
    </View>
  );
}
