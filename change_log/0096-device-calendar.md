# 0096 — Add a trip to a phone calendar

- **Date (UTC)**: 2026-12-30
- **PR / Commit**: Pending
- **Type**: feat
- **Affects**: mobile, frontend

## Summary
Travelers can add all itinerary stops and transportation to a writable device calendar, including a synced Google account, without importing a file.

## Why
A file import adds friction on phones. Calendar selection keeps the destination account explicit.

## How
Web and native exports share event construction. On mobile, travel uses the scheduled gap between consecutive timed stops on the same day. Expo Calendar asks for access on demand. The selected calendar is checked for matching titles and times so retries can skip existing events. The app reports failures separately. This copies the itinerary once. Changes do not update or remove previous events.

## Migration / Rollout
Rebuild native apps for calendar permissions and Expo Calendar. No database changes.
