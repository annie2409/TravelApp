import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { keyFor, minutes } from './plan';
import { choose, refreshReminders, useReminders } from './store';

const label = (n: number) => n ? n + ' min before' : 'Off';

export function ReminderPicker({ tripId, eventId }: { tripId?: string; eventId?: string }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(!tripId);
  const owner = useReminders(s => s.owner);
  const prefs = useReminders(s => s.prefs);
  const access = useReminders(s => s.access);
  const error = useReminders(s => s.error);
  if (Platform.OS === 'web') return null;
  const key = keyFor(tripId, eventId);
  const selected = prefs[key] ?? (tripId ? undefined : 30);
  const parent = eventId ? 'trip' : 'app';
  const title = eventId ? 'Reminder' : tripId ? 'Trip reminders' : 'Activity reminders';
  const inherited = selected === undefined ? ' · From ' + parent : '';
  return (
    <View style={{ gap: 8 }}>
      {tripId ? (
        <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
          style={{ minHeight: 44, justifyContent: 'center' }}
          onPress={() => setExpanded(!expanded)}>
          <Text variant="caption" color={colors.accentText}>
            {title} · {label(minutes(prefs, tripId, eventId))}{inherited} {expanded ? '▴' : '▾'}
          </Text>
        </Pressable>
      ) : <Text variant="subheading">{title}</Text>}
      {expanded && <>
        <Text variant="caption" color={colors.textSecondary}>
          {tripId ? 'Remind me on this device' : 'For timed activities during trip dates on this device. You can change this for each trip or activity.'}
        </Text>
        {owner && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {tripId && <Chip label={'Use ' + parent + ' setting · ' + label(minutes(prefs, eventId ? tripId : undefined))} selected={selected === undefined}
            onPress={() => void choose(key)} />}
          {[0, 5, 10, 15, 20, 30, 45, 60, 120].map(n =>
            <Chip key={n} label={n ? n + ' min' : 'Off'} selected={selected === n}
              onPress={() => void choose(key, n)} />
          )}
        </View>}
        {access === 'denied' && <Chip label="Allow notifications in device settings"
          onPress={() => void Linking.openSettings()} />}
        {access === 'undetermined' && owner && <Chip label="Enable notifications"
          onPress={() => void choose(key, selected)} />}
        {error && <Chip label={error} onPress={refreshReminders} />}
      </>}
    </View>
  );
}
