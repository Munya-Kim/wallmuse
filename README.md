# WallMuse

See your artwork hanging on a wall at real size before you sell, print or frame it. Built for iPhone and iPad (Safari), and it also works on a computer.

## Put it on your iPhone or iPad
1. Open the WallMuse link in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Open WallMuse from its new icon. It runs full screen like an app.

Your artworks, room photos and projects are stored on that device only.

WallMuse also opens without internet. Open it once from its icon while you are online first. Every room you have opened stays on the device; a room you have never opened needs internet the first time.

## How to use it
- **Bottom panel (iPhone)**: it starts short so the wall gets the space. Swipe it up, or tap the small bar at its top, for all the controls. Swipe down to make it short again. Changing tabs also makes it short.
- **+ button**: add a photo of your artwork, crop it, then type its real size.
- **Artwork**: your library of artworks with their sizes. It starts with the WallMuse logo as an example, which you can delete. Tap a + spot on the wall, then tap an artwork to hang it there. Tap ⋮ to rename, resize, crop or delete. Select a piece on the wall and its size, tilt and other controls come into view; tap the Artwork tab again to go back to the library.
- **Print sizes**: under Width and Height, tap 8 x 10, 11 x 14, 16 x 20, 18 x 24 or 24 x 36 to set a standard size in one tap. It turns to suit a wide or tall picture. A picture of another shape is made as big as fits, with nothing stretched or cut off, and a note says which crop would fill it.
- **Artwork details and wall label**: tap ⋮ on an artwork, then **Artist, price and wall label** to write the artist, medium, year and price next to its title and size. Turn on **Show a wall label beside it** to hang a small card with those details next to the piece, on the wall and in saved pictures. Empty fields are left out, and the price can be kept off the card. The card is drawn larger than a real one so it can be read, and it moves to a free spot by itself. A new artwork starts with the artist you used last.
- **Room light**: in the built-in rooms your art takes on the light of the wall behind it (sun patches, dim corners, warm lamps), and its shadow falls the same way as the room's own shadows. Turn it off for a piece with the Room light switch to see its exact colours.
- **Straighten**: a new photo that is tilted or taken at an angle is straightened for you: the app finds the edges of the painting, makes them square and leaves the wall out. If an edge is off, or the painting wasn't found, tap Straighten in the crop window and drag the four dots onto its corners. Reset (under Crop) brings back the whole photo.
- **Interiors**: pick a room (All, My interiors, Favorites). "≈ ... in" is the estimated size of the wall in the picture. Tap the heart to favourite. Add your own room photo. Under it:
  - **Views**: Straight or Angled. The 3D rooms (the first ones in the list) have a real second view from the side.
  - **Colors**: repaint the wall in any built-in room. Shadows, sun patches and wall texture stay. Not available on your own room photos.
  - **Scale**: how wide the wall is, so sizes are true to life.
- **Frames**: No frame (with side colour: pick, image wrap, white, black), Gallery frames with mats, Float frames and Classic frames. Adjust frame width, mat and mat colour.
- **Lining pieces up**: drag a piece close to a tidy spot and it clicks into place, with orange lines to show why: the middle of the wall, the middle or edge of another piece (so tops can be level), or equal gaps between pieces. Keep dragging to leave the spot. The arrow keys move a piece without snapping. The lines never show in saved pictures.
- **Undo and redo**: the two curved arrows at the top take back or bring back moves, sizes, crops, frames, layouts, rooms and wall colours, one step at a time (Ctrl+Z and Ctrl+Shift+Z on a keyboard, or Cmd on a Mac or iPad). Steps are kept until you close the app, start a new mockup or open a project. Deleting an artwork or room photo can't be undone.
- **Layouts**: single, side by side, stacked, three in a row, grids and salon walls. Change the space between pieces.
- **AR button**: camera view that shows your art over your real wall (needs the web link, not the file).
- **Save picture**: Wide, Square or Portrait image. On iPhone and iPad tap **Save to Photos**, then **Save Image**. You can also touch and hold the picture in the dialog. Pick **White background** there to save one painting by itself on plain white, with no room, frame or shadow and in its exact colours. The same picture is under ⋮ on any artwork, as **Save on white**, so it doesn't have to be on the wall.
- **Messages**: short tips and confirmations show at the bottom of the room picture, just above the controls, and go away when you open a window or the menu.
- **Menu (☰)**: project name, Save project, My projects, New mockup.

All sizes are in inches.

## Files
- `index.html`, `styles.css`, `app.js`: the app
- `scenes.js`: the code that shows photo rooms, plus the old drawn rooms, which are no longer offered and only kept for projects saved with one
- `warp.js`: the maths that straightens photos
- `detect.js`: finds the painting's four corners in a photo
- `sw.js`: makes the app work without internet. If you add a file that `index.html` loads, add it to the list at the top
- `rooms/`: the photo rooms. `rooms.js` lists each one with its wall size, what that size was worked out from, and the photo credit. Pictures are from Unsplash and Pexels under their free licences
- `rooms/light.js`: how light falls on the wall of each room. Made by `tools/make-light.py`; run it again after adding a room
- `rooms/walls.js`: where the painted wall is in each room, for wall colours. Made by `tools/make-walls.py`
- `rooms/rooms3d.js`: WallMuse's own 3D rooms, built to exact size. Each has `rooms/<room>.js` (the picture, its wall cut-out and its light) and `rooms/<room>-angled.js` (the side view)
- `tools/rooms3d/`: how those rooms are made. `rooms.py` describes each room, `lib.py` is the furniture and material kit, `scans.py` adds scanned materials and models from Poly Haven (free, CC0; get them with `fetch_assets.py`), `render.py` renders a room with Blender (`pip install bpy`) and `pack.py` turns the renders into the files above
- `manifest.json`, `icon-180.png`, `icon-512.png`: home screen icon
