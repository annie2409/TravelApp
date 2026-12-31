import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth/authStore';
import { useKeyboardBottomInset } from '@/hooks/useKeyboardBottomInset';
import { chatApi } from '@/lib/api/chat';
import { getApiErrorMessage } from '@/lib/api/result';
import { useCollabStore } from '@/lib/realtime/collabStore';
import { sendTyping } from '@/lib/realtime/tripRealtime';
import type { Message } from '@/types/collab';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

type Props = {
  tripId: string;
};

type MessageGroup = {
  userId: string;
  userName: string;
  messages: Message[];
  date: Date;
};

function groupMessages(messages: Message[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let current: MessageGroup | null = null;

  for (const msg of messages) {
    const msgDate = new Date(msg.createdAt);
    const sameGroup =
      current &&
      current.userId === msg.userId &&
      msgDate.getTime() -
        new Date(
          current.messages[current.messages.length - 1].createdAt
        ).getTime() <
        5 * 60 * 1000;

    if (sameGroup && current) {
      current.messages.push(msg);
    } else {
      current = {
        userId: msg.userId,
        userName: msg.user?.name ?? 'Traveler',
        messages: [msg],
        date: msgDate,
      };
      groups.push(current);
    }
  }
  return groups;
}

function formatMessageTime(date: Date) {
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (sameDay) return time;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

export function ChatPanel({ tripId }: Props) {
  const user = useAuthStore((s) => s.user);
  const messages = useCollabStore((s) => s.messages);
  const typingUsers = useCollabStore((s) => s.typingUsers);
  const addMessage = useCollabStore((s) => s.addMessage);
  const keyboardInset = useKeyboardBottomInset();
  const { colors, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const listRef = useRef<FlatList<MessageGroup>>(null);

  const userId = user?.id ?? '';
  const userName = user?.name ?? '';
  const grouped = groupMessages(messages);
  const otherTyping = typingUsers.filter((t) => t.userId !== userId);

  useEffect(() => {
    if (grouped.length === 0) return;
    requestAnimationFrame(() => {
      listRef.current?.scrollToEnd({ animated: true });
    });
  }, [grouped.length, messages.length, keyboardInset]);

  const emitTyping = (next: boolean) => {
    if (!userId) return;
    sendTyping(tripId, { userId, name: userName }, next);
  };

  const sendMessage = async () => {
    const content = input.trim();
    if (!content || sending || !userId) return;
    setSendError('');
    setSending(true);
    try {
      const { data } = await chatApi.send(tripId, content);
      addMessage(data);
      setInput('');
      if (isTyping) {
        emitTyping(false);
        setIsTyping(false);
      }
    } catch (error) {
      setSendError(getApiErrorMessage(error, 'Unable to send message.'));
    } finally {
      setSending(false);
    }
  };

  const onChangeText = (value: string) => {
    setInput(value);
    if (!userId) return;
    if (!isTyping) {
      emitTyping(true);
      setIsTyping(true);
    }
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTyping(false);
      setIsTyping(false);
    }, 2000);
  };

  return (
    <View
      style={[
        styles.root,
        keyboardInset > 0 ? { paddingBottom: keyboardInset } : null,
      ]}
    >
      <View style={styles.header}>
        <Text variant="heading">Chat</Text>
        <Text variant="caption" color={colors.textMuted}>
          {messages.length} messages
        </Text>
      </View>

      <FlatList
        ref={listRef}
        data={grouped}
        keyExtractor={(item, index) =>
          `${item.userId}-${item.messages[0]?.id ?? index}`
        }
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodySmall" color={colors.textMuted}>
              No messages yet. Start the conversation!
            </Text>
          </View>
        }
        renderItem={({ item: group }) => {
          const isOwn = group.userId === userId;
          return (
            <View
              style={[styles.group, isOwn ? styles.groupOwn : styles.groupOther]}
            >
              {!isOwn ? (
                <View style={styles.author}>
                  <Avatar name={group.userName} avatar={group.messages[0].user?.avatar} size={22} />
                  <Text variant="caption" numberOfLines={1} color={colors.textMuted} style={styles.authorName}>
                    {group.userName}
                  </Text>
                </View>
              ) : null}
              {group.messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    isOwn ? styles.bubbleOwn : styles.bubbleOther,
                  ]}
                >
                  <Text
                    variant="bodySmall"
                    color={isOwn ? colors.accentPrimaryFg : colors.textPrimary}
                  >
                    {msg.content}
                  </Text>
                </View>
              ))}
              <Text variant="caption" color={colors.textMuted}>
                {formatMessageTime(group.date)}
              </Text>
            </View>
          );
        }}
        ListFooterComponent={
          otherTyping.length > 0 ? (
            <Text variant="caption" color={colors.textMuted}>
              {otherTyping[0].name}
              {otherTyping.length > 1 ? ` +${otherTyping.length - 1}` : ''}{' '}
              typing…
            </Text>
          ) : undefined
        }
      />

      {sendError ? (
        <Text variant="caption" color={colors.status.danger.fg} accessibilityRole="alert">
          {sendError}
        </Text>
      ) : null}

      <View style={styles.composer} accessibilityLabel="Message composer">
        <TextInput
          accessibilityLabel="Message"
          value={input}
          onChangeText={onChangeText}
          placeholder="Type a message..."
          placeholderTextColor={colors.textMuted}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          multiline
          style={styles.input}
          editable={!sending}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={!input.trim() || sending}
          onPress={() => void sendMessage()}
          style={({ pressed }) => [
            styles.send,
            (!input.trim() || sending) && styles.sendDisabled,
            pressed && input.trim() && !sending && styles.sendPressed,
          ]}
        >
          <Text
            variant="button"
            color={
              !input.trim() || sending
                ? colors.disabledFg
                : colors.accentPrimaryFg
            }
          >
            Send
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const createStyles = (theme: AppTheme) => ({
  root: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'baseline' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    justifyContent: 'space-between' as const,
    paddingTop: theme.spacing.lg,
  },
  list: {
    flexGrow: 1,
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  empty: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing['4xl'],
  },
  author: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing.xs,
  },
  authorName: { flexShrink: 1 },
  group: {
    gap: theme.spacing.xs,
    maxWidth: '85%' as const,
  },
  groupOwn: {
    alignSelf: 'flex-end' as const,
    alignItems: 'flex-end' as const,
  },
  groupOther: {
    alignSelf: 'flex-start' as const,
    alignItems: 'flex-start' as const,
  },
  bubble: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.lg,
  },
  bubbleOwn: {
    backgroundColor: theme.colors.accentPrimary,
    borderBottomRightRadius: theme.radii.sm,
  },
  bubbleOther: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.borderSubtle,
    borderBottomLeftRadius: theme.radii.sm,
  },
  composer: {
    flexDirection: 'row' as const,
    alignItems: 'flex-end' as const,
    gap: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.sm,
  },
  input: {
    ...theme.typography.bodySmall,
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    color: theme.colors.textPrimary,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
  },
  send: {
    minHeight: 44,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.accentPrimary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  sendDisabled: {
    backgroundColor: theme.colors.disabledBg,
  },
  sendPressed: {
    backgroundColor: theme.colors.accentPrimaryHover,
  },
});
