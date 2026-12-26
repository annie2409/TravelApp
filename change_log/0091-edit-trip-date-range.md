# 0091 — Edit trip date range and constrain activities

- **Date (UTC)**: 2026-12-26
- **Type**: feat / fix
- **Affects**: web, mobile, database

## Summary

An Edit dates action in the trip header opens an inclusive date-range editor. Moving the start preserves the trip duration and shifts activities by relative day; travelers can change the end independently. Shortening is blocked if it would strand activities. Activity forms and calendar/list movements use the trip range and consistently update date, day index and ordering.

## Why

Trips could not easily be rescheduled on web, and activity date inputs accepted dates outside the trip while the stored relative day could disagree with the calendar date.

## How

The database enforces date bounds and synchronizes calendar dates with relative days, including older clients and direct API writes. Trip date changes atomically shift activities without changing times, notes, budgets or other booking details. Undated trips can retain unscheduled relative-day drafts. Existing historical rows are not silently rewritten; changing a trip range validates its existing activities first. Private invalidations refresh trip metadata on web.

## Verification

Regression coverage includes moving or shortening a trip, inclusive boundaries, DST-safe day indexing, date/day-index consistency, non-member authorization and the web form controls. Local Node 22 lint, typecheck, 332 Jest tests, production build, 16 existing browser journeys and the new phone-width browser journey passed. Mobile typecheck and foundation/behavior suites passed. The migration passed an isolated embedded PostgreSQL exercise with synthetic trips and RLS; full Supabase CI is the release gate. 
