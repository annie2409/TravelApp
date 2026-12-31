import { useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Linking, Modal, Platform, Pressable, View } from 'react-native';
import { KeyboardAwareModalSheet, KeyboardAwareScrollView } from '@/components/keyboard';
import { MenuAction } from '@/components/ui/ActionMenu';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useTheme } from '@/theme/ThemeProvider';
import { customLead, keyFor, timingFor, timingLabel, type ReminderTiming } from './plan';
import { choose, refreshReminders, useReminders } from './store';

type Scope = { tripId?: string; eventId?: string };
type Mode = 'inherit' | 'off' | 'start' | 'custom';

function useSummary({ tripId, eventId }: Scope) {
  const prefs = useReminders(s => s.prefs);
  const ready = useReminders(s => !!s.owner);
  const denied = useReminders(s => s.access === 'denied');
  if (!ready) return 'Loading settings…';
  const timing = timingFor(prefs, tripId, eventId);
  const inherited = tripId && prefs[keyFor(tripId, eventId)] === undefined;
  const source = inherited ? (eventId ? ' · From trip' : ' · From profile') : '';
  return timingLabel(timing) + source + (denied && timing !== 0 ? ' · Blocked on device' : '');
}

export function TripNotificationAction({ tripId, onPress }: { tripId: string; onPress: () => void }) {
  const detail = useSummary({ tripId });
  if (Platform.OS === 'web') return null;
  return <MenuAction icon="bell" label="Trip notifications" detail={detail} onPress={onPress} />;
}

export function ReminderPicker(scope: Scope) {
  const [open, setOpen] = useState(false);
  const { colors, spacing } = useTheme();
  const summary = useSummary(scope);
  if (Platform.OS === 'web') return null;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}
        style={{ minHeight: 44, justifyContent: 'center', gap: spacing.xs }}>
        {scope.eventId ? (
          <Text variant="caption" color={colors.accentText}>Reminder · {summary} ›</Text>
        ) : (
          <>
            <Text variant="subheading">Activity reminders</Text>
            <Text variant="caption" color={colors.accentText}>{summary} · Edit</Text>
          </>
        )}
      </Pressable>
      {open && <ReminderSheet {...scope} onClose={() => setOpen(false)} />}
    </>
  );
}

type SheetProps = Scope & { onClose: () => void };

export function ReminderSheet({ tripId, eventId, onClose }: SheetProps) {
  const { colors, spacing } = useTheme();
  const owner = useReminders(s => s.owner);
  const error = useReminders(s => s.error);
  const [saving, setSaving] = useState(false);
  const close = () => { if (!saving) onClose(); };
  const title = eventId ? 'Activity reminder' : tripId ? 'Trip notifications' : 'Activity reminders';
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <KeyboardAwareModalSheet onBackdropPress={close}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm }}>
          <Text variant="subheading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
          <Pressable accessibilityRole="button" disabled={saving} onPress={close}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="button" color={colors.accentText}>Cancel</Text>
          </Pressable>
        </View>
        <KeyboardAwareScrollView keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.lg }}>
          {owner ? (
            <TimingForm key={owner} tripId={tripId} eventId={eventId}
              onClose={onClose} saving={saving} setSaving={setSaving} />
          ) : error ? <Button label={error} variant="soft" onPress={refreshReminders} />
            : <ActivityIndicator color={colors.accentPrimary} />}
        </KeyboardAwareScrollView>
      </KeyboardAwareModalSheet>
    </Modal>
  );
}

