// Single source of truth for the house. Both the 3D model (house.js) and the
// floor plans (plan.js) are drawn from this data, so editing it updates both.
//
// All units are meters. Length runs along X, width along Z, height along Y.
// The front of the house faces +Z. On the floor plans, X is to the right and
// the front (+Z) is at the bottom.
//
// `inner` is the usable inside space. Outer dimensions are derived from the
// wall thickness, so changing `wallThickness` reshapes the whole house.
// Inside width is measured on site (6.06 m). The inside length is
// calculated: 9.77 m was measured from the door (inside face of the entrance
// recess's back wall) to the window wall, plus the recess's 1.00 m reach
// into the house. The wall thickness follows the seller's floor plans.
// The inside height is the storeys' 2.4 m each plus the 0.3 m slab between them.
// The upper floor's 2.4 m is read off the seller's photo of Sovrum 2 (within
// about 5 cm), not measured.
// Inner doorways are open up to this height, with wall above them.
export const DOOR_HEIGHT = 2.1;

export const HOUSE = {
  inner: { length: 10.77, width: 6.06, height: 5.1 },
  innerMeasured: { width: 6.06, doorToWindowWall: 9.77 },
  wallThickness: 0.2,
  // Slab on top of the walls: the upper floor's ceiling and the attic floor.
  atticFloorThickness: 0.3,
  // Gable roof over the attic. The ridge runs along the terraced row (the Z
  // axis), so the roof slopes down toward the entrance side and the back.
  // `pitch` in degrees; `overhang` is how far the eaves reach past the walls.
  roof: { pitch: 35, overhang: 0.4, thickness: 0.3 },
  // Storeys from the ground up, each with its clear (floor-to-ceiling) height
  // and the slab above it. The top storey takes whatever inner height is left
  // and is covered by the attic floor, so it's not listed here.
  storeys: [{ name: 'Ground floor', ceilingHeight: 2.4, slabThickness: 0.3 }],
  topStoreyName: 'Upper floor',
  // Compass bearing the entrance door faces, in degrees (0 = north, 90 = east).
  entranceBearing: 45, // north-east
  // Openings per wall. `center` is the distance from the wall's middle,
  // measured along the wall as seen from outside (positive = to the right).
  // `sill` is the height of the bottom edge above the ground floor (0 for doors).
  //
  // A `recess` is a covered niche cut into the wall: outside space, with the
  // house above it. `width` and `height` are its clear opening, `depth` is
  // measured from the outer wall face. It's enclosed by walls of the same
  // thickness, and its `door` sits in the back wall.
  openings: {
    front: [],
    back: [],
    // Garden-side wall (opposite the entrance). Ground-floor kitchen windows;
    // positions and widths are calculated from the seller's drawing, sill and
    // height are assumed (`measured: false` marks them ≈ on the plans).
    left: [
      { type: 'window', center: 2.05, width: 1.15, height: 1.3, sill: 0.9, measured: false },
      // Door to the patio, ~75 cm, right of the narrow window (5 cm pier).
      // On the plan it opens from the right: hinge on the plan's left, handle
      // on its right; opens out. (`hinge` is seen from outside, which for this
      // garden-side wall is mirrored from the plan, hence 'right'.)
      {
        type: 'door',
        center: 1.06,
        width: 0.75,
        height: 2.1,
        sill: 0,
        measured: false,
        hinge: 'right',
        opens: 'outward',
        openAngle: 90,
        leafThickness: 0.05,
      },
      { type: 'window', center: -1.2, width: 2.65, height: 1.3, sill: 0.9, measured: false },
      // Upper floor (its floor is at 2.70 m): one window in each bedroom.
      // Sovrum 1: 150 cm wide (given). Its middle, 1.44 m from the left wall, and
      // its sill, 0.80 m above the floor, are read off the seller's photo, not
      // measured. Its top is taken as Sovrum 2's (the photo agrees within 5 cm).
      { type: 'window', center: 1.59, width: 1.5, height: 1.35, sill: 3.5 },
      // Sovrum 2: balcony door (width from the drawing) right beside the window,
      // as a door-and-window pair in one frame, so their tops line up. That top
      // (2.15 m above the floor) and the window's sill (0.80 m) are read off the
      // seller's photo, not measured. Hinge (plan's left) and
      // inward swing from the drawing; glazed, as in the street photo.
      {
        type: 'door',
        center: -0.72,
        width: 0.71,
        height: 2.15,
        sill: 2.7,
        measured: false,
        hinge: 'right',
        opens: 'inward',
        openAngle: 90,
        leafThickness: 0.05,
        glazed: true,
      },
      { type: 'window', center: -1.6, width: 1.0, height: 1.35, sill: 3.5, measured: false },
    ],
    right: [
      // The laundry's window. Width, position and sill read off the seller's photo,
      // not measured; a curtain hides its top, so the height is a guess from the
      // light through it. One pane, without a bar in the middle.
      { type: 'window', center: -2.27, width: 1.4, height: 0.65, sill: 1.43, measured: false, bar: false },
      // Upper floor Allrum windows, read off three of the seller's photos (`family...`
      // in photo-view.js), which agree within a few cm, not measured.
      { type: 'window', center: -0.95, width: 1.6, height: 1.3, sill: 3.6, measured: false },
      { type: 'window', center: 1.01, width: 1.4, height: 1.3, sill: 3.6, measured: false },
      {
        type: 'recess',
        entrance: true, // the house's way in (sets which way the plans face)
        center: 0,
        width: 2.0,
        height: 2.3,
        depth: 1.0,
        sill: 0,
        // `center` is relative to the recess's middle (positive = right, seen
        // from outside): 0.45 puts the door's right edge 10 cm from the
        // recess's right side wall. Hinged on the right, handle on the left,
        // opening outward into the recess; `openAngle` is how it's drawn.
        door: {
          width: 0.9,
          height: 2.1,
          center: 0.45,
          hinge: 'right',
          opens: 'outward',
          openAngle: 90,
          leafThickness: 0.06,
          // White inside, with a six-pane window in its middle. Read off the
          // seller's hall photo, not measured; the outside's colour is assumed.
          whiteInside: true,
          pane: { width: 0.42, bottom: 1.05, top: 1.78, columns: 2, rows: 3, bar: 0.025 },
        },
        // The WC's frosted window, beside the door in the same back wall, with
        // `center` as for the door. Read off the seller's photo and the owners'
        // video (wall tiles), not measured. Its frame is a fixture (WC-fönster).
        windows: [{ center: -0.66, width: 0.55, height: 0.5, sill: 1.475, measured: false }],
      },
    ],
  },

  // Zones (rooms and outdoor areas) per storey. Positions are in a frame
  // "standing outside, facing the entrance", the same way the plans are drawn:
  //   u = meters from the inner face of the left wall (left → right),
  //   v = meters from the inner face of the garden-side wall (garden → entrance).
  // Each zone is one or more rectangles [u0, v0, u1, v1]. `outside` zones lie
  // beyond the walls (negative v is the garden side). Space inside the house
  // that no zone covers is drawn as wall. `doorways` join neighbouring zones.
  //
  // `finish` names what covers the room's `floor`, `walls` and `ceiling` (white
  // if left out), from finishes.js. `areas` are parts of a wall with another
  // finish: `side` is 'left', 'right', 'garden' or 'entrance'; `from` and `to`
  // run along it (u or v), `bottom` and `top` are heights above the floor. Left
  // out, they reach the wall's ends. Read off the seller's photos.
  //
  // Measured vs calculated: `measured` holds the sizes taken on site (facts):
  // `width` is the u extent, `depth` the v extent. Everything else is
  // calculated: from the seller's drawings, which are drawn to scale across
  // but stretched ~14% from garden to entrance (rescaled here to the 10.77 m
  // inside length), or from the space the measured rooms leave. Inner walls between
  // rooms are taken as 12 cm (calculated). The plans mark calculated sizes ≈.
  zones: {
    'Ground floor': [
      {
        name: 'Kök · Vardagsrum · Matplats',
        en: 'Kitchen, living & dining',
        labelAt: [4.45, 3.8], // beside the kitchen island, clear of its dimensions
        // Open plan; along the left wall the kitchen runs down to the laundry.
        rects: [[0, 0, 6.06, 5.62], [0, 5.62, 4.12, 6.61]],
        finish: {
          floor: 'oak',
          walls: 'light-grey',
          areas: [
            { side: 'left', finish: 'plaster' },
            { side: 'left', from: 2.61, to: 4.61, bottom: 0.9, top: 1.4, finish: 'black-tiles' },
            { side: 'entrance', finish: 'navy' }, // around the laundry door
          ],
        },
      },
      // With the nook under the upper flight, which opens to the hall, and the closet
      // in the nook's far wall (see the fixture Klädskåp). From the seller's hall
      // photo; how far the nook goes in, and the closet's depth, are assumed.
      {
        name: 'Trappa',
        en: 'Stairs',
        rects: [[4.24, 5.75, 6.06, 7.52], [4.24, 7.52, 5.1, 8.25]],
        finish: { floor: 'oak', walls: 'white' },
      },
      {
        name: 'Hall',
        en: 'Hall',
        // Down past the WC to the entrance recess. The second and third rectangles
        // are the wardrobe, behind a short wall at its kitchen end that turns the
        // corner. The walls follow the seller's hall photo (see photo-view.js), which
        // differs from the drawing: there's no passage beside the storage room.
        rects: [[2.44, 6.61, 4.12, 8.16], [1.87, 6.69, 2.36, 8.16], [2.36, 6.88, 2.44, 8.16], [2.83, 8.16, 4.12, 9.77]],
        finish: { floor: 'hall-tiles', walls: 'sage' },
      },
      // Behind the entrance recess's back wall, beside the laundry.
      {
        name: 'WC',
        en: 'Toilet',
        labelAt: [2.44, 9.36], // clear of the toilet and the washbasin
        // 0.89 m wide, as on the seller's drawing, in the photo and in the video.
        // Its hall-side wall is 45 cm past the wardrobe's front (given), which the
        // hall photo confirms.
        rects: [[1.86, 8.21, 2.75, 9.77]],
        finish: {
          floor: 'charcoal-tiles', // assumed: no photo shows it
          walls: 'white-tiles',
          areas: ['left', 'right', 'garden', 'entrance'].map((side) => ({ side, top: 0.4, finish: 'charcoal-tiles' })),
        },
      },
      {
        name: 'Tvättstuga',
        en: 'Laundry',
        labelAt: [1.07, 7.36], // clear of the cabinets and the worktop
        // The width was first given as 1.50 m, but the seller's photo shows at least
        // 1.74 m along the window wall, and the seller's drawing ≈1.70. At 1.75 the
        // wall to the WC is also a normal 11 cm. To be measured again.
        measured: { depth: 4.0 },
        // Against the left and entrance walls (its window is in the entrance wall).
        rects: [[0, 6.77, 1.75, 10.77]],
        finish: { floor: 'laundry-tiles', walls: 'textured-white' },
      },
      // No photo; its finish is assumed.
      { name: 'Förråd', en: 'Storage', rects: [[4.24, 8.57, 6.06, 10.77]], finish: { floor: 'hall-tiles', walls: 'white' } },
      {
        name: 'Uteplats',
        en: 'Patio',
        outside: true,
        // Measured 11.3 m out from the garden-side wall; as wide as the house.
        measured: { depth: 11.3 },
        labelAt: [4.3, -1.45], // clear of the patio door's swing
        rects: [[-0.2, -11.5, 6.26, -0.2]],
        // Paved, with a low fence on the three sides away from the house.
        // The fence is about 60 cm high (given); its look (slats like the
        // balcony's) and the paving are assumed, and it has no gate.
        patio: {
          paving: 0.02, // top of the paving above the ground
          fence: {
            railHeight: 0.6,
            slats: [0.06, 0.56],
            slatWidth: 0.075,
            slatPitch: 0.1,
            postSpacing: 1.5,
          },
        },
      },
    ],
    'Upper floor': [
      { name: 'Sovrum 1', en: 'Bedroom 1', measured: { width: 3.15, depth: 4.23 }, rects: [[0, 0, 3.15, 4.23]], finish: { floor: 'oak', walls: 'pink-greige' } },
      { name: 'Sovrum 2', en: 'Bedroom 2', measured: { width: 2.78, depth: 4.23 }, rects: [[3.28, 0, 6.06, 4.23]], finish: { floor: 'oak-red', walls: 'peach' } },
      // No photos of the closets; their finishes are assumed.
      { name: 'Klk', en: 'Walk-in closet', measured: { width: 1.94, depth: 1.26 }, rects: [[0, 4.35, 1.94, 5.61]], finish: { floor: 'oak-red', walls: 'white' } },
      { name: 'Klk', en: 'Walk-in closet', measured: { width: 1.8, depth: 1.29 }, rects: [[4.26, 4.35, 6.06, 5.64]], finish: { floor: 'oak-red', walls: 'white' } },
      // Bathroom and stairs get the depth left between the closets and the
      // Allrum; their widths come from the drawing. The bathroom's 1.95 m is also
      // what the seller's photo (`bath` in photo-view.js) shows, by its wall tiles.
      {
        name: 'Bad',
        en: 'Bathroom',
        labelAt: [1.42, 6.72], // clear of the shower and the washbasin
        lamps: false, // it has its own, see the fixture Badrumstak
        rects: [[0, 5.72, 2.07, 7.67]],
        finish: {
          floor: 'bath-floor-tiles',
          walls: 'bath-tiles',
          areas: ['left', 'right', 'garden', 'entrance'].map((side) => ({ side, top: 0.05, finish: 'bath-border' })),
        },
      },
      { name: 'Trappa', en: 'Stairs', labelAt: [5.4, 6.8], rects: [[4.26, 5.76, 6.06, 7.65]], finish: { floor: 'oak-red', walls: 'white' } },
      {
        name: 'Hall',
        en: 'Landing',
        rects: [[2.19, 4.35, 4.14, 7.65]],
        finish: { floor: 'oak-red', walls: 'white', areas: [{ side: 'left', finish: 'leaf-wallpaper' }] },
      },
      {
        name: 'Allrum',
        en: 'Family room',
        // Measured 600 × 300; it spans the full 6.06 m inside width here (the
        // 6 cm difference is within measuring tolerance), so only the depth
        // counts as measured.
        measured: { depth: 3.0 },
        rects: [[0, 7.77, 6.06, 10.77]],
        finish: { floor: 'oak', walls: 'greige' },
      },
      // Only along Sovrum 2 (the right bedroom), out to the boundary with the
      // neighbour, whose mirrored balcony meets it there. Depth from the drawing.
      {
        name: 'Balkong',
        en: 'Balcony',
        outside: true,
        rects: [[3.28, -1.84, 6.26, -0.2]],
        // Look and proportions read off the street photo, not measured. Heights
        // are from the balcony floor. Upright slats (`slats` = their bottom and
        // top) hide the floor's edge, with a handrail on posts above them.
        // The screen toward the neighbour reaches up to the eaves.
        balcony: {
          floorThickness: 0.2,
          railHeight: 1.1,
          slats: [-0.3, 0.85],
          slatWidth: 0.075,
          slatPitch: 0.1,
          postSpacing: 0.9,
          screen: { side: 'right', thickness: 0.05 }, // side as on the plans
        },
      },
    ],
  },
  // Built-in fixtures per storey, in the same u/v frame as the zones:
  // `rect` [u0, v0, u1, v1] on the floor and `height` above it. `measured`
  // lists what was measured on site (`width` = u extent, `depth` = v extent,
  // `fromLeft` = u0, `fromGarden` = v0); the rest is calculated.
  fixtures: {
    'Ground floor': [
      {
        name: 'Köksö',
        en: 'Kitchen island',
        rect: [1.7, 2.73, 2.8, 5.88],
        height: 0.9,
        measured: { width: 1.1, depth: 3.15, fromLeft: 1.7, fromGarden: 2.73 },
        // Details, built by src/fixtures.js. Read off the seller's kitchen photo
        // (not measured): the modules are standard widths that add up to fit.
        build: 'island',
        labelRect: [2.3, 2.73, 2.8, 5.88], // clear of the sink and the hob
        overhang: { aisle: 0.02, back: 0.03, garden: 0.07 },
        worktopThickness: 0.04,
        toeKick: 0.16,
        cabinetDepth: 0.61, // aisle side; shallower cabinets stand behind them
        // From the garden end. `fronts` are relative heights, top to bottom;
        // `handles` is how many of them have one (default: all).
        modules: [
          { type: 'drawers', width: 0.6, fronts: [1, 1, 1, 1, 1] },
          { type: 'drawers', width: 0.6, fronts: [1, 2, 2] },
          { type: 'dishwasher', width: 0.6, fronts: [1, 4], handles: 0 },
          { type: 'sink-cabinet', width: 0.8, fronts: [1, 2, 2], handles: 1 },
          { type: 'door', width: 0.4, fronts: [1] },
        ],
        // The living-room side, from the seller's photos (`living`, `island` and `dining`
        // in photo-view.js), which agree within 2-3 cm, and the owners' video. Three
        // cabinets from the hall end, each a drawer over a door that meet at `drawer`.
        livingSide: [{ width: 0.6, drawer: 0.715 }, { width: 0.6, drawer: 0.715 }, { width: 0.6, drawer: 0.715 }],
        // The rest is a bar: the worktop sticks out 40 cm over a panel at u = `back`
        // with a joint at `seam`. `radius` is the worktop's round corner (by eye).
        bar: { back: 2.4, seam: 0.72, baseboard: 0.065, radius: 0.2 },
        sink: { rect: [1.78, 4.7, 2.27, 5.68], bowl: [1.84, 4.76, 2.18, 5.18], depth: 0.16 },
        tap: { at: [2.225, 4.64], height: 0.4, reach: 0.2 },
        hob: { rect: [1.77, 3.41, 2.28, 3.99] },
        // Sizes as [across, along]; centred over the hob, up to the ceiling.
        hood: { canopy: [0.65, 0.9], thickness: 0.07, bottom: 1.5, chimney: [0.29, 0.33] },
      },
      {
        name: 'Takbalk',
        en: 'Ceiling box',
        // The boxed-in beam over the island, with a light track. Nothing is
        // measured: read off the seller's kitchen photo, scaled by the island.
        // Its hall end is at the navy wall (another of the seller's photos).
        build: 'ceiling-box',
        overhead: true, // hangs from the ceiling: dashed on the plan
        rect: [1.99, 2.36, 2.37, 6.61],
        bottom: 2.11, // the boxes' undersides, above the floor
        // Past the hood it carries on to the garden wall, thinner and shallower.
        thin: { rect: [2.28, 0, 2.37, 2.36], bottom: 2.21 },
        hatch: [2.02, 5.1, 2.25, 5.34], // metal plate on the underside
        track: { u: 2.31, from: 3.5, to: 6.0 },
        spots: [4.27, 4.9, 5.53], // along the track (v)
      },
      {
        name: 'Köksskåp',
        en: 'Floor cabinets',
        // Standard 60 cm deep, from 2.61 m off the window wall to the oven tower.
        // Details are read off the seller's kitchen photos (not measured):
        // standard widths, which fit the photos within a few cm.
        rect: [0, 2.61, 0.6, 4.61],
        height: 0.9,
        measured: { width: 0.6, fromLeft: 0, fromGarden: 2.61 },
        build: 'base-cabinets',
        labelRect: [0, 3.25, 0.39, 4.61], // clear of the island's dimension and the wall cabinets' edge
        overhang: 0.02, // of the worktop, past the fronts
        worktopThickness: 0.04,
        toeKick: 0.16,
        // From the garden end; `fronts` as for the island.
        modules: [
          { width: 0.4, fronts: [1] },
          { width: 0.6, fronts: [1, 2, 2] },
          { width: 0.6, fronts: [1, 2, 2] },
          { width: 0.4, fronts: [1, 1, 1, 1, 1] },
        ],
        // Wall cabinets above: equally wide doors, from the garden end, each
        // with the side its handle is on. `rail` hangs below the doors.
        wall: {
          depth: 0.39,
          bottom: 1.4,
          top: 2.33,
          rail: 0.06,
          handles: ['hall', 'garden', 'hall', 'garden', 'garden'],
        },
      },
      {
        name: 'Högskåp',
        en: 'Tall cabinets',
        // Up to the ceiling, on down to the laundry wall: oven and microwave,
        // fridge-freezer and pantry. Read off the seller's kitchen photo, not
        // measured; standard widths, which just fill the run to the laundry wall.
        rect: [0, 4.61, 0.6, 6.61],
        height: 2.4,
        measured: { width: 0.6, fromLeft: 0 },
        build: 'tall-cabinets',
        labelRect: [0, 5.81, 0.6, 6.61], // on the pantry
        overhang: 0.02, // the fronts line up with the floor cabinets'
        toeKick: 0.16,
        top: 2.33, // of the doors; a cornice fills the rest
        // From the garden end; heights are above the floor.
        modules: [
          // The oven's underside is hidden in the photo: a standard 60 cm high one.
          { type: 'oven', width: 0.6, oven: [0.74, 1.34], microwave: [1.34, 1.73] },
          // Underside, freezer/fridge split, top flap, top.
          { type: 'fridge', width: 0.6, proud: 0.07, levels: [0.07, 0.82, 2.01, 2.35] },
          {
            type: 'pantry',
            width: 0.4,
            doors: [{ y: [0.16, 1.42], handle: 'drawer' }, { y: [1.42, 2.33], handle: 'hall-bottom' }],
          },
          {
            type: 'pantry',
            width: 0.4,
            doors: [{ y: [0.16, 1.42], handle: 'garden-top' }, { y: [1.42, 2.33], handle: 'garden-bottom' }],
          },
        ],
      },
      {
        name: 'Matplats-element',
        en: 'Dining area radiator',
        // Under the narrow garden window, beside the patio door. Read off the
        // seller's photo (`dining` in photo-view.js), not measured. Three panels
        // behind each other. A curtain hides its left end, so the length is
        // assumed: centred under the window.
        build: 'layered-radiator',
        rect: [0.48, 0.043, 1.475, 0.143],
        bottom: 0.15,
        height: 0.485,
        panels: [0.056, 0.093, 0.13], // v of each one's middle, from the wall
        ribs: 40, // along each panel
        header: [0.026, 0.038], // depth and height of the pipes along the top and bottom
        sheet: 0.016, // thickness of the panels between them
        valve: { h: 0.54, to: 1.6 }, // `to`: u of the knob's end
        feed: { u: 1.51, v: 0.035, bend: [0.21, 0.27] },
        drain: { u: 1.5 },
      },
      {
        name: 'Garderob',
        en: 'Wardrobe',
        // In the hall's corner between the laundry and WC walls. Length 156 cm
        // (measured) along the laundry wall, taken to include the short wall at its
        // kitchen end. Its front is 45 cm short of the WC's hall-side wall (given).
        // The rest is read off the seller's hall photo, not measured: two sliding
        // mirror doors in white frames, one behind the other, under a double track.
        build: 'sliding-wardrobe',
        rect: [1.87, 6.61, 2.44, 8.16],
        labelRect: [1.87, 6.69, 2.32, 8.16],
        height: 2.12, // top of the track
        measured: { depth: 1.56 },
        opening: [6.88, 8.16], // v
        front: 2.44, // u of the track's front
        soffit: 2.32, // u of the wall above the track
        track: 0.045, // height of its front
        frame: 0.027, // width of the doors' frames
        // `face` is the u of each door's front, as they stand in the photo.
        doors: [{ from: 7.5, to: 8.155, face: 2.375 }, { from: 6.9, to: 7.63, face: 2.415 }],
        post: [2.34, 2.445], // white board on the short wall's kitchen side (u)
      },
      // The laundry's fixtures, read off the seller's photo (`laundry` in
      // photo-view.js), not measured. They fit standard widths within a few cm.
      {
        name: 'Tvättbänk',
        en: 'Laundry worktop',
        // A wooden worktop along the wall to the hall. Its end toward the kitchen
        // is free and gets narrower; drawers stand under the rest. That end is at
        // the photo's edge, so its exact length is uncertain.
        build: 'laundry-bench',
        rect: [1.318, 7.93, 1.75, 9.61],
        labelRect: [1.34, 8.5, 1.75, 9.61],
        height: 0.91,
        worktopThickness: 0.035,
        narrow: { u: 1.484, to: 8.646 }, // front edge at the free end, and where it's full depth
        face: 1.33, // u of the drawers' fronts
        toeKick: 0.08,
        // From the kitchen end; `fronts` are relative heights, top to bottom.
        from: 8.61,
        modules: [{ width: 0.6, fronts: [1, 1, 2, 4] }, { width: 0.4, fronts: [1, 1, 2, 4] }],
      },
      {
        name: 'Tvättmaskin',
        en: 'Washing machine',
        // On a stand with a wire basket, its door facing the cabinets.
        build: 'washing-machine',
        rect: [1.1, 9.63, 1.7, 10.23],
        height: 1.143,
        stand: 0.32, // the machine's underside
        panel: { bottom: 1.017, slant: 0.03 }, // the controls lean back this much
        door: { height: 0.73, radius: 0.19 },
      },
      {
        name: 'Tvättskåp',
        en: 'Laundry cabinets',
        // Low cabinets by the window, without handles.
        build: 'plain-cabinets',
        rect: [0, 9.35, 0.4, 10.77],
        labelRect: [0, 9.35, 0.4, 10.25], // clear of the window's dimension
        height: 0.92,
        face: 0.39,
        worktopThickness: 0.03,
        toeKick: 0.055,
        widths: [0.41, 0.45, 0.56], // from the kitchen end
      },
      {
        name: 'Högskåp',
        en: 'Laundry tall cabinets',
        // In line with the low ones. Only the part past v ≈ 7.85 is in the photo; from
        // there to the kitchen wall they're assumed to carry on, as on the drawing.
        build: 'plain-cabinets',
        rect: [0, 6.77, 0.39, 9.35],
        height: 2.11,
        face: 0.39,
        toeKick: 0.055,
        widths: [0.18, 0.6, 0.6, 0.6, 0.6], // the first one is a filler
      },
      {
        name: 'Klädskåp',
        en: 'Closet under the stairs',
        // In the far wall of the nook under the stairs: a hole in the wall with a
        // shelf and a rail, and a curtain in front. Read off the seller's hall
        // photo, not measured. Its left end is outside the photo, so the
        // hole's and the curtain's width are assumed, like the depth.
        build: 'curtain-closet',
        rect: [4.24, 7.68, 5.1, 8.25],
        height: 2.4,
        wall: 0.05, // thickness of the wall with the hole
        hole: { u: [4.29, 5.04], y: [0.09, 1.82] },
        shelf: 1.52,
        rail: 1.3,
        curtain: { u: [4.42, 5.06], y: [0.02, 1.85], rods: [1.9, 1.95] },
        soffit: [7.52, 2.05], // closes the gap beside the upper flight: from v, and its underside
        // The nook's opening to the hall: boards on both sides, up to the ceiling.
        opening: { u: 4.12, v: [6.9, 7.65], casing: [0.055, 0.09] },
      },
      {
        name: 'Golvlister',
        en: 'Floor strips',
        // What sticks up where two floors meet, from the owners' video. Not
        // measured; heights (`top`) are above the floors.
        build: 'floor-strips',
        overhead: true, // no outline of its own on the plan, only the strips'
        rect: [0.56, 2.29, 4.16, 7.65],
        strips: [
          // The dining area's parquet meets the kitchen's under a rounded strip. It
          // runs from the cabinets and turns the corner to the island's end panel
          // (from the seller's dining area photo; the kitchen photo agrees).
          { rect: [0.56, 2.44, 2.44, 2.49], top: 0.01, material: 'oak-strip' },
          { rect: [2.39, 2.49, 2.44, 2.78], top: 0.01, material: 'oak-strip' },
          // The laundry's threshold, with a dark gap toward the kitchen.
          { rect: [0.7, 6.61, 1.35, 6.62], top: 0.001, material: 'dark' },
          { rect: [0.7, 6.62, 1.35, 6.69], top: 0.012, material: 'oak-strip' },
          // The nook under the stairs; blurred in the video.
          { rect: [4.12, 6.9, 4.16, 7.65], top: 0.008, material: 'oak-strip' },
        ],
      },
      {
        name: 'Ventilationsdon',
        en: 'Living room vent',
        // A round air vent in the ceiling, above the sofa. Worked out from four of the
        // seller's photos (`stairs`, `across`, `living` and `sofa` in photo-view.js),
        // which agree within 5 cm, not measured, given a 2.4 m ceiling.
        build: 'ceiling-vent',
        overhead: true, // only its outline on the plan, without a label
        rect: [5.695, 4.465, 5.855, 4.625],
        ring: 0.018, // heights, from the ceiling down
        gap: 0.006,
        plate: 0.016,
      },
      {
        name: 'Strömbrytare',
        en: 'Kitchen light switches',
        // On the navy wall beside the laundry door: a switch over two dimmers, in one
        // frame. Position read off the seller's photo (`aisle` in photo-view.js), not
        // measured; the size fits a standard three-part frame, 71 mm between the parts.
        build: 'switch-panel',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [2.118, 6.58, 2.202, 6.61],
        middle: 1.073, // height of the frame's middle
        size: [0.084, 0.226], // the frame, across and up
        pitch: 0.071,
        units: ['switch', 'dimmer', 'dimmer'], // from the top
      },
      {
        name: 'Entrébalk',
        en: 'Entrance beam',
        // Boxed-in beam along the entrance wall, and the boards around the front
        // door. Read off the seller's hall photo, not measured.
        build: 'entrance-trim',
        overhead: true,
        rect: [2.83, 9.585, 4.12, 9.77],
        bottom: 2.22,
        door: { u: [3.03, 3.93], height: 2.1, casing: 0.09 }, // has to match the recess's door
      },
      {
        name: 'Handfat',
        en: 'Washbasin',
        // On the WC's left wall, by the entrance wall. Read off the seller's WC
        // photo, not measured: sizes follow from 20 cm wall tiles (assumed).
        build: 'basin',
        rect: [1.86, 9.155, 2.18, 9.61],
        height: 0.86, // of the rim
        bulge: { depth: 0.045, height: 0.075 }, // how far the bowl sticks out of the front, and down it
        body: 0.75, // the porcelain's underside
        panel: { bottom: 0.63, slot: [0.668, 0.702], margin: 0.04 }, // heights; `margin` is beside the slot
        bowl: { rect: [1.93, 9.2, 2.155, 9.53], depth: 0.08 },
        tap: { at: [1.96, 9.565], reach: 0.11 },
        drain: { at: [1.96, 9.39], trap: [0.53, 0.66] },
        // Two pipes from under the basin, then along the wall to behind the toilet.
        supply: { fromWall: 0.03, to: 8.25, pipes: [{ v: 9.545, h: 0.135 }, { v: 9.58, h: 0.1 }], clamps: [0.4, 0.62] },
      },
      {
        name: 'Toalett',
        en: 'Toilet',
        // Against the WC's garden wall, facing the entrance. From the same photo,
        // which shows only its left front: the far side and the foot are assumed.
        build: 'toilet',
        rect: [2.24, 8.21, 2.6, 8.91],
        height: 0.83, // top of the cistern
        rim: 0.375,
        lid: { from: 0.26, thickness: 0.035 }, // `from` the wall
        cistern: { depth: [0.235, 0.2], width: [0.36, 0.33] }, // at its bottom and top
      },
      {
        name: 'Spegelskåp',
        en: 'Mirror cabinet',
        // On the wall above the toilet. Left edge, depth, underside and the
        // left door's width from the seller's photo; the rest judged by eye from
        // the owners' video. Not measured.
        build: 'mirror-cabinet',
        overhead: true, // dashed on the plan
        rect: [1.95, 8.21, 2.65, 8.32],
        bottom: 1.37,
        height: 0.45,
        frame: 0.055, // width of the doors' frames
        doors: [{ width: 0.32, knob: 'right' }, { width: 0.38, knob: 'left' }], // from the left wall
      },
      {
        name: 'WC-fönster',
        en: 'Toilet window',
        // Frame and pane of the recess's window, seen from the WC. `rect` is the
        // opening through the wall and has to match that window.
        build: 'frosted-window',
        overhead: true, // the plan draws the opening itself
        rect: [2.095, 9.77, 2.645, 9.97],
        bottom: 1.475,
        height: 0.5,
        casing: 0.065, // width of the boards around it, on the wall
        frame: { left: 0.09, right: 0.11, bottom: 0.075, top: 0.075 }, // by u: `right` has the handles
      },
      {
        name: 'WC-element',
        en: 'Toilet radiator',
        // Under the WC's window, opposite the toilet. Worked out from the seller's
        // photo and a frame of the owners' video, which agree within 1-2 cm (by the
        // 20 cm wall tiles, assumed), not measured. The pipes are judged by eye.
        build: 'radiator',
        rect: [2.335, 9.69, 2.605, 9.735],
        wall: 9.77, // v of the wall it hangs on
        bottom: 0.27,
        height: 0.4,
        ribs: 8,
        band: 0.035, // height of the bands along the top and bottom
        valve: { u: 2.63, h: 0.675 },
        pipe: { at: [2.728, 9.748], radius: 0.011, top: 2.4 }, // in the corner, up to the ceiling
      },
      {
        name: 'WC-lampa',
        en: 'Toilet lamp',
        // Three spotlights above the washbasin (and its mirror, which isn't
        // modelled). Judged by eye from the owners' video, not measured.
        build: 'wall-spots',
        overhead: true,
        rect: [1.86, 9.0, 1.98, 9.74],
        wall: 1.86, // u of the wall it's on
        at: [9.37, 2.15], // v and height of its middle
        spots: [9.03, 9.37, 9.71], // along the bar (v)
        out: 0.09, // from the wall to the spots
        aim: [2.37, 9.0], // the spot on the floor they lean toward
        beam: 130, // degrees
      },
      // More radiators and switches, read off the seller's photos (keys of photo-view.js), not measured.
      {
        name: 'Vardagsrumselement',
        en: 'Living room radiator',
        // Under the big garden window. Its right end is in `sofa` and `living`, its left
        // one from the valve, seen through the curtain in `island`. A chest hides its
        // middle, so it's assumed to be one radiator, not two.
        build: 'panel-radiator',
        rect: [3.1, 0.04, 5.115, 0.1],
        side: 'garden',
        wall: 0, // v
        span: [3.1, 5.115], // u
        bottom: 0.16,
        height: 0.43,
        pitch: 0.033, // of the ribs
        valve: 'start',
      },
      {
        name: 'Hallelement',
        en: 'Hall radiator',
        // Only in the wardrobe's mirror in `hall`. A chest of drawers hides all but 30 cm
        // at the front door's end, so the length is assumed.
        build: 'panel-radiator',
        rect: [4.02, 8.68, 4.08, 9.68],
        side: 'right',
        wall: 4.12, // u
        span: [8.68, 9.68], // v
        bottom: 0.13,
        height: 0.6,
        pitch: 0.033, // of the ribs
      },
      {
        name: 'Tvättstugeelement',
        en: 'Laundry radiator',
        // Under the window, from `laundry`. The washing machine hides its left end in the
        // photo (+u), so the length, at least 68 cm, is assumed.
        build: 'panel-radiator',
        rect: [0.42, 10.67, 1.22, 10.73],
        side: 'entrance',
        wall: 10.77, // v
        span: [0.42, 1.22], // u
        bottom: 0.185,
        height: 0.58,
        pitch: 0.033, // of the ribs
      },
      {
        name: 'Strömbrytare',
        en: 'Hall light switch',
        // Between the front door and the toilet's door, from `hall`.
        build: 'rocker-switch',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [2.836, 9.75, 2.916, 9.77],
        wall: 9.77, // v
        at: 2.876, // u of its middle
        middle: 1.316,
        size: 0.08,
        rockers: 2,
      },
      {
        name: 'Strömbrytare',
        en: 'Closet light switch',
        // Beside the closet under the stairs, from `hall`. The model's strip of wall there
        // is 5 cm wide and the photo's about 8, so the nook's side covers part of it.
        build: 'rocker-switch',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [4.205, 7.66, 4.285, 7.68],
        wall: 7.68, // v
        at: 4.245, // u of its middle
        middle: 1.197,
        size: 0.08,
        rockers: 1,
      },
      {
        name: 'Strömbrytare',
        en: 'Stairs light switch',
        // Round and black, on the wall between the stairs' flights: `stairs` and `across`
        // agree within 3 cm.
        build: 'round-dimmers',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [4.192, 6.57, 4.308, 6.61],
        side: 'entrance',
        wall: 6.61, // v
        at: [4.25],
        middle: 1.25,
        radius: 0.058,
        material: 'anthracite',
      },
    ],
    // The bathroom, read off the seller's photo (`bath` in photo-view.js), not
    // measured. The scale is from the wall tiles, taken as 40 × 25 cm; the floor's
    // then come out at 15.0 cm. What's outside the photo is assumed, as noted.
    'Upper floor': [
      {
        name: 'Badrumstak',
        en: 'Bathroom ceiling',
        // Lowered, with spotlights in it. Three are located from their reflections in
        // two walls, within 10 cm; the one over the shower is assumed.
        build: 'lowered-ceiling',
        overhead: true,
        rect: [0, 5.72, 2.07, 7.67],
        bottom: 2.21,
        spots: [[0.41, 6.41], [0.97, 6.39], [0.89, 7.18], [0.41, 7.18]],
        // One light stands in for all of them, to keep the 3D page fast.
        light: [1.0, 6.75],
        beam: 160, // degrees
      },
      {
        name: 'Toalett',
        en: 'Bathroom toilet',
        // Against the garden wall, like the one downstairs.
        build: 'toilet',
        rect: [0.24, 5.72, 0.62, 6.425],
        height: 0.79,
        rim: 0.385,
        lid: { from: 0.27, thickness: 0.035 },
        cistern: { depth: [0.255, 0.225], width: [0.37, 0.33] },
      },
      {
        name: 'Kommod',
        en: 'Bathroom washbasin',
        // A washbasin on a cabinet with two doors, and a mirror above it. The
        // cabinet's underside and the mirror's right and top edges are assumed.
        build: 'vanity',
        rect: [1.32, 5.72, 2.01, 6.072],
        height: 0.83,
        rim: 0.085, // height of the porcelain's front
        bowl: { rect: [1.47, 5.835, 1.965, 6.04], depth: 0.11 },
        tap: { at: [1.77, 5.78], reach: 0.11 },
        cabinet: { bottom: 0.25, inset: 0.02, split: 1.66 }, // `split`: u where the doors meet
        mirror: { u: [1.55, 1.99], y: [1.27, 1.95] },
      },
      {
        name: 'Handdukstork',
        en: 'Towel rail',
        // One bent pipe on the left wall, heated by water.
        build: 'towel-rail',
        overhead: true, // only its outline on the plan, without a label
        rect: [0.068, 5.85, 0.092, 6.374],
        radius: 0.012,
        riser: 5.85, // v of the upright pipe
        loops: [5.897, 6.374], // v of the bends' far ends
        levels: [1.689, 1.552, 1.422, 1.288, 1.161, 1.032],
        valve: 0.99, // height of the pipes' lower ends
        brackets: [[5.9, 1.63], [6.33, 1.63], [6.33, 1.1]],
      },
      {
        name: 'Dusch',
        en: 'Shower',
        // In the corner: two curved glass doors, folded in as in the photo.
        // `doors`: from the post on the wall to the free end, bulging by `bulge`.
        build: 'shower',
        overhead: true, // only its outline on the plan, without a label
        rect: [0, 6.83, 0.86, 7.67],
        doors: [
          { from: [0.07, 6.84], to: [0.225, 7.485], bulge: 0.12 },
          { from: [0.83, 7.6], to: [0.24, 7.505], bulge: 0.12 }, // its post is outside the photo
        ],
        glass: [0.02, 1.87], // bottom and top
        pipe: [0.06, 7.228], // the upright pipe: u and v
        mixer: { h: 1.081, v: [7.085, 7.355] },
        slider: 1.834,
        dish: 1.364,
        head: { at: [0.42, 7.22], h: 2.08, radius: 0.1 },
        hand: { at: [0.13, 7.157], h: 2.006 },
        baskets: [1.056, 1.25],
        drain: { at: [0.65, 6.965], half: 0.0955 }, // a square turned 45°, like the floor tiles
      },
      {
        name: 'Badrumsrör',
        en: 'Bathroom pipes',
        // Two chromed pipes under the ceiling along three walls, then down behind the
        // washbasin. Along the entrance wall only the first bit is in the photo.
        build: 'pipes',
        overhead: true,
        rect: [0, 5.72, 2.07, 7.67],
        radius: 0.0075,
        bend: 0.06,
        runs: [
          [[2.07, 7.63, 2.153], [0.04, 7.63, 2.153], [0.04, 5.76, 2.153], [1.454, 5.76, 2.153], [1.454, 5.76, 0.75]],
          [[2.07, 7.63, 2.108], [0.04, 7.63, 2.108], [0.04, 5.76, 2.108], [1.418, 5.76, 2.108], [1.418, 5.76, 0.75]],
        ],
        clamps: [
          [0, 7.494, 0.052, 7.512, 2.095, 2.166], [0, 6.875, 0.052, 6.893, 2.095, 2.166],
          [0, 6.195, 0.052, 6.213, 2.095, 2.166], [0, 5.87, 0.052, 5.888, 2.095, 2.166],
          [0.5, 5.72, 0.518, 5.772, 2.095, 2.166], [1.405, 5.72, 1.467, 5.772, 1.316, 1.334],
        ],
        vent: { u: [0.084, 0.27], y: [2.09, 2.205] }, // a hole in the garden wall, without a grille
      },
      {
        name: 'Ventilationsdon',
        en: 'Bedroom 1 vent',
        // A round air vent under the ceiling: a ring, and a plate hanging just below
        // it. Read off the seller's photo (`bedroom1Back` in photo-view.js), not
        // measured, given a 2.4 m ceiling.
        build: 'ceiling-vent',
        overhead: true, // only its outline on the plan, without a label
        rect: [0.37, 3.4, 0.5, 3.53],
        ring: 0.015, // heights, from the ceiling down
        gap: 0.006,
        plate: 0.014,
      },
      {
        name: 'Ventilationsdon',
        en: 'Family room vent, left',
        // Above the bookshelf on the left wall. Worked out from two of the seller's
        // photos (`family` and `familySofa` in photo-view.js), which agree within
        // 1 cm, not measured, given a 2.4 m ceiling.
        build: 'ceiling-vent',
        overhead: true,
        rect: [0.37, 8.43, 0.51, 8.57],
        ring: 0.015,
        gap: 0.01,
        plate: 0.02,
      },
      {
        name: 'Ventilationsdon',
        en: 'Family room vent, right',
        // By the right wall, on a square plate and almost closed. Worked out from two
        // more photos (`familyCabinet` and `familyLanding`), which agree within 3 cm.
        build: 'ceiling-vent',
        overhead: true,
        rect: [5.505, 8.405, 5.695, 8.595], // the square plate
        base: 0.005, // its thickness; the ceiling's surface is 3 mm below 2.4 m
        radius: 0.0725, // of the round vent on it
        ring: 0.012,
        gap: 0.002,
        plate: 0.018,
      },
      {
        name: 'Garderob',
        en: 'Landing wardrobe',
        // Built into the landing's wall, over the lower flight of stairs: two glass
        // doors in oak frames, flush with the wall, and white sides. Read off two of
        // the seller's photos (`familyLanding` and `landing` in photo-view.js), not
        // measured. They agree within 5 cm, and with a common size: 100 × 60 × 236 cm.
        build: 'glass-wardrobe',
        rect: [4.14, 5.7, 4.74, 6.7],
        height: 2.36,
        plinth: 0.07, // white, under the doors
        below: 0.55, // its side carries on this far down, along the upper flight
        frame: 0.035, // width of the doors' frames
        handle: 1.23, // height of its middle
      },
      {
        name: 'Strömbrytare',
        en: 'Family room light switches',
        // Two round white dimmers, one on each side of the opening to the landing. The
        // left one is read off the seller's photo `familySofa`, the right one off
        // `familyLanding` (in photo-view.js), not measured; how far they stick out is
        // judged by eye.
        build: 'round-dimmers',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [2.031, 7.77, 4.29, 7.81],
        wall: 7.77, // v
        at: [2.089, 4.232], // u of their middles
        middle: 1.28, // height of their middles
        radius: 0.058,
      },
      // More radiators and switches, read off the seller's photos (keys of photo-view.js), not measured.
      {
        name: 'Sovrum 1-element',
        en: 'Bedroom 1 radiator',
        // Under the window, from `bedroom1`. Curtains cover both ends: the right one shows
        // through, and the left one is assumed, as far from the window's middle.
        build: 'panel-radiator',
        rect: [0.84, 0.04, 2.04, 0.1],
        side: 'garden',
        wall: 0, // v
        span: [0.84, 2.04], // u
        bottom: 0.125,
        height: 0.575,
        pitch: 0.033, // of the ribs
      },
      {
        name: 'Sovrum 2-element',
        en: 'Bedroom 2 radiator',
        // Under the window, beside the balcony door, from `bedroom`, which shows its top
        // and the valve. The bed and a curtain hide the rest: length and underside assumed.
        build: 'panel-radiator',
        rect: [4.25, 0.04, 5.05, 0.1],
        side: 'garden',
        wall: 0, // v
        span: [4.25, 5.05], // u
        bottom: 0.15,
        height: 0.455,
        pitch: 0.033, // of the ribs
        valve: 'start',
      },
      {
        name: 'Allrumselement',
        en: 'Family room radiator, left',
        // Under the window on the left from inside, from `familyCabinet`. The armchair hides
        // its ends, so the length is assumed: centred under the window. (`family` puts it
        // 10 cm higher, but its floor line is off by more than that.)
        build: 'panel-radiator',
        rect: [3.38, 10.67, 4.58, 10.73],
        side: 'entrance',
        wall: 10.77, // v
        span: [3.38, 4.58], // u
        bottom: 0.145,
        height: 0.485,
        pitch: 0.033, // of the ribs
      },
      {
        name: 'Allrumselement',
        en: 'Family room radiator, right',
        // Under the other window. `family` and `familySofa` agree on the valve's end within
        // 3 cm. The sofa hides the rest: length and underside are assumed.
        build: 'panel-radiator',
        rect: [1.35, 10.67, 2.67, 10.73],
        side: 'entrance',
        wall: 10.77, // v
        span: [1.35, 2.67], // u
        bottom: 0.15,
        height: 0.55,
        pitch: 0.045, // of the ribs
        valve: 'end',
      },
      {
        name: 'Strömbrytare',
        en: 'Landing light switch',
        // Between the closet's door and the wardrobe, from `familyLanding`.
        build: 'round-dimmers',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [4.1, 5.062, 4.14, 5.178],
        side: 'right',
        wall: 4.14, // u
        at: [5.12],
        middle: 1.267,
        radius: 0.058,
      },
      {
        name: 'Strömbrytare',
        en: 'Bedroom 1 light switch',
        // Beside the door, from `bedroom1Back`.
        build: 'round-dimmers',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [2.132, 4.19, 2.248, 4.23],
        side: 'entrance',
        wall: 4.23, // v
        at: [2.19],
        middle: 1.25,
        radius: 0.058,
      },
      {
        name: 'Strömbrytare',
        en: 'Bedroom 2 light switch',
        // Beside the door, from `bedroomBack`.
        build: 'rocker-switch',
        overhead: true, // on the wall, and too small for the plan: not drawn there
        rect: [4.22, 4.21, 4.308, 4.23],
        wall: 4.23, // v
        at: 4.264, // u of its middle
        middle: 1.214,
        size: 0.088,
        rockers: 1,
      },
    ],
  },
  // The stairs, in the u/v frame: a U-shaped stair with winders (wedge-shaped
  // steps) in the turn, as on the seller's drawings. It climbs away from the
  // kitchen-side doorway along the garden side of `rect`, turns at the outer
  // wall and comes back to the landing, where the floor's edge is at u = `topEdge`.
  // Nothing is measured. The steps are counted in the owners' video. The foot, the
  // lower rail and its post are read off the seller's photo from the hall, whose
  // camera is known (`living` in photo-view.js), to within a few cm; the other
  // rails are judged by eye from the video and two more photos.
  stairs: {
    from: 'Ground floor',
    rect: [4.185, 5.76, 6.06, 7.52],
    topEdge: 4.14,
    wellEdge: 4.26, // the upper floor carries on this far over the first flight; the landing's wardrobe sticks out past it
    width: 0.85,
    risers: 16,
    cornerTreads: [6, 10], // the treads in the turn's two corners, counted from the foot
    nosing: { thickness: 0.035, overhang: 0.025 }, // the treads stick out over the risers
    stringer: { above: 0.05, thickness: 0.03 }, // the white boards along the sides, above the treads' front edges
    // The wall between the flights. It ends in a ledge beside the landing's wardrobe,
    // about level with the upper floor (`familyLanding` in photo-view.js, within 5 cm).
    innerWall: { from: 4.145, height: 2.65 },
    post: 0.095, // square, just outside the steps' open side
    railRadius: 0.024,
    // Straight, separate handrails: ends as [u, v, height above the ground floor].
    // Each bracket is `at` a share of the way up, on the wall or post whose face
    // is at `face`, in the direction `across` (u or v).
    rails: [
      { // the open living-room side, on two posts
        from: [4.13, 5.83, 0.99], to: [5.95, 5.83, 1.83], across: 'v',
        brackets: [{ at: 0.18, face: 5.76, post: true }, { at: 0.965, face: 5.76, post: true }],
      },
      { // the end wall
        from: [5.99, 5.8, 1.87], to: [5.99, 7.36, 2.5], across: 'u',
        brackets: [{ at: 0.1, face: 6.06 }, { at: 0.85, face: 6.06 }],
      },
      { // the upper flight; its upper bracket isn't in the video, so it's assumed
        from: [5.96, 7.45, 2.5], to: [4.3, 7.45, 3.52], across: 'v',
        brackets: [{ at: 0.1, face: 7.52 }, { at: 0.88, face: 7.65 }],
      },
    ],
    measured: false,
  },
  // Parts of the floors with another finish than their room's, and the boards
  // along the borders. From the owners' video of the floors. The border toward the
  // living room is within 1-2 cm in two of the seller's photos and the one
  // toward the kitchen aisle follows from the video's still (`floors` in
  // photo-view.js); neither is measured. `along: 'u'` turns a board's grain.
  floors: {
    'Ground floor': [
      // The hall's tiles go on past its walls, to the stairs' foot and under the
      // living-room half of the island's end.
      { rect: [2.43, 5.67, 4.12, 6.61], finish: 'hall-tiles' },
      { rect: [4.12, 5.75, 4.24, 6.6], finish: 'hall-tiles' },
      // One wide oak board between the tiles and the parquet, flush with both.
      { rect: [2.33, 5.67, 2.43, 6.61], finish: 'oak-board', board: true },
      { rect: [2.33, 5.575, 4.12, 5.67], finish: 'oak-board', board: true, along: 'u' },
      { rect: [0.7, 6.69, 1.35, 6.77], finish: 'laundry-tiles' }, // behind the threshold
    ],
  },
  // Places between zones with no wall at all, open up to the ceiling: the
  // stairs' living-room side (it has a handrail instead), their foot, the
  // hall's opening to the nook under them, and the stairs' top.
  open: {
    'Ground floor': [[4.12, 5.62, 6.06, 5.75], [4.12, 5.75, 4.24, 6.6], [4.12, 6.9, 4.24, 7.65]],
    // From the landing to the stairs, with the wardrobe (a fixture) in its garden end.
    'Upper floor': [[4.14, 5.7, 4.26, 7.65]],
  },
  doorways: {
    'Ground floor': [[0.7, 6.61, 1.35, 6.77], [2.75, 8.78, 2.83, 9.55]],
    'Upper floor': [
      // Sovrum 1's, between its frame's sides in the seller's photo (`bedroom1Back`).
      [2.35, 4.23, 3.03, 4.35],
      [3.4, 4.23, 4.05, 4.35],
      [1.94, 4.6, 2.19, 5.4],
      // The right closet's. Its door is in two of the seller's photos (`landing` and
      // `familyLanding`), which agree within 4 cm; not measured.
      [4.14, 4.42, 4.26, 5.01],
      // The bathroom's. In the seller's photo its garden side is at v = 6.06 at most,
      // 15 cm closer to the garden than on the drawing. The width is assumed.
      [2.07, 6.05, 2.19, 6.85],
      // The wide opening between the landing and the Allrum. Its right side and its top
      // (2.07 m, so DOOR_HEIGHT within 3 cm) are read off the seller's photo
      // (`familyLanding`), not measured; the left side is from `familySofa`.
      [2.24, 7.65, 4.08, 7.77],
    ],
  },
};

