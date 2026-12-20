---
estado: vivo
---

# Design

**Idea:** a dark room where the artworks give the light. The visitor already stands in the museum, so the app starts with its pictures and not with its own brand.

- **The welcome.** One artwork fills the screen and the light goes on. The visitor chooses time and interest and starts. Nothing on it asks them to choose a museum.
- **Colour means collection.** Each collection has one colour on the plan, in the legend and on the walls of its rooms and artworks. No other part of the app has a colour.
- **White is the visitor.** Their place, their route, their next step and the main button are warm white.
- **Fixed lightness.** `src/ui/theme.ts` takes only the hue and part of the saturation from the data and sets the lightness. The text keeps a contrast of 4.5:1 with any museum and any collection, and a test checks it.
- **The number over the door.** Visitors look for room numbers, so they are the largest text of a room.
- **Short first.** A room shows its first sentence, and the rest opens on request.
- **The label.** Facts of an artwork are on a paper label beside it, with square corners and black print.
- **Type.** One family, Commissioner. Its flare axis makes the titles look cut in stone. The app serves the font files (SIL Open Font License).
- **Few movements.** The light of the welcome, the walk between artworks in a room, and the picture that travels to its own screen. With reduced motion, none of them.
- **One hand.** The place of the visitor and the next stop are in a bar at the bottom. Buttons are at least 44 px high.

Do not add cards with icons, gradients as decoration or colours that do not mean a collection.
