# 0107 — Suggest a place from My Places

- **Date (UTC)** 2026-12-31
- **PR / Commit** [Picker and tests](https://github.com/annie2409/TravelApp/commit/b781e56cce47c286e1a9ff47b30a08d239d2074d)
- **Type** feat
- **Affects** frontend and mobile

## Summary
Suggest a Place now offers My Places and Saved for this trip. Selecting a place fills in the editable name and location, then moves focus to Why visit?

## Why
Travelers can propose places they already saved without finding them on a map again or copying an address.

## How
- Web and mobile reuse the Add Activity picker and load the personal library when it opens. Search matches names, addresses and categories.
- A selection copies the name, address, available coordinates and provider ID into a draft. A missing address falls back to the place name. Editing the location clears the saved map details.
- Going back keeps the draft. Switching places keeps the reason. Only Add Suggestion shares the suggestion with the group. Notes, tags and list memberships stay private.

## Migration / Rollout
No database or configuration changes. The feature uses the existing places and voting APIs.