export function outerDimensions(house = HOUSE) {
  const { inner, wallThickness: t, atticFloorThickness } = house;
  return {
    length: inner.length + 2 * t,
    width: inner.width + 2 * t,
    // Up to the top of the attic floor, where the roof starts.
    height: inner.height + atticFloorThickness,
  };
}

// Gable roof heights, measured from the ground.
export function roofDimensions(house = HOUSE) {
  const { pitch, overhang, thickness } = house.roof;
  const outer = outerDimensions(house);
  const slope = Math.tan((pitch * Math.PI) / 180);
  const halfSpan = outer.length / 2;
  const ridgeUnderside = outer.height + halfSpan * slope;
  return {
    halfSpan,
    overhang,
    thickness,
    // Vertical thickness of the sloped roof (thicker than `thickness` measured square to the slope).
    verticalThickness: thickness / Math.cos((pitch * Math.PI) / 180),
    wallTop: outer.height, // roof underside where it passes over the outer wall face
    eaveUnderside: outer.height - overhang * slope,
    ridgeUnderside,
    ridgeTop: ridgeUnderside + thickness / Math.cos((pitch * Math.PI) / 180),
    atticHeight: ridgeUnderside - outer.height, // clear height under the ridge
  };
}

// Clear height left for the top storey, under the roof.
export function topStoreyHeight(house = HOUSE) {
  const used = house.storeys.reduce((sum, s) => sum + s.ceilingHeight + s.slabThickness, 0);
  return house.inner.height - used;
}

