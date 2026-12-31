import { type ComponentRef, useRef, useState } from 'react';
import { FlatList, Keyboard, Modal, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/Text';
import { useKeyboardMetrics } from '@/hooks/useKeyboardMetrics';
import { CURRENCIES, searchActivityCurrencies } from '@/lib/activityCurrencies';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { value: string; onChange: (code: string) => void };
type Anchor = { x: number; y: number; width: number; height: number };

export function CurrencyDropdown({ value, onChange }: Props) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const { colors } = useTheme();
  const selected = CURRENCIES.find(entry => entry.code === value);

  function open() {
    Keyboard.dismiss();
    trigger.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  }

  return (
    <>
      <Pressable ref={trigger} accessibilityRole="combobox" accessibilityLabel="Currency"
        accessibilityValue={{ text: selected?.name ?? 'No currency selected' }}
        accessibilityState={{ expanded: !!anchor }} onPress={open}
        style={[styles.trigger, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Text style={styles.label}>{selected ? `${selected.code} · ${selected.name}` : 'Currency (optional)'}</Text>
        <Text color={colors.textSecondary}>▾</Text>
      </Pressable>
      {anchor && (
        <CurrencyMenu anchor={anchor} value={value} onChange={onChange} close={() => setAnchor(null)} />
      )}
    </>
  );
}

function CurrencyMenu({ anchor, value, onChange, close }: Props & { anchor: Anchor; close: () => void }) {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { keyboardScreenY } = useKeyboardMetrics();
  const results = search ? searchActivityCurrencies(search) : CURRENCIES;

  // Float above or below the field without resizing the activity form.
  const minTop = insets.top + 8;
  const bottom = Math.min(height - insets.bottom, keyboardScreenY ?? height) - 8;
  const menuHeight = Math.min(360, bottom - minTop);
  const below = anchor.y + anchor.height + 4;
  const top = Math.max(minTop, below + menuHeight <= bottom ? below :
    Math.min(anchor.y - menuHeight - 4, bottom - menuHeight));
  const menuWidth = Math.min(anchor.width, width - 24);
  const left = Math.max(12, Math.min(anchor.x, width - menuWidth - 12));

  function option(code: string, label: string) {
    const selected = code === value;
    return (
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }}
        onPress={() => { onChange(code); close(); }}
        style={({ pressed }) => [styles.option, (selected || pressed) && { backgroundColor: colors.accentSoft }]}>
        <Text variant="bodySmall" style={styles.label}>{label}</Text>
        {selected && <Text color={colors.accentText}>✓</Text>}
      </Pressable>
    );
  }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <Pressable accessibilityLabel="Close currency menu" accessibilityRole="button"
        style={styles.backdrop} onPress={close} />
      <View style={[styles.menu, { top, left, width: menuWidth, height: menuHeight,
        backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput accessibilityLabel="Search currencies" placeholder="Country, name or code"
          placeholderTextColor={colors.textMuted} autoCorrect={false} value={search}
          onChangeText={setSearch} style={[styles.search, { color: colors.textPrimary, borderColor: colors.border }]} />
        <FlatList<{ code: string; name: string }>
          key={search} data={results} keyExtractor={item => item.code}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={!search ? option('', 'No currency selected') : undefined}
          ListEmptyComponent={<Text style={styles.empty}>No currencies found</Text>}
          renderItem={({ item }) => option(item.code, `${item.code} · ${item.name}`)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14, borderWidth: 1, borderRadius: 10 },
  label: { flex: 1, marginRight: 8 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.2)' },
  menu: { position: 'absolute', borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  search: { minHeight: 48, paddingHorizontal: 14, fontSize: 16, borderBottomWidth: 1 },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingHorizontal: 14, paddingVertical: 8 },
  empty: { padding: 14 },
});