function TimingForm({ tripId, eventId, onClose, saving, setSaving }: SheetProps & {
  saving: boolean;
  setSaving: (value: boolean) => void;
}) {
  const { colors, spacing, radii } = useTheme();
  const prefs = useReminders(s => s.prefs);
  const access = useReminders(s => s.access);
  const error = useReminders(s => s.error);
  const key = keyFor(tripId, eventId);
  const parent = timingFor(prefs, eventId ? tripId : undefined);
  const current = timingFor(prefs, tripId, eventId);
  const initial = typeof current === 'number' && current > 0 ? current : 30;
  const [mode, setMode] = useState<Mode>(
    tripId && prefs[key] === undefined ? 'inherit' : current === 'start' ? 'start' : current === 0 ? 'off' : 'custom'
  );
  const [hours, setHours] = useState(String(Math.floor(initial / 60)));
  const [minutes, setMinutes] = useState(String(initial % 60));
  const choices: { id: Mode; label: string }[] = [];
  if (tripId) choices.push({ id: 'inherit', label: (eventId ? 'Use trip setting' : 'Use profile setting') + ' · ' + timingLabel(parent) });
  choices.push({ id: 'off', label: 'Off' }, { id: 'start', label: 'At activity start' },
    { id: 'custom', label: 'Custom time before' });

  const values: Record<Mode, ReminderTiming | undefined> = {
    inherit: undefined, off: 0, start: 'start', custom: customLead(hours, minutes),
  };
  const value = values[mode];
  const invalid = mode === 'custom' && value === undefined;
  const enabled = (value ?? parent) !== 0;
  async function save() {
    if (saving || invalid) return;
    Keyboard.dismiss();
    setSaving(true);
    const saved = await choose(key, value);
    setSaving(false);
    if (!saved) return;
    const state = useReminders.getState();
    const notice = enabled && state.access === 'denied'
      ? 'To receive reminders, allow notifications for this app in device settings.'
      : state.error;
    if (notice) Alert.alert('Setting saved', notice, [{ text: 'OK', onPress: onClose }]);
    else onClose();
  }

  return (
    <>
      <Text variant="caption" color={colors.textSecondary}>
        {eventId ? 'Choose when this device reminds you about this activity.'
          : tripId ? 'Remind me about timed activities on this trip. Individual activity settings take priority.'
          : 'Set the default on this device. You can change it for each trip or activity.'}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Reminder timing" style={{ gap: spacing.sm }}>
        {choices.map(({ id, label }) => {
          const selected = mode === id;
          return (
            <Pressable key={id} accessibilityRole="radio" accessibilityLabel={label}
              accessibilityState={{ checked: selected }} disabled={saving}
              onPress={() => { Keyboard.dismiss(); setMode(id); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48,
                borderRadius: radii.md, padding: spacing.md,
                backgroundColor: selected ? colors.accentSoft : colors.surfaceSubtle }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center',
                justifyContent: 'center', borderWidth: 2, borderColor: selected ? colors.accentPrimary : colors.border }}>
                {selected && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accentPrimary }} />}
              </View>
              <Text variant="button" style={{ flex: 1 }} color={selected ? colors.accentSoftFg : colors.textPrimary}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {mode === 'custom' && (
        <>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <TextField label="Hours" accessibilityLabel="Hours" value={hours} onChangeText={setHours}
                editable={!saving} keyboardType="number-pad" placeholder="0" selectTextOnFocus />
            </View>
            <View style={{ flex: 1 }}>
              <TextField label="Minutes" accessibilityLabel="Minutes" value={minutes} onChangeText={setMinutes}
                editable={!saving} keyboardType="number-pad" placeholder="0" selectTextOnFocus />
            </View>
          </View>
          <Text variant="caption" accessibilityLiveRegion="polite"
            color={invalid ? colors.status.danger.fg : colors.textSecondary}>
            {value === undefined ? 'Use whole numbers for a total of 1 minute to 24 hours.'
              : timingLabel(value) + ' · Up to 24 hours'}
          </Text>
        </>
      )}
      {enabled && <Text variant="caption" color={colors.textSecondary}>
        Reminders only fire during the trip dates in the activity’s time zone.
      </Text>}
      {enabled && access === 'denied' && (
        <Button label="Allow notifications in device settings" variant="soft" onPress={() => void Linking.openSettings()} />
      )}
      {error && <Text variant="caption" accessibilityRole="alert" color={colors.status.danger.fg}>{error}</Text>}
      <Button label="Save" loading={saving} disabled={invalid} onPress={save} />
    </>
  );
}