// Every storey including the top one: name, floor level and clear height.
export function levels(house = HOUSE) {
  const result = [];
  let floor = 0;
  for (const s of house.storeys) {
    result.push({ name: s.name, floor, ceilingHeight: s.ceilingHeight });
    floor += s.ceilingHeight + s.slabThickness;
  }
  result.push({ name: house.topStoreyName, floor, ceilingHeight: topStoreyHeight(house) });
  return result;
}

// Where an opening sits on the plan: the wall's axis ('x' or 'z') and the
// range it covers along that axis, in house coordinates.
export function openingPlanRange(wall, opening) {
  const { center, width } = opening;
  // Map "distance right of the wall's middle, seen from outside" to X or Z.
  const along = { front: ['x', center], back: ['x', -center], right: ['z', -center], left: ['z', center] };
  const [axis, mid] = along[wall];
  return { axis, from: mid - width / 2, to: mid + width / 2 };
}

// Outward direction of each wall on the plan, as [x, z].
export const WALL_NORMALS = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] };

// The door itself, whether it's set in an outer wall or inside a recess.
export const doorOf = (opening) => (opening.type === 'door' ? opening : opening.door);

// Where the door's middle is along its outer wall, in the same terms as an
// opening's `center` (distance right of the wall's middle, seen from outside).
export const doorCenterOnWall = (opening) =>
  opening.type === 'door' ? opening.center : opening.center + (opening.door.center ?? 0);

