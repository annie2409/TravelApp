import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { clearOtherAccounts, permission, reconcile } from '@/lib/reminderNotifications';
import { plan, type Preferences, type ReminderTrip } from './plan';

type State = {
  owner?: string;
  prefs: Preferences;
  access?: string;
  error?: string;
  revision: number;
};

export const useReminders = create<State>(() => ({ prefs: {}, revision: 0 }));
const storageKey = (id: string) => 'reminders:v1:' + id;
let queue = Promise.resolve();
let trips: ReminderTrip[] | undefined;
let active: string | undefined;

function enqueue(work: () => Promise<void>) {
  queue = queue.then(work).catch(() => {
    useReminders.setState({ error: 'Could not update reminders. Try again.' });
  });
  return queue;
}

async function update(ask = false) {
  const { owner, prefs } = useReminders.getState();
  if (!owner || owner !== active) return;
  const planned = trips && plan(trips, prefs, Date.now());
  const access = await permission(ask || !!planned?.length);
  if (owner !== active) return;
  useReminders.setState({ access });
  if (access !== 'granted') await reconcile([]);
  else if (planned) await reconcile(planned, owner);
}

export function switchAccount(id?: string) {
  active = id;
  trips = undefined;
  useReminders.setState({ owner: undefined, prefs: {}, access: undefined, error: undefined });
  return enqueue(async () => {
    if (active !== id) return;
    await clearOtherAccounts(id);
    if (!id || id !== active) return;
    const raw = await AsyncStorage.getItem(storageKey(id));
    if (id !== active) return;
    const prefs: Preferences = {};
    if (raw) {
      for (const [key, value] of Object.entries(JSON.parse(raw))) {
        if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 1440) prefs[key] = value;
      }
    }
    useReminders.setState({ owner: id, prefs });
    await update();
  });
}

export function refreshReminders() {
  useReminders.setState(s => ({ revision: s.revision + 1 }));
}

export function setTrips(id: string, data: ReminderTrip[]) {
  if (id === active && !useReminders.getState().owner) void switchAccount(id);
  return enqueue(async () => {
    if (id !== active) return;
    trips = data;
    useReminders.setState({ error: undefined });
    await update();
  });
}

export function choose(key: string, value?: number) {
  const id = useReminders.getState().owner;
  return enqueue(async () => {
    if (!id || active !== id) return;
    const prefs = { ...useReminders.getState().prefs, [key]: value };
    await AsyncStorage.setItem(storageKey(id), JSON.stringify(prefs));
    if (active !== id) return;
    useReminders.setState({ prefs });
    await update(value !== 0);
    if (!trips) refreshReminders();
  });
}
