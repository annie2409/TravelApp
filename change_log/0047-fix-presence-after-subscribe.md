# 0047 — Fix trip presence callbacks after subscribe()

- **Date (UTC)**: 2026-11-30
- **PR / Commit**: (pending)
- **Type**: fix
- **Affects**: frontend | mobile

## Summary

Stops the Render Error `cannot add 'presence' callbacks for realtime:trip:… after
'subscribe()'` when entering and leaving trips quickly on mobile (and the same
race on web).

## Why

Supabase `client.channel(topic)` reuses an in-flight topic while async
`removeChannel` has not finished. Remounts (Strict Mode, offline toggle, rapid
navigation) re-bound `.on('presence')` on an already joined channel and threw.

## Architecture decisions

Refcount trip channel leases with a short dispose delay so remounts reclaim the
live subscription. Before binding handlers, await removal of any zombie topic.
Presence/broadcast handlers still register only before `subscribe()`.

## Edge cases

Concurrent subscribers share one channel. Dispose delay covers Strict Mode; the
zombie wait covers leave→re-enter after teardown started. Typing still uses the
active channel map.

## Migration / Rollout

None. Reload Metro / staging web after merge.

## Follow-ups

None.

## Sources

`frontend/src/lib/supabaseRealtime.ts` · `mobile/src/lib/realtime/tripRealtime.ts` ·
`frontend/src/__tests__/supabaseRealtime.test.ts`

## Sources

[frontend/src/&#95;&#95;tests&#95;&#95;/supabaseRealtime.test.ts](https://github.com/annie2409/TravelApp/blob/85c06af11759cd96bd9fade2f5bab14304cdde4a/frontend/src/__tests__/supabaseRealtime.test.ts) · [frontend/src/lib/supabaseRealtime.ts](https://github.com/annie2409/TravelApp/blob/85c06af11759cd96bd9fade2f5bab14304cdde4a/frontend/src/lib/supabaseRealtime.ts) · [mobile/src/lib/realtime/tripRealtime.ts](https://github.com/annie2409/TravelApp/blob/85c06af11759cd96bd9fade2f5bab14304cdde4a/mobile/src/lib/realtime/tripRealtime.ts)

<!-- merged-pr:32 -->
- **Merged at** 2026-11-30T10:07:05.000Z
- **Source** [PR #32](https://github.com/annie2409/TravelApp/pull/32) · [merge commit](https://github.com/annie2409/TravelApp/commit/85c06af11759cd96bd9fade2f5bab14304cdde4a)
