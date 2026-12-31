import { useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { KeyboardAwareModalSheet } from '@/components/keyboard';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

const icons = {
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  copy: 'M8 8h13v13H8zM4 16H3V3h13v1',
  bell: 'M18 9a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8M10 20a2.5 2.5 0 0 0 4 0',
  settings: 'M4 7h3m4 0h9M4 17h9m4 0h3M7 5h4v4H7zM13 15h4v4h-4z',
  export: 'M12 15V3m-5 5 5-5 5 5M4 13v7h16v-7',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  edit: 'M4 16 16 4l4 4L8 20H4zM13 7l4 4',
  invite: 'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a6 6 0 0 1 6-6h3m6 0v8m-4-4h8',
  share: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h3m2 0h3M8 17h3',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3V6Zm7-3v15m6-12v15',
  up: 'M12 20V4m-7 7 7-7 7 7',
  down: 'M12 4v16m-7-7 7 7 7-7',
  delete: 'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
};

function Icon({ name, color }: { name: keyof typeof icons; color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d={icons[name]} stroke={color} fill="none" strokeLinecap="round"
        strokeLinejoin="round" strokeWidth={name === 'more' ? 4 : 1.8} />
    </Svg>
  );
}

type MenuProps = {
  label: string;
  icon: 'settings' | 'export' | 'more';
  count?: number;
  compact?: boolean;
  busy?: boolean;
  children: (select: (action: () => void) => void) => ReactNode;
};

/** Secondary actions share a scrollable sheet and leave the main toolbar in place. */
export function ActionMenu({ label, icon, compact = icon === 'more', count = 0, busy = false, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const close = () => { if (!busy) setOpen(false); };

  function runPending() {
    const action = pending.current;
    pending.current = null;
    action?.();
  }

  function select(action: () => void) {
    pending.current = action;
    setOpen(false);
    // iOS must dismiss this sheet before presenting another native modal.
    if (Platform.OS !== 'ios') runPending();
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        accessibilityValue={count ? { text: `${count} pending requests` } : undefined}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger, compact ? styles.more : styles.outline,
          pressed && styles.pressed,
        ]}
      >
        <Icon name={icon} color={colors.accentText} />
        {!compact && <Text variant="caption" color={colors.accentText} style={styles.label}>{label}</Text>}
        {count > 0 && (
          <View style={styles.badge}>
            <Text variant="caption" color={colors.status.warning.solidFg} style={styles.count}>
              {count > 99 ? '99+' : count}
            </Text>
          </View>
        )}
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close} onDismiss={runPending}>
        <KeyboardAwareModalSheet onBackdropPress={close} sheetStyle={styles.sheet}>
          <View style={styles.header}>
            <Text accessibilityRole="header" variant="subheading" style={styles.title} numberOfLines={2}>{label}</Text>
            <Pressable accessibilityRole="button" onPress={close} disabled={busy} style={styles.close}>
              <Text variant="button" color={busy ? colors.textMuted : colors.accentText}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.options}>
            {open && children(select)}
          </ScrollView>
        </KeyboardAwareModalSheet>
      </Modal>
    </>
  );
}

type ActionProps = {
  label: string;
  icon: keyof typeof icons;
  detail?: string;
  disabled?: boolean;
  onPress: () => void;
};

export function MenuAction({ label, icon, detail, disabled, onPress }: ActionProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const danger = icon === 'delete';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={detail}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Icon name={icon} color={disabled ? colors.textMuted : danger ? colors.status.danger.fg : colors.accentText} />
      <View style={styles.copy}>
        <Text variant="button" color={disabled ? colors.textMuted : danger ? colors.status.danger.fg : colors.textPrimary}>
          {label}
        </Text>
        {detail && <Text variant="caption" color={colors.textSecondary}>{detail}</Text>}
      </View>
    </Pressable>
  );
}

const createStyles = (theme: AppTheme) => ({
  trigger: {
    flexDirection: 'row' as const,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    minHeight: 44,
    borderRadius: theme.radii.md,
  },
  outline: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    maxWidth: '100%' as const,
  },
  more: { width: 44 },
  pressed: { backgroundColor: theme.colors.accentSoft },
  label: { flexShrink: 1, fontFamily: theme.fontFamilies.bodyBold },
  count: { fontFamily: theme.fontFamilies.bodyBold, fontSize: 12 },
  badge: {
    minWidth: 20,
    paddingHorizontal: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.status.warning.solid,
    alignItems: 'center' as const,
  },
  sheet: { paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md },
  header: {
    flexDirection: 'row' as const, alignItems: 'center' as const,
    gap: theme.spacing.md, marginBottom: theme.spacing.sm,
  },
  title: { flex: 1 },
  close: { minHeight: 44, justifyContent: 'center' as const },
  options: { gap: theme.spacing.sm, paddingBottom: theme.spacing.lg },
  action: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: 48,
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surfaceSubtle,
  },
  copy: { flex: 1, gap: theme.spacing.xs },
});
