import { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  View,
} from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { formatRelativeAgo } from '@/features/notifications/relativeTime';
import { buildWebInviteUrl } from '@/features/trips/inviteLink';
import { getApiErrorMessage } from '@/lib/api/result';
import { tripsApi } from '@/lib/api/trips';
import { useCollabStore } from '@/lib/realtime/collabStore';
import type { Trip, TripJoinRequest } from '@/types/trip';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type CollaboratorInviteModalProps = {
  visible: boolean;
  trip: Trip;
  onClose: () => void;
  onMembersChanged?: () => void;
};

export function CollaboratorInviteModal({
  visible,
  trip,
  onClose,
  onMembersChanged,
}: CollaboratorInviteModalProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const joinRequests = useCollabStore((s) => s.joinRequests);
  const setJoinRequests = useCollabStore((s) => s.setJoinRequests);
  const removeJoinRequest = useCollabStore((s) => s.removeJoinRequest);

  const [loadingRequests, setLoadingRequests] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [error, setError] = useState<string>('');

  const inviteUrl = buildWebInviteUrl(trip.inviteCode);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoadingRequests(true);
    setError('');
    tripsApi
      .listJoinRequests(trip.id)
      .then((res) => {
        if (active) setJoinRequests(res.data);
      })
      .catch(() => {
        // Keep existing store state when offline
      })
      .finally(() => {
        if (active) setLoadingRequests(false);
      });
    return () => {
      active = false;
    };
  }, [setJoinRequests, trip.id, visible]);

  const handleShareInvite = async () => {
    try {
      await Share.share({
        title: `Join ${trip.name} on WanderSync`,
        message: `Join "${trip.name}" on WanderSync to plan and edit together:\n${inviteUrl}`,
        url: inviteUrl,
      });
    } catch {
      Alert.alert('Share failed', 'Could not open the invite share sheet.');
    }
  };

  const handleRespond = async (
    req: TripJoinRequest,
    decision: 'APPROVE' | 'DECLINE'
  ) => {
    setActingId(req.id);
    setError('');
    setFeedback('');
    try {
      await tripsApi.respondJoinRequest(req.id, decision);
      removeJoinRequest(req.id);
      if (decision === 'APPROVE') {
        setFeedback(`${req.userName} now has edit access.`);
        onMembersChanged?.();
      } else {
        setFeedback(`Declined request from ${req.userName}.`);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update join request.'));
    } finally {
      setActingId(null);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <Text variant="subheading" style={styles.flex}>Invite Collaborators</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close invite sheet"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Text variant="caption" color={colors.textSecondary}>
                Close
              </Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.inviteCard}>
              <Badge label="Collaborator Link · Edit Access" tone="warm" />
              <Text variant="caption" color={colors.warmSoftFg} style={styles.inviteCopy}>
                Send this invite link to people you want planning with you. Once signed in, they
                immediately get edit access to the itinerary, voting, and chat.
              </Text>
              <Button
                label="Share Collaborator Invite"
                onPress={() => {
                  void handleShareInvite();
                }}
              />
            </View>

            {feedback ? (
              <View style={styles.bannerSuccess}>
                <Text variant="caption" color={colors.status.success.fg}>
                  {feedback}
                </Text>
              </View>
            ) : null}

            {error ? (
              <View style={styles.bannerError}>
                <Text variant="caption" color={colors.status.danger.fg}>
                  {error}
                </Text>
              </View>
            ) : null}

            {/* Pending Join Requests */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text variant="eyebrow" color={colors.textSecondary}>
                  Pending Join Requests
                </Text>
                {joinRequests.length > 0 ? (
                  <Badge
                    label={`${joinRequests.length} waiting`}
                    tone="warning"
                  />
                ) : null}
              </View>

              {loadingRequests && joinRequests.length === 0 ? (
                <Text variant="caption" color={colors.textMuted}>
                  Checking requests…
                </Text>
              ) : joinRequests.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text variant="caption" color={colors.textMuted}>
                    No pending requests. Visitors opening your shared read-only link can request
                    edit access here.
                  </Text>
                </View>
              ) : (
                joinRequests.map((req) => {
                  const busy = actingId === req.id;
                  return (
                    <View key={req.id} style={styles.requestCard}>
                      <View style={styles.requestTop}>
                        <View style={styles.requestUser}>
                          <Text variant="body" color={colors.textPrimary}>
                            {req.userName}
                          </Text>
                          <Text variant="caption" color={colors.textMuted}>
                            {req.userEmail}
                          </Text>
                        </View>
                        <Text variant="caption" color={colors.textMuted}>
                          {formatRelativeAgo(req.createdAt)}
                        </Text>
                      </View>
                      {req.note ? (
                        <Text variant="caption" color={colors.textSecondary}>
                          “{req.note}”
                        </Text>
                      ) : null}
                      <View style={styles.requestActions}>
                        <Button
                          label="Decline"
                          variant="secondary"
                          disabled={busy}
                          onPress={() => {
                            void handleRespond(req, 'DECLINE');
                          }}
                        />
                        <Button
                          label="Approve"
                          loading={busy}
                          disabled={busy}
                          onPress={() => {
                            void handleRespond(req, 'APPROVE');
                          }}
                        />
                      </View>
                    </View>
                  );
                })
              )}
            </View>

            {/* Current Collaborators */}
            <View style={styles.section}>
              <Text variant="eyebrow" color={colors.textSecondary}>
                Trip Collaborators ({trip.members.length})
              </Text>
              {trip.members.map((member) => (
                <View key={member.id} style={styles.memberRow}>
                  <Text variant="body" color={colors.textPrimary} style={styles.flex}>
                    {member.user.name}
                  </Text>
                  <Badge
                    label={member.role === 'OWNER' ? 'Owner' : 'Can edit'}
                    tone={member.role === 'OWNER' ? 'sage' : 'neutral'}
                  />
                </View>
              ))}
            </View>
          </ScrollView>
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
  dismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '85%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.xl,
    borderTopRightRadius: theme.radii.xl,
    borderTopWidth: 1,
    borderColor: theme.colors.borderSubtle,
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing['3xl'],
    gap: theme.spacing.md,
  },
  flex: { flex: 1 },
  headerRow: {
    gap: theme.spacing.sm,
    minHeight: 44,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center' as const,
    alignItems: 'flex-end' as const,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  inviteCard: {
    backgroundColor: theme.colors.warmSoft,
    borderColor: theme.colors.warmSoftBorder,
    borderWidth: 1,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  inviteCopy: {
    lineHeight: 18,
  },
  bannerSuccess: {
    backgroundColor: theme.colors.status.success.bg,
    borderColor: theme.colors.status.success.border,
    borderWidth: 1,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  bannerError: {
    backgroundColor: theme.colors.status.danger.bg,
    borderColor: theme.colors.status.danger.border,
    borderWidth: 1,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  section: {
    gap: theme.spacing.sm,
  },
  sectionHeader: {
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  emptyBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
  requestCard: {
    backgroundColor: theme.colors.canvas,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  requestTop: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing.sm,
  },
  requestUser: {
    flex: 1,
    gap: 2,
  },
  requestActions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  memberRow: {
    gap: theme.spacing.sm,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    backgroundColor: theme.colors.canvas,
    borderColor: theme.colors.borderSubtle,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
});
