# 0087 — Mobile keyboard visibility across modals and typing surfaces

- **Date (UTC)**: 2026-12-13
- **PR / Commit**: [PR #73](https://github.com/annie2409/TravelApp/pull/73)
- **Type**: fix
- **Affects**: mobile

## Summary
Eliminates software-keyboard overlap across Add/Edit Activity (`Notes` and all form fields) and every other typing surface in `mobile/`, while preserving the flush Chat composer from PRs #59 and #61.

## Why
On Android `<Modal>` / edge-to-edge windows, `KeyboardAvoidingView` (`behavior={undefined}`) did not lift modal sheets above Gboard, and on both iOS and Android `ScrollView` failed to scroll lower fields (`Notes`, CTAs) or keep scrolling as multiline inputs grew taller while typing.

## How
- Added pure geometry/scroll helpers in `mobile/src/lib/keyboard/keyboardAwareScroll.ts` and live `useKeyboardMetrics` (`mobile/src/hooks/useKeyboardMetrics.ts`).
- Built `KeyboardAwareModalSheet`, `KeyboardAwareScrollView`, and `KeyboardAwareTextInput` (`mobile/src/components/keyboard/`), wired automatically through `TextField`.
- Upgraded every modal and screen with `TextInput`s: `ItemFormModal`, `CreateTripModal`, `JoinTripModal`, `VotingPanel` (`AddSuggestionModal` + suggestion comments), `ItineraryPanel` + `TripComments`, `YoutubeImportModal`, `AddPlaceModal`, `MapsImportModal`, `PlaceDetailScreen` + `NoteList`, `PlacesScreen`, `SharedTripScreen`, `LoginScreen` (`Screen`), and `ProfileScreen`.
- Added unit and surface-contract tests in `mobile/scripts/test-keyboard-aware-scroll.mjs`.

## Migration / Rollout
None. Rebuild/reinstall the mobile binary or reload JS bundle.

## Follow-ups
None.
