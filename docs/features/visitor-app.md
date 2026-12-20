---
estado: vivo
---

# Visitor app

The web app that a visitor uses in the museum. It covers FR-01 to FR-11, FR-13 and FR-14.

## Modules

| Folder | What it does |
|---|---|
| `src/catalog/` | The contract, `CatalogRepository` and `Guide`, which holds a museum with its lookups |
| `src/screens/` | Welcome and museum, room, artwork and the screens for errors |
| `src/plan/` | The plan in 3D and flat, its labels, and the list of rooms |
| `src/room/` | The room in 3D. `hang.ts` gives each artwork its place and is a pure function |
| `src/interest/` | What changes with the interest of the visitor: text and priority |
| `src/route/` | Walking times (`graph.ts`) and the route (`planRoute.ts`). Pure functions |
| `src/visit/` | Current room, visited rooms and progress, with the storage |
| `src/audio/` | The recordings of the museum and the voice of the browser |
| `src/search/` | Search in the browser. Pure function |
| `src/ui/` | Shared parts: theme, dialogs, icons, image zoom |

`src/App.tsx` joins the URLs of the README with the screens.

## Plan

- `planScene.ts` prepares one floor: rooms with their state and the lines of the route. The 3D plan and the flat plan draw the same scene.
- The 3D plan is a separate download. The flat plan (SVG) is on the screen while it loads, when the device has no WebGL 2 and when the 3D code fails.
- The plan is a model without a roof. A room has the colour of its collection, a room without a guide is darker, and passages are grey. The current room also has a pin, and a visited one has a check mark.
- Each collection has its name once on a floor, outside the building. Its other rooms have the same colour, and the legend has all the names.
- The flat plan starts whole. On a tall screen it turns, like the 3D plan, and it has its own zoom buttons. It has no names of collections: the legend under it says them.
- The labels are HTML over the drawing, so they keep their size with any zoom. `placeLabels.ts` places them by importance and hides the ones that do not fit. The numbers of the rooms go first, and a picture only takes the space that is left around its number. When the plan turns, a label keeps its place while it fits, a new one needs more space to appear, the places are chosen again every 150 ms, and the labels fade in and out (without fading for reduced motion). The view of a whole floor shows only the pictures of the route and of the must-sees.
- With a route, the first view frames the visitor, the next stop and the walk between them. When the next stop is on another floor, a label says which one where the walk leaves this floor.
- Every room with stairs or a lift has its sign, also when it has both.
- The main artworks have a small picture over their room. It opens the artwork.
- The tools have their own row under the drawing, so they never cover a room.
- One finger turns the plan sideways. Up and down still scroll the page. Each gesture has a button.
- The list under the plan has the same rooms. It is the way in for the keyboard and for screen readers.

## Room in 3D

- The artworks have the size of the data, to scale with each other. An artwork without a size is 1 m high.
- Their place on the wall is not real, because the sources do not give it. `hang.ts` spreads them in order, and the screen says that the place is approximate.
- One finger turns the view. The arrows walk to each artwork, and a tap opens it.
- The walls use the small photos. Only the artwork in front of the visitor has the large one, and each photo leaves the memory with its picture (`photo.ts`).
- The room opens in front of its first artwork, at the distance where that picture fits in the screen.
- "On the walls" lists the same artworks in 2D. It is always there: for the keyboard, for screen readers and for a device without WebGL 2.

## Interest

- The visitor chooses highlights, history, technique or curiosities. The choice stays in the visit.
- It changes the priority of the artworks for the route and the text of each one. Highlights uses the general text and priority.
- On an artwork, the visitor can read the other texts. This does not change the route.

## Route

`planRoute(museum, startRoomId, minutes, interest)` gives an ordered walk from the start room.

The route walks through passages but only stops in galleries.

1. `WalkingGraph` finds the fastest way between two rooms along the connections.
2. The artworks with priority 1 go in first, then 2, then 3. Each step adds the artwork that costs the fewest minutes, with its walk, and skips what does not fit.
3. After each new room, 2-opt reverses parts of the walk while that makes it shorter.

The method is a heuristic: it does not promise the best possible route. It promises that looking and walking never take more than the chosen time, and that the same choice gives the same route.

Assumptions, not measurements: 50 metres per minute, and 1 minute more for stairs or 2 for a lift. The distances come from a schematic plan. The route ends at the last stop, so the way out is not included, and the app says it.

## Visit

- `localStorage` keeps one entry for each museum, `musea:visit:<museumId>`: the current room, the visited rooms, the interest, and the minutes and start of the route. The route is calculated again from that. Nothing leaves the device.
- A room is visited when the visitor enters another one.
- "I am here" sets the current room. So does a room URL that opens the app from outside, which is what a QR code does. A link inside the app, a reload and the back button do not.
- The next stop is the first pending one ahead of the last stop that the visitor reached, also from a room between two stops. The stops that the visitor jumped over come at the end.
- The bar at the bottom asks for one thing at a time: go to the next stop, with its main artwork and its room, then "I am here" on the screen of that room, then the following stop (`stepOf`). After the last one it says "Finish".
- "End" is in the bar on every screen while there is a route. It asks first, and then it forgets the route and its rooms in the storage. The visitor keeps their place and interest, and goes back to the welcome or goes on without a route.

## Audio

- A text with a recording in `museum.audio` plays its file from `public/museums/<museum>/audio/`. The text of a room has one recording for all the interests. The recordings of the Prado come from `scripts/prado/record_audio.py`: run it again after changing a text, and it records only what changed.
- Without a recording, or when it does not load, the voice of the browser reads the text.
- It uses only English voices that are on the device. An online voice would send the text to a third party and need a connection.
- Without such a voice there is no button. The text is always on the screen.
- It reads sentence by sentence. Pause cancels and remembers the sentence, because the native pause does not work on Android. "Continue" repeats the sentence from its start.

## Limits

- The visit lives in one browser. Another phone starts from zero.
- The route does not change when the visitor leaves it. They can end it and plan a new one from the current room.

## Tests

`npm test`: route (time, order, rooms without a connection), whole routes of 30 minutes followed with the bar, visit, storage, arrival from a QR code, audio, interest, labels of the plan, artworks on the walls, catalogue, search, geometry, contrast of the theme and image zoom.

`npm run e2e` (after `npm run build`): the screens in a phone browser, from `tests/e2e/`. Welcome, plan and list, room and its 3D view, artwork and its four interests, audio and the voice of the browser, a whole route, ending halfway, QR addresses, search, addresses that do not exist and the `demo` museum. It also checks 360 px without sideways scroll, accessibility with axe, every artwork of the catalogue and every image and recording served.
