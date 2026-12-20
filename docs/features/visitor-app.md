---
estado: vivo
---

# Visitor app

The web app that a visitor uses in the museum. It covers FR-01 to FR-11.

## Modules

| Folder | What it does |
|---|---|
| `src/catalog/` | The contract, `CatalogRepository` and `Guide`, which holds a museum with its lookups |
| `src/screens/` | Home, museum, room, artwork and the screens for errors |
| `src/plan/` | The plan in 3D and flat, and the list of rooms |
| `src/route/` | Walking times (`graph.ts`) and the route (`planRoute.ts`). Pure functions |
| `src/visit/` | Current room, visited rooms and progress, with the storage |
| `src/audio/` | The voice of the browser |
| `src/search/` | Search in the browser. Pure function |
| `src/ui/` | Shared parts: theme, dialogs, icons, image zoom |

`src/App.tsx` joins the URLs of the README with the screens.

## Plan

- `planScene.ts` prepares one floor: rooms with their state and the lines of the route. The 3D plan and the flat plan draw the same scene.
- The 3D plan is a separate download. The flat plan (SVG) is on the screen while it loads, when the device has no WebGL 2 and when the 3D code fails.
- A room is current, next, visited or open, and a gallery or a passage. Each case has its own colour and height. The current room also has a pin, and a visited one has a check mark.
- The tools have their own row under the drawing, so they never cover a room.
- One finger turns the plan sideways. Up and down still scroll the page. Each gesture has a button.
- The list under the plan has the same rooms. It is the way in for the keyboard and for screen readers.

## Route

`planRoute(museum, startRoomId, minutes)` gives an ordered walk from the start room.

The route walks through passages but only stops in galleries.

1. `WalkingGraph` finds the fastest way between two rooms along the connections.
2. The artworks with priority 1 go in first, then 2, then 3. Each step adds the artwork that costs the fewest minutes, with its walk, and skips what does not fit.
3. After each new room, 2-opt reverses parts of the walk while that makes it shorter.

The method is a heuristic: it does not promise the best possible route. It promises that looking and walking never take more than the chosen time, and that the same choice gives the same route.

Assumptions, not measurements: 50 metres per minute, and 1 minute more for stairs or 2 for a lift. The distances come from a schematic plan. The route ends at the last stop, so the way out is not included, and the app says it.

## Visit

- `localStorage` keeps one entry for each museum, `musea:visit:<museumId>`: the current room, the visited rooms, and the minutes and start of the route. The route is calculated again from that. Nothing leaves the device.
- A room is visited when the visitor enters another one.
- "I am here" sets the current room. So does a room URL that opens the app from outside, which is what a QR code does. A link inside the app, a reload and the back button do not.
- The next stop is the first pending one ahead of the last stop that the visitor reached, also from a room between two stops. The stops that the visitor jumped over come at the end.

## Audio

- It uses only English voices that are on the device. An online voice would send the text to a third party and need a connection.
- Without such a voice there is no button. The text is always on the screen.
- It reads sentence by sentence. Pause cancels and remembers the sentence, because the native pause does not work on Android. "Continue" repeats the sentence from its start.

## Limits

- The visit lives in one browser. Another phone starts from zero.
- The route does not change when the visitor leaves it. They can end the visit and plan a new one from the current room.

## Tests

`npm test`: route (time, order, rooms without a connection), visit, storage, arrival from a QR code, audio, catalogue, search, geometry, contrast of the theme and image zoom. The end-to-end tests are a separate task.
