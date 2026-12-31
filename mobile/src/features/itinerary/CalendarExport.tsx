import { useRef, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import type { ExpoCalendar } from 'expo-calendar';
import { MenuAction } from '@/components/ui/ActionMenu';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { copyCalendar } from '@/lib/copyCalendar';
import { legMinutes, withTravelModes } from '@/lib/legMinutes';
import { tripEvents } from '@/lib/tripEvents';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';

type CalendarExportProps = {
  trip: Trip;
  defaultMode?: Trip['defaultTransportMode'];
  items: ItineraryItem[];
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
  onComplete: (showResult: () => void) => void;
};

export function CalendarExport({ trip, defaultMode = trip.defaultTransportMode, items, busy, onBusyChange, onComplete }: CalendarExportProps) {
  const { spacing } = useTheme();
  const [choices, setChoices] = useState<ExpoCalendar[]>([]);
  const running = useRef(false);
  if (Platform.OS === 'web') return null;

  async function run(target?: ExpoCalendar) {
    if (running.current) return;
    running.current = true;
    onBusyChange(true);
    try {
      const { events } = tripEvents(trip, withTravelModes(items, defaultMode), undefined, legMinutes);
      if (!target) {
        const calendar = await import('expo-calendar');
        const permission = await calendar.requestCalendarPermissions();
        if (!permission.granted) {
          Alert.alert('Calendar access needed', 'Allow full calendar access in phone settings to choose a calendar and skip duplicates.');
          return;
        }
        const writable = (await calendar.getCalendars(calendar.EntityTypes.EVENT))
          .filter(c => c.allowsModifications);
        if (!writable.length) {
          Alert.alert('No writable calendars', 'Connect a Google account in your phone settings and enable calendar sync.');
        }
        setChoices(writable);
        return;
      }
      const { added, skipped, failed } = await copyCalendar(events, target);
      setChoices([]);
      onComplete(() => Alert.alert(failed ? 'Some events could not be added' : 'Calendar export complete',
        `${target.title}\nAdded ${added} · Already present ${skipped} · Failed ${failed}` +
        (failed ? '\nRetry to add missing events.' : '')));
    } catch {
      Alert.alert('Calendar unavailable', 'Check trip dates, activity times and calendar access, then try again.');
    } finally {
      running.current = false;
      onBusyChange(false);
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <MenuAction
        icon="calendar"
        label={busy ? 'Working…' : choices.length ? 'Cancel calendar export' : 'Add trip to calendar'}
        detail={!items.length ? 'Add an activity first' : choices.length ? undefined : 'Google or device calendar'}
        disabled={busy || !items.length}
        onPress={() => choices.length ? setChoices([]) : void run()}
      />
      {choices.length > 0 && (
        <>
          <Text variant="caption">
            Choose a calendar for all stops, locations, notes and travel between timed stops.
          </Text>
          {choices.map(c => (
            <Button key={c.id} variant="soft" disabled={busy}
              label={[c.title, c.ownerAccount || c.source?.name].filter(Boolean).join(' · ')}
              onPress={() => void run(c)} />
          ))}
        </>
      )}
    </View>
  );
}
