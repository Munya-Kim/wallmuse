# WallMuse UI/UX review

Owner: the WallMuse UI/UX thread. Reviewed 2026-12-21 on iPhone 13, iPhone SE, iPad Pro 11 (portrait and landscape) screen sizes.
The daily run ships these one at a time from IMPROVEMENTS.md. Items marked **Ask Batsi** change the look and wait for Batsi's OK.

## Design principles
1. **The wall is the hero.** Every screen should give the room picture as much space as possible; controls come up when needed.
2. **Feels at home on iPhone and iPad.** Apple system font, 44 pt touch targets, no Safari zoom jumps, press feedback instead of hover.
3. **One obvious next step.** Hints say what to do next and never cover the thing they talk about.
4. **Our own look.** Keep the familiar idea of bottom tabs, but WallMuse's colours, icons and type are its own, not a copy of Smartist.

## Prioritized findings

### P1: bugs and friction (no visual change)
1. **Safari zooms the page when typing a size.** Inputs are 15 px; iOS zooms anything under 16 px on focus, so the layout jumps every time Width or Height is tapped. Fix: 16 px inputs.
2. **Hover colours stick after a tap** on iPhone/iPad, and buttons give no feedback when pressed. Fix: wrap `:hover` in `@media (hover: hover)` and add a short `:active` press state.
3. **The resize handle is hard to grab with a finger** (hit area 20 px radius at small wall sizes). Fix: hit area at least 22 pt radius on screen whatever the zoom.
4. **After you hang a piece on iPhone, its size and tilt controls are off-screen** below the artwork row, and the card captions are cut off by the tab bar. Fix: scroll the selected-piece panel into view when a piece is selected; add bottom padding to the sheet.
5. **Hint bubbles cover things.** (Shipped 2026-12-25.) The "Now tap an artwork" toast sits over the wall and covers the Export dialog title on iPhone SE. Fix: show toasts just above the sheet, and hide them when a dialog opens.
6. **Rows that scroll sideways give no hint** ("Favorites" and frame cards are clipped with no fade). Fix: soft fade on the clipped edge.
7. Font list starts with Segoe UI (Windows). Put `-apple-system` first so it's always San Francisco on Apple devices.
8. Sheet scroll bounces the whole app on iOS. Fix: `overscroll-behavior: contain` on the sheet.

### P2: layout (Ask Batsi)
9. **Bigger wall on iPhone.** (Approved by Batsi 2026-12-21, built 2026-12-26.) The wall uses about 27% of an iPhone 13 screen, with empty black bands above and below. Proposal: sheet starts short (tabs plus one row) and swipes up for more (merges the existing "swipeable bottom sheet" backlog item).
10. **iPad portrait wastes space.** Wide black bands above and below the wall, sheet takes half the screen. Proposal: on iPad portrait, sheet capped at about a third of the height, wall fills the rest.

### P3: identity and delight (Ask Batsi, mockups first)
11. **WallMuse's own look.** Today's dark UI with a centre "+" button and the AR corner button is close to Smartist. Proposal: two or three mockups of an own style (for example a warm gallery look, own icon set, accent used more sparingly) for Batsi to pick from.
12. Empty state for first launch: a friendly wall with "Add your first artwork" instead of samples only (overlaps "First-launch tips").
13. Light/dark that follows the iPhone setting, once the identity is chosen.
