---
estado: vivo
---

# Design

**Idea:** the app is the wall where the pictures hang. Old masters hang on painted walls, so each museum paints the app with its own colour. The artworks are the only other colour on the screen.

- **Lobby and galleries.** The home page is an unpainted, light wall. Each museum is a painted one.
- **One colour from the museum.** `src/ui/theme.ts` takes the hue of `accentColor` and gives it fixed lightness. The text keeps a contrast of 4.5:1 with any colour, and a test checks it. Only the next stop has another hue, so it stands out.
- **The number over the door.** Visitors look for room numbers, so they are the largest text.
- **The label.** Facts of an artwork are on a paper label beside it, with square corners and black print.
- **Type.** One family, Commissioner. Its flare axis makes the titles look cut in stone. The text uses the plain sans. The app serves the font files (SIL Open Font License).
- **One movement.** The picture travels from the wall of its room to its own screen. With reduced motion, it does not.
- **One hand.** The place of the visitor and the next stop are in a bar at the bottom. Controls are at least 44 px high.

Do not add cards with icons, gradients as decoration or a second accent colour.
