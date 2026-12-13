# 0085 — Remove "Optional with location" copy from activity and suggestion forms

- **Date (UTC)**: 2026-12-13
- **PR / Commit**: `cursor/remove-optional-with-location-3235`
- **Type**: fix
- **Affects**: frontend | mobile

## Summary

Removed the `"Optional with location"` label hint and instructional placeholder copy across Add Activity, Edit Activity, and Suggest a Place forms on Web (`frontend/`) and Mobile (`mobile/`). Leaving Activity Name blank when a Location is provided still automatically defaults to the primary location name, and leaving both blank still prompts the user.

## Why

The secondary `"Optional with location"` badge and `"Defaults to location name if left blank"` placeholder cluttered the Activity Name and Name fields across web modals and narrow mobile sheets when the fallback already works seamlessly in the background.

## How

- Removed `"Optional with location"` helper spans and restored concise example placeholders (`e.g. Visit Eiffel Tower` and `e.g. Louvre Museum`) in `frontend/src/components/itinerary/AddItemModal.tsx`, `EditItemModal.tsx`, and `frontend/src/components/voting/VotingPanel.tsx`.
- Removed `hint="Optional with location"` and restored concise placeholders in `mobile/src/features/itinerary/ItemFormModal.tsx` and `mobile/src/features/voting/VotingPanel.tsx`, and cleaned up the now-unused `hint` prop from `mobile/src/components/ui/TextField.tsx`.
- Preserved `extractPrimaryLocationName`, `resolveActivityTitle`, and `prepareMobileActivitySubmission` fallback and empty-form validation behavior, and updated Jest, mobile Node, and Playwright tests.

## Migration / Rollout

None.
