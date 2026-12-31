import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  View,
} from 'react-native';

import {
  KeyboardAwareModalSheet,
  KeyboardAwareScrollView,
  KeyboardAwareTextInput,
} from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LocationSearch } from '@/components/ui/LocationSearch';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuthStore } from '@/features/auth/authStore';
import { TripComments } from '@/features/comments/TripComments';
import { getApiErrorMessage } from '@/lib/api/result';
import { votingApi } from '@/lib/api/voting';
import {
  resolveMobilePlaceInput,
  type ResolvedMobilePlace,
} from '@/lib/locationSearch';
import { savedPlaceLocation } from '@/lib/placeGroups';
import {
  isGoogleMapsUrlInput,
  parseGoogleMapsUrl,
  resolveActivityTitle,
} from '@/lib/placeParser';
import { useCollabStore } from '@/lib/realtime/collabStore';
import type { Suggestion } from '@/types/collab';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';
import { PlaceSources, SavedPlacePicker, type PlaceSource } from '@/features/places/SavedPlacePicker';

type Props = {
  tripId: string;
};

export function VotingPanel({ tripId }: Props) {
  const user = useAuthStore((s) => s.user);
  const suggestions = useCollabStore((s) => s.suggestions);
  const addSuggestion = useCollabStore((s) => s.addSuggestion);
  const updateSuggestion = useCollabStore((s) => s.updateSuggestion);
  const deleteSuggestion = useCollabStore((s) => s.deleteSuggestion);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [showAdd, setShowAdd] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const userId = user?.id ?? '';

  const handleVote = async (id: string, value: 1 | -1) => {
    if (votingId) return;
    setVotingId(id);
    try {
      const res = await votingApi.vote(id, value);
      updateSuggestion(res.data);
    } catch (err) {
      Alert.alert(
        'Vote failed',
        getApiErrorMessage(err, 'Could not cast vote.')
      );
    } finally {
      setVotingId(null);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Remove this suggestion?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await votingApi.delete(id);
              deleteSuggestion(id);
            } catch (err) {
              Alert.alert(
                'Could not remove',
                getApiErrorMessage(err, 'Failed to delete suggestion.')
              );
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="heading">Suggestions</Text>
          <Text variant="caption" color={colors.textMuted}>
            Vote for places to visit together
          </Text>
        </View>
        <Button label="Suggest" onPress={() => setShowAdd(true)} />
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.list}>
        {suggestions.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="subheading" color={colors.textSecondary}>
              No suggestions yet
            </Text>
            <Text variant="caption" color={colors.textMuted}>
              Suggest places for the group to vote on
            </Text>
            <Button label="Suggest a place" onPress={() => setShowAdd(true)} />
          </View>
        ) : (
          suggestions.map((s, i) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              rank={i + 1}
              currentUserId={userId}
              onVote={handleVote}
              onDelete={handleDelete}
              isVoting={votingId === s.id}
            />
          ))
        )}
      </KeyboardAwareScrollView>

      <AddSuggestionModal
        userId={userId}
        visible={showAdd}
        tripId={tripId}
        onClose={() => setShowAdd(false)}
        onAdd={addSuggestion}
      />
    </View>
  );
}