// The way in is the opening marked `entrance: true` (other doors, such as
// to the patio or a balcony, don't count).
const isEntrance = (o) => o.entrance === true;

// The wall with the entrance.
export function entranceWall(house = HOUSE) {
  return Object.keys(house.openings).find((w) => house.openings[w].some(isEntrance));
}

export function entranceDoor(house = HOUSE) {
  return doorOf(house.openings[entranceWall(house)].find(isEntrance));
}

// Which of a zone's sizes (single-rectangle zones) were measured on site and
// agree with its rectangle (within 2 cm). Anything else is calculated.
export function measuredSizes(zone) {
  const [u0, v0, u1, v1] = zone.rects[0];
  const ok = (key, actual) =>
    zone.rects.length === 1 && zone.measured?.[key] != null && Math.abs(zone.measured[key] - actual) <= 0.02;
  return { width: ok('width', u1 - u0), depth: ok('depth', v1 - v0) };
}

// Problems in the zone data: overlapping rectangles, and measured sizes that
// the rectangles don't match. Returns a list of messages (empty when fine).
export function checkZones(house = HOUSE) {
  const problems = [];
  for (const [level, zones] of Object.entries(house.zones ?? {})) {
    const rects = zones
      .filter((z) => !z.outside)
      .flatMap((z) => z.rects.map((r) => [z.name, r]))
      .concat((house.doorways?.[level] ?? []).map((r) => ['doorway', r]))
      .concat((house.open?.[level] ?? []).map((r) => ['open side', r]));
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const [a, b] = [rects[i][1], rects[j][1]];
        const ox = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
        const oy = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        if (ox > 1e-6 && oy > 1e-6) problems.push(`${level}: ${rects[i][0]} overlaps ${rects[j][0]}`);
      }
    }
    for (const z of zones) {
      if (!z.measured) continue;
      const m = measuredSizes(z);
      for (const key of Object.keys(z.measured)) {
        if (!m[key]) problems.push(`${level}: ${z.name} ${key} is measured as ${z.measured[key]} m but drawn differently`);
      }
    }
  }
  return problems;
}

