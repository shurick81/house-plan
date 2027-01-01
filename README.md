Model of my new house

An interactive 3D model of the house, built with [three.js](https://threejs.org) and [Vite](https://vite.dev).

## Run locally

```sh
npm install
npm run dev        # dev server with hot reload, at http://localhost:5173
```

To check the production build locally:

```sh
npm run build      # outputs static files to dist/
npm run preview    # serves dist/ at http://localhost:4173
```

## Deploy to GitHub Pages

Every push to `main` builds the site and publishes it at https://www.sapozhkov.net/house-plan/ (`.github/workflows/pages.yml`). This needs Settings > Pages > Source set to "GitHub Actions".

## Deploy to Cloudflare Pages

Connect the repository in Cloudflare Pages with these settings:

- Build command: `npm run build`
- Build output directory: `dist`

Or deploy from your machine: `npx wrangler pages deploy dist`

## Structure

Two pages share one description of the house:

- `src/house-data.js`: **the house itself**: sizes, walls, storeys, doors and windows, in meters. Edit this file and both the 3D model and the floor plans change to match.
- `src/fixtures.js`: builds detailed fixtures (the kitchen island and cabinets, the balcony, the patio) from the house data, for both pages and Blender

- `src/finishes.js`: every shared material: colours, and the patterns for parquet, tiles, plaster and wallpaper. Rooms pick theirs with `finish` in the house data.
- `src/surfaces.js`: works out which finish goes on which piece of wall, floor and ceiling, for the 3D page and Blender
- `src/textures.js`, `scripts/textures.js`: draw the patterns and write them as images to `public/textures/` (not in git). This runs by itself before `npm run dev`, `npm run build` and `npm run blender`.

3D model (`index.html`, served at `/`):

- `src/main.js`: scene, camera, lights, controls
- `src/house.js`: builds the 3D model from the house data
- `src/tour.js`: the camera tour: the points it passes, walking speeds and what it looks at
- `src/photo-view.js`: where each of the seller's photos was taken from
- `src/compare.js`: the slider between the Blender render and the photo (`public/views/<view>-render.jpg` and `-photo.jpg`). Views are named after their camera, as in `ground-kitchen_u099_v687_h114_t026`: cm from the left wall (u), from the garden wall (v) and above the floor (h), and degrees clockwise from the garden direction (t)
- `src/timeline.js`: the play/pause and scrub bar
- `src/camera-link.js`: links to an exact camera view (the "Copy view" button)
- `src/wire.js`: the lines and white surfaces of the wireframe view
- `src/sun.js`: the sun's position in Stockholm for a date and local time (Swedish summer time included)
- `src/style.css`: styles

Floor plans (`plan.html`, served at `/plan.html`):

- `src/plan.js`: draws each floor as an SVG from the house data
- `src/plan.css`: styles

Blender model (`blender/`, needs [Blender](https://www.blender.org) 5 and, for the video, ffmpeg):

- `npm run blender`: rebuilds `blender/house.blend` from the house data. This overwrites the file, so save your own Blender edits under another name.
- `npm run blender:render`: also renders the animation to `blender/house.mp4`
- `blender/export.js`: writes `house.json` using the web pages' own code (inner walls, camera tour, sun positions)
- `blender/house.py`: builds the scene, materials and animation
- `blender/stills.py`: three realistic stills of the living room (about 3 minutes): `blender -b blender/house.blend -P blender/stills.py`
- `blender/photo-match.py`: the render for the photo comparison (under 2 minutes): `blender -b blender/house.blend -P blender/photo-match.py -- kitchen` (or another view in `src/photo-view.js`)
- `blender/view.js`, `blender/view.py`: renders the exact view in a link copied from the 3D page, with its date and time: `npm run blender:view -- "<link>"` (the quotes matter). Writes to `blender/views/`.
- `blender/render.sh`: renders the frames in parallel and makes the video

## Iterations

1. A box: 12 m long × 6 m wide × 6 m high
2. Walls with thickness: 12 × 6 × 6 m is the inside space; 30 cm walls and a 30 cm roof give an outside size of 12.6 × 6.6 × 6.3 m. A 90 × 210 cm doorway in the right short wall.
3. Two storeys: the ground floor has a 240 cm ceiling and a 30 cm slab above it, leaving 330 cm for the upper floor.
4. A 10-second camera tour from outside, through the door, into the ground floor. A timeline below the model plays and pauses (button or Space), and you can drag it to any moment. While paused, you can orbit freely.
5. A floor plans page showing the ground and upper floors, inside room sizes and the door width. It's drawn from the same house data as the 3D model.
6. Plans turned upright with the entrance at the bottom, plus a compass. The entrance faces north-east (`entranceBearing` in the house data).
7. 3D page only: the house is shown as part of a terraced row (radhus), with 2 houses attached on the left and 11 on the right, seen facing the entrance. Lighting comes from the real sun position in Stockholm for a chosen date and time (1 April, 10:00 by default), plus an ambient light. "Look at the sun" shows the sun as a ball in the sky. The tour starts paused.
8. A classic gable roof (35°, 40 cm eaves) over an attic, with the ridge running along the row. The slab on top of the walls is now the attic floor. The ridge is at 11.08 m, with 4.41 m of attic height under it.
9. Covered entrance recess: a niche cut into the entrance wall, 200 cm wide, 100 cm deep and 230 cm high, enclosed by 30 cm walls. The door (90 × 210 cm) is in its back wall, at the right end, 10 cm from the side wall. It's hinged on the right, with the handle on the left, and shown fully open (90°, outward into the recess) in both the 3D model and the plan. The plan shows it and subtracts it from the ground floor area (69.4 m²).
10. Rooms (zones) from the seller's floor plans (`bottom floor.jpeg`, `upper floor.jpeg`), measured from the drawings (±5–10 cm). The inside size became 6.0 × 12.2 m and the walls 20 cm, to match. Each floor plan shows the inner walls, doorways, patio and balcony, and each room's Swedish and English name, size and area. The 3D model shows each room's name on its floor. The rooms are listed in `zones` in `src/house-data.js`.
11. Owner measurements for the upper floor: Sovrum 1 315 × 423 cm, Sovrum 2 278 × 423, walk-in closets 194 × 126 and 180 × 129, Allrum 600 × 300. The inside length is kept at 12.2 m. The bathroom and stairs are stretched to fill the space between the closets and the Allrum, because their depths aren't measured yet.
12. Tvättstuga (laundry) measured by the owners: 150 × 400 cm inside, placed against the left and entrance walls. The WC and hall are widened to meet it, and the kitchen continues along the left wall down to it.
13. Inside size measured on site: 6.06 × 9.77 m. The seller's drawings turned out to be to scale across but stretched ~26% from garden to entrance, so they are rescaled to 9.77 m. Sizes are now classified: measured on site (facts, stored as `measured` on a zone) or calculated (from the rescaled drawings or the space between measured rooms). The plans mark calculated sizes with ≈, and `checkZones()` warns in the browser console if rooms overlap or no longer match their measurements.
14. Kitchen: two windows in the garden-side wall (widths and positions from the drawing, sill 90 cm and height 130 cm assumed, all marked ≈). Köksö (kitchen island) 315 × 110 cm, 273 cm from the window wall and 170 cm from the left wall. 60 cm deep floor cabinets along the left wall, from 261 cm off the window wall down to the laundry. Built-ins are listed in `fixtures` in `src/house-data.js`. They're drawn on the plan with their measured distances, and as 90 cm high blocks in 3D.
15. The 9.77 m measurement is from the door (inside face of the entrance recess's back wall) to the window wall. The full inside length is therefore ≈10.77 m (9.77 + the recess's 1.00 m reach into the house). The drawings are now rescaled to 10.77 m, which makes them agree with the measured rooms. The ground floor plan shows the measured 9.77 m as its own dimension.
16. Inner walls in 3D, built from the same zones as the floor plans (`innerWalls()` in `src/house-data.js`). Inside the outer walls, any space that isn't a room or a doorway is wall, full storey height. Doorways are open to 2.1 m with wall above. Changing a room in the data changes its walls on both pages.
17. Uteplats (patio) measured 11.3 m out from the garden-side wall, as wide as the house. The balcony runs only along Sovrum 2. Each floor plan now grows to fit its outdoor zones.
18. Upper floor windows: one in each bedroom on the garden-side wall (≈100 cm) and two in the Allrum on the entrance wall (≈140 cm). Positions and widths are from the drawing; a 90 cm sill and 130 cm height are assumed. All are marked ≈.
19. Sovrum 1 window widened to 150 cm (from 0.40 m off the left wall). Sovrum 2 has a ≈71 cm, 210 cm high balcony door beside its window. Only a ground-level door counts as the entrance now, so upper-floor doors don't change the model's orientation. Close dimension labels step a row into the room.
20. Garderob (wardrobe) in the ground floor hall, in the corner between the laundry and WC walls. It's 156 cm long (measured) along the laundry wall and 45 cm narrower than the WC (≈76 cm, calculated because the WC's width is). It's assumed 2.1 m high.
21. Long outdoor zones (deeper than 3.5 m, like the 11.3 m patio) are drawn shortened on the plans: the part next to the house, zigzag break lines, then the far edge. Their labels keep the real size and area. The data is unchanged.
22. Patio door on the ground floor garden wall, between the windows: ≈75 cm, 210 cm high. On the plan it opens from the right (hinge on the plan's left), outward, and it's drawn fully open. Doors set straight in a wall now get a leaf on both pages. The way in is marked explicitly (`entrance: true` on the recess), so other ground-level doors don't change the model's orientation.
23. Blender version of the whole house and row, built from the same house data. One timeline holds two shots: the 10-second tour, with the front door opening on the way, and a day of sun (1 April, 06:00–20:00) seen from the garden. New compared with the web model: a ground floor slab, window frames and glass, the patio and balcony in 3D, and a balcony railing (1.1 m, assumed).
24. Stairs, on both web pages and in Blender: a U-shaped stair with winders in the turn, following the seller's drawings. The upper floor has a stairwell. Their details are in note 43, and in `stairs` in `src/house-data.js`.
25. Blender only: ceiling lamps (positions and brightness assumed), and Cycles stills of the living room in the morning, afternoon and evening of 1 April.
26. The stairs are open toward the living room: no wall, but a handrail on two posts (`open` and `stairs` in `src/house-data.js`).
27. The tour now covers both floors in 51 seconds: outside, around the living room and kitchen, up the stairs, then the Allrum, Sovrum 1 and Sovrum 2. In Blender it's set at 15:30 on 1 April, when the sun shines in from the garden.
28. The kitchen island in detail instead of a block, on both web pages and in Blender: drawers, dishwasher, sink with drainer, tap, hob and a hood up to the ceiling. The outside size and position are still the measured ones. The rest is read off the seller's kitchen photo: standard 60 + 60 + 60 + 80 + 40 cm modules. The living room side isn't in the photo, so it's a plain panel. The neighbours keep plain blocks.
29. The balcony door in Sovrum 2 is a real door on both web pages and in Blender, not just an opening: glazed (as in the street photo), hinged on the plan's left and opening into the room (from the seller's drawing). It's drawn fully open, like the other doors.
30. The balcony is now on the 3D page too, and looks the same there and in Blender: dark wooden slats, a handrail on posts, and a screen toward the neighbour up to the eaves. Its look and proportions are read off the street photo, not measured (`balcony` on the zone in `src/house-data.js`). The neighbours get the same one.
31. Every other house in the row is mirrored, so the balconies meet in pairs, as in the street photo. Ours pairs with the neighbour on the right (facing the entrance). The balcony now reaches the boundary between the two houses: ≈2.98 m wide instead of ≈2.78.
32. The uteplats (patio) is now on the 3D page too, paved, with a low fence ≈60 cm high (given) along both sides and the garden edge. The floor plan shows the fence as a dark line. Its look (dark slats like the balcony's) and the paving are assumed, and there's no gate. See `patio` on the zone in `src/house-data.js`. The neighbours' patios are unknown, so they keep grass.
33. The boxed-in beam (Takbalk) over the island, with its light track and three spotlights, read off the seller's kitchen photo and scaled by the measured island: ≈38 cm wide, underside ≈2.11 m above the floor. Past the hood it gets thinner and runs to the garden wall. Its hall end isn't in the photo; it's assumed to stop at the wardrobe. The spotlights really light the island in 3D (on the web page, brighter than in reality, so they show by day). The plan shows it dashed.
34. Photo comparison on the 3D page. The tour (now 56 seconds) backs up to where the seller's kitchen photo was taken, pauses, and a slider fades between a Blender render and the photo. "Compare with a real photo" goes straight there. The camera was worked out from points in the photo: 0.99 m from the left wall, 6.87 m from the garden wall, 1.14 m up, level, 25.6° to the right of the garden direction, 81° × 60° view. For this render only, the walls and ceiling are painted as in the photo.
35. Three more of the seller's photos to compare with: the living room and kitchen from the hall, the kitchen island, and the sofa wall. The tour (now 61 seconds) pauses at each, and "Compare with a real photo" goes to the next one. The cameras were worked out as for the kitchen photo and agree with the model to about 3–5 pixels (median) in 3000 pixel wide photos. They're good to roughly 10 cm, because some depths rest on unmeasured details (the island's toe-kick, ceiling joints).
36. The sun controls on the 3D page are hidden behind a sun icon. "Copy view", next to the timeline, copies a link to the exact view at any moment, also while the tour plays: camera position and direction, lens, and the sun's date and time. Opening the link shows that view, and `npm run blender:view` renders it in Blender.
37. The kitchen cabinets along the left wall in detail instead of a block, on both web pages and in Blender. From the garden end: 2.00 m of floor cabinets with a worktop, dark tiles and wall cabinets, then tall cabinets up to the ceiling: oven and microwave, fridge-freezer, and two pantry cabinets. Read off the seller's photos, not measured: standard 40 and 60 cm widths, which fit the photo within a few cm and fill the measured run with 4 cm to spare at the laundry wall. The oven's underside is hidden in the photos, so a standard 60 cm high oven is assumed. The neighbours keep plain blocks.
38. Real finishes on the walls, floors and ceilings of every room, the same on the 3D page and in Blender: oak parquet, hall, laundry and bathroom tiles, the dining area's plaster wall, the navy wall around the laundry door, the landing's leaf wallpaper and each room's wall colour. Colours are sampled from the seller's photos and corrected by nearby white paint, so they're estimates; patterns are drawn by code, with tile and plank sizes judged by eye. No photo shows the toilet's floor, the storage or the closets, so those are assumed. The 3D page now has a ground floor instead of grass indoors. The photo comparison no longer paints the walls specially.
39. The toilet room's washbasin and toilet, on both web pages and in Blender. Read off the seller's WC photo, not measured: sizes follow from its wall tiles, assumed 20 × 20 cm. The basin has its bulging bowl, slotted panel, tap, drain and water pipes. Only the toilet's lid and cistern are in the photo, so its foot is assumed. The radiator and wall mirror aren't in the model yet. Fixtures can now have curved parts (`rings` in `src/fixtures.js`).
40. The toilet room's photo is the first stop of the tour (now 64 seconds) and the first under "Compare with a real photo". The camera was worked out from the basin wall's corners and dark tiles, and the lens from the photo's metadata (18 mm). It's less exact than the others, because the room's size is approximate. Little daylight gets in under the entrance's roof, so its render keeps the assumed ceiling lamp on, in daylight's colour (`lamps` in `src/photo-view.js`). Also new: the shallow mirror cabinet above the toilet, on both web pages (dashed on the plan) and in Blender. Its position and left door are read off the photo, the rest off the owners' video, not measured.
41. The sun icon on the 3D page is now a view settings icon. Its panel switches between the realistic view and a wireframe: a black and white line drawing of our house alone, with white surfaces that hide what's behind them. The sun controls are in the same panel, and hidden in the wireframe, which has no light. "Copy view" links remember the wireframe (`wire=1`); `npm run blender:view` ignores it.
41. The toilet room's frosted window, in the entrance recess's back wall beside the front door (`windows` on the recess in `src/house-data.js`), on all pages and in Blender. Read off the photo and the owners' video, not measured: opening ≈55 × 50 cm, 1.48 m above the floor. It only fits if the room is narrower than it was drawn, so the room is now ≈0.89 m wide instead of ≈1.21, as on the seller's drawing, and its doorway moved 15–28 cm toward the entrance. That leaves ≈44 cm between the toilet room and the laundry, drawn as solid wall; what's there is unknown. At the toilet room's stop, "Play video" shows the owners' video (`<view>-video.mp4`; sound and location data removed).
42. The toilet room's lamp: a bar with three spotlights above the washbasin, on both web pages and in Blender. Judged by eye from the owners' video, not measured. It lights the room on the 3D page, where hardly any daylight gets in. It's switched off in the render for the photo comparison, which was taken by daylight (`off` in `src/photo-view.js`).
43. The stairs as they really are, on both web pages and in Blender, read off the owners' video and the seller's photos, not measured: 15 pine treads (16 risers of ≈16.9 cm), white boards along the sides, and a wall between the flights. Three separate white, round handrails sit on steel brackets: one on two square posts on the open side, one on the end wall and one along the upper flight. The foot, the lower rail and its post agree with the seller's photo from the hall to within a few cm; the other rails are judged by eye. Assumed: the height of the low wall upstairs, the upper rail's second bracket and how the posts meet the floor.
44. The hall from the seller's photo toward the entrance, on both web pages and in Blender, and as a stop of the tour (now 68 seconds) and under "Compare with a real photo". Read off the photo, not measured:
    - The wardrobe has two sliding mirror doors under a double track. They really reflect, also on the 3D page (`reflects` in `src/fixtures.js`). A short wall closes its kitchen end; the measured 156 cm is taken to include it.
    - The layout differs from the seller's drawing: there's no passage beside the storage room. Instead the hall opens to a nook under the upper flight of stairs, with a curtained closet in its far wall. How far the nook and the closet go in is assumed, and the space behind them is drawn as solid wall.
    - The toilet room moved 8 cm toward the laundry, so that its hall-side wall is 45 cm past the wardrobe's front, as given. The kitchen's end wall moved 4 cm, which makes the tall cabinets fill their run.
    - The front door is white inside with a six-pane window, under a boxed-in beam, and the hall's floor tiles are laid staggered.
    - Not modelled: the toilet room's pine door (inner doors have no leaves yet), the radiator, lamps, and loose furniture.
45. The laundry from the seller's photo, on both web pages and in Blender, and as a stop of the tour (now 75 seconds) and under "Compare with a real photo". Read off the photo, not measured, scaled by the 2.4 m ceiling:
    - The room is now ≈1.75 m wide instead of 1.50. The photo shows at least 1.74 m along the window wall, and the seller's drawing ≈1.70. The wall to the toilet room becomes a normal 11 cm instead of 36, and the wardrobe ≈57 cm deep instead of 82. The width needs measuring again.
    - Along the wall to the hall: a wooden worktop, ≈43 cm deep and 91 cm high, free and narrower at its kitchen end, with 60 + 40 cm of drawers under the rest. Then the washing machine on a stand, ≈54 cm from the window wall.
    - Along the outer wall: ≈39 cm deep cabinets, 2.11 m high and then, for the last 1.42 m to the window wall, 92 cm high with a worktop. The tall ones' kitchen end isn't in the photo; they're assumed to reach the kitchen wall, as on the drawing.
    - The window is ≈140 cm wide, 1.43 m above the floor and 6 cm from the outer wall. A curtain hides its top, so its height (65 cm) is a guess.
    - Not modelled: the radiator, pipes, curtain and loose things.
46. Where the ground floor's different floors meet, from the owners' video of them, on both web pages and in Blender. Not measured:
    - Hall tiles and oak parquet: one wide oak board (≈10 cm) along the edge, flush with both. The tiles go further than the hall's walls. Toward the living room the edge runs from the island to the stairs' foot, 5.67 m from the garden wall (two of the seller's photos agree within 1 cm). Toward the kitchen it turns the corner and runs from the middle of the island's end to the wardrobe's wall, so half of the island's end stands on tiles.
    - Laundry: a wooden threshold in the doorway, with a dark gap toward the parquet and the white tiles right behind it.
    - Kitchen and dining area: both have parquet, but a low rounded strip separates them, ≈2.3 m from the garden wall. It starts at the cabinets, passes the island's garden end and turns back to it. How far it reaches past the island is judged by eye.
    - The nook under the stairs: a narrow wooden strip toward the hall, blurred in the video.
    - Not seen in the video: the borders at the toilet room and the storage room.
47. That video is a stop of the tour (now 80 seconds) between the laundry and the hall, and under "Compare with a real photo". Its "photo" is a still from the video, turned upright, whose camera was worked out from the island, the tall cabinets and the wardrobe's wall (good to a few cm). "Play video" shows the whole clip, with a face blurred and the sound and location data removed.
48. The living room from the garden wall, toward the stairs and the hall, from the seller's photo: a stop of the tour (now 84 seconds) between the living room and the kitchen, and under "Compare with a real photo". The camera was worked out from the ceiling's edge, the stairwell, the handrail, the hall floor's edge and the entrance beam (median 4 pixels in a 3000 pixel wide photo), and the lens from the photo's metadata (24 mm). The stairs and the hall agree with it. The front door's top is about 10 cm lower in the photo than in the model, which isn't changed yet. Not modelled: the white board along the stairwell's edge, the ceiling's joints, lamps, pictures and loose furniture.
49. The dining area from the seller's photo toward the plaster wall, and its radiator, on both web pages and in Blender: a stop of the tour (now 85 seconds) after the sofa wall, and under "Compare with a real photo". The camera was worked out from the kitchen cabinets and the ceiling's edges and joints (median 1 pixel in a 3000 pixel wide photo), and the lens from the photo's metadata (24 mm).
    - The radiator is under the narrow garden window, beside the patio door. Read off the photo, not measured: three ribbed panels behind each other, ≈48 cm high and 15 cm above the floor, with the valve and both pipes at the door's end. A curtain hides its other end, so its length (≈1.00 m) is assumed.
    - Different in the model, not changed yet: the window's sill is lower than the assumed 90 cm.
    - Not modelled: the baseboards, curtains, shelf, ceiling joints, lamps, pictures and loose furniture.
    - Blender's window panes are no longer black when seen at a shallow angle.
50. The toilet room's radiator, under the window opposite the toilet, on both web pages and in Blender. Worked out from the seller's photo and a frame of the owners' video, which agree within 1–2 cm, not measured: ≈27 cm wide and 40 cm high, 27 cm above the floor. The scale comes from the wall tiles, assumed 20 × 20 cm. Its valve is matched to the photo by eye, and the white pipe in the corner is judged by eye.
51. The kitchen island's living-room side as it really is, on both web pages and in Blender, instead of a plain panel. Its measured outside size is the worktop's and hasn't changed. Read off three of the seller's photos, which agree within 2-3 cm, and the owners' video; not measured:
    - From the hall end, three 60 cm wide cabinets (1.80 m), each with a drawer above a door, black handles and a toe-kick.
    - The remaining ≈1.25 m is a bar: the base is only ≈68 cm wide there, and the worktop sticks out ≈40 cm over it. The worktop's corner is round, its radius (20 cm) judged by eye.
    - The strip between the two parquets moved ≈15 cm, to 2.44 m from the garden wall, and turns to the island's narrower end. Two of the seller's photos agree on it.
    - Not modelled: the sockets, book shelves, corner protectors and stools.
52. The owners' video of the island is a stop of the tour (now 87 seconds) after the kitchen seen from the hall, and under "Compare with a real photo". Its "photo" is a still from the video, turned upright, whose camera was worked out from the island, the wall cabinets and the hood (median 4 pixels in the 1920 pixel high frame). "Play video" shows the whole clip, with a face blurred and the sound and location data removed.
53. The ground floor seen straight from the garden wall, with the sofa, the stairs, the hall and the island, from the seller's photo: a stop of the tour (now 88 seconds) between the dining area and the living room toward the stairs, and under "Compare with a real photo". The camera was worked out from the entrance beam, the hall's corners and floor edge, the island and the ceiling's edge (median 2 pixels in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm). Different in the model, not changed yet: the hood hangs roughly 7 cm lower than in the photo, judged by eye.
54. The kitchen's aisle toward the laundry, from the seller's photo: a stop of the tour (now 90 seconds) between the living room toward the stairs and the kitchen, and under "Compare with a real photo". The camera was worked out from the island, the worktops, the cabinets, the ceiling box and the navy wall (median 7 pixels in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm). Different in the model, not changed yet: the hood hangs lower than in the photo, as in 53, and the laundry doorway's hall-side edge is further from the island in the model. Not modelled: the laundry's door, the ceiling's joints and lamp, pictures and loose things.
55. 3D page only: brighter light, because the model looked too dark: the sun by 20%, the lamps by 25%, and the ambient light to 3.6 times what it was, because most indoor surfaces get hardly any other light. Around sunset the ambient light fades to its original level, so the lamps stand out. The view settings panel can switch the lamps over the kitchen island and in the toilet room on and off, each by itself. "Copy view" links remember the ones that are off (`off=kitchen,toilet`); `npm run blender:view` ignores it.
56. Sovrum 2 with the balcony door and window, from the seller's photo: a stop of the tour (now 91 seconds) just inside the room's doorway, and under "Compare with a real photo". The camera was worked out from the ceiling's corners, edges and joints, the floor's corner and the top of the door and window (median 3 pixels, 13 at most, in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm).
    - The balcony door and the window beside it share one frame, so their tops now line up, 2.15 m above the floor; they were 2.10 and 2.20 m. The window's sill is 80 cm above the floor instead of the assumed 90. Read off the photo, not measured, scaled by the room's measured width.
    - The upper floor's ceiling is now 2.4 m high instead of 3.3, read off the same photo (within about 5 cm), not measured. So the inside height is 5.1 m instead of 6, and the whole roof is 0.9 m lower: the ridge is at ≈9.68 m.
    - Different in the model, not changed yet: the balcony door's lower part is a solid white panel; the model's door is glazed all the way down.
    - Not modelled: the radiator, curtains, ceiling joints, lamps, pictures and furniture.
57. Sovrum 2 from the garden wall, back toward the landing and the Allrum, from the seller's photo: the tour's last stop (now 98 seconds), after the balcony door, and under "Compare with a real photo". The photo had been cropped off centre, so the lens in its metadata (20 mm) doesn't apply. The lens and camera were worked out from the back wall's corners, the ceiling's edges, the baseboard and two pictures that are also in the photo of note 56, and the photo is cropped around the lens's axis. By eye, the room's corners and the doorway agree with the render within a few cm.
    - Different in the model, not changed yet: the Allrum's windows, seen through the doorway, are further to the left in the photo.
    - Not modelled: the door and its frame, the mouldings, lamps, pictures and furniture.
58. The upstairs bathroom, from the seller's photo: a stop of the tour (now 102 seconds) between the Allrum and Sovrum 1, and under "Compare with a real photo". The camera was worked out from the joints of the wall and floor tiles and the room's corners (median 2 pixels, 8 at most, in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm). The photo is cropped around the lens's axis.
    - New, on both web pages and in Blender: the shower with its curved glass doors (folded in, as in the photo), the toilet, the washbasin on its cabinet, the mirror, the towel rail, the floor drain, the pipes along the walls and a lowered ceiling with spotlights. Read off the photo, not measured, scaled by the wall tiles, taken as 40 × 25 cm. The view settings panel can switch the spotlights off.
    - The wall tiles are now 40 × 25 cm instead of 30 × 20, over a low row of cut floor tiles. The room is 1.95 m deep instead of 1.92, its ceiling is 2.21 m high, and its doorway is 15 cm closer to the garden than on the seller's drawing.
    - Assumed, because it's outside the photo: the cabinet's underside, the mirror's top and right edges, the doorway's width, the spotlight over the shower and where the pipes go past the shower.
    - Not modelled: the door (the photo suggests that it opens into the bathroom, while the drawing has it opening onto the landing), the paper holder, towels and loose things. The drawing's tall cabinet beside the door isn't in the photo, so it's left out.
59. Sovrum 1 from its doorway, toward the garden, from the seller's photo: a stop of the tour (now 103 seconds) between the bathroom and Sovrum 2, and under "Compare with a real photo". The camera was worked out from the ceiling's corners, edges and joints and the window wall's baseboard (median 3 pixels, 7 at most, in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm).
    - The window is further from the left wall: 0.69 m instead of 0.40, with its middle at 1.44 m. Its sill is 80 cm above the floor instead of the assumed 90, and its top 2.15 m instead of 2.20, as in Sovrum 2. Read off the photo, not measured, scaled by the room's measured width. Its width is still the given 150 cm; through the curtains it looks up to 10-15 cm wider, so it's worth measuring again.
    - Not modelled: the radiator, the window sill's board, curtains, mouldings, ceiling joints, the lamp, pictures and furniture.
60. Sovrum 1 from the garden wall, back toward the landing and the Allrum, from the seller's photo: a stop of the tour (now 108 seconds) after the one in note 59, and under "Compare with a real photo". The camera was worked out from the ceiling's corners and edges, the corner at the left wall and the baseboard (1 pixel at most, in a 3000 pixel wide photo), and the lens from the photo's metadata (20 mm).
    - New, on both web pages and in Blender: the round air vent in the ceiling, 13 cm wide and 3.5 cm deep, with its middle 0.44 m from the left wall and 0.77 m from the landing's wall. Read off the photo, not measured, given a 2.4 m ceiling.
    - The doorway is 68 cm wide between its frame's sides instead of 65, and starts 2.35 m from the left wall instead of 2.30. Read off the photo, not measured. Its top is about 2.02 m above the floor in the photo; the model keeps 2.1 m for all inner doorways.
    - Not modelled: the door and its frame, the mouldings, ceiling joints, lamps, pictures and furniture.
61. The living room's round air vent, in the ceiling above the sofa, on both web pages and in Blender: 16 cm wide and 4 cm deep, with its middle 0.28 m from the right wall and 4.55 m from the garden wall. Worked out from four of the seller's photos, which agree within 5 cm, not measured, given a 2.4 m ceiling. It also shows in the kitchen photo, so five of the renders under "Compare with a real photo" are updated. The rendered tour video isn't updated yet.
62. The light switches on the kitchen's navy wall, beside the laundry door, on the 3D page and in Blender: one dark frame with a switch over two round dimmers, 8 × 23 cm, with its middle 2.16 m from the left wall and 1.07 m above the floor. Read off the seller's photo of the kitchen's aisle, not measured. They're too small for the floor plan and don't control the model's lamps. Two renders under "Compare with a real photo" are updated. The rendered tour video isn't updated yet.