function SuggestionCard({
  suggestion: s,
  rank,
  currentUserId,
  onVote,
  onDelete,
  isVoting,
}: {
  suggestion: Suggestion;
  rank: number;
  currentUserId: string;
  onVote: (id: string, value: 1 | -1) => void;
  onDelete: (id: string) => void;
  isVoting: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const myVote = s.votes.find((v) => v.userId === currentUserId);
  const isOwn = s.userId === currentUserId;
  const upCount = s.votes.filter((v) => v.value === 1).length;
  const downCount = s.votes.filter((v) => v.value === -1).length;

  return (
    <Card style={styles.card} padded>
      <View style={styles.cardTop}>
        <View
          style={[
            styles.rank,
            rank === 1 && styles.rank1,
            rank === 2 && styles.rank2,
            rank === 3 && styles.rank3,
          ]}
        >
          <Text
            variant="button"
            color={
              rank === 1
                ? colors.status.warning.fg
                : rank === 3
                  ? colors.warmSoftFg
                  : colors.textPrimary
            }
          >
            {rank}
          </Text>
        </View>
        <View style={styles.cardBody}>
          <View style={styles.titleRow}>
            <Text variant="bodySmall" style={styles.title}>
              {s.title}
            </Text>
            {isOwn ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove suggestion"
                onPress={() => onDelete(s.id)}
                hitSlop={8}
              >
                <Text variant="caption" color={colors.status.danger.fg}>
                  Remove
                </Text>
              </Pressable>
            ) : null}
          </View>
          {s.location ? (
            <Text variant="caption" color={colors.textMuted}>
              {s.location}
            </Text>
          ) : null}
          {s.description ? (
            <Text variant="caption" color={colors.textMuted}>
              {s.description}
            </Text>
          ) : null}

          <TripComments kind="suggestion" tripId={s.tripId} targetId={s.id} />

          <View style={styles.meta}>
            <Text variant="caption" color={colors.textMuted}>
              Suggested by {s.user?.name ?? 'member'}
            </Text>
            <View style={styles.votes}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Downvote"
                disabled={isVoting}
                onPress={() => onVote(s.id, -1)}
                style={[
                  styles.voteBtn,
                  myVote?.value === -1 && styles.voteDownActive,
                ]}
              >
                {isVoting && myVote?.value === -1 ? (
                  <ActivityIndicator size="small" color={colors.status.danger.fg} />
                ) : (
                  <Text
                    variant="caption"
                    color={
                      myVote?.value === -1
                        ? colors.status.danger.fg
                        : colors.textSecondary
                    }
                  >
                    ↓ {downCount}
                  </Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Upvote"
                disabled={isVoting}
                onPress={() => onVote(s.id, 1)}
                style={[
                  styles.voteBtn,
                  myVote?.value === 1 && styles.voteUpActive,
                ]}
              >
                {isVoting && myVote?.value === 1 ? (
                  <ActivityIndicator size="small" color={colors.accentPrimary} />
                ) : (
                  <Text
                    variant="caption"
                    color={
                      myVote?.value === 1
                        ? colors.accentSoftFg
                        : colors.textSecondary
                    }
                  >
                    ↑ {upCount}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}

function AddSuggestionModal({
  userId,
  visible,
  tripId,
  onClose,
  onAdd,
}: {
  userId: string;
  visible: boolean;
  tripId: string;
  onClose: () => void;
  onAdd: (s: Suggestion) => void;
}) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [selectedLocation, setSelectedLocation] =
    useState<(ResolvedMobilePlace & { fromLibrary?: boolean }) | null>(null);
  const [placeSource, setPlaceSource] = useState<PlaceSource | null>(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setPlaceSource(null);
    setTitle('');
    setLocation('');
    setSelectedLocation(null);
    setDescription('');
    setError('');
  };

  const goBack = () => {
    if (placeSource) {
      setPlaceSource(null);
      return;
    }
    reset();
    onClose();
  };

  const submit = async () => {
    if (loading) return;
    if (!title.trim() && !location.trim()) {
      setError('Enter a place name or a location.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      let finalLocation = location.trim();
      let finalLat =
        selectedLocation && Number.isFinite(selectedLocation.lat)
          ? selectedLocation.lat
          : undefined;
      let finalLng =
        selectedLocation && Number.isFinite(selectedLocation.lng)
          ? selectedLocation.lng
          : undefined;
      let finalPlaceId = selectedLocation?.placeId || undefined;
      let resolvedLinkName: string | undefined;

      const isMapsLinkOrPlaceId =
        Boolean(finalLocation) &&
        (isGoogleMapsUrlInput(finalLocation) || /^ChIJ[\w-]+$/.test(finalLocation));

      if (
        finalLocation &&
        !selectedLocation?.fromLibrary &&
        (finalLat == null ||
          finalLng == null ||
          isMapsLinkOrPlaceId)
      ) {
        const resolved = await resolveMobilePlaceInput(finalLocation).catch(
          () => null
        );
        if (resolved) {
          if (isMapsLinkOrPlaceId) {
            resolvedLinkName = resolved.name;
            finalLocation = resolved.address || resolved.name;
          }
          if (resolved.lat != null && resolved.lng != null) {
            finalLat = resolved.lat;
            finalLng = resolved.lng;
          }
          if (!finalPlaceId && resolved.placeId) {
            finalPlaceId = resolved.placeId;
          }
        } else if (isGoogleMapsUrlInput(finalLocation)) {
          const parsed = parseGoogleMapsUrl(finalLocation);
          if (parsed.name) {
            resolvedLinkName = parsed.name;
            finalLocation = parsed.name;
          }
          if (parsed.lat != null && parsed.lng != null) {
            finalLat = parsed.lat;
            finalLng = parsed.lng;
          }
          if (!finalPlaceId && parsed.googlePlaceId) {
            finalPlaceId = parsed.googlePlaceId;
          }
        }
      }

      const finalTitle = resolveActivityTitle({
        title,
        location: finalLocation,
        selectedPlace: selectedLocation
          ? {
              name: selectedLocation.name,
              location: selectedLocation.address || selectedLocation.name,
            }
          : null,
        resolvedLinkName,
      });

      if (!finalTitle) {
        setError('Enter a place name or a location.');
        setLoading(false);
        return;
      }

      const res = await votingApi.create({
        tripId,
        title: finalTitle,
        location: finalLocation || undefined,
        lat: finalLat,
        lng: finalLng,
        placeId: finalPlaceId,
        description: description.trim() || undefined,
      });
      onAdd(res.data);
      reset();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not add suggestion.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={goBack}
    >
      <KeyboardAwareModalSheet onBackdropPress={goBack}>
        <Text variant="subheading" style={styles.modalTitle}>
          {placeSource ? 'Choose a place' : 'Suggest a Place'}
        </Text>
        {placeSource ? (
          <SavedPlacePicker
            key={JSON.stringify([userId, tripId])}
            userId={userId}
            tripId={tripId}
            source={placeSource}
            onSource={setPlaceSource}
            backLabel="Back to suggestion"
            onBack={goBack}
            onSelect={(place) => {
              const saved = savedPlaceLocation(place);
              setSelectedLocation({ ...saved, fromLibrary: true });
              setTitle(saved.name);
              setLocation(saved.address);
              setError('');
              setPlaceSource(null);
            }}
          />
        ) : (
          <KeyboardAwareScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.modalCard}
          >
            {!loading && userId && <PlaceSources source={null} onSource={setPlaceSource} />}
            <TextField
              label="Name"
              accessibilityLabel="Name"
              value={title}
              onChangeText={(val) => {
                setTitle(val);
                setError('');
              }}
              placeholder="e.g. Louvre Museum"
            />
            <LocationSearch
              label="Location"
              value={location}
              onChangeText={(val) => {
                setLocation(val);
                setSelectedLocation(null);
                setError('');
              }}
              onSelect={(place) => {
                setSelectedLocation(place);
                setLocation(place.address || place.name);
                setError('');
                setTitle((prev) => (prev.trim() ? prev : place.name));
              }}
              placeholder="Search for a place or paste a Google Maps link"
            />
            <View>
              <Text variant="label" color={colors.textSecondary}>
                Why visit?
              </Text>
              <KeyboardAwareTextInput
                accessibilityLabel="Why visit?"
                autoFocus={selectedLocation?.fromLibrary}
                value={description}
                onChangeText={setDescription}
                placeholder="Tell the group why this is worth visiting..."
                placeholderTextColor={colors.textMuted}
                keyboardAppearance={isDark ? 'dark' : 'light'}
                multiline
                style={styles.descInput}
              />
            </View>
            {error ? (
              <Text variant="caption" color={colors.status.danger.fg} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            <View style={styles.modalActions}>
              <Button label="Cancel" variant="ghost" onPress={goBack} />
              <Button
                label={loading ? 'Adding…' : 'Add Suggestion'}
                loading={loading}
                disabled={loading}
                onPress={() => void submit()}
              />
            </View>
          </KeyboardAwareScrollView>
        )}
      </KeyboardAwareModalSheet>
    </Modal>
  );
}

const createStyles = (theme: AppTheme) => ({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  list: {
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  empty: {
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing['4xl'],
    borderWidth: 1,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
  },
  card: {
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  cardTop: {
    flexDirection: 'row' as const,
    gap: theme.spacing.md,
  },
  rank: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    backgroundColor: theme.colors.canvas,
  },
  rank1: {
    backgroundColor: theme.colors.status.warning.bg,
    borderColor: theme.colors.status.warning.border,
  },
  rank2: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.border,
  },
  rank3: {
    backgroundColor: theme.colors.warmSoft,
    borderColor: theme.colors.warmSoftBorder,
  },
  cardBody: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  titleRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  title: {
    flex: 1,
    fontFamily: theme.fontFamilies.bodyBold,
  },
  meta: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    gap: theme.spacing.sm,
  },
  votes: {
    flexWrap: 'wrap' as const,
    flexDirection: 'row' as const,
    gap: theme.spacing.sm,
  },
  voteBtn: {
    justifyContent: 'center' as const,
    minHeight: 44,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.canvas,
    minWidth: 56,
    alignItems: 'center' as const,
  },
  voteUpActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accentPrimary,
  },
  voteDownActive: {
    backgroundColor: theme.colors.status.danger.bg,
    borderColor: theme.colors.status.danger.border,
  },
  modalTitle: {
    marginBottom: theme.spacing.lg,
  },
  modalCard: {
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.lg,
  },
  descInput: {
    ...theme.typography.bodySmall,
    marginTop: theme.spacing.sm,
    minHeight: 72,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top' as const,
  },
  modalActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
  },
});
