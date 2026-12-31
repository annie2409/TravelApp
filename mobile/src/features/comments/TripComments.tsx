import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { KeyboardAwareTextInput } from '@/components/keyboard';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import {
  refreshCommentCounts,
  useCommentCounts,
} from '@/features/comments/TripCommentCounts';
import { commentsApi } from '@/lib/api/comments';
import { getApiErrorMessage } from '@/lib/api/result';
import { useCollabStore } from '@/lib/realtime/collabStore';
import type { CommentKind, TripComment } from '@/types/collab';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';
import { commentToggleLabel } from './commentToggleLabel';

type Props = {
  tripId: string;
  targetId: string;
  kind: CommentKind;
};

export function TripComments(props: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const { total, unread } = useCommentCounts(props.kind, props.targetId);
  const activity = props.kind === 'activity';
  const label = commentToggleLabel(open, activity ? total : undefined);

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={unread ? `${label}, ${unread} unread` : label}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.toggle}
      >
        {activity && (
          <Svg width={14} height={14} viewBox="0 0 16 16">
            <Path d={open ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'} stroke={colors.accentText}
              fill="none" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        )}
        <Text variant="caption" color={colors.accentText}>{label}</Text>
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text variant="label" color={colors.status.danger.solidFg} style={styles.badgeText}>
              {unread > 99 ? '99+' : String(unread)}{activity && ' unread'}
            </Text>
          </View>
        ) : null}
      </Pressable>
      {open ? <CommentThread key={props.targetId} {...props} /> : null}
    </View>
  );
}

function CommentThread({ tripId, targetId, kind }: Props) {
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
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
        .then(() => refreshCommentCounts(tripId))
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
      refreshCommentCounts(tripId);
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
          <Text variant="caption" color={colors.status.danger.fg}>
            {loadError} · Retry
          </Text>
        </Pressable>
      ) : null}
      {!loadError && !comments ? (
        <ActivityIndicator color={colors.accent} />
      ) : null}
      {comments?.length === 0 ? (
        <Text variant="caption" color={colors.textMuted}>
          No comments yet.
        </Text>
      ) : null}
      {comments?.map((comment) => (
        <View key={comment.id} style={styles.comment}>
          <Text variant="caption" color={colors.textSecondary}>
            {comment.user?.name ?? 'Trip member'}
          </Text>
          <Text variant="bodySmall">{comment.content}</Text>
        </View>
      ))}
      <KeyboardAwareTextInput
        accessibilityLabel="Write a comment"
        value={draft}
        onChangeText={setDraft}
        placeholder="Write a comment…"
        placeholderTextColor={colors.textMuted}
        keyboardAppearance={isDark ? 'dark' : 'light'}
        multiline
        maxLength={2000}
        editable={!sending}
        style={styles.input}
      />
      {postError ? (
        <Text variant="caption" color={colors.status.danger.fg} accessibilityRole="alert">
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

const createStyles = (theme: AppTheme) => ({
  wrap: {
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderSubtle,
    gap: theme.spacing.sm,
  },
  toggle: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.sm,
    alignSelf: 'flex-start' as const,
    minHeight: 44,
  },
  badge: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.status.danger.solid,
    alignItems: 'center' as const,
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0,
    textTransform: 'none' as const,
  },
  thread: {
    gap: theme.spacing.sm,
  },
  comment: {
    backgroundColor: theme.colors.canvas,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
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
    backgroundColor: theme.colors.inputBg,
    color: theme.colors.textPrimary,
    textAlignVertical: 'top' as const,
  },
  postBtn: {
    alignSelf: 'flex-start' as const,
    minHeight: 36,
    paddingHorizontal: theme.spacing.lg,
  },
});
