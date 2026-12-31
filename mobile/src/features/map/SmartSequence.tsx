import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { TransportModeName } from '@/lib/dayRoutePlanner';
import type { MapPinCandidate } from '@/lib/maps';
import { sequenceDays } from '@/lib/smartSequence';
import { useSmartSequence } from '@/lib/useSmartSequence';
import { useTheme } from '@/theme/ThemeProvider';
import type { ReorderEntry } from '@/types/itinerary';

type Props = {
  tripId: string;
  tripStartDate?: string | null;
  defaultMode?: TransportModeName;
  items: MapPinCandidate[];
  day: 'all' | number;
  onReorder: (entries: ReorderEntry[]) => void;
};

export function SmartSequence({ tripId, tripStartDate, defaultMode, day, items, onReorder }: Props) {
  const { colors } = useTheme();
  const days = sequenceDays(items, day);
  const { busy, message, canUndo, run } = useSmartSequence(tripId, tripStartDate, days, onReorder, defaultMode);
  if (!days.length) return null;
  return (
    <>
      <Text variant="caption" color={colors.textSecondary} accessibilityLiveRegion="polite">
        {busy ? 'Checking travel times and opening hours…' : message ||
          `Sort ${day === 'all' ? 'each day' : 'Day ' + (day + 1)} by estimated travel time and saved opening hours. Saved times stay fixed.`}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
        <Button label="Smart sequence" accessibilityLabel="Smart sequence"
          variant="soft" loading={busy} onPress={() => void run()} />
        {canUndo && <Button label="Undo" variant="ghost" disabled={busy} onPress={() => void run(true)} />}
      </View>
    </>
  );
}
