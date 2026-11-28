import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { placeNotesApi } from '@/lib/api/places';
import type { PlaceNote } from '@/types/place';
import { theme } from '@/theme/tokens';

type NoteListProps = {
  placeId: string;
};

export function NoteList({ placeId }: NoteListProps) {
  const [notes, setNotes] = useState<PlaceNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [editSourceUrl, setEditSourceUrl] = useState('');

  const loadNotes = useCallback(async () => {
    try {
      const res = await placeNotesApi.list(placeId);
      setNotes(res.data);
    } catch {
      // Keep prior notes; list failures are soft.
    } finally {
      setLoading(false);
    }
  }, [placeId]);

  useEffect(() => {
    setLoading(true);
    void loadNotes();
  }, [loadNotes]);

  const handleAdd = async () => {
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      const res = await placeNotesApi.create(placeId, {
        body: body.trim(),
        sourceUrl: sourceUrl.trim() || undefined,
      });
      setNotes((n) => [res.data, ...n]);
      setBody('');
      setSourceUrl('');
    } catch {
      // Surface via disabled state only for MVP.
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (note: PlaceNote) => {
    setEditingId(note.id);
    setEditBody(note.body);
    setEditSourceUrl(note.sourceUrl ?? '');
  };

  const handleEdit = async (noteId: string) => {
    try {
      const res = await placeNotesApi.update(noteId, {
        body: editBody.trim(),
        sourceUrl: editSourceUrl.trim() || undefined,
      });
      setNotes((n) => n.map((x) => (x.id === noteId ? res.data : x)));
      setEditingId(null);
    } catch {
      // Soft fail.
    }
  };

  const handleDelete = async (noteId: string) => {
    try {
      await placeNotesApi.delete(noteId);
      setNotes((n) => n.filter((x) => x.id !== noteId));
    } catch {
      // Soft fail.
    }
  };

  return (
    <View style={styles.wrap}>
      <Text variant="label" color={theme.colors.textSecondary}>
        Notes
      </Text>

      <View style={styles.form}>
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Add a note…"
          placeholderTextColor={theme.colors.textMuted}
          multiline
          numberOfLines={3}
          style={[styles.input, styles.multiline]}
        />
        <TextInput
          value={sourceUrl}
          onChangeText={setSourceUrl}
          placeholder="Source URL (optional)"
          placeholderTextColor={theme.colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />
        <Button
          label={submitting ? 'Adding…' : 'Add note'}
          loading={submitting}
          disabled={!body.trim()}
          onPress={() => {
            void handleAdd();
          }}
          style={styles.addBtn}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={theme.colors.accent} />
      ) : notes.length === 0 ? (
        <Text variant="caption" color={theme.colors.textMuted}>
          No notes yet.
        </Text>
      ) : (
        <View style={styles.list}>
          {notes.map((note) => (
            <View key={note.id} style={styles.note}>
              {editingId === note.id ? (
                <View style={styles.form}>
                  <TextInput
                    value={editBody}
                    onChangeText={setEditBody}
                    multiline
                    numberOfLines={3}
                    style={[styles.input, styles.multiline]}
                  />
                  <TextInput
                    value={editSourceUrl}
                    onChangeText={setEditSourceUrl}
                    placeholder="Source URL (optional)"
                    placeholderTextColor={theme.colors.textMuted}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                  <View style={styles.editActions}>
                    <Button
                      label="Save"
                      onPress={() => {
                        void handleEdit(note.id);
                      }}
                      style={styles.flex}
                    />
                    <Button
                      label="Cancel"
                      variant="ghost"
                      onPress={() => setEditingId(null)}
                      style={styles.flex}
                    />
                  </View>
                </View>
              ) : (
                <>
                  <Text variant="bodySmall">{note.body}</Text>
                  {note.sourceUrl ? (
                    <Text
                      variant="caption"
                      color={theme.colors.sand[600]}
                      numberOfLines={1}
                      style={styles.source}
                    >
                      {note.sourceUrl}
                    </Text>
                  ) : null}
                  <View style={styles.noteActions}>
                    <Pressable
                      onPress={() => startEdit(note)}
                      accessibilityRole="button"
                      accessibilityLabel="Edit note"
                    >
                      <Text variant="caption" color={theme.colors.sand[300]}>
                        Edit
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        void handleDelete(note.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Delete note"
                    >
                      <Text variant="caption" color="#dc2626">
                        Delete
                      </Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.md,
  },
  form: {
    gap: theme.spacing.sm,
  },
  input: {
    ...theme.typography.bodySmall,
    width: '100%',
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    color: theme.colors.textPrimary,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  addBtn: {
    alignSelf: 'flex-start',
  },
  list: {
    gap: theme.spacing.md,
  },
  note: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  source: {
    marginTop: 2,
  },
  noteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: theme.spacing.lg,
    marginTop: theme.spacing.xs,
  },
  editActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  flex: {
    flex: 1,
  },
});
