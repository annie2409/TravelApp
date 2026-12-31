import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { routeForNotification } from '@/features/notifications/notificationRoutes';
import { useNotificationsStore } from '@/features/notifications/notificationsStore';
import { formatRelativeAgo } from '@/features/notifications/relativeTime';
import { useUserNotifications } from '@/features/notifications/useUserNotifications';
import { notificationsApi } from '@/lib/api/notifications';
import type { Notification } from '@/types/notification';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { AppTheme } from '@/theme/tokens';

const TYPE_ICONS: Record<string, string> = {
  ACTIVITY_ADDED: '📍',
  ITINERARY_EDITED: '✏️',
  NEW_MESSAGE: '💬',
  MEMBER_JOINED: '👋',
  TRIP_EDITED: '🗺️',
  SUGGESTION_CHANGED: '💡',
  ACTIVITY_COMMENT: '💬',
  SUGGESTION_COMMENT: '💬',
  JOIN_REQUESTED: '🙋',
  JOIN_REQUEST_APPROVED: '🎉',
  JOIN_REQUEST_DECLINED: 'ℹ️',
};

function BellIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function NotificationBell() {
  const router = useRouter();
  const notifications = useNotificationsStore((s) => s.notifications);
  const markRead = useNotificationsStore((s) => s.markRead);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);

  useUserNotifications();

  const unread = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
    if (unread === 0) return;
    try {
      await notificationsApi.readAll();
      markAllRead();
    } catch {
      // keep inbox open; badge stays until next refresh
    }
  };

  const handleNotificationPress = async (n: Notification) => {
    setOpen(false);
    if (!n.read) {
      try {
        await notificationsApi.read(n.id);
        markRead(n.id);
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }
    router.push(routeForNotification(n));
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.bellButton}
      >
        <BellIcon color={colors.textSecondary} />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text
              variant="caption"
              color={colors.accentPrimaryFg}
              style={styles.badgeText}
            >
              {unread > 9 ? '9+' : String(unread)}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <Modal
        visible={open}
        animationType="fade"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text variant="subheading">Notifications</Text>
              {unread > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark all read"
                  style={styles.readButton}
                  onPress={() => {
                    void handleMarkAllRead();
                  }}
                >
                  <Text variant="caption" color={colors.accentText}>
                    Mark all read
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
            >
              {notifications.length === 0 ? (
                <View style={styles.empty}>
                  <Text variant="body" color={colors.textMuted}>
                    All caught up!
                  </Text>
                </View>
              ) : (
                notifications.slice(0, 20).map((n) => (
                  <Pressable
                    key={n.id}
                    accessibilityRole="button"
                    onPress={() => {
                      void handleNotificationPress(n);
                    }}
                    style={[styles.row, !n.read && styles.rowUnread]}
                  >
                    <Text variant="body" style={styles.icon}>
                      {TYPE_ICONS[n.type] || '🔔'}
                    </Text>
                    <View style={styles.rowBody}>
                      <Text variant="body" color={!n.read ? colors.accentSoftFg : colors.textPrimary}>
                        {n.message}
                      </Text>
                      <Text variant="caption" color={colors.textMuted}>
                        {formatRelativeAgo(n.createdAt)}
                      </Text>
                    </View>
                    {!n.read ? <View style={styles.dot} /> : null}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (theme: AppTheme) => ({
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    position: 'relative' as const,
  },
  badge: {
    position: 'absolute' as const,
    top: theme.spacing.xs,
    right: theme.spacing.xs,
    minWidth: 16,
    height: 16,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentPrimary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700' as const,
    lineHeight: 12,
  },
  backdrop: {
    flex: 1,
    backgroundColor: theme.colors.scrim,
    justifyContent: 'flex-start' as const,
    alignItems: 'flex-end' as const,
    paddingTop: 72,
    paddingHorizontal: theme.spacing.lg,
  },
  sheet: {
    width: '100%' as const,
    maxWidth: 360,
    maxHeight: '70%' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden' as const,
    ...theme.shadows.md,
  },
  sheetHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing.sm,
    minHeight: 52,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  readButton: {
    minHeight: 44,
    justifyContent: 'center' as const,
  },
  list: {
    maxHeight: 360,
  },
  listContent: {
    flexGrow: 1,
  },
  empty: {
    paddingVertical: theme.spacing['3xl'],
    alignItems: 'center' as const,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderSubtle,
  },
  rowUnread: {
    backgroundColor: theme.colors.accentSoft,
  },
  icon: {
    marginTop: 2,
  },
  rowBody: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.accentPrimary,
    marginTop: 6,
  },
});