// Inner walls of a level, worked out from the zones: inside the outer walls,
// whatever no zone or doorway covers is wall. (The plans draw exactly this.)
// The entrance recess's footprint is left out, because the recess builds its
// own walls. Returns `walls` (full storey height) and `lintels` (the wall above
// each doorway), as [u0, v0, u1, v1] rectangles in the zone frame, merged
// into as few rectangles as possible.
export function innerWalls(level, house = HOUSE) {
  const W = house.inner.width;
  const L = house.inner.length;
  const t = house.wallThickness;
  const zones = (house.zones?.[level.name] ?? []).filter((z) => !z.outside);
  const doorways = house.doorways?.[level.name] ?? [];
  const entrance = entranceWall(house);
  const recesses = openingsOnLevel(level, house)
    .filter((o) => o.type === 'recess' && o.wall === entrance)
    .map((o) => {
      const mid = W / 2 + o.center; // u of the recess's middle (u runs right, seen from outside)
      return [mid - o.width / 2 - t, L - o.depth, mid + o.width / 2 + t, L];
    });
  const clip = ([u0, v0, u1, v1]) => [Math.max(0, u0), Math.max(0, v0), Math.min(W, u1), Math.min(L, v1)];
  const filled = [...zones.flatMap((z) => z.rects), ...doorways, ...(house.open?.[level.name] ?? []), ...recesses].map(clip);
  if (!zones.length) return { walls: [], lintels: [] };

  // A grid on every rectangle edge; each grid cell is either filled or wall.
  const round = (x) => Math.round(x * 1e6) / 1e6;
  const us = [...new Set([0, W, ...filled.flatMap((r) => [round(r[0]), round(r[2])])])].sort((a, b) => a - b);
  const vs = [...new Set([0, L, ...filled.flatMap((r) => [round(r[1]), round(r[3])])])].sort((a, b) => a - b);
  const isFilled = (cu, cv) => filled.some((r) => cu > r[0] && cu < r[2] && cv > r[1] && cv < r[3]);

  // Runs of wall cells along each grid row, then stack equal runs downwards.
  const walls = [];
  let open = new Map(); // "u0,u1" → rectangle still growing in v
  for (let j = 0; j < vs.length - 1; j++) {
    const cv = (vs[j] + vs[j + 1]) / 2;
    const runs = [];
    for (let i = 0; i < us.length - 1; i++) {
      if (isFilled((us[i] + us[i + 1]) / 2, cv)) continue;
      const last = runs[runs.length - 1];
      if (last && last[1] === us[i]) last[1] = us[i + 1];
      else runs.push([us[i], us[i + 1]]);
    }
    const next = new Map();
    for (const [u0, u1] of runs) {
      const key = `${u0},${u1}`;
      const rect = open.get(key) ?? [u0, vs[j], u1, vs[j]];
      rect[3] = vs[j + 1];
      next.set(key, rect);
      open.delete(key);
    }
    walls.push(...open.values());
    open = next;
  }
  walls.push(...open.values());
  const solid = walls.filter(([u0, v0, u1, v1]) => u1 - u0 > 0.005 && v1 - v0 > 0.005);
  return { walls: solid, lintels: doorways.map(clip) };
}

