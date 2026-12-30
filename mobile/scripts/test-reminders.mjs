import assert from 'node:assert/strict';
import { changes, minutes, plan } from '../src/features/reminders/plan.ts';

const event = { id: 'a', title: 'Museum', startTime: '10:00', dayIndex: 0, timeZone: 'Asia/Tokyo' };
const trip = { id: 't', name: 'Tokyo', startDate: '2027-01-01', endDate: '2027-01-02', items: [event] };
const now = Date.parse('2026-12-31T00:00Z');
const schedule = (patch = {}, prefs = {}, range = {}) =>
  plan([{ ...trip, ...range, items: [{ ...event, ...patch }] }], prefs, now);
const prefs = { default: 15, 'trip:t': 20, 'event:a': 5 };
assert.equal(minutes({}, 't', 'a'), 30);
assert.equal(minutes(prefs, 't', 'a'), 5);
assert.equal(minutes(prefs, 't', 'b'), 20);
assert.equal(minutes(prefs, 'x', 'b'), 15);
assert.equal(minutes({ default: 0, 'trip:t': 10 }, 't', 'a'), 10);
assert.equal(schedule({}, { ...prefs, 'event:a': 0 }).length, 0);
assert.equal(schedule({}, { 'trip:t': 0 }).length, 0);
const [first] = schedule();
assert.equal(first.at, Date.parse('2027-01-01T00:30Z'));
assert.equal(schedule({}, prefs)[0].at, first.at + 25 * 60000);
assert.equal(schedule({ dayIndex: 1 })[0].at, first.at + 86400000);
assert.equal(plan([trip], {}, first.at).length, 0);
assert.equal(schedule({}, {}, { startDate: null }).length, 0);
for (const patch of [{ startTime: '00:15' }, { date: '2027-01-03' }, { startTime: null },
  { startTime: '25:00' }, { status: 'Cancelled' }, { dayIndex: 2 }]) {
  assert.deepEqual(schedule(patch), []);
}
assert.equal(schedule({ startTime: '00:30' }).length, 1);
const spring = { startDate: '2027-03-14', endDate: '2027-03-14' };
const ny = { timeZone: 'America/New_York', startTime: '02:15' };
assert.deepEqual(schedule(ny, {}, spring), []);
assert.equal(schedule({ ...ny, startTime: '03:15' }, {}, spring)[0].at, Date.parse('2027-03-14T06:45Z'));
const pending = [{ identifier: first.identifier, content: first }, { identifier: 'other', content: {} }];
assert.deepEqual(changes(pending, [first]), { cancel: [], add: [] });
assert.deepEqual(changes(pending, []), { cancel: [first.identifier], add: [] });
for (const next of [schedule({ title: 'Lunch' }), schedule({}, prefs)]) {
  assert.deepEqual(changes(pending, next), { cancel: [first.identifier], add: next });
}
const many = Array.from({ length: 70 }, (_, i) => ({ ...first, identifier: 'itinerary:' + i }));
assert.deepEqual(changes(pending, many).add, many.slice(0, 59));
console.log('Itinerary reminder tests passed');

// Exercise the real preference store and Expo adapter against device doubles.
const { registerHooks } = await import('node:module');
const storage = new Map();
const alarms = new Map([['unrelated', { identifier: 'unrelated', content: {} }]]);
let status = 'undetermined';
let requests = 0;
globalThis.reminderTestDevice = {
  setNotificationHandler() {},
  AndroidImportance: { HIGH: 4, NONE: 0 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  async setNotificationChannelAsync() { return { importance: 4 }; },
  async getPermissionsAsync() { return { status, granted: status === 'granted' }; },
  async requestPermissionsAsync() { requests++; status = 'granted'; return this.getPermissionsAsync(); },
  async getAllScheduledNotificationsAsync() { return [...alarms.values()]; },
  async scheduleNotificationAsync(entry) { alarms.set(entry.identifier, entry); },
  async cancelScheduledNotificationAsync(id) { alarms.delete(id); },
  async getItem(key) { return storage.get(key); },
  async setItem(key, value) { storage.set(key, value); },
};
const modules = {
  'react-native': 'export const Platform = { OS: "android" }',
  'expo-notifications': 'export const { ' + Object.keys(globalThis.reminderTestDevice).join(',') + ' } = globalThis.reminderTestDevice',
  '@react-native-async-storage/async-storage': 'export default globalThis.reminderTestDevice',
};
const hooks = registerHooks({
  resolve(name, context, next) {
    if (modules[name]) return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(modules[name]) };
    if (name === './plan' || name === '@/features/reminders/plan') return next(new URL('../src/features/reminders/plan.ts', import.meta.url).href, context);
    if (name === '@/lib/reminderNotifications') return next(new URL('../src/lib/reminderNotifications.ts', import.meta.url).href, context);
    return next(name, context);
  },
});
const { switchAccount, setTrips, choose, useReminders } = await import('../src/features/reminders/store.ts');
hooks.deregister();
const realNow = Date.now;
Date.now = () => now;
await switchAccount('alice');
assert.equal(requests, 0);
await setTrips('alice', [trip]);
assert.equal(useReminders.getState().error, undefined);
assert.equal(requests, 1);
assert.equal(alarms.get(first.identifier).trigger.date.getTime(), first.at);
await choose('default', 15);
await choose('trip:t', 20);
await choose('event:a', 0);
assert.equal(alarms.size, 1);
await choose('event:a');
assert.equal(alarms.size, 2);
assert.equal([...alarms.values()][1].trigger.date.getTime(), first.at + 600000);
await switchAccount();
assert.deepEqual([...alarms.keys()], ['unrelated']);
await switchAccount('bob');
assert.deepEqual(useReminders.getState().prefs, {});
await setTrips('alice', [trip]);
assert.equal(alarms.size, 1);
await switchAccount('alice');
assert.deepEqual(useReminders.getState().prefs, { default: 15, 'trip:t': 20 });
status = 'denied';
await setTrips('alice', [trip]);
assert.equal(alarms.size, 1);
assert.equal(requests, 1);
Date.now = realNow;
delete globalThis.reminderTestDevice;
console.log('Reminder lifecycle tests passed');

// The release shrinker must preserve the constructor Room calls by reflection.
const { mkdtemp, mkdir, writeFile, readFile, rm } = await import('node:fs/promises');
const { tmpdir } = await import('node:os');
const { join } = await import('node:path');
const { default: withWorkManagerDatabase } = await import('../plugins/withWorkManagerDatabase.js');
const app = JSON.parse(await readFile(new URL('../app.json', import.meta.url), 'utf8'));
assert.ok(app.expo.plugins.includes('./plugins/withWorkManagerDatabase'));
const android = await mkdtemp(join(tmpdir(), 'reminder-prebuild-'));
try {
  await mkdir(join(android, 'app'));
  const file = join(android, 'app', 'proguard-rules.pro');
  await writeFile(file, '# existing rules\n');
  const mod = withWorkManagerDatabase({}).mods.android.dangerous;
  for (let i = 0; i < 2; i++) {
    await mod({ modRequest: { platformProjectRoot: android }, modResults: {} });
  }
  const rules = await readFile(file, 'utf8');
  assert.ok(rules.startsWith('# existing rules'));
  assert.equal(rules.split('-keep class androidx.work.impl.WorkDatabase_Impl { public <init>(); }').length, 2);
} finally {
  await rm(android, { recursive: true, force: true });
}
console.log('Android reminder release configuration passed');
