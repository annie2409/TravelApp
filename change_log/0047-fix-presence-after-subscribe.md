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
