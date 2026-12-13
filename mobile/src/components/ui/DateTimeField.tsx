import { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, View } from 'react-native';

import { Label } from '@/components/ui/Label';
import { Text } from '@/components/ui/Text';
import {
  InlineIOSDateTimePicker,
  openAndroidDateTimeDialog,
  type NativePickerMode,
} from '@/lib/datetime/nativePicker';
import {
  formatDisplayDate,
  formatDisplayTime,
  formatPickerDateToHm,
  formatPickerDateToYmd,
  parseHmToLocalPickerDate,
  parseYmdBoundDate,
  parseYmdToLocalPickerDate,
} from '@/lib/datetime/wallClock';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export type DateTimeFieldProps = {
  mode: NativePickerMode;
  label?: string;
  hint?: string;
  placeholder?: string;
  value: string;
  onChange: (nextValue: string) => void;
  minimumDate?: string;
  maximumDate?: string;
  defaultDate?: string;
  defaultHour?: number;
  defaultMinute?: number;
  clearable?: boolean;
  compact?: boolean;
  initiallyExpanded?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function DateTimeField({
  mode,
  label,
  hint,
  placeholder,
  value,
  onChange,
  minimumDate,
  maximumDate,
  defaultDate,
  defaultHour = 9,
  defaultMinute = 0,
  clearable = true,
  compact = false,
  initiallyExpanded = false,
  accessibilityLabel,
  testID,
}: DateTimeFieldProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [iosExpanded, setIosExpanded] = useState(Boolean(initiallyExpanded));

  useEffect(() => {
    setIosExpanded(Boolean(initiallyExpanded));
  }, [initiallyExpanded]);

  const hasValue = Boolean(value.trim());
  const displayValue =
    mode === 'date' ? formatDisplayDate(value) : formatDisplayTime(value);
  const fallbackPlaceholder =
    placeholder ?? (mode === 'date' ? 'Select date' : 'Select time');

  const pickerValue =
    mode === 'date'
      ? parseYmdToLocalPickerDate(value, defaultDate || minimumDate)
      : parseHmToLocalPickerDate(value, defaultHour, defaultMinute);

  const minBound =
    mode === 'date' ? parseYmdBoundDate(minimumDate, 'min') : undefined;
  const maxBound =
    mode === 'date' ? parseYmdBoundDate(maximumDate, 'max') : undefined;

  const commitSelected = (selected: Date) => {
    const formatted =
      mode === 'date'
        ? formatPickerDateToYmd(selected)
        : formatPickerDateToHm(selected);
    onChange(formatted);
  };

  const handlePress = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'android') {
      openAndroidDateTimeDialog({
        mode,
        value: pickerValue,
        minimumDate: minBound,
        maximumDate: maxBound,
        accentColor: colors.accentText,
        secondaryColor: colors.textSecondary,
        dangerColor: colors.status.danger.fg,
        canClear: clearable && hasValue,
        onSelect: commitSelected,
        onClear: clearable ? () => onChange('') : undefined,
      });
      return;
    }

    if (!iosExpanded && !hasValue) {
      commitSelected(pickerValue);
    }
    setIosExpanded((prev) => !prev);
  };

  return (
    <View style={compact ? styles.compactWrap : styles.wrap}>
      {label ? (
        hint ? (
          <View style={styles.labelRow}>
            <Text variant="label" color={colors.textSecondary}>
              {label}
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              {hint}
            </Text>
          </View>
        ) : (
          <Label>{label}</Label>
        )
      ) : null}

      <View style={styles.triggerContainer}>
        <Pressable
          testID={testID}
          accessibilityRole="button"
          accessibilityLabel={
            accessibilityLabel ?? label ?? fallbackPlaceholder
          }
          accessibilityState={{ expanded: iosExpanded }}
          onPress={handlePress}
          style={[
            compact ? styles.compactTrigger : styles.trigger,
            iosExpanded && styles.triggerActive,
          ]}
        >
          <Text
            variant={compact ? 'caption' : 'bodySmall'}
            color={hasValue ? colors.textPrimary : colors.textMuted}
            numberOfLines={1}
            style={styles.valueText}
          >
            {hasValue ? displayValue : fallbackPlaceholder}
          </Text>
        </Pressable>

        {clearable && hasValue && !compact ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label ?? mode}`}
            hitSlop={8}
            onPress={() => {
              onChange('');
              setIosExpanded(false);
            }}
            style={styles.clearBtn}
          >
            <Text variant="caption" color={colors.textMuted}>
              ✕
            </Text>
          </Pressable>
        ) : null}
      </View>

      {Platform.OS !== 'android' && iosExpanded ? (
        <View style={styles.iosPickerCard}>
          <View style={styles.iosPickerHeader}>
            <Text variant="caption" color={colors.textSecondary}>
              {label ?? (mode === 'date' ? 'Choose date' : 'Choose time')}
            </Text>
            <View style={styles.iosHeaderActions}>
              {clearable && hasValue ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${label ?? mode}`}
                  onPress={() => {
                    onChange('');
                    setIosExpanded(false);
                  }}
                  hitSlop={8}
                >
                  <Text variant="caption" color={colors.status.danger.fg}>
                    Clear
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Done selecting date or time"
                onPress={() => setIosExpanded(false)}
                hitSlop={8}
              >
                <Text variant="button" color={colors.accentText}>
                  Done
                </Text>
              </Pressable>
            </View>
          </View>
          <InlineIOSDateTimePicker
            mode={mode}
            value={pickerValue}
            minimumDate={minBound}
            maximumDate={maxBound}
            isDark={isDark}
            accentColor={colors.accentPrimary}
            textColor={colors.textPrimary}
            onSelect={commitSelected}
          />
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  wrap: {
    width: '100%' as const,
  },
  compactWrap: {
    flex: 1,
  },
  labelRow: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
    marginBottom: 6,
  },
  triggerContainer: {
    position: 'relative' as const,
    justifyContent: 'center' as const,
  },
  trigger: {
    minHeight: 44,
    paddingLeft: theme.spacing.lg,
    paddingRight: theme.spacing['2xl'],
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    justifyContent: 'center' as const,
  },
  compactTrigger: {
    minHeight: 40,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    justifyContent: 'center' as const,
  },
  triggerActive: {
    borderColor: theme.colors.focusRing,
    borderWidth: 1.5,
    backgroundColor: theme.colors.surface,
  },
  valueText: {
    flexShrink: 1,
  },
  clearBtn: {
    position: 'absolute' as const,
    right: 10,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  iosPickerCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  iosPickerHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing.xs,
    paddingBottom: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  iosHeaderActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.md,
  },
});
