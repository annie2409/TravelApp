import { useRef, useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import type { ExpoCalendar } from 'expo-calendar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { copyCalendar } from '@/lib/copyCalendar';
import { tripEvents } from '@/lib/tripEvents';
import type { ItineraryItem } from '@/types/itinerary';
import type { Trip } from '@/types/trip';

export function CalendarExport({ trip, items }: { trip: Trip; items: ItineraryItem[] }) {
  const [choices, setChoices] = useState<ExpoCalendar[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  if (Platform.OS === 'web' || !items.length) return null;

  async function run(target?: ExpoCalendar) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { events } = tripEvents(trip, items);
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
      Alert.alert(failed ? 'Some events could not be added' : 'Calendar export complete',
        `${target.title}\nAdded ${added} · Already present ${skipped} · Failed ${failed}` +
        (failed ? '\nRetry to add missing events.' : ''));
    } catch {
      Alert.alert('Calendar unavailable', 'Check trip dates, activity times and calendar access, then try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={{ paddingHorizontal: 16, gap: 8 }}>
      <Button label={choices.length ? 'Cancel calendar export' : 'Add trip to calendar'}
        variant="secondary" loading={busy}
        onPress={() => choices.length ? setChoices([]) : void run()} />
      {choices.length > 0 && (
        <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ gap: 8 }}>
          <Text>Choose a calendar to add all stops, locations and notes. Travel fills the gaps between timed stops each day. Choose your Google account for Google Calendar.</Text>
          {choices.map(c => (
            <Button key={c.id} variant="soft" disabled={busy}
              label={[c.title, c.ownerAccount || c.source?.name].filter(Boolean).join(' · ')}
              onPress={() => void run(c)} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}