// The stairs worked out step by step, in the zone frame (heights in meters
// above the ground floor). Returns the `riser` height; `steps`, each an `outline`
// [[u, v], ...] from `bottom` to `top`, and its `tread`, the outline of the board
// on it; the `walkLine` up the middle, evenly spaced by step; `rails`; the `posts`
// and the `innerWall` between the flights, as { rect, bottom, top }; and the
// `stringers`: points { at: [u, v], in: [u, v], top } along each side.
export function stairGeometry(house = HOUSE) {
  const { from, rect, topEdge, width, risers, cornerTreads, nosing, stringer, innerWall, post, rails } = house.stairs;
  const all = levels(house);
  const i = all.findIndex((l) => l.name === from);
  const base = all[i].floor;
  const riser = (all[i + 1].floor - base) / risers;
  const [u0, v0, u1, v1] = rect;
  const vc = (v0 + v1) / 2; // the turn's centre
  const half = (v1 - v0) / 2;
  const uc = u1 - half;
  const gap = half - width; // from the centre line to a flight's inner edge
  const radius = gap + width / 2; // of the walking line in the turn
  const first = uc - u0;
  const turn = Math.PI * radius;
  const length = first + turn + (uc - topEdge);
  const count = risers - 1; // the last riser lands on the upper floor

  // Across the stairs at distance s along the walking line: inner, middle, outer.
  const across = (s) => {
    if (s <= first) return [[u0 + s, vc - gap], [u0 + s, vc - radius], [u0 + s, v0]];
    if (s >= first + turn) {
      const u = uc - (s - first - turn);
      return [[u, vc + gap], [u, vc + radius], [u, v1]];
    }
    const a = (s - first) / radius;
    const d = [Math.sin(a), -Math.cos(a)];
    const reach = half / Math.max(Math.abs(d[0]), Math.abs(d[1])); // out to the walls
    return [gap, radius, reach].map((r) => [uc + d[0] * r, vc + d[1] * r]);
  };
  const corners = [[first + turn / 4, [u1, v0]], [first + (turn * 3) / 4, [u1, v1]]];
  const bends = [first, first + turn];

  // Distance s at step n's front edge (0 = the foot), and the other way around.
  // The corners fall in the middle of their treads; steps are even in between.
  const marks = [[0, 0], ...corners.map(([s], k) => [cornerTreads[k] - 0.5, s]), [count, length]];
  const convert = (x, a, b) => {
    const k = Math.max(1, marks.findIndex((m) => x <= m[a] + 1e-9));
    const [p, q] = [marks[k - 1], marks[k]];
    return p[b] + ((x - p[a]) / (q[a] - p[a])) * (q[b] - p[b]);
  };
  const distance = (n) => convert(n, 0, 1);
  const stepAt = (s) => convert(s, 1, 0);

  const strip = (a, b) => {
    const inside = (s) => s > a + 1e-6 && s < b - 1e-6;
    return [
      across(a)[0], across(a)[2],
      ...corners.filter(([s]) => inside(s)).map(([, p]) => p),
      across(b)[2], across(b)[0],
      ...bends.filter(inside).reverse().map((s) => across(s)[0]),
    ];
  };
  const steps = [];
  for (let n = 0; n < count; n++) {
    const [a, b] = [distance(n), distance(n + 1)];
    const top = base + (n + 1) * riser;
    // Each step reaches just below the one before it, which closes the riser.
    steps.push({ outline: strip(a, b), tread: strip(a - nosing.overhang, b), top, bottom: Math.max(base, top - riser - 0.04) });
  }

  const walkLine = [];
  for (let k = 0; k <= 48; k++) walkLine.push(across(distance((count * k) / 48))[1]);

  // A side of the stairs between two distances, `inward` being the way in from it.
  const side = (a, b, which, inward, cover = 0) => {
    const points = [];
    for (let k = 0; k <= 16; k++) {
      const s = a + ((b - a) * k) / 16;
      const at = across(s)[which];
      points.push({
        at: at.map((x, j) => x - inward[j] * cover),
        in: at.map((x, j) => x + inward[j] * stringer.thickness),
        top: base + (stepAt(s) + 1) * riser + stringer.above,
      });
    }
    return points;
  };
  const [[c1], [c2]] = corners;
  const stringers = [
    { points: side(0, c1, 2, [0, 1], 0.005), open: true }, // covers the steps' ends, down to the floor
    { points: side(c1, c2, 2, [-1, 0]) },
    { points: side(c2, length, 2, [0, -1]) },
    { points: side(first + turn, length, 0, [0, 1]) },
  ];

  const posts = rails.flatMap(({ from: a, to: b, brackets }) => brackets.filter((m) => m.post).map(({ at, face }) => {
    const [u, , h] = a.map((x, k) => x + (b[k] - x) * at);
    return { rect: [u - post / 2, face - post, u + post / 2, face], bottom: base, top: base + h - 0.05 };
  }));
  return {
    riser, steps, walkLine, rails, posts, stringers,
    innerWall: { rect: [innerWall.from, vc - gap, uc + gap, vc + gap], bottom: base, top: base + innerWall.height },
  };
}

