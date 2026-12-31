import { Modal, Pressable, ScrollView, View } from 'react-native';
import { KeyboardAwareModalSheet } from '@/components/keyboard';
import { Text } from '@/components/ui/Text';
import { TRANSPORT_MODES, type TransportModeName } from '@/lib/dayRoutePlanner';
import { useTheme } from '@/theme/ThemeProvider';
import { TransportIcon } from './TransportIcon';

type Props = {
  title: string;
  value: TransportModeName | null;
  defaultMode?: TransportModeName;
  onSelect: (mode: TransportModeName | null) => void;
  onClose: () => void;
};

export function TransportModeSheet({ title, value, defaultMode, onSelect, onClose }: Props) {
  const { colors, spacing, radii } = useTheme();

  function option(mode: TransportModeName, inherit = false) {
    const choice = inherit ? null : mode;
    const selected = value === choice;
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
        <ScrollView contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.lg }}>
          {defaultMode && option(defaultMode, true)}
          {TRANSPORT_MODES.map(mode => option(mode))}
        </ScrollView>
      </KeyboardAwareModalSheet>
    </Modal>
  );
}
