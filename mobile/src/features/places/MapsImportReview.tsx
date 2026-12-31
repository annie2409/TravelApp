import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';
import { KeyboardAwareTextInput } from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import type { Place } from '@/types/place';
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
  tripImport?: boolean;
  onImported: (places: Place[]) => void | Promise<void>;
};

export function MapsImportReview({
  candidates, warnings, loading, setLoading, onBack, onClose, onImported, tripImport,
}: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState<'review' | 'retry' | 'done'>('review');
  const [pending, setPending] = useState<Place[]>([]);
  const [rows, setRows] = useState(() =>
    candidates.map((candidate) => ({ ...candidate, selected: true, editedName: candidate.name }))
  );
  const [error, setError] = useState('');
  const [savedCount, setSavedCount] = useState(0);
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
      if (step === 'retry') {
        await onImported(pending);
        setStep('done');
        return;
      }
      const payloads = selectedRows.map((r) =>
        candidateToPlacePayload({
          ...r,
          name: r.editedName.trim(),
        })
      );
      const res = await placesApi.importBatch(payloads);
      const { created, existing, skipped, failed } = res.data;
      const places = tripImport
        ? [...new Map([...created, ...existing].map(place => [place.id, place])).values()]
        : created;
      setSavedCount(places.length);
      setSkippedCount(tripImport ? 0 : skipped);
      setFailedCount(failed.length);
      try {
        await onImported(places);
        setStep('done');
      } catch {
        setPending(places);
        setStep('retry');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Import failed.'));
    } finally {
      setLoading(false);
    }
  };

  if (step === 'retry') {
    return (
      <View style={styles.section}>
        <Text accessibilityRole="alert">Saved in My Saved Places. Retry to add these places to this trip.</Text>
        <Button label="Retry adding to trip" loading={loading} onPress={() => void handleImport()} />
      </View>
    );
  }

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
                disabled={loading}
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
                  editable={!loading}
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
            {tripImport ? `${savedCount} saved to this trip` : `Imported ${savedCount}`}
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
    flexWrap: 'wrap' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
});
