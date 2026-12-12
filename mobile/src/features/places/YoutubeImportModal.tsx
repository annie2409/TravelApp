import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { itineraryApi } from '@/lib/api/itinerary';
import {
  extractYoutube,
  placeListsApi,
  type PlaceList,
} from '@/lib/api/placeLists';
import { getApiErrorMessage, placeNotesApi, placesApi } from '@/lib/api/places';
import { tripsApi } from '@/lib/api/trips';
import type { Place } from '@/types/place';
import type { Trip } from '@/types/trip';
import type { YoutubeCandidate, YoutubeExtractResult } from '@/lib/youtube';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Step = 'paste' | 'review' | 'destination' | 'done';
type DestMode = 'lists' | 'existing_trip' | 'new_trip';
type ReviewRow = YoutubeCandidate & {
  selected: boolean;
  editedName: string;
  editedNotes: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onImported: (places: Place[]) => void;
};

export function YoutubeImportModal({ visible, onClose, onImported }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [step, setStep] = useState<Step>('paste');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [extract, setExtract] = useState<YoutubeExtractResult | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [lists, setLists] = useState<PlaceList[]>([]);
  const [selectedListIds, setSelectedListIds] = useState<string[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState('');
  const [destMode, setDestMode] = useState<DestMode>('lists');
  const [newTripName, setNewTripName] = useState('');
  const [newListName, setNewListName] = useState('');
  const [savedCount, setSavedCount] = useState(0);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.editedName.trim()),
    [rows]
  );

  useEffect(() => {
    if (!visible) return;
    void (async () => {
      try {
        const [listRes, tripRes] = await Promise.all([
          placeListsApi.list(),
          tripsApi.list(),
        ]);
        setLists(listRes.data);
        const want = listRes.data.find((l) => l.name === 'Want to go');
        setSelectedListIds(
          want ? [want.id] : listRes.data[0] ? [listRes.data[0].id] : []
        );
        setTrips(tripRes.data);
        if (tripRes.data[0]) setTripId(tripRes.data[0].id);
      } catch {
        /* destination step can retry */
      }
    })();
  }, [visible]);

  const reset = () => {
    setStep('paste');
    setUrl('');
    setError('');
    setLoading(false);
    setExtract(null);
    setRows([]);
    setSavedCount(0);
    setNewListName('');
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleExtract = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = (await extractYoutube(url.trim())) as YoutubeExtractResult;
      setExtract(data);
      setRows(
        data.candidates.map((c) => ({
          ...c,
          selected: c.confidence >= 0.65,
          editedName: c.name,
          editedNotes: c.notes ?? '',
        }))
      );
      setNewTripName(data.title.slice(0, 60));
      setStep('review');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not extract locations.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedRows.length) {
      setError('Select at least one location.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const saved: Array<Place & { importNotes?: string }> = [];
      for (const row of selectedRows) {
        const res = await placesApi.create({
          name: row.editedName.trim(),
          category: 'Attraction',
          tags: ['youtube'],
          importSourceUrl: extract?.canonicalUrl,
        });
        const noteBody = row.editedNotes.trim();
        if (noteBody) {
          await placeNotesApi.create(res.data.id, {
            body: noteBody,
            sourceUrl: extract?.canonicalUrl,
          });
        }
        saved.push({ ...res.data, importNotes: noteBody || undefined });
      }

      if (destMode === 'lists') {
        for (const listId of selectedListIds) {
          await placeListsApi.addPlaces(
            listId,
            saved.map((p) => p.id)
          );
        }
      } else {
        let targetTripId = tripId;
        if (destMode === 'new_trip') {
          const trip = await tripsApi.create({
            name: newTripName.trim() || 'YouTube trip',
            description: extract
              ? `Imported from YouTube: ${extract.title}`
              : undefined,
          });
          targetTripId = trip.data.id;
        }
        let order = 0;
        for (const place of saved) {
          const youtubeRef = extract
            ? `From YouTube: ${extract.canonicalUrl}`
            : '';
          const itemNotes =
            [place.importNotes, youtubeRef].filter(Boolean).join('\n\n') ||
            undefined;
          await itineraryApi.create({
            tripId: targetTripId,
            title: place.name,
            location: place.address || place.name,
            lat: place.lat ?? undefined,
            lng: place.lng ?? undefined,
            dayIndex: 0,
            order: order++,
            notes: itemNotes,
            category: 'Attraction',
            status: 'Planned',
          });
        }
        const want = lists.find((l) => l.name === 'Want to go');
        if (want) {
          await placeListsApi.addPlaces(
            want.id,
            saved.map((p) => p.id)
          );
        }
      }

      setSavedCount(saved.length);
      onImported(saved);
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save places.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={handleClose} />
        <View style={styles.sheet}>
          <Text variant="subheading" style={styles.title}>
            Import from YouTube
          </Text>
          <ScrollView contentContainerStyle={styles.body}>
            {step === 'paste' && (
              <>
                <Text variant="caption" color={colors.textMuted}>
                  Paste a watch, youtu.be, or Shorts URL.
                </Text>
                <TextField
                  label="YouTube URL"
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://youtube.com/…"
                />
              </>
            )}

            {step === 'review' && (
              <>
                <Text variant="body">{extract?.title}</Text>
                {rows.map((row, idx) => (
                  <View key={`${row.name}-${idx}`} style={styles.reviewBlock}>
                    <View style={styles.row}>
                      <Switch
                        value={row.selected}
                        trackColor={{
                          false: colors.borderSubtle,
                          true: colors.accentPrimary,
                        }}
                        thumbColor={colors.surface}
                        onValueChange={(checked) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, selected: checked } : r
                            )
                          )
                        }
                      />
                      <TextInput
                        value={row.editedName}
                        keyboardAppearance={isDark ? 'dark' : 'light'}
                        onChangeText={(value) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, editedName: value } : r
                            )
                          )
                        }
                        style={styles.rowInput}
                        accessibilityLabel="Place name"
                      />
                    </View>
                    <TextInput
                      value={row.editedNotes}
                      keyboardAppearance={isDark ? 'dark' : 'light'}
                      onChangeText={(value) =>
                        setRows((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, editedNotes: value } : r
                          )
                        )
                      }
                      style={styles.notesInput}
                      placeholder="Why visit / must-see note (optional)"
                      placeholderTextColor={colors.textMuted}
                      multiline
                      accessibilityLabel="Place notes"
                    />
                  </View>
                ))}
              </>
            )}

            {step === 'destination' && (
              <>
                <View style={styles.modeRow}>
                  {(
                    [
                      ['lists', 'Lists'],
                      ['existing_trip', 'Trip'],
                      ['new_trip', 'New'],
                    ] as const
                  ).map(([mode, label]) => (
                    <Pressable
                      key={mode}
                      onPress={() => setDestMode(mode)}
                      style={[
                        styles.modeChip,
                        destMode === mode && styles.modeChipActive,
                      ]}
                    >
                      <Text
                        variant="caption"
                        color={
                          destMode === mode
                            ? colors.accentSoftFg
                            : colors.textSecondary
                        }
                      >
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {destMode === 'lists' &&
                  lists.map((list) => (
                    <Pressable
                      key={list.id}
                      style={styles.listRow}
                      onPress={() =>
                        setSelectedListIds((prev) =>
                          prev.includes(list.id)
                            ? prev.filter((id) => id !== list.id)
                            : [...prev, list.id]
                        )
                      }
                    >
                      <Text variant="body">
                        {selectedListIds.includes(list.id) ? '✓ ' : ''}
                        {list.name}
                      </Text>
                    </Pressable>
                  ))}
                {destMode === 'lists' && (
                  <View style={styles.newListRow}>
                    <TextInput
                      value={newListName}
                      onChangeText={setNewListName}
                      placeholder="New list"
                      placeholderTextColor={colors.textMuted}
                      keyboardAppearance={isDark ? 'dark' : 'light'}
                      style={styles.rowInput}
                    />
                    <Button
                      label="Add"
                      onPress={async () => {
                        if (!newListName.trim()) return;
                        const res = await placeListsApi.create(newListName.trim());
                        setLists((prev) =>
                          [...prev, { ...res.data, _count: { items: 0 } }].sort(
                            (a, b) => a.name.localeCompare(b.name)
                          )
                        );
                        setSelectedListIds((prev) => [...prev, res.data.id]);
                        setNewListName('');
                      }}
                    />
                  </View>
                )}
                {destMode === 'existing_trip' &&
                  trips.map((trip) => (
                    <Pressable
                      key={trip.id}
                      style={styles.listRow}
                      onPress={() => setTripId(trip.id)}
                    >
                      <Text variant="body">
                        {tripId === trip.id ? '✓ ' : ''}
                        {trip.name}
                      </Text>
                    </Pressable>
                  ))}
                {destMode === 'new_trip' && (
                  <TextField
                    label="Trip name"
                    value={newTripName}
                    onChangeText={setNewTripName}
                  />
                )}
              </>
            )}

            {step === 'done' && (
              <Text variant="body">
                Saved {savedCount} place{savedCount === 1 ? '' : 's'}.
              </Text>
            )}

            {error ? (
              <Text variant="caption" color={colors.status.danger.fg}>
                {error}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            {step === 'paste' && (
              <Button
                label={loading ? 'Extracting…' : 'Extract'}
                onPress={() => void handleExtract()}
                disabled={loading}
              />
            )}
            {step === 'review' && (
              <Button
                label={`Continue (${selectedRows.length})`}
                onPress={() => setStep('destination')}
                disabled={!selectedRows.length}
              />
            )}
            {step === 'destination' && (
              <Button
                label={loading ? 'Saving…' : 'Save'}
                onPress={() => void handleSave()}
                disabled={loading}
              />
            )}
            {step === 'done' && <Button label="Done" onPress={handleClose} />}
            {step !== 'done' && step !== 'paste' && (
              <Button
                label="Back"
                variant="ghost"
                onPress={() =>
                  setStep(step === 'destination' ? 'review' : 'paste')
                }
              />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end' as const,
    backgroundColor: theme.colors.scrim,
  },
  dismiss: { flex: 1 },
  sheet: {
    maxHeight: '88%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.lg,
    borderTopRightRadius: theme.radii.lg,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
    padding: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  title: { marginBottom: theme.spacing.sm },
  body: { gap: theme.spacing.md, paddingBottom: theme.spacing.lg },
  reviewBlock: { gap: theme.spacing.sm },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
  },
  rowInput: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.inputBg,
  },
  notesInput: {
    minHeight: 56,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.inputBg,
    textAlignVertical: 'top' as const,
  },
  modeRow: { flexDirection: 'row' as const, gap: theme.spacing.sm },
  modeChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  modeChipActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  listRow: { paddingVertical: theme.spacing.sm },
  newListRow: {
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
    alignItems: 'center' as const,
  },
  actions: { gap: theme.spacing.sm },
});
