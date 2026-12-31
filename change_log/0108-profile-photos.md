# 0108 — Upload profile photos

- **Date (UTC)** 2026-12-31
- **PR / Commit** [Photo editors, migration and tests](https://github.com/annie2409/TravelApp/commit/fd9aa8c415f669f8e438b978b495396a75a718c8)
- **Type** feat
- **Affects** backend, frontend and mobile

## Summary
Travelers can choose a photo from their device, crop it, preview it and save it. They can replace a picture, undo a change or remove the picture to show initials.

## Why
The old form required travelers to host a photo elsewhere and paste its URL.

## How
The browser offers drag, arrow keys and zoom. Mobile uses the system photo library and crop controls. Each client sends only a 320 × 320 JPEG on Save.

The database saves one thumbnail per traveler and updates the profile reference in the same transaction. It limits reads to the owner, trip companions and members reviewing a pending join request. Existing provider pictures still display. Editing a name leaves the photo unchanged.

## Migration / Rollout
Apply `20261231000000_profile_photos.sql` before releasing either client. Mobile needs a new native build with Expo ImagePicker and ImageManipulator. No new keys or storage bucket are required.
