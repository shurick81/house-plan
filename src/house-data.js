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
export const HOUSE = {
  inner: { length: 10.77, width: 6.06, height: 6 },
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
      // Upper floor (its floor is at 2.70 m): one window in each bedroom, from
      // the drawing; sill 90 cm above that floor and 130 cm high, assumed.
      // Sovrum 1: 150 cm wide (given), from 0.40 m off the left wall.
      { type: 'window', center: 1.88, width: 1.5, height: 1.3, sill: 3.6 },
      // Sovrum 2: balcony door (width from the drawing, 210 cm high) right
      // beside the window, as a door-and-window pair. Hinge (plan's left) and
      // inward swing from the drawing; glazed, as in the street photo.
      {
        type: 'door',
        center: -0.72,
        width: 0.71,
        height: 2.1,
        sill: 2.7,
        measured: false,
        hinge: 'right',
        opens: 'inward',
        openAngle: 90,
        leafThickness: 0.05,
        glazed: true,
      },
      { type: 'window', center: -1.6, width: 1.0, height: 1.3, sill: 3.6, measured: false },
    ],
    right: [
      // Upper floor Allrum windows, from the drawing (sill and height assumed).
      { type: 'window', center: -1.17, width: 1.4, height: 1.3, sill: 3.6, measured: false },
      { type: 'window', center: 0.81, width: 1.4, height: 1.3, sill: 3.6, measured: false },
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
        },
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
        rects: [[0, 0, 6.06, 5.62], [0, 5.62, 4.12, 6.65]],
      },
      { name: 'Trappa', en: 'Stairs', rects: [[4.24, 5.75, 6.06, 7.52]] },
      {
        name: 'Hall',
        en: 'Hall',
        // Down past the WC to the entrance recess, and under the end of the stairs.
        rects: [[1.62, 6.65, 4.12, 8.09], [2.95, 8.09, 4.12, 9.77], [4.12, 7.64, 6.06, 8.45]],
      },
      // Behind the entrance recess's back wall, beside the laundry.
      { name: 'WC', en: 'Toilet', rects: [[1.62, 8.21, 2.83, 9.77]] },
      {
        name: 'Tvättstuga',
        en: 'Laundry',
        measured: { width: 1.5, depth: 4.0 },
        // Against the left and entrance walls (its window is in the entrance wall).
        rects: [[0, 6.77, 1.5, 10.77]],
      },
      { name: 'Förråd', en: 'Storage', rects: [[4.24, 8.57, 6.06, 10.77]] },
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
      { name: 'Sovrum 1', en: 'Bedroom 1', measured: { width: 3.15, depth: 4.23 }, rects: [[0, 0, 3.15, 4.23]] },
      { name: 'Sovrum 2', en: 'Bedroom 2', measured: { width: 2.78, depth: 4.23 }, rects: [[3.28, 0, 6.06, 4.23]] },
      { name: 'Klk', en: 'Walk-in closet', measured: { width: 1.94, depth: 1.26 }, rects: [[0, 4.35, 1.94, 5.61]] },
      { name: 'Klk', en: 'Walk-in closet', measured: { width: 1.8, depth: 1.29 }, rects: [[4.26, 4.35, 6.06, 5.64]] },
      // Bathroom and stairs get the depth left between the closets and the
      // Allrum; their widths come from the drawing.
      { name: 'Bad', en: 'Bathroom', rects: [[0, 5.73, 2.07, 7.65]] },
      { name: 'Trappa', en: 'Stairs', rects: [[4.26, 5.76, 6.06, 7.65]] },
      { name: 'Hall', en: 'Landing', rects: [[2.19, 4.35, 4.14, 7.77]] },
      {
        name: 'Allrum',
        en: 'Family room',
        // Measured 600 × 300; it spans the full 6.06 m inside width here (the
        // 6 cm difference is within measuring tolerance), so only the depth
        // counts as measured.
        measured: { depth: 3.0 },
        rects: [[0, 7.77, 6.06, 10.77]],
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
        // Its hall end is outside the photo; assumed to stop at the wardrobe.
        build: 'ceiling-box',
        overhead: true, // hangs from the ceiling: dashed on the plan
        rect: [1.99, 2.36, 2.37, 6.53],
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
        // measured; standard widths, which leave 4 cm at the laundry wall.
        rect: [0, 4.61, 0.6, 6.65],
        height: 2.4,
        measured: { width: 0.6, fromLeft: 0 },
        build: 'tall-cabinets',
        labelRect: [0, 5.81, 0.6, 6.65], // on the pantry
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
        name: 'Garderob',
        en: 'Wardrobe',
        // In the hall's corner between the laundry and WC walls. Length 156 cm
        // (measured) along the laundry wall; 45 cm narrower than the WC, whose
        // width is calculated, so this width is too. Height assumed.
        rect: [1.62, 6.53, 2.38, 8.09],
        height: 2.1,
        measured: { depth: 1.56 },
      },
    ],
  },
  // The stairs, in the u/v frame: a U-shaped stair with winders (wedge-shaped
  // steps) in the turn, as on the seller's drawings. It climbs away from the
  // kitchen-side doorway along the garden side of `rect`, turns at the outer
  // wall and comes back to the landing, where the floor's edge is at u = `topEdge`.
  // Nothing is measured: `risers` and `width` are normal values for this height
  // and space (15 × 18 cm; the treads come out at about 24 cm on the walking line).
  stairs: {
    from: 'Ground floor',
    rect: [4.24, 5.76, 6.06, 7.52],
    topEdge: 4.14,
    wellEdge: 4.26, // the upper floor carries on this far over the first flight
    width: 0.85,
    risers: 15,
    handrailHeight: 0.9,
    measured: false,
  },
  // Places between zones with no wall at all, open up to the ceiling: the
  // stairs' living-room side (it has a handrail instead) and their foot.
  open: {
    'Ground floor': [[4.12, 5.62, 6.06, 5.75], [4.12, 5.75, 4.24, 6.6]],
  },
  doorways: {
    'Ground floor': [[0.7, 6.65, 1.35, 6.77], [2.83, 8.5, 2.95, 9.4]],
    'Upper floor': [
      [2.3, 4.23, 2.95, 4.35],
      [3.4, 4.23, 4.05, 4.35],
      [1.94, 4.6, 2.19, 5.4],
      [4.14, 4.6, 4.26, 5.4],
      [2.07, 6.2, 2.19, 7.0],
      [4.14, 6.65, 4.26, 7.65],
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
// above the ground floor). The steps are spaced evenly along the walking line,
// the middle of the flight. Returns `riser` and `tread` sizes; `steps`, each an
// outline [[u, v], ...] from `bottom` to `top`; the `walkLine`; the `newel`
// post in the turn, the `rails` along the inner edge of both flights and the
// open living-room side, and the `uprights` (one per step) under the latter.
export function stairGeometry(house = HOUSE) {
  const { from, rect, topEdge, width, risers, handrailHeight } = house.stairs;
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
  const tread = length / count;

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
  const corners = [[first + (turn * 1) / 4, [u1, v0]], [first + (turn * 3) / 4, [u1, v1]]];
  const bends = [first, first + turn];

  const steps = [];
  for (let n = 0; n < count; n++) {
    const [a, b] = [n * tread, (n + 1) * tread];
    const inside = (s) => s > a + 1e-6 && s < b - 1e-6;
    const outline = [
      across(a)[0], across(a)[2],
      ...corners.filter(([s]) => inside(s)).map(([, p]) => p),
      across(b)[2], across(b)[0],
      ...bends.filter(inside).map((s) => across(s)[0]),
    ];
    const top = base + (n + 1) * riser;
    // Each step reaches just below the one before it, which closes the riser.
    steps.push({ outline, top, bottom: Math.max(base, top - riser - 0.04) });
  }

  const walkLine = [];
  for (let k = 0; k <= 48; k++) walkLine.push(across((length * k) / 48)[1]);

  const railAt = (s) => base + (s / tread + 0.5) * riser + handrailHeight;
  const rails = [
    { from: [u0, vc, railAt(0)], to: [uc, vc, railAt(first)] },
    { from: [uc, vc, railAt(first + turn)], to: [topEdge, vc, railAt(length)] },
  ];
  // Open side: along the outer edge of the first flight and into the turn.
  const vo = v0 + 0.03;
  const along = (u) => (u <= uc ? u - u0 : first + Math.atan((u - uc) / half) * radius);
  rails.push({ from: [u0, vo, railAt(0)], to: [uc, vo, railAt(first)] });
  rails.push({ from: [uc, vo, railAt(first)], to: [u1, vo, railAt(along(u1))] });
  const railTop = (u) => (u <= uc
    ? railAt(u - u0)
    : railAt(first) + ((u - uc) / (u1 - uc)) * (railAt(along(u1)) - railAt(first)));
  const uprights = steps
    .map(({ outline, top }) => {
      const edge = outline.filter(([, v]) => Math.abs(v - v0) < 1e-6).map(([u]) => u);
      if (edge.length < 2) return null;
      const u = (Math.min(...edge) + Math.max(...edge)) / 2;
      return { rect: [u - 0.015, vo - 0.015, u + 0.015, vo + 0.015], bottom: top, top: railTop(u) - 0.03 };
    })
    .filter(Boolean);
  const newel = { rect: [uc - gap, vc - gap, uc + gap, vc + gap], bottom: base, top: railAt(first + turn) + 0.05 };
  return { riser, tread, steps, walkLine, rails, newel, uprights };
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