// Outline [[u, v], ...] of the floor slab above a storey, with the stairwell
// cut out of it. (The stairwell reaches the right-hand outer wall, so it's a notch.)
export function slabOutline(storeyName, house = HOUSE) {
  const W = house.inner.width;
  const L = house.inner.length;
  const s = house.stairs;
  if (s?.from !== storeyName) return [[0, 0], [W, 0], [W, L], [0, L]];
  const [, v0, , v1] = s.rect;
  const vc = (v0 + v1) / 2;
  return [
    [0, 0], [W, 0], [W, v0], [s.wellEdge, v0], [s.wellEdge, vc],
    [s.topEdge, vc], [s.topEdge, v1], [W, v1], [W, L], [0, L],
  ];
}

// Area of a zone (its rectangles don't overlap).
export const zoneArea = (zone) => zone.rects.reduce((sum, [u0, v0, u1, v1]) => sum + (u1 - u0) * (v1 - v0), 0);

// A zone-frame point (u, v) as house plan coordinates [x, z]. The frame's
// v axis points from the garden side toward the entrance wall; u points to
// the right, seen from outside facing the entrance.
export function zoneToHouse(u, v, house = HOUSE) {
  const [nx, nz] = WALL_NORMALS[entranceWall(house)];
  const [rx, rz] = [nz, -nx]; // "right", facing the entrance from outside
  const depth = Math.abs(nx) * house.inner.length + Math.abs(nz) * house.inner.width;
  const width = Math.abs(rx) * house.inner.length + Math.abs(rz) * house.inner.width;
  const a = v - depth / 2;
  const b = u - width / 2;
  return [nx * a + rx * b, nz * a + rz * b];
}

// The other way around: the floor plans' u and v for a point in house coordinates.
export function houseToZone(x, z, house = HOUSE) {
  const [nx, nz] = WALL_NORMALS[entranceWall(house)];
  const [x0, z0] = zoneToHouse(0, 0, house);
  return [nz * (x - x0) - nx * (z - z0), nx * (x - x0) + nz * (z - z0)];
}

// Floor area of a level: the inside footprint minus any recesses on it
// (the recess plus its side walls, from the outer wall's inner face back).
export function floorArea(level, house = HOUSE) {
  const { inner, wallThickness: t } = house;
  const lost = openingsOnLevel(level, house)
    .filter((o) => o.type === 'recess')
    .reduce((sum, o) => sum + (o.width + 2 * t) * o.depth, 0);
  return inner.length * inner.width - lost;
}

// Openings whose bottom edge is on the given level.
export function openingsOnLevel(level, house = HOUSE) {
  return Object.entries(house.openings).flatMap(([wall, list]) =>
    list
      .filter((o) => o.sill >= level.floor && o.sill < level.floor + level.ceilingHeight)
      .map((o) => ({ wall, ...o }))
  );
}
