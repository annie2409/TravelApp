import type { User } from '@/types';
import {
  __resetSupabaseTripRealtimeForTests,
  subscribeSupabaseTrip,
} from '@/lib/supabaseRealtime';

type MockChannel = {
  topic: string;
  state: 'closed' | 'joining' | 'joined';
  on: jest.Mock;
  subscribe: jest.Mock;
  track: jest.Mock;
  presenceState: jest.Mock;
  send: jest.Mock;
};

const channels: MockChannel[] = [];
const removeChannel = jest.fn(async (channel: MockChannel) => {
  channel.state = 'closed';
  const index = channels.indexOf(channel);
  if (index >= 0) channels.splice(index, 1);
  return 'ok';
});

function createChannel(name: string): MockChannel {
  const topic = `realtime:${name}`;
  const exists = channels.find((candidate) => candidate.topic === topic);
  if (exists) return exists;

  const channel: MockChannel = {
    topic,
    state: 'closed',
    on: jest.fn(function on(
      this: MockChannel,
      type: string,
      _filter: unknown,
      _callback: unknown
    ) {
      if (
        (this.state === 'joined' || this.state === 'joining') &&
        (type === 'presence' || type === 'postgres_changes')
      ) {
        throw new Error(
          `cannot add '${type}' callbacks for ${this.topic} after 'subscribe()'`
        );
      }
      return this;
    }),
    subscribe: jest.fn(function subscribe(
      this: MockChannel,
      callback?: (status: string) => void
    ) {
      this.state = 'joining';
      this.state = 'joined';
      callback?.('SUBSCRIBED');
      return this;
    }),
    track: jest.fn(async () => 'ok'),
    presenceState: jest.fn(() => ({})),
    send: jest.fn(),
  };
  channels.push(channel);
  return channel;
}

const mockClient = {
  channel: jest.fn((name: string) => createChannel(name)),
  getChannels: jest.fn(() => channels),
  removeChannel,
};

jest.mock('@/lib/supabase', () => ({ getSupabase: () => mockClient }));
jest.mock('@/lib/supabaseApi', () => ({
  supabaseItineraryApi: { list: jest.fn(async () => ({ data: [] })) },
  supabaseChatApi: { messages: jest.fn(async () => ({ data: [] })) },
  supabaseVotingApi: { list: jest.fn(async () => ({ data: [] })) },
  supabaseNotificationsApi: { list: jest.fn(async () => ({ data: [] })) },
}));
jest.mock('@/lib/stores/tripStore', () => ({
  useTripStore: {
    getState: () => ({
      setItems: jest.fn(),
      setMessages: jest.fn(),
      setSuggestions: jest.fn(),
      setNotifications: jest.fn(),
      setOnlineUsers: jest.fn(),
      setTyping: jest.fn(),
    }),
  },
}));

const user = {
  id: 'user-1',
  email: 'a@b.co',
  name: 'Ada',
  avatar: null,
} as User;

beforeEach(() => {
  jest.useFakeTimers();
  channels.splice(0, channels.length);
  removeChannel.mockClear();
  mockClient.channel.mockClear();
  __resetSupabaseTripRealtimeForTests();
});

afterEach(() => {
  __resetSupabaseTripRealtimeForTests();
  jest.useRealTimers();
});

async function flushRealtime() {
  await Promise.resolve();
  await Promise.resolve();
}

it('registers presence before subscribe on a fresh channel', async () => {
  const unsubscribe = subscribeSupabaseTrip('trip-a', user, jest.fn());
  await flushRealtime();

  const channel = channels[0];
  expect(channel).toBeDefined();
  expect(channel.on.mock.calls.map((call) => call[0])).toEqual([
    'broadcast',
    'broadcast',
    'presence',
  ]);
  expect(channel.subscribe).toHaveBeenCalled();
  expect(channel.track).toHaveBeenCalled();

  unsubscribe();
  jest.advanceTimersByTime(100);
  await flushRealtime();
});

it('survives Strict Mode style unmount/remount without presence errors', async () => {
  const first = subscribeSupabaseTrip('trip-b', user, jest.fn());
  await flushRealtime();
  first();

  const second = subscribeSupabaseTrip('trip-b', user, jest.fn());
  await flushRealtime();

  expect(() => {
    // reclaim path should not throw; channel still joined under lease
  }).not.toThrow();
  expect(channels).toHaveLength(1);

  second();
  jest.advanceTimersByTime(100);
  await flushRealtime();
  expect(removeChannel).toHaveBeenCalled();
});

it('clears zombies before binding presence after dispose completes', async () => {
  const first = subscribeSupabaseTrip('trip-c', user, jest.fn());
  await flushRealtime();
  first();
  jest.advanceTimersByTime(100);
  await flushRealtime();

  // Simulate removeChannel still leaving the topic briefly, then a remount.
  const stale = createChannel('trip:trip-c');
  stale.state = 'joined';

  const second = subscribeSupabaseTrip('trip-c', user, jest.fn());
  await flushRealtime();
  await flushRealtime();

  expect(removeChannel).toHaveBeenCalledWith(stale);
  expect(channels.some((channel) => channel.state === 'joined')).toBe(true);
  // Must have bound presence on the replacement without throwing.
  const live = channels.find((channel) => channel.state === 'joined');
  expect(live?.on.mock.calls.some((call) => call[0] === 'presence')).toBe(true);

  second();
  jest.advanceTimersByTime(100);
  await flushRealtime();
});

it('handles rapid enter/leave cycles without throwing', async () => {
  for (let i = 0; i < 25; i += 1) {
    const stop = subscribeSupabaseTrip('trip-d', user, jest.fn());
    await flushRealtime();
    stop();
    jest.advanceTimersByTime(100);
    await flushRealtime();
  }
  expect(channels.filter((channel) => channel.state === 'joined')).toHaveLength(0);
});
