import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { changes, prefix, type Reminder } from '@/features/reminders/plan';

const channelId = 'itinerary';
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
    }),
  });
}

export async function permission(ask: boolean) {
  if (Platform.OS === 'android') {
    const channel = await Notifications.setNotificationChannelAsync(channelId, {
      name: 'Itinerary reminders', importance: Notifications.AndroidImportance.HIGH,
    });
    if (channel?.importance === Notifications.AndroidImportance.NONE) return 'denied';
  }
  let status = await Notifications.getPermissionsAsync();
  if (ask && status.status === 'undetermined') {
    status = await Notifications.requestPermissionsAsync();
  }
  return status.granted ? 'granted' : status.status;
}

export async function reconcile(planned: Reminder[], owner?: string) {
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const { cancel, add } = changes(pending, planned);
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const r of add) {
    if (r.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: r.identifier,
      content: { title: r.title, body: r.body, sound: 'default', data: { owner } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId },
    });
  }
}

export async function clearOtherAccounts(owner?: string) {
  for (const request of await Notifications.getAllScheduledNotificationsAsync()) {
    if (request.identifier.startsWith(prefix) && (!owner || request.content.data?.owner !== owner)) {
      await Notifications.cancelScheduledNotificationAsync(request.identifier);
    }
  }
}
