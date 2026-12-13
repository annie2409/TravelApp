import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/Screen';
import { Text } from '@/components/ui/Text';
import { ItemFormModal } from '@/features/itinerary/ItemFormModal';
import type { ItineraryItem } from '@/types/itinerary';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

const PREVIEW_USER = {
  id: 'preview-user',
  name: 'Preview Traveler',
  email: 'preview@wandersync.test',
  avatar: null,
};

/**
 * Dev-only Simulator preview route for native DateTimePicker + TimeZoneSelector.
 * Disabled in production builds (`!__DEV__`).
 */
export default function DateTimePreviewRoute() {
  const params = useLocalSearchParams<{
    picker?: string | string[];
    theme?: string | string[];
    manualTz?: string | string[];
    tzOpen?: string | string[];
  }>();
  const { setMode, colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(true);

  const rawPicker = Array.isArray(params.picker)
    ? params.picker[0]
    : params.picker;
  const rawTheme = Array.isArray(params.theme) ? params.theme[0] : params.theme;
  const rawManualTz = Array.isArray(params.manualTz)
    ? params.manualTz[0]
    : params.manualTz;
  const rawTzOpen = Array.isArray(params.tzOpen)
    ? params.tzOpen[0]
    : params.tzOpen;

  useEffect(() => {
    if (rawTheme === 'light' || rawTheme === 'dark' || rawTheme === 'system') {
      setMode(rawTheme);
    }
  }, [rawTheme, setMode]);

  const previewItem = useMemo<ItineraryItem>(
    () => ({
      id: 'preview-tokyo-item',
      tripId: 'preview-trip',
      createdById: PREVIEW_USER.id,
      title: 'Shibuya Sky Observation Deck',
      location: 'Shibuya Scramble Square, Tokyo, Japan',
      lat: 35.6585,
      lng: 139.7022,
      placeId: 'ChIJshibuyasky',
      date: '2026-04-01',
      startTime: '09:30',
      endTime: '11:30',
      timeZone: rawManualTz || 'Asia/Tokyo',
      timeZoneManual: Boolean(rawManualTz),
      notes: 'Sunset ticket window check',
      order: 0,
      dayIndex: 0,
      category: 'Attraction',
      budget: 25,
      status: 'Planned',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdBy: PREVIEW_USER,
    }),
    [rawManualTz]
  );

  if (!__DEV__) {
    return null;
  }

  const initialExpandedPicker =
    rawPicker === 'date' || rawPicker === 'start' || rawPicker === 'end'
      ? rawPicker
      : undefined;

  return (
    <Screen>
      <View style={styles.bgHeader}>
        <Text variant="heading">Tokyo Spring 2026</Text>
        <Text variant="caption" color={colors.textSecondary}>
          Tokyo, Japan · Apr 1 – Apr 5, 2026
        </Text>
      </View>

      <ItemFormModal
        visible={visible}
        tripId="preview-trip"
        dayIndex={0}
        defaultOrder={0}
        tripStartDate="2026-04-01"
        item={previewItem}
        initialExpandedPicker={initialExpandedPicker}
        initialTimeZoneOpen={rawTzOpen === '1' || rawTzOpen === 'true'}
        onClose={() => setVisible(false)}
        onSaved={() => setVisible(false)}
      />
    </Screen>
  );
}

const createStyles = (theme: AppTheme) => ({
  bgHeader: {
    paddingHorizontal: theme.spacing['2xl'],
    paddingTop: theme.spacing.lg,
    gap: 4,
  },
});
