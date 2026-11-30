/**
 * Mobile trip realtime lifecycle + fuzz checks for CI.
 * Fails on the old "presence after subscribe" source pattern and
 * exercises a lease/zombie mock that mirrors production rules.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'src/lib/realtime/tripRealtime.ts');
const source = fs.readFileSync(sourcePath, 'utf8');

assert.match(source, /\.on\(\s*['"]presence['"]/, 'presence handler must be registered');
assert.match(source, /\.subscribe\s*\(/, 'subscribe() must be called');

const presenceIdx = source.indexOf(".on('presence'");
const subscribeIdx = source.indexOf('.subscribe(');
assert.ok(presenceIdx >= 0 && subscribeIdx >= 0, 'presence/subscribe markers missing');
assert.ok(
  presenceIdx < subscribeIdx,
  'presence callbacks must be registered before subscribe() (old bug pattern)'
);
assert.match(source, /getChannels\s*\(/, 'zombie topic cleanup via getChannels is required');
assert.match(source, /DISPOSE_DELAY_MS/, 'dispose delay lease is required');
assert.match(
  source,
  /__resetTripRealtimeForTests/,
  'test reset hook must remain for unit/fuzz harnesses'
);

/** Executable mock of the Supabase channel reuse rules. */
function createChannelMock() {
  /** @type {Map<string, any>} */
  const byTopic = new Map();

  function create(name) {
    const topic = `realtime:${name}`;
    if (byTopic.has(topic)) return byTopic.get(topic);
    const channel = {
      topic,
      state: 'closed',
      handlers: [],
      on(type) {
        if (
          (this.state === 'joined' || this.state === 'joining') &&
          (type === 'presence' || type === 'postgres_changes')
        ) {
          throw new Error(
            `cannot add '${type}' callbacks for ${this.topic} after 'subscribe()'`
          );
        }
        this.handlers.push(type);
        return this;
      },
      subscribe(cb) {
        this.state = 'joining';
        this.state = 'joined';
        cb?.('SUBSCRIBED');
        return this;
      },
      track: async () => 'ok',
    };
    byTopic.set(topic, channel);
    return channel;
  }

  return {
    channel: create,
    getChannels: () => [...byTopic.values()],
    async removeChannel(channel) {
      channel.state = 'closed';
      byTopic.delete(channel.topic);
      return 'ok';
    },
  };
}

function mulberry32(seed) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mirrors the lease + zombie-clear subscribe contract used in tripRealtime.ts */
function createLeaseSubscribe(client) {
  const leases = new Map();
  const DISPOSE_DELAY_MS = 75;

  function release(tripId) {
    const lease = leases.get(tripId);
    if (!lease) return;
    lease.refs -= 1;
    if (lease.refs > 0) return;
    if (lease.disposeTimer) clearTimeout(lease.disposeTimer);
    lease.disposeTimer = setTimeout(() => {
      const current = leases.get(tripId);
      if (!current || current.refs > 0) return;
      leases.delete(tripId);
      current.stop();
    }, DISPOSE_DELAY_MS);
  }

  function subscribe(tripId) {
    const existing = leases.get(tripId);
    if (existing) {
      if (existing.disposeTimer) {
        clearTimeout(existing.disposeTimer);
        existing.disposeTimer = undefined;
      }
      existing.refs += 1;
      return () => release(tripId);
    }

    let disposed = false;
    let channel;
    const topic = `realtime:trip:${tripId}`;
    const lease = {
      refs: 1,
      disposeTimer: undefined,
      stop: () => {
        disposed = true;
        if (channel) void client.removeChannel(channel);
      },
    };
    leases.set(tripId, lease);

    const start = async () => {
      for (;;) {
        if (disposed) return;
        const zombie = client.getChannels().find((c) => c.topic === topic);
        if (!zombie) break;
        await client.removeChannel(zombie);
      }
      if (disposed) return;
      channel = client.channel(`trip:${tripId}`);
      channel
        .on('broadcast')
        .on('presence')
        .subscribe(() => undefined);
    };
    void start();
    return () => release(tripId);
  }

  return { subscribe, leases };
}

async function flush() {
  await Promise.resolve();
  await Promise.resolve();
}

async function runFuzz() {
  const client = createChannelMock();
  const { subscribe, leases } = createLeaseSubscribe(client);
  const rand = mulberry32(0x71f022);
  const trips = ['m-a', 'm-b', 'm-c'];
  /** @type {Map<string, Array<() => void>>} */
  const active = new Map();

  for (let i = 0; i < 60; i += 1) {
    const tripId = trips[Math.floor(rand() * trips.length)];
    const stack = active.get(tripId) ?? [];
    if (stack.length > 0 && rand() < 0.55) {
      stack.pop()();
      if (rand() < 0.5) {
        await new Promise((r) => setTimeout(r, 90));
        await flush();
      }
    } else {
      stack.push(subscribe(tripId));
      await flush();
    }
    active.set(tripId, stack);
  }

  for (const stack of active.values()) {
    while (stack.length) {
      stack.pop()();
      await new Promise((r) => setTimeout(r, 90));
      await flush();
    }
  }

  assert.equal(leases.size, 0, 'all leases should release after fuzz');
  assert.equal(
    client.getChannels().filter((c) => c.state === 'joined').length,
    0,
    'no joined channels should remain'
  );

  // Prove the mock still rejects the legacy pattern.
  const legacy = client.channel('trip:legacy');
  legacy.subscribe();
  assert.throws(
    () => legacy.on('presence'),
    /cannot add 'presence' callbacks/
  );
}

await runFuzz();
console.log('mobile realtime lifecycle + fuzz checks passed');
