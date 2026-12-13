import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  Switch,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  KeyboardAwareScrollView,
  KeyboardAwareTextInput,
} from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { fetchMapsListImport } from '@/lib/api/mapsImport';
import { getApiErrorMessage, placesApi } from '@/lib/api/places';
import {
  candidateToPlacePayload,
  classifyMapsListUrl,
  parseMapsImportText,
  type MapsImportCandidate,
} from '@/lib/mapsImport';
import type { CreatePlacePayload, Place } from '@/types/place';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Tab = 'paste' | 'url';
type Step = 'input' | 'review' | 'done';
type ReviewRow = MapsImportCandidate & { selected: boolean; editedName: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  onImported: (places: Place[]) => void;
};

export function MapsImportModal({ visible, onClose, onImported }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('paste');
  const [step, setStep] = useState<Step>('input');
  const [paste, setPaste] = useState('');
  const [listUrl, setListUrl] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [sourceLabel, setSourceLabel] = useState('');
  const [createdCount, setCreatedCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.editedName.trim()),
    [rows]
  );

  const reset = () => {
    setTab('paste');
    setStep('input');
    setPaste('');
    setListUrl('');
    setError('');
    setWarnings([]);
    setLoading(false);
    setRows([]);
    setSourceLabel('');
    setCreatedCount(0);
    setSkippedCount(0);
    setFailedCount(0);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const applyParsed = (
    candidates: MapsImportCandidate[],
    nextWarnings: string[],
    label: string
  ) => {
    if (candidates.length === 0) {
      throw new Error('No places found in that import.');
    }
    setWarnings(nextWarnings);
    setSourceLabel(label);
    setRows(
      candidates.map((c) => ({
        ...c,
        selected: true,
        editedName: c.name,
      }))
    );
    setStep('review');
  };

  const handlePasteParse = () => {
    if (!paste.trim()) return;
    setLoading(true);
    setError('');
    try {
      const parsed = parseMapsImportText(paste);
      applyParsed(parsed.candidates, parsed.warnings, parsed.source);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not parse that content.'));
    } finally {
      setLoading(false);
    }
  };

  const handleListUrl = async () => {
    if (!listUrl.trim()) return;
    setLoading(true);
    setError('');
    try {
      const kind = classifyMapsListUrl(listUrl.trim());
      if (kind.kind === 'unknown') {
        throw new Error(
          'Paste a My Maps link (with mid=), or paste Takeout JSON / KML instead.'
        );
      }
      if (kind.kind === 'maps-list' || kind.kind === 'short') {
        throw new Error(
          'Saved list share links cannot be fetched automatically. Use Google Takeout Saved Places.json or export KML from My Maps.'
        );
      }
      const data = await fetchMapsListImport(listUrl.trim());
      applyParsed(data.candidates, data.warnings, 'My Maps KML');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not import that URL.'));
    } finally {
      setLoading(false);
    }
  };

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
    <Modal visible={visible} animationType="slide" onRequestClose={handleClose}>
      <View
        style={[
          styles.shell,
          insets.top > 0 ? { paddingTop: Math.max(insets.top, 24) } : null,
        ]}
      >
        <View style={styles.header}>
          <Text variant="heading">Import Google Maps</Text>
          <Pressable onPress={handleClose} hitSlop={8} accessibilityRole="button">
            <Text variant="body" color={colors.accentText}>
              Close
            </Text>
          </Pressable>
        </View>

        <KeyboardAwareScrollView contentContainerStyle={styles.body}>
          {step === 'input' ? (
            <View style={styles.section}>
              <Text variant="caption" color={colors.textMuted}>
                Paste Takeout Saved Places.json, KML/CSV, or a public My Maps URL.
              </Text>
              <View style={styles.tabs}>
                {(['paste', 'url'] as Tab[]).map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => setTab(t)}
                    style={[styles.tab, tab === t && styles.tabActive]}
                  >
                    <Text
                      variant={tab === t ? 'button' : 'caption'}
                      color={tab === t ? colors.accentPrimaryFg : colors.textSecondary}
                    >
                      {t === 'paste' ? 'Paste file' : 'My Maps URL'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <Text variant="caption" color={colors.status.danger.fg}>
                    {error}
                  </Text>
                </View>
              ) : null}

              {tab === 'paste' ? (
                <>
                  <KeyboardAwareTextInput
                    value={paste}
                    onChangeText={setPaste}
                    multiline
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder='{"type":"FeatureCollection",…}'
                    placeholderTextColor={colors.textMuted}
                    keyboardAppearance={isDark ? 'dark' : 'light'}
                    style={styles.textarea}
                  />
                  <Button
                    label={loading ? 'Parsing…' : 'Parse'}
                    onPress={handlePasteParse}
                    disabled={loading || !paste.trim()}
                  />
                </>
              ) : (
                <>
                  <KeyboardAwareTextInput
                    value={listUrl}
                    onChangeText={setListUrl}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="https://www.google.com/maps/d/viewer?mid=…"
                    placeholderTextColor={colors.textMuted}
                    keyboardAppearance={isDark ? 'dark' : 'light'}
                    style={styles.input}
                  />
                  <Text variant="caption" color={colors.textMuted}>
                    Saved list share links need Takeout or KML export.
                  </Text>
                  <Button
                    label={loading ? 'Fetching…' : 'Fetch places'}
                    onPress={() => void handleListUrl()}
                    disabled={loading || !listUrl.trim()}
                  />
                </>
              )}
            </View>
          ) : null}

          {step === 'review' ? (
            <View style={styles.section}>
              <Text variant="body">
                {selectedRows.length} of {rows.length} selected
                {sourceLabel ? ` · ${sourceLabel}` : ''}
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
                  onPress={() => {
                    setStep('input');
                    setError('');
                  }}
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
              <Button label="Done" onPress={handleClose} />
            </View>
          ) : null}
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  shell: {
    flex: 1,
    backgroundColor: theme.colors.background,
    paddingTop: theme.spacing['3xl'],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing['2xl'],
    paddingBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  body: {
    padding: theme.spacing['2xl'],
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
  },
  section: {
    gap: theme.spacing.md,
  },
  tabs: {
    flexDirection: 'row' as const,
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderRadius: theme.radii.md,
    padding: 4,
  },
  tab: {
    flex: 1,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  tabActive: {
    backgroundColor: theme.colors.accentPrimary,
  },
  textarea: {
    minHeight: 180,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top' as const,
    fontFamily: 'Courier',
    fontSize: 13,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.textPrimary,
  },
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
