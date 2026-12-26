# Trip planning and saved places

## What we tested

The planning question was how a traveler can find a good stop, keep it as an idea, and decide which day to visit. We used the REA CLI with temporary browser profiles, observed public pages, and reviewed the publisher’s mobile previews. Each identifier below is the parent REA evidence ID, not a screenshot filename. The early desktop Chrome runs that stopped during loading are excluded from the findings. A fresh Chromium run loaded the public trip and completed the day selection.

| Question and scope | Observation | Evidence and confidence |
| --- | --- | --- |
| How do people start on [web](https://www.chictrip.com.tw/landing)? | Search and a prominent planning action sit together. Icon shortcuts have text labels. Starting a private plan opened a terms and sign-in dialog. | Answered for signed-out visitors. High confidence. `ev_fd59e29e5439ca418819eb7095c8470e8ca715e10f28c847776e0f9319a80574` and `ev_999d417090fc391f5e89444d100e30efe9a1e21dc251a79c338cd8c8ff677a98` |
| How is a [public trip](https://www.chictrip.com.tw/expertDetail?action=recommendByExpertsDetail&recommendByExpertsDetailId=e7797a43-fa69-465e-94d9-8767205fc748) organized? | [Inspiration](https://www.chictrip.com.tw/expert) has a persistent side menu, search and trip cards. A five-day Sendai itinerary paired an overview and day strip with a map. Selecting day one showed numbered pins and ordered cards with arrival times, dwell times, travel gaps and save controls. | Answered for one public example. High confidence. `ev_5ad13370bbca7b35c45cbb7e6054da5830707eb3457454c8a056f21a5937aa7a` and `ev_61c886c45dd7718c9d9d82fc1ec46c0b704f64c57c52a1d570b4660a6e48193f` |
| What does the [iPhone version](https://apps.apple.com/tw/app/id6443825385) emphasize? | The gallery pairs a route preview with ordered results and a prominent action. Release notes describe type filters and a trip overview. [Apple’s editorial preview](https://apps.apple.com/tw/iphone/story/id1739048497) describes collecting stops before ordering them. | Partial. High confidence in published examples, no native execution. `ev_5ec84ccac604e5457396750ca85cb3790f0b128eae1f19318dd9dad4310c7972` and `ev_22158d4a0eceae08df9e1ed5158803807a7c41368b0c89e42ab85c0bcb111f21` |
| What does the [Android version](https://play.google.com/store/apps/details?id=com.hotaimotor.chicTrip&hl=zh-TW) emphasize? | Google Play promotes themed collections, map filters, route ordering and collaboration. Its preview artwork closely resembles the iPhone gallery. | Partial. High confidence in the published features. Native control placement and platform differences remain unverified. `ev_880eb2836ff7b48f6b205ee5201c60109f635e5820bdcd0fc558d89ceca3a4bc` and `ev_897d6dddf7f1ce355ce668a1b5159c469e3fa54182b6aedca31bfbf5329ca205` |

**Unresolved.** The public material does not establish whether ChicTrip automatically classifies every saved link. We did not accept terms, sign in, create a trip or inspect a native binary.

## How WanderSync uses these observations

- **Find an idea.** Keep one Add action beside search. Use the existing map and itinerary colors for categories. Type headings carry icons, names and counts, so color is optional. Recent restores the original order.
- **Save privately.** Group ideas within the active list. Keep restaurant, café and bar distinctions under Food & drink. Keep fine categories editable. Unknown places stay visible under Other.
- **Decide later.** A trip’s Saved tab uses the same headings as the library. Plan opens the existing activity editor. The traveler reviews date, location and category before creating a shared itinerary entry. Private notes stay in the library.
- **Navigate the plan.** Give phone users labeled destinations and desktop users a side menu. Keep the map, calendar, route planner, collaboration and export controls. Day shortcuts and numbered stops make a long list easier to scan.

These are product decisions for our existing planner. The reference’s advertising, commerce and social feed are outside this refresh.
