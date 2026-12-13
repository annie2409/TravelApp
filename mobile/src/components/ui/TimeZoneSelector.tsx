import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { KeyboardAwareTextInput } from '@/components/keyboard';
import { Text } from '@/components/ui/Text';
import {
  filterIanaTimeZones,
  formatTimeZoneBadge,
  getTimeZoneSourceLabel,
  isValidIanaTimeZone,
  normalizeIanaTimeZone,
  type TimeZoneSource,
} from '@/lib/activityTimeZone';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

export type TimeZoneSelectorProps = {
  timeZone: string;
  source: TimeZoneSource;
  referenceDate?: string;
  autoTimeZonePreview?: string;
  initiallyOpen?: boolean;
  onSelectManual: (nextTimeZone: string) => void;
  onResetToAuto: () => void;
};

export function TimeZoneSelector({
  timeZone,
  source,
  referenceDate,
  autoTimeZonePreview,
  initiallyOpen = false,
  onSelectManual,
  onResetToAuto,
}: TimeZoneSelectorProps) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(Boolean(initiallyOpen));
  const [query, setQuery] = useState('');

  useEffect(() => {
    setOpen(Boolean(initiallyOpen));
  }, [initiallyOpen]);

  const options = useMemo(
    () => filterIanaTimeZones(query, timeZone, 12),
    [query, timeZone]
  );

  const customTyped = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || !isValidIanaTimeZone(trimmed)) return null;
    const normalized = normalizeIanaTimeZone(trimmed);
    if (!normalized || options.includes(normalized)) return null;
    return normalized;
  }, [options, query]);

  const badgeText = formatTimeZoneBadge(timeZone, referenceDate);
  const sourceLabel = getTimeZoneSourceLabel(source);

  const badgeToneStyle =
    source === 'manual'
      ? styles.sourceManual
      : source === 'location'
        ? styles.sourceLocation
        : styles.sourceDevice;

  const badgeTextColor =
    source === 'manual'
      ? colors.warmSoftFg
      : source === 'location'
        ? colors.accentSoftFg
        : colors.textSecondary;

  return (
    <View style={styles.container}>
      <View style={styles.summaryRow}>
        <View style={styles.summaryInfo}>
          <View style={styles.labelLine}>
            <Text variant="caption" color={colors.textSecondary}>
              Timezone
            </Text>
            <View style={[styles.sourceBadge, badgeToneStyle]}>
              <Text variant="caption" color={badgeTextColor} style={styles.sourceBadgeText}>
                {sourceLabel}
              </Text>
            </View>
          </View>
          <Text
            variant="bodySmall"
            color={colors.textPrimary}
            numberOfLines={1}
            testID="mobile-active-timezone"
          >
            {badgeText}
          </Text>
        </View>

        <View style={styles.summaryActions}>
          {source === 'manual' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset timezone to auto"
              onPress={() => {
                onResetToAuto();
                setOpen(false);
                setQuery('');
              }}
              style={styles.actionPill}
            >
              <Text variant="caption" color={colors.accentText}>
                Auto
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={open ? 'Close timezone selector' : 'Change timezone'}
            onPress={() => {
              setOpen((prev) => !prev);
              setQuery('');
            }}
            style={styles.actionPill}
          >
            <Text variant="caption" color={colors.accentText}>
              {open ? 'Close' : 'Change'}
            </Text>
          </Pressable>
        </View>
      </View>

      {open ? (
        <View style={styles.dropdown}>
          <KeyboardAwareTextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search city or IANA timezone (e.g. Asia/Tokyo)"
            placeholderTextColor={colors.textMuted}
            keyboardAppearance={isDark ? 'dark' : 'light'}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search IANA timezone"
            style={styles.searchInput}
          />

          {autoTimeZonePreview && source === 'manual' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onResetToAuto();
                setOpen(false);
                setQuery('');
              }}
              style={styles.autoResetOption}
            >
              <Text variant="caption" color={colors.accentSoftFg}>
                Use automatic timezone ({formatTimeZoneBadge(autoTimeZonePreview, referenceDate)})
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.optionList}>
            {customTyped ? (
              <Pressable
                key={customTyped}
                accessibilityRole="button"
                onPress={() => {
                  onSelectManual(customTyped);
                  setOpen(false);
                  setQuery('');
                }}
                style={styles.optionRow}
              >
                <Text variant="bodySmall" color={colors.textPrimary}>
                  {formatTimeZoneBadge(customTyped, referenceDate)}
                </Text>
              </Pressable>
            ) : null}

            {options.map((tz) => {
              const selected = tz === timeZone;
              return (
                <Pressable
                  key={tz}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onSelectManual(tz);
                    setOpen(false);
                    setQuery('');
                  }}
                  style={[styles.optionRow, selected && styles.optionRowSelected]}
                >
                  <Text
                    variant="bodySmall"
                    color={selected ? colors.accentSoftFg : colors.textPrimary}
                  >
                    {formatTimeZoneBadge(tz, referenceDate)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  container: {
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.surfaceSubtle,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  summaryInfo: {
    flex: 1,
    gap: 2,
  },
  labelLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
    flexWrap: 'wrap' as const,
  },
  sourceBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: theme.radii.full,
    borderWidth: 1,
  },
  sourceBadgeText: {
    fontSize: 10,
    lineHeight: 14,
  },
  sourceLocation: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentSoftBorder,
  },
  sourceDevice: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.borderSubtle,
  },
  sourceManual: {
    backgroundColor: theme.colors.warmSoft,
    borderColor: theme.colors.warmSoftBorder,
  },
  summaryActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
  },
  actionPill: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 5,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  dropdown: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    paddingTop: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  searchInput: {
    ...theme.typography.caption,
    minHeight: 38,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    borderRadius: theme.radii.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
  },
  autoResetOption: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 8,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.accentSoft,
    borderWidth: 1,
    borderColor: theme.colors.accentSoftBorder,
  },
  optionList: {
    gap: 2,
  },
  optionRow: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 7,
    borderRadius: theme.radii.sm,
  },
  optionRowSelected: {
    backgroundColor: theme.colors.accentSoft,
  },
});
