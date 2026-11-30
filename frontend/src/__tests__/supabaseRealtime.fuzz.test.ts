import type { User } from '@/types';
import {
  __resetSupabaseTripRealtimeForTests,
  subscribeSupabaseTrip,
} from '@/lib/supabaseRealtime';

/**
 * Randomized mount/unmount stress for trip realtime channels.
 * Complements supabaseRealtime.test.ts (ordered lifecycle).
 * The mock throws if presence is bound after subscribe() — the old bug.
 */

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
      type: string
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
  id: 'fuzz-user',
  email: 'fuzz@example.test',
  name: 'Fuzz',
  avatar: null,
} as User;

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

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

it('survives randomized multi-trip subscribe/unsubscribe thrashing', async () => {
  const rand = mulberry32(0xc1f022);
  const trips = ['trip-a', 'trip-b', 'trip-c', 'trip-d'];
  const active = new Map<string, Array<() => void>>();

  for (let i = 0; i < 80; i += 1) {
    const tripId = trips[Math.floor(rand() * trips.length)];
    const stack = active.get(tripId) ?? [];
    const shouldUnsub = stack.length > 0 && rand() < 0.55;

    if (shouldUnsub) {
      const stop = stack.pop()!;
      stop();
      if (rand() < 0.4) {
        jest.advanceTimersByTime(100);
        await flush();
      }
    } else {
      const stop = subscribeSupabaseTrip(tripId, user, jest.fn());
      stack.push(stop);
      await flush();
    }
    active.set(tripId, stack);
  }

  for (const stack of active.values()) {
    while (stack.length) {
      stack.pop()!();
      jest.advanceTimersByTime(100);
      await flush();
    }
  }

  expect(channels.filter((channel) => channel.state === 'joined')).toHaveLength(0);
});

it('rejects the old bind-presence-after-subscribe pattern on a joined channel', () => {
  const channel = createChannel('trip:legacy');
  channel.subscribe();
  expect(() => {
    channel.on('presence', { event: 'sync' }, () => undefined);
  }).toThrow(/cannot add 'presence' callbacks/);
});
