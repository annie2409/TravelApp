import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { KeyboardAwareModalSheet, KeyboardAwareScrollView } from '@/components/keyboard';
import { Text } from '@/components/ui/Text';
import { CLEAR_TRANSFER, transferPatch, TRANSFER_KINDS, TRANSPORT_MODES, type Transfer, type TransportModeName } from '@/lib/dayRoutePlanner';
import { useTheme } from '@/theme/ThemeProvider';
import { TransportIcon } from './TransportIcon';

type Props = {
  title: string;
  value: TransportModeName | null;
  defaultMode?: TransportModeName;
  manual?: {
    minutes: number | null;
    kind?: string | null;
    mode: TransportModeName;
    toId: string;
    onSave: (changes: Transfer) => void;
  };
  onSelect: (mode: TransportModeName | null) => void;
  onClose: () => void;
};

export function TransportModeSheet({ title, value, defaultMode, manual, onSelect, onClose }: Props) {
  const { colors, spacing, radii } = useTheme();

  const [editing, setEditing] = useState(manual?.minutes != null);
  const [minutes, setMinutes] = useState(manual?.minutes == null ? '' : String(manual.minutes));
  const [kind, setKind] = useState(manual?.minutes != null && manual.kind || '');
  const patch = manual && transferPatch(manual.toId, minutes, kind);

  function option(mode: TransportModeName, inherit = false) {
    const choice = inherit ? null : mode;
    const selected = manual?.minutes == null && value === choice;
    return (
      <Pressable
        key={choice ?? 'default'}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        onPress={() => onSelect(choice)}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48,
          borderRadius: radii.md, padding: spacing.md,
          backgroundColor: pressed || selected ? colors.accentSoft : colors.surfaceSubtle,
        })}
      >
        <TransportIcon mode={mode} color={colors.accentText} />
        <Text style={{ flex: 1 }} variant="button" color={selected ? colors.accentSoftFg : colors.textPrimary}>
          {inherit ? `Use trip default · ${mode}` : mode}
        </Text>
        {selected && <Text color={colors.accentSoftFg}>✓</Text>}
      </Pressable>
    );
  }

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAwareModalSheet onBackdropPress={onClose}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
          <Text accessibilityRole="header" variant="subheading" style={{ flex: 1 }} numberOfLines={2}>{title}</Text>
          <Pressable accessibilityRole="button" onPress={onClose}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text variant="button" color={colors.accentText}>Cancel</Text>
          </Pressable>
        </View>
        {!defaultMode && (
          <Text variant="caption" color={colors.textSecondary} style={{ marginBottom: spacing.md }}>
            Applies to every day unless you choose a different mode between two stops.
          </Text>
        )}
        <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
          {manual && (
            <Button variant="soft" label={editing ? 'Choose a route estimate' : 'Flight, train or custom time…'}
              onPress={() => setEditing(!editing)} />
          )}
          {manual && editing ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {['', ...TRANSFER_KINDS].map(option => (
                  <Button key={option} label={option || manual.mode}
                    variant={kind === option ? 'primary' : 'secondary'}
                    accessibilityState={{ selected: kind === option }}
                    onPress={() => setKind(option)} />
                ))}
              </View>
              <TextField label="Travel time (minutes)" keyboardType="number-pad"
                value={minutes} onChangeText={setMinutes} placeholder="0–1440" />
              <Text variant="caption" color={colors.textSecondary}>
                Enter 0 to 1440 whole minutes. This time applies only between these two stops.
              </Text>
              <Button label="Save travel time" disabled={!patch} onPress={() => patch && manual.onSave(patch)} />
              {manual.minutes != null && <Button label="Use estimate" variant="ghost" onPress={() => manual.onSave(CLEAR_TRANSFER)} />}
            </>
          ) : (
            <>
              {defaultMode && option(defaultMode, true)}
              {TRANSPORT_MODES.map(mode => option(mode))}
            </>
          )}
        </KeyboardAwareScrollView>
      </KeyboardAwareModalSheet>
    </Modal>
  );
}
