import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Text } from '@/components/ui/Text';
import { itineraryApi } from '@/lib/api/itinerary';
import { getApiErrorMessage } from '@/lib/api/result';
import { resolveTransportMode, type TransportModeName } from '@/lib/dayRoutePlanner';
import { legMinutes, scheduledGap } from '@/lib/legMinutes';
import { useTheme } from '@/theme/ThemeProvider';
import type { ItineraryItem } from '@/types/itinerary';
import { TransportIcon } from './TransportIcon';
import { TransportModeSheet } from './TransportModeSheet';

type Props = {
  from: ItineraryItem;
  to: ItineraryItem;
  defaultMode: TransportModeName;
  readOnly: boolean;
  onSaved: (mode: string | null) => void;
};

export function TravelLeg({ from, to, defaultMode, readOnly, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const { colors, spacing, radii } = useTheme();
  const mode = resolveTransportMode(from.transportMode, defaultMode);
  const gap = scheduledGap(from, to);
  const minutes = legMinutes(from, to, mode);
  const duration = minutes != null ? `≈ ${minutes} min` :
    gap != null && gap > 0 ? `${gap} min gap` : 'Time unavailable';
  const warning = gap != null && gap < 0 ? `Stops overlap by ${-gap} min` :
    gap != null && minutes != null && minutes > gap ? `${minutes - gap} min short` : null;

  async function choose(next: TransportModeName | null) {
    setOpen(false);
    if (readOnly || saving || next === (from.transportMode ?? null)) return;
    setSaving(true);
    try {
      const result = await itineraryApi.update(from.id, { transportMode: next });
      onSaved(result.data.transportMode ?? null);
    } catch (error) {
      Alert.alert('Transport not updated', getApiErrorMessage(error, 'Please try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={{ flexDirection: 'row', paddingLeft: spacing.lg + 14, gap: spacing.md }}>
      <View style={{ width: 2, alignSelf: 'stretch' }}>
        <Svg width={2} height="100%" style={{ position: 'absolute' }}>
          <Line x1={1} x2={1} y1={0} y2="100%" stroke={colors.border} strokeWidth={2} strokeDasharray="4 4" />
        </Svg>
      </View>
      <Pressable
        accessibilityRole={readOnly ? 'text' : 'button'}
        accessibilityLabel={[`${from.title} to ${to.title}`, mode, duration, warning].filter(Boolean).join(', ')}
        accessibilityHint={readOnly ? undefined : 'Change transport for this leg'}
        accessibilityState={{ busy: saving, expanded: open }}
        disabled={readOnly || saving}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: spacing.sm,
          borderRadius: radii.md, minHeight: 48, padding: spacing.sm, marginVertical: spacing.xs,
          backgroundColor: pressed ? colors.accentSoft : 'transparent',
        })}
      >
        <TransportIcon mode={mode} color={colors.accentText} />
        <View style={{ flexShrink: 1 }}>
          <Text variant="bodySmall" color={colors.textSecondary}>
            <Text variant="button" color={colors.accentText}>{mode}</Text> · {duration}
          </Text>
          {!!warning && <Text variant="caption" color={colors.status.warning.fg}>{warning}</Text>}
        </View>
        {saving ? <ActivityIndicator size="small" color={colors.accentText} /> : !readOnly && (
          <Svg width={16} height={16} viewBox="0 0 16 16">
            <Path d="M3 6l5 5 5-5" stroke={colors.accentText} strokeWidth={1.8} fill="none"
              strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        )}
      </Pressable>
      {open && !readOnly && (
        <TransportModeSheet title={`${from.title} → ${to.title}`}
          value={mode === from.transportMode ? mode : null} defaultMode={defaultMode}
          onClose={() => setOpen(false)} onSelect={choice => void choose(choice)} />
      )}
    </View>
  );
}
