# Recent Changes

Context: .agents/read/recent-changes.md

Generated from the [change log](../../change_log/README.md). Open an entry for its full decision record and sources.

### [0114 — Plan trips in one calendar](../../change_log/0114-calendar-agenda.md)

- **Summary** Calendar is the itinerary on web and mobile. Export is in the upper right beside the activity controls on web and the date strip on mobile. The menu still offers Google Maps, calendar files and the trip handbook.
- **Why** Switching views hid transport controls and route planning. One calendar makes those actions available as travelers choose dates and adjust stops.

### [0113 — Plan stays, transfers and reusable trips](../../change_log/0113-trip-planning.md)

- **Summary** Explore days from Overview, open one on the map or show a map beside the itinerary on desktop. Set visit lengths and exact transfers, save a stop privately, copy an itinerary or export a day-by-day handbook. Mobile also supports duplicating a visit.
- **Why** Travelers need to see how much of a day is spent at places and in transit. A flight or train on a timetable can take very different time from a road estimate.

### [0112 — Check Google opening hours in Smart sequence](../../change_log/0112-smart-sequence-place-hours.md)

- **Summary** Smart sequence on web and mobile checks hours for activities with a saved Google place ID and a visit date. The traveler’s saved hours take precedence. Google Maps directions links use the destination ID.
- **Why** A closed venue can invalidate a stop order. The saved ID lets the planner check current schedules without retaining Google opening hours in trips or offline snapshots.

### [0111 — Trip transport settings and itinerary timelines](../../change_log/0111-trip-transport-timeline.md)

- **Summary** Set the default transport in Trip settings. Web and mobile itineraries show numbered stops with travel time and mode between them. Select the travel row to change just that leg or return to the trip default.
- **Why** A selector beside Plan route made its scope unclear. Travelers need to see how they get to the next stop and whether there’s enough time.

### [0110 — Show itinerary comment totals](../../change_log/0110-itinerary-comment-counts.md)

- **Summary** Itinerary threads start collapsed. Each activity shows “No comments”, “1 comment” or the total, with a separate unread badge. Travelers can open an empty thread to post the first comment.
- **Why** The unread badge disappears after reading. Travelers still need to see which activities have a discussion.

### [0109 — Smart sequence on trip maps](../../change_log/0109-map-smart-sequence.md)

- **Summary** Smart sequence reorders mapped stops in one action on web and mobile. Select a day or arrange each day independently. Undo restores the previous order.
- **Why** Travelers can reduce backtracking around opening hours while keeping their appointments and transport choices.

### [0108 — Upload profile photos](../../change_log/0108-profile-photos.md)

- **Summary** Travelers can choose a photo from their device, crop it, preview it and save it. They can replace a picture, undo a change or remove the picture to show initials.
- **Why** The old form required travelers to host a photo elsewhere and paste its URL.

### [0107 — Suggest a place from My Places](../../change_log/0107-suggest-saved-places.md)

- **Summary** Suggest a Place now offers My Places and Saved for this trip. Selecting a place fills in the editable name and location, then moves focus to Why visit?
- **Why** Travelers can propose places they already saved without finding them on a map again or copying an address.

### [0106 — Choose saved places in Add Activity](../../change_log/0106-activity-saved-places.md)

- **Summary** Add Activity now lets travelers search Saved for this trip or My Places by name, address or category. Choosing a place fills an editable draft. Manual entry remains available.
- **Why** Travelers planning a specific day or time can use a place they already saved without leaving the itinerary, importing it into the trip or typing the address again.

### [0105 — Budget checkbox and currency dropdown](../../change_log/0105-budget-toggle.md)

- **Summary** Set budget reveals optional amount and currency fields in both activity forms. The mobile currency dropdown opens above the form without moving the other fields.
- **Why** Most activities can be planned without a price. The inline picker occupied much of the form and only showed the first 30 matches.

### [0104 — Import Google Maps places from a trip](../../change_log/0104-trip-google-maps-import.md)

- **Summary** Saved for this trip accepts Google Maps place links and selected pins from public My Maps collections. Each saved place also appears in My Saved Places.
- **Why** Travelers can collect places while planning without switching to their library and then searching for the places again.

### [0103 — Remove mapped location counts](../../change_log/0103-remove-map-counts.md)

- **Summary** Remove location totals from the trip map header and day filters on mobile and web.
- **Why** The count took up a line above the map and repeated information in the filters.

### [0102 — Date mobile itinerary list headings](../../change_log/0102-list-day-dates.md)

- **Summary** Each dated itinerary list section shows the day number followed by its date.
- **Why** Travelers can match activities to dates without switching to the calendar.

### [0101 — Hide map theme names](../../change_log/0101-map-theme-labels.md)

- **Summary** Remove the palette name from trip maps in both appearances.
- **Why** The theme name looked like a place label and distracted from trip information.

### [0100 — Optional activity budgets and currencies](../../change_log/0100-optional-trip-budget.md)

- **Summary** Show the activity location and time before its optional budget. A missing currency leaves only the dollar amount. A blank amount hides the entire budget.
- **Why** Travelers need to see where and when to go first. They may know the price without recording a currency or want to leave the cost unset.

### [0099 — Custom trip notification timing](../../change_log/0099-trip-notification-settings.md)

- **Summary** Trip settings now has a Trip notifications button with the current reminder timing. Tap it to inherit the profile default, turn reminders off, get notified at activity start, or enter hours and minutes before an activity.
- **Why** The inline picker crowded the settings menu and restricted travelers to preset intervals.

### [0098 — Group trip settings and exports and align phone controls](../../change_log/0098-mobile-trip-controls.md)

- **Summary** Trip settings gathers date editing, invitations, sharing and mobile trip reminders. Export groups calendar and map actions. List and Calendar stay visible alongside Export.
- **Why** Separate export controls touched the view switch, and different insets made the controls difficult to scan. On narrow screens, secondary actions pushed trip content down or covered nearby targets.

### [0097 — Add a trip to a phone calendar](../../change_log/0097-device-calendar.md)

- **Summary** Travelers can add all itinerary stops and transportation to a writable device calendar, including a synced Google account, without importing a file.
- **Why** A file import adds friction on phones. Calendar selection keeps the destination account explicit.

### [0096 — Preserve the Android reminder database constructor](../../change_log/0096-android-reminder-startup.md)

- **Summary** Keep the WorkManager database constructor available in optimized Android releases.
- **Why** The reminder APK crashed on a Pixel 6 before the app opened. Room creates WorkDatabase_Impl by reflection. The R8 removal report showed its public constructor was missing even though the class name survived.

### [0095 — Bring the splash airplane to app icons and headers](../../change_log/0095-airplane-brand.md)

- **Summary** The smiling plane from the loading screen now appears on app launchers, browser tabs and in the app header. The original splash still shows the full route and map.
- **Why** The detailed scenery was difficult to read at launcher size. The wireframe globe in headers also made the app look different after opening it.
