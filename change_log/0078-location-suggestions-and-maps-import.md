# 0078 — Location suggestions and Google Maps link auto-fill

- **Date (UTC)**: 2026-12-12
- **PR / Commit**: [#64](https://github.com/annie2409/TravelApp/pull/64)
- **Type**: feat / fix
- **Affects**: frontend, mobile

## Summary
Restores reliable worldwide location autocomplete across New Trip, New/Edit
Activity, Suggest a Place, and Saved Places on both web and mobile. Adds direct
Google Maps link auto-fill (including `maps.app.goo.gl` and `goo.gl/maps` short
links) and removes raw latitude, longitude, and Google Place ID UI inputs while
preserving hidden metadata.

## Why
Web `PlaceSearch` broke when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` was restricted
to Android (`com.wandersync.mobile`) and unbound on App Hosting, while New Trip
and mobile forms lacked autocomplete entirely and exposed raw coordinate fields.

## How
- Added `/api/places/autocomplete` and SSRF-guarded `/api/places/resolve`
  routes backed by Photon/Nominatim OpenStreetMap lookup and hop-by-hop Google
  Maps short-link expansion.
- Rebuilt web `PlaceSearch` and added mobile `LocationSearch` with 250ms
  debounce, abort/stale-response guards, `sessionStorage` Google circuit
  breaker, and automatic Google Maps URL resolution.
- Removed visible Latitude, Longitude, and Google Place ID inputs across mobile
  and web forms; coordinates and `googlePlaceId` resolve behind the scenes via
  selection, Maps URL paste, or save-time lookup.

## Migration / Rollout
None. Optional `GOOGLE_MAPS_SERVER_API_KEY` may be set later; OpenStreetMap
Photon/Nominatim works out of the box.

## Follow-ups
- Provision a dedicated HTTP-referrer-restricted browser Maps key for web
  `MapComponent` tiles on staging.
