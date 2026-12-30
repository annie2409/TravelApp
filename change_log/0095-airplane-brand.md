# 0095 — Bring the splash airplane to app icons and headers

- **Date (UTC)** 2026-12-30
- **PR / Commit** [#83](https://github.com/annie2409/TravelApp/pull/83)
- **Type** feat
- **Affects** frontend, mobile

## Summary

The smiling plane from the loading screen now appears on app launchers, browser tabs and in the app header. The original splash still shows the full route and map.

## Why

The detailed scenery was difficult to read at launcher size. The wireframe globe in headers also made the app look different after opening it.

## How

- Give the plane a larger face, bolder outline and the same warm background as the splash.
- Keep the Android adaptive foreground inside the launcher mask and cut details out of the silhouette for themed icons.
- Use a transparent plane alongside the app name on both clients. Preserve an accessible label when the wordmark is hidden.
- Check launcher background colors, transparent header artwork and favicon sizes in the existing icon suites.

## Migration / Rollout

Native apps need a rebuild. Existing Android checkouts can use the standard launcher sync script. The web icons ship with the Next.js build.
