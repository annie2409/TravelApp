import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import {
  refreshUnreadComments,
  useUnreadComments,
} from '@/features/comments/TripCommentUnread';
import { commentsApi } from '@/lib/api/comments';
import { getApiErrorMessage } from '@/lib/api/result';
import { useCollabStore } from '@/lib/realtime/collabStore';
import type { CommentKind, TripComment } from '@/types/collab';
import { theme } from '@/theme/tokens';

type Props = {
  tripId: string;
  targetId: string;
  kind: CommentKind;
};

export function TripComments(props: Props) {
  const [open, setOpen] = useState(false);
  const unread = useUnreadComments(props.kind, props.targetId);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.toggle}
      >
        <Text variant="caption" color={theme.colors.sand[300]}>
          {open ? 'Hide comments' : 'Comments'}
        </Text>
        {unread > 0 ? (
          <View
            style={styles.badge}
            accessibilityLabel={`${unread} unread ${unread === 1 ? 'comment' : 'comments'}`}
          >
            <Text variant="label" color="#ffffff" style={styles.badgeText}>
              {unread > 99 ? '99+' : String(unread)}
            </Text>
          </View>
        ) : null}
      </Pressable>
      {open ? <CommentThread key={props.targetId} {...props} /> : null}
    </View>
  );
}

function CommentThread({ tripId, targetId, kind }: Props) {
  const commentsRevision = useCollabStore((s) => s.commentsRevision);
  const [comments, setComments] = useState<TripComment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [postError, setPostError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setRevision((v) => v + 1);
  }, [commentsRevision]);

  useEffect(() => {
    let cancelled = false;
    void commentsApi
      .list(tripId, kind, targetId)
      .then(({ data }) => {
        if (!cancelled) {
          setComments(data);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(getApiErrorMessage(err, 'Could not load comments.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, kind, targetId, revision]);

  const latestId = comments?.[comments.length - 1]?.id;
  useEffect(() => {
    if (!latestId) return;
    const markRead = () => {
      if (AppState.currentState !== 'active') return;
      void commentsApi
        .markRead(latestId)
        .then(() => refreshUnreadComments(tripId))
        .catch((error) =>
          console.error('Could not mark comments as read', error)
        );
    };
    markRead();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') markRead();
    });
    return () => sub.remove();
  }, [latestId, tripId]);

  const post = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setPostError('');
    try {
      await commentsApi.create(tripId, kind, targetId, content);
      setDraft('');
      setRevision((v) => v + 1);
    } catch (err) {
      setPostError(getApiErrorMessage(err, 'Could not post your comment.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.thread}>
      {loadError ? (
        <Pressable onPress={() => setRevision((v) => v + 1)}>
          <Text variant="caption" color={theme.colors.danger}>
            {loadError} · Retry
          </Text>
        </Pressable>
      ) : null}
      {!loadError && !comments ? (
        <ActivityIndicator color={theme.colors.accent} />
      ) : null}
      {comments?.length === 0 ? (
        <Text variant="caption" color={theme.colors.textMuted}>
          No comments yet.
        </Text>
      ) : null}
      {comments?.map((comment) => (
        <View key={comment.id} style={styles.comment}>
          <Text variant="caption" color={theme.colors.textSecondary}>
            {comment.user?.name ?? 'Trip member'}
          </Text>
          <Text variant="bodySmall">{comment.content}</Text>
        </View>
      ))}
      <TextInput
        accessibilityLabel="Write a comment"
        value={draft}
        onChangeText={setDraft}
        placeholder="Write a comment…"
        placeholderTextColor={theme.colors.textMuted}
        multiline
        maxLength={2000}
        editable={!sending}
        style={styles.input}
      />
      {postError ? (
        <Text variant="caption" color="#b91c1c" accessibilityRole="alert">
          {postError}
        </Text>
      ) : null}
      <Button
        label={sending ? 'Posting…' : 'Post comment'}
        loading={sending}
        disabled={!draft.trim()}
        onPress={() => void post()}
        style={styles.postBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    alignSelf: 'flex-start',
    minHeight: 32,
  },
  badge: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.status.danger.solid,
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0,
    textTransform: 'none',
  },
  thread: {
    gap: theme.spacing.sm,
  },
  comment: {
    backgroundColor: theme.colors.backgroundSecondary,
    borderRadius: theme.radii.sm,
    padding: theme.spacing.sm,
    gap: 2,
  },
  input: {
    ...theme.typography.bodySmall,
    minHeight: 64,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top',
  },
  postBtn: {
    alignSelf: 'flex-start',
    minHeight: 36,
    paddingHorizontal: theme.spacing.lg,
  },
});
