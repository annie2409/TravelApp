import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import { KeyboardAwareTextInput } from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import type { CreatePlacePayload, Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';
import { candidateToPlacePayload, type MapsImportCandidate } from '@/lib/mapsImport';

type Props = {
  candidates: MapsImportCandidate[];
  warnings: string[];
  loading: boolean;
  setLoading: (value: boolean) => void;
  onBack: () => void;
  onClose: () => void;
  onImported: (places: Place[]) => void;
};

export function MapsImportReview({
  candidates, warnings, loading, setLoading, onBack, onClose, onImported,
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState<'review' | 'done'>('review');
  const [rows, setRows] = useState(() =>
    candidates.map((candidate) => ({ ...candidate, selected: true, editedName: candidate.name }))
  );
  const [error, setError] = useState('');
  const [createdCount, setCreatedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.editedName.trim()),
    [rows]
  );

  const handleImport = async () => {
    if (selectedRows.length === 0) return;
    setLoading(true);
    setError('');
    try {
      const payloads = selectedRows.map((r) =>
        candidateToPlacePayload({
          ...r,
          name: r.editedName.trim(),
        })
      ) as CreatePlacePayload[];
      const res = await placesApi.importBatch(payloads);
      setCreatedCount(res.data.created.length);
      setSkippedCount(res.data.skipped);
      setFailedCount(res.data.failed.length);
      onImported(res.data.created);
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Import failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {step === 'review' ? (
        <View style={styles.section}>
          <Text variant="body">
            {selectedRows.length} of {rows.length} selected
          </Text>
          {warnings.length > 0 ? (
            <Text variant="caption" color={colors.status.warning.fg}>
              {warnings.slice(0, 2).join(' · ')}
            </Text>
          ) : null}
          {error ? (
            <View style={styles.errorBox}>
              <Text variant="caption" color={colors.status.danger.fg}>
                {error}
              </Text>
            </View>
          ) : null}

          {rows.map((row) => (
            <View key={row.id} style={styles.row}>
              <Switch
                value={row.selected}
                trackColor={{
                  false: colors.borderSubtle,
                  true: colors.accentPrimary,
                }}
                thumbColor={colors.surface}
                onValueChange={() =>
                  setRows((prev) =>
                    prev.map((r) =>
                      r.id === row.id ? { ...r, selected: !r.selected } : r
                    )
                  )
                }
              />
              <View style={styles.rowBody}>
                <KeyboardAwareTextInput
                  value={row.editedName}
                  keyboardAppearance={isDark ? 'dark' : 'light'}
                  onChangeText={(text) =>
                    setRows((prev) =>
                      prev.map((r) =>
                        r.id === row.id ? { ...r, editedName: text } : r
                      )
                    )
                  }
                  style={styles.rowName}
                />
                <Text variant="caption" color={colors.textMuted}>
                  {row.address ||
                    (row.lat != null && row.lng != null
                      ? `${row.lat}, ${row.lng}`
                      : row.sourceLabel)}
                </Text>
              </View>
            </View>
          ))}

          <View style={styles.actions}>
            <Button
              label="Back"
              variant="ghost"
              onPress={onBack}
              disabled={loading}
            />
            <Button
              label={
                loading ? 'Importing…' : `Import ${selectedRows.length}`
              }
              onPress={() => void handleImport()}
              disabled={loading || selectedRows.length === 0}
            />
          </View>
        </View>
      ) : null}

      {step === 'done' ? (
        <View style={styles.section}>
          <Text variant="body">
            Imported {createdCount}
            {skippedCount > 0
              ? `, skipped ${skippedCount} duplicate${skippedCount === 1 ? '' : 's'}`
              : ''}
            {failedCount > 0 ? `, ${failedCount} failed` : ''}.
          </Text>
          <Button label="Done" onPress={onClose} />
        </View>
      ) : null}
    </>
  );
}

const createStyles = (theme: AppTheme) => ({
  section: { gap: theme.spacing.md },
  errorBox: {
    backgroundColor: theme.colors.status.danger.bg,
    borderWidth: 1,
    borderColor: theme.colors.status.danger.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
  rowName: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    paddingVertical: 2,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
});
