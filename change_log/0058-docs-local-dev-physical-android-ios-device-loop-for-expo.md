# 0058 — docs(local-dev): physical Android/iOS device loop for Expo

- **Date (UTC)** 2026-12-06
- **Type** docs

## Summary

Adds a short &#42;&#42;Physical devices&#42;&#42; subsection to &#96;docs/LOCAL&#95;DEV.md&#96; so local Expo work can target a USB Android phone and a physical iPhone.

## Why

&#96;LOCAL&#95;DEV.md&#96; already pointed at Expo Go / Metro but did not list exact device commands, USB debugging / Wi‑Fi prerequisites, or iOS signing blockers for optional &#96;expo run:&#42;&#96;.

## Architecture decisions

Day-to-day mobile expects &#42;&#42;Expo Go&#42;&#42; (root &#96;mobile:dev&#96; / &#96;mobile:android&#96; / &#96;mobile:ios&#96; wrap &#96;expo start&#96;). Custom development builds remain optional (&#96;eas.json&#96; / &#96;npx expo run:ios&#124;android&#96;); &#96;expo-dev-client&#96; is not a dependency today. No native code or app scripts changed.

## Edge cases

Android USB needs platform-tools (&#96;adb&#96;) + USB debugging / trust computer. &#96;npm run mobile:ios&#96; targets the &#42;&#42;simulator&#42;&#42;, not a physical iPhone (Expo Go over Wi‑Fi for phones). Durable native &#96;run:ios --device&#96; installs still need Apple Developer team / provisioning (see &#96;TEST&#95;FLIGHT&#95;AND&#95;STORE&#95;STEPS.md&#96;).

## Sources

[docs/LOCAL&#95;DEV.md](https://github.com/annie2409/TravelApp/blob/f569630a0d113ee31db0dddbb19fc41c052fe19c/docs/LOCAL_DEV.md)

<!-- merged-pr:44 -->
- **Merged at** 2026-12-06T04:54:57.000Z
- **Source** [PR #44](https://github.com/annie2409/TravelApp/pull/44) · [merge commit](https://github.com/annie2409/TravelApp/commit/f569630a0d113ee31db0dddbb19fc41c052fe19c)
