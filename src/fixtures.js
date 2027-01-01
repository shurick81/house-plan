// Turns a detailed fixture (one with a `build` in house-data.js) into simple
// parts, used by the 3D model, the floor plans and Blender alike.
//
// Parts are boxes { box: [u0, v0, u1, v1], y: [bottom, top] } or round tubes
// { tube: [[u, v, height], ...], radius }, in the floor plans' u/v frame with
// heights above the storey's floor. Upright cylinders are { cylinder: [u, v], y,
// radius, topRadius }, and { light: [u, v, height] } is a spotlight shining
// straight down. `material` is a key of FIXTURE_MATERIALS.
// `plan` marks the parts outlined on the floor plan ('dashed' = overhead).
// `seamless` parts touch each other and get no edge lines.

export const FIXTURE_MATERIALS = {
  wood: { color: 0xe2c3a0, roughness: 0.5, metalness: 0 },
  worktop: { color: 0xe6e5e1, roughness: 0.4, metalness: 0 },
  steel: { color: 0xc3c5c7, roughness: 0.3, metalness: 0.6 },
  glass: { color: 0x15161a, roughness: 0.08, metalness: 0 },
  paint: { color: 0xefeeeb, roughness: 0.8, metalness: 0 },
  bulb: { color: 0xffffff, roughness: 0.5, metalness: 0, emissive: 0xffe2b8 },
  dark: { color: 0x3a332c, roughness: 0.9, metalness: 0 },
  stained: { color: 0x3d2c24, roughness: 0.8, metalness: 0 }, // the balcony's dark wood
  appliance: { color: 0xf1f2f2, roughness: 0.25, metalness: 0 }, // white enamel
  tile: { color: 0x2b2c32, roughness: 0.5, metalness: 0 },
  concrete: { color: 0xa9a59e, roughness: 0.9, metalness: 0 },
};

const GAP = 0.004; // between cabinet fronts
const FRONT = 0.02; // thickness of fronts and panels

export function fixtureParts(f, ceilingHeight) {
  if (f.build === 'island') return islandParts(f, ceilingHeight);
  if (f.build === 'base-cabinets') return baseCabinetParts(f, ceilingHeight);
  if (f.build === 'tall-cabinets') return tallCabinetParts(f, ceilingHeight);
  if (f.build === 'ceiling-box') return ceilingBoxParts(f, ceilingHeight);
  return null;
}

// An outdoor zone's details (a balcony or a patio) as boxes, or null if it has none.
export function outdoorParts(zone, ceilingHeight) {
  if (zone.balcony) return balconyParts(zone, ceilingHeight);
  if (zone.patio) return patioParts(zone);
  return null;
}

const SLAT = 0.022; // thickness
const POST = 0.04;

// One straight run of slatted railing or fence: upright slats outermost, posts
// and a crossbar behind them, and a handrail on top. `place` turns (from, to,
// depth in from the edge) into a box; `r` has the heights and spacings.
function slattedRun(add, r, length, place) {
  const n = Math.round(length / r.slatPitch);
  for (let i = 0; i < n; i++) {
    const mid = ((i + 0.5) * length) / n;
    add('slat', 'stained', place(mid - r.slatWidth / 2, mid + r.slatWidth / 2, 0, SLAT), r.slats);
  }
  const gaps = Math.ceil((length - POST) / r.postSpacing);
  for (let i = 0; i <= gaps; i++) {
    const from = ((length - POST) * i) / gaps;
    add('post', 'stained', place(from, from + POST, SLAT, SLAT + POST), [0, r.railHeight - POST]);
  }
  // Crossbar holding the slats, and the handrail.
  add('crossbar', 'stained', place(0, length, SLAT, SLAT + 0.03), [r.slats[1] - 0.12, r.slats[1] - 0.04]);
  add('handrail', 'stained', place(0, length, 0, SLAT + POST), [r.railHeight - POST, r.railHeight]);
}

// A balcony: its floor, the slatted railing with a handrail, and the screen
// toward the neighbour. The garden is toward low v.
function balconyParts(zone, ceilingHeight) {
  const b = zone.balcony;
  const [u0, v0, u1, v1] = zone.rects[0];
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y });
  const s = b.screen.thickness;
  const onRight = b.screen.side === 'right';
  // The railing runs along the garden edge and the side without the screen.
  const [a0, a1] = onRight ? [u0, u1 - s] : [u0 + s, u1];

  add('floor', 'concrete', [a0 + SLAT, v0 + SLAT, a1 - SLAT, v1], [-b.floorThickness, 0]);
  add('screen', 'stained', onRight ? [a1, v0, u1, v1] : [u0, v0, a0, v1], [b.slats[0], ceilingHeight]);

  slattedRun(add, b, a1 - a0, (from, to, d0, d1) => [a0 + from, v0 + d0, a0 + to, v0 + d1]);
  // The side run starts behind the garden one, so the corner isn't built twice.
  const corner = v0 + SLAT + POST;
  slattedRun(add, b, v1 - corner, (from, to, d0, d1) =>
    onRight ? [a0 + d0, corner + from, a0 + d1, corner + to] : [a1 - d1, corner + from, a1 - d0, corner + to]);
  return parts;
}

// A patio: paving, and a low fence along the garden edge and both sides, just
// inside the zone's edges. The side toward the house stays open.
function patioParts(zone) {
  const { paving, fence } = zone.patio;
  const [u0, v0, u1, v1] = zone.rects[0];
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y });
  add('paving', 'concrete', [u0, v0, u1, v1], [-0.2, paving]);
  slattedRun(add, fence, u1 - u0, (from, to, d0, d1) => [u0 + from, v0 + d0, u0 + to, v0 + d1]);
  const corner = v0 + SLAT + POST;
  slattedRun(add, fence, v1 - corner, (from, to, d0, d1) => [u0 + d0, corner + from, u0 + d1, corner + to]);
  slattedRun(add, fence, v1 - corner, (from, to, d0, d1) => [u1 - d1, corner + from, u1 - d0, corner + to]);
  return parts;
}

// A box under the ceiling with a light track and spotlights on its underside.
function ceilingBoxParts(f, ceilingHeight) {
  const { rect, bottom, thin, hatch, track, spots } = f;
  const parts = [
    { name: 'box', material: 'paint', box: rect, y: [bottom, ceilingHeight], plan: 'dashed' },
    { name: 'thin-box', material: 'paint', box: thin.rect, y: [thin.bottom, ceilingHeight], plan: 'dashed' },
    { name: 'hatch', material: 'steel', box: hatch, y: [bottom - 0.004, bottom] },
  ];
  const u = track.u;
  const under = bottom - 0.012;
  parts.push({ name: 'track', material: 'steel', box: [u - 0.012, track.from, u + 0.012, track.to], y: [under, bottom] });
  for (const v of spots) {
    const turned = (name, material, y, radius, topRadius = radius) =>
      parts.push({ name, material, cylinder: [u, v], y: y.map((d) => under - d), radius, topRadius });
    parts.push({ name: 'spot-adapter', material: 'paint', box: [u - 0.016, v - 0.02, u + 0.016, v + 0.06], y: [under - 0.025, under] });
    turned('spot-stem', 'paint', [0.065, 0.025], 0.007);
    turned('spot-holder', 'paint', [0.115, 0.065], 0.02);
    turned('spot-shade', 'paint', [0.15, 0.115], 0.033, 0.022);
    turned('spot-bulb', 'bulb', [0.153, 0.15], 0.026);
    parts.push({ name: 'spot-light', light: [u, v, under - 0.16] });
    parts.push({ name: 'outline', plan: 'lamp', box: [u - 0.04, v - 0.04, u + 0.04, v + 0.04] });
  }
  return parts;
}

// A bar handle on two feet, on a front whose outer face is at u = `face` and
// looks toward low u (`dir` -1) or high u (1). Lies down or stands up,
// whichever way it's longer.
function addHandle(add, face, dir, [v0, v1], [y0, y1]) {
  const across = (from, to) => [face + dir * from, face + dir * to].sort((a, b) => a - b);
  const part = (from, to, v, y) => {
    const [a, b] = across(from, to);
    add('handle', 'steel', [a, v[0], b, v[1]], y);
  };
  part(0.022, 0.032, [v0, v1], [y0, y1]);
  const foot = 0.012;
  if (v1 - v0 > y1 - y0) {
    for (const e of [v0, v1 - foot]) part(0, 0.022, [e, e + foot], [y0, y1]);
  } else {
    for (const e of [y0, y1 - foot]) part(0, 0.022, [v0, v1], [e, e + foot]);
  }
}

// A cabinet door filling v0-v1 and y0-y1, its outer face at u = `face` and
// looking toward high u. `handle` is where its handle is: upright near the
// 'garden' or 'hall' edge, at the door's 'top' or 'bottom' ('garden-bottom'),
// or lying along the middle of the top edge ('drawer').
function addDoor(add, face, [v0, v1], [y0, y1], handle) {
  add('door', 'wood', [face - FRONT, v0 + GAP / 2, face, v1 - GAP / 2], [y0 + GAP / 2, y1 - GAP / 2]);
  if (handle === 'drawer') {
    const mid = (v0 + v1) / 2;
    const half = v1 - v0 >= 0.6 ? 0.15 : 0.08;
    addHandle(add, face, 1, [mid - half, mid + half], [y1 - 0.07, y1 - 0.054]);
    return;
  }
  const [side, end] = handle.split('-');
  const v = side === 'garden' ? v0 + 0.05 : v1 - 0.05;
  const y = end === 'bottom' ? y0 + 0.035 : y1 - 0.175;
  addHandle(add, face, 1, [v - 0.008, v + 0.008], [y, y + 0.14]);
}

// Floor cabinets along the left wall with a worktop, tiles above it and wall
// cabinets. `modules` are listed from the garden end.
function baseCabinetParts(f, ceilingHeight) {
  const [u0, v0, u1, v1] = f.rect;
  const { overhang, worktopThickness, toeKick, modules, wall } = f;
  const parts = [];
  const add = (name, material, box, y, extra) => parts.push({ name, material, box, y, ...extra });
  const under = f.height - worktopThickness;
  const face = u1 - overhang;

  add('carcass', 'wood', [u0, v0, face - FRONT - 0.002, v1], [toeKick, under]);
  add('toe-kick', 'wood', [u0, v0, face - 0.06, v1], [0, toeKick]);
  add('worktop', 'worktop', [u0, v0, u1, v1], [under, f.height]);
  let v = v0;
  for (const m of modules) {
    const total = m.fronts.reduce((sum, h) => sum + h, 0);
    let y = under;
    for (const share of m.fronts) {
      const h = ((under - toeKick) * share) / total;
      addDoor(add, face, [v, v + m.width], [y - h, y], 'drawer');
      y -= h;
    }
    v += m.width;
  }

  add('tiles', 'tile', [u0, v0, u0 + 0.01, v1], [f.height, wall.bottom]);
  const wallFace = u0 + wall.depth;
  add('wall-carcass', 'wood', [u0, v0, wallFace - FRONT - 0.002, v1], [wall.bottom, wall.top]);
  add('light-rail', 'wood', [wallFace - FRONT, v0, wallFace, v1], [wall.bottom - wall.rail, wall.bottom]);
  add('cornice', 'wood', [u0, v0, wallFace - 0.02, v1], [wall.top, ceilingHeight]);
  const width = (v1 - v0) / wall.handles.length;
  wall.handles.forEach((side, i) =>
    addDoor(add, wallFace, [v0 + i * width, v0 + (i + 1) * width], [wall.bottom, wall.top], `${side}-bottom`));
  parts.push({ name: 'outline', plan: 'dashed', box: [u0, v0, wallFace, v1] });
  return parts;
}

// Floor-to-ceiling cabinets along the left wall: an oven tower, a fridge with
// a freezer, and pantry cabinets. `modules` are listed from the garden end.
function tallCabinetParts(f, ceilingHeight) {
  const [u0, v0, u1, v1] = f.rect;
  const { overhang, toeKick, top, modules } = f;
  const parts = [];
  const add = (name, material, box, y, extra) => parts.push({ name, material, box, y, ...extra });
  const face = u1 - overhang;
  const inside = face - FRONT - 0.002; // the carcasses' front edge

  let v = v0;
  for (const m of modules) {
    const [a, b] = [v, v + m.width];
    let outer = face;
    if (m.type === 'fridge') {
      // Free-standing, its doors a little proud of the cabinets.
      outer = face + m.proud;
      const body = outer - 0.06;
      const [low, split, flap, high] = m.levels;
      add('fridge-body', 'appliance', [u0, a + GAP, body, b - GAP], [low, high]);
      add('fridge-feet', 'dark', [u0, a + 0.03, body - 0.06, b - 0.03], [0, low]);
      for (const y of [[low, split], [split, flap], [flap, high]]) {
        add('fridge-door', 'appliance', [body + 0.004, a + GAP, outer, b - GAP], [y[0] + GAP, y[1] - GAP]);
      }
      // Hinged on the hall side: handles at the garden end, either side of the split.
      for (const y of [split + 0.1, split - 0.125]) {
        addHandle(add, outer, 1, [a + 0.02, a + 0.31], [y, y + 0.025]);
      }
    } else {
      add('carcass', 'wood', [u0, a, inside, b], [toeKick, top]);
      add('toe-kick', 'wood', [u0, a, face - 0.06, b], [0, toeKick]);
      add('cornice', 'wood', [u0, a, face - 0.02, b], [top, ceilingHeight]);
      if (m.type === 'oven') ovenTowerFronts(add, parts, m, f, face, [a, b]);
      else for (const d of m.doors) addDoor(add, face, [a, b], d.y, d.handle);
    }
    if (m.type !== 'pantry') parts.push({ name: 'outline', plan: 'solid', box: [u0, a, outer, b] });
    v = b;
  }
  // What's left up to the wall is closed with a strip.
  if (v1 - v > 0.005) add('filler', 'wood', [u0, v, face - FRONT, v1], [0, ceilingHeight]);
  return parts;
}

// Two drawers, an oven, a microwave and a cabinet above, between side panels.
function ovenTowerFronts(add, parts, m, { toeKick, top }, face, [a, b]) {
  const { oven, microwave } = m;
  const side = 0.018;
  const [c, d] = [a + side, b - side];
  for (const v of [[a, c], [d, b]]) add('side-panel', 'wood', [face - FRONT, v[0], face, v[1]], [toeKick, top]);
  const half = (toeKick + oven[0]) / 2;
  addDoor(add, face, [c, d], [half, oven[0]], 'drawer');
  addDoor(add, face, [c, d], [toeKick, half], 'drawer');

  const back = face - FRONT;
  const panel = (name, material, v, y, proud) => add(name, material, [back, v[0], face + proud, v[1]], y);
  const e = GAP / 2;
  // Oven: a steel control panel with a display and two knobs, over a glass door.
  const controls = oven[1] - 0.12;
  panel('oven-controls', 'steel', [c + e, d - e], [controls, oven[1] - e], 0.004);
  panel('oven-display', 'glass', [c + 0.03, d - 0.03], [oven[1] - 0.055, oven[1] - 0.012], 0.006);
  panel('oven-door', 'steel', [c + e, d - e], [oven[0] + e, controls - e], 0.004);
  panel('oven-glass', 'glass', [c + 0.02, d - 0.02], [oven[0] + 0.015, controls - 0.015], 0.008);
  addHandle(add, face + 0.008, 1, [c + 0.04, d - 0.04], [controls - 0.045, controls - 0.025]);
  const mid = (c + d) / 2;
  for (const v of [mid - 0.09, mid + 0.09]) {
    const y = controls + 0.033;
    parts.push({ name: 'oven-knob', material: 'steel', tube: [[face, v, y], [face + 0.025, v, y]], radius: 0.016 });
  }
  // Microwave: a steel frame around a glass door, with its controls below.
  panel('microwave-frame', 'steel', [c + e, d - e], [microwave[0] + e, microwave[1] - e], 0.004);
  const line = microwave[0] + 0.1;
  panel('microwave-controls', 'glass', [c + 0.02, d - 0.02], [microwave[0] + 0.015, line - e], 0.008);
  panel('microwave-door', 'glass', [c + 0.02, d - 0.02], [line + e, microwave[1] - 0.05], 0.008);

  // A strip of cabinet over the microwave, then the door.
  panel('strip', 'wood', [c, d], [microwave[1], microwave[1] + 0.035], 0);
  addDoor(add, face, [c, d], [microwave[1] + 0.035, top], 'garden-bottom');
}

// A kitchen island whose drawers and doors face the aisle (its low-u side).
// Everything runs along v; `modules` are listed from the far (garden) end.
function islandParts(f, ceilingHeight) {
  const [u0, v0, u1, v1] = f.rect;
  const { overhang, worktopThickness, toeKick, cabinetDepth, modules, sink, tap, hob, hood } = f;
  const parts = [];
  const add = (name, material, box, y, extra) => parts.push({ name, material, box, y, ...extra });

  const top = f.height;
  const under = top - worktopThickness;
  const face = u0 + overhang.aisle; // the fronts' outer face
  const back = u1 - overhang.back;
  const split = face + cabinetDepth; // where the back cabinets start
  const start = v0 + overhang.garden;
  const end = start + modules.reduce((sum, m) => sum + m.width, 0);

  // Dark inside, seen only in the gaps; kept low enough to clear the sink bowl.
  add('inside', 'dark', [face + FRONT, start, back - FRONT, end], [toeKick, under - 0.2]);
  add('toe-kick', 'wood', [face + 0.06, start, face + 0.08, end], [0, toeKick]);
  // Panels down to the floor: two at each end, and the living-room side.
  for (const [a, b] of [[start - FRONT, start], [end, end + FRONT]]) {
    add('end-panel', 'wood', [face, a, split - GAP, b], [0, under]);
    add('end-panel', 'wood', [split + GAP, a, back, b], [0, under]);
  }
  add('back-panel', 'wood', [back - FRONT, start, back, end], [0, under]);

  let v = start;
  for (const m of modules) {
    const [a, b] = [v + GAP / 2, v + m.width - GAP / 2];
    const mid = (a + b) / 2;
    const material = m.type === 'dishwasher' ? 'steel' : 'wood';
    let y = under - GAP;
    const handles = m.handles ?? m.fronts.length;
    const total = m.fronts.reduce((s, h) => s + h, 0);
    m.fronts.forEach((share, i) => {
      const h = ((under - toeKick) * share) / total;
      add(m.type, material, [face, a, face + FRONT, b], [y - h + GAP, y]);
      if (i < handles) {
        // A bar on two feet, near the top of the front.
        const half = m.width >= 0.6 ? 0.15 : 0.1;
        const hy = y - 0.05;
        addHandle(add, face, -1, [mid - half, mid + half], [hy, hy + 0.016]);
      }
      y -= h;
    });
    v += m.width;
  }

  // Worktop: four pieces around the hole for the sink bowl.
  const [b0, c0, b1, c1] = sink.bowl;
  const slab = (box) => add('worktop', 'worktop', box, [under, top], { seamless: true });
  slab([u0, v0, u1, c0]);
  slab([u0, c1, u1, v1]);
  slab([u0, c0, b0, c1]);
  slab([b1, c0, u1, c1]);

  // Sink: a thin steel rim and drainer on the worktop, and a real bowl in it.
  const [s0, r0, s1, r1] = sink.rect;
  const rim = top + 0.004;
  const steel = (name, box, y) => add(name, 'steel', box, y, { seamless: true });
  steel('sink-rim', [s0, r0, s1, c0], [top, rim]);
  steel('sink-drainer', [s0, c1, s1, r1], [top, rim]);
  steel('sink-rim', [s0, c0, b0, c1], [top, rim]);
  steel('sink-rim', [b1, c0, s1, c1], [top, rim]);
  const w = 0.004;
  const low = top - sink.depth;
  steel('sink-bowl', [b0, c0, b1, c1], [low - w, low]);
  steel('sink-bowl', [b0, c0, b0 + w, c1], [low, rim]);
  steel('sink-bowl', [b1 - w, c0, b1, c1], [low, rim]);
  steel('sink-bowl', [b0, c0, b1, c0 + w], [low, rim]);
  steel('sink-bowl', [b0, c1 - w, b1, c1], [low, rim]);
  for (let i = 0; i < 6; i++) {
    const u = s0 + 0.07 + ((s1 - s0 - 0.14) * i) / 5;
    steel('sink-groove', [u - 0.005, c1 + 0.06, u + 0.005, r1 - 0.04], [rim, rim + 0.004]);
  }

  // Tap: a tall column bending over toward the bowl.
  const [tu, tv] = tap.at;
  const [bu, bv] = [(b0 + b1) / 2, (c0 + c1) / 2];
  const reach = tap.reach / Math.hypot(bu - tu, bv - tv);
  const r = tap.reach / 2;
  const bend = top + tap.height - r;
  const along = (d, h) => [tu + (bu - tu) * reach * d, tv + (bv - tv) * reach * d, h];
  const arc = Array.from({ length: 13 }, (_, i) => {
    const a = (Math.PI * i) / 12;
    return along((1 - Math.cos(a)) / 2, bend + r * Math.sin(a));
  });
  const tube = (name, points, radius) => parts.push({ name, material: 'steel', tube: points, radius });
  tube('tap', [along(0, top), ...arc, along(1, bend - 0.08)], 0.012);
  tube('tap-base', [along(0, top), along(0, top + 0.1)], 0.024);
  tube('tap-lever', [[tu, tv, top + 0.08], [tu + 0.09, tv, top + 0.11]], 0.007);

  add('hob', 'glass', hob.rect, [top, top + 0.006]);

  // Hood over the hob: a flat canopy and a chimney up to the ceiling.
  const [hu, hv] = [(hob.rect[0] + hob.rect[2]) / 2, (hob.rect[1] + hob.rect[3]) / 2];
  const centred = ([du, dv]) => [hu - du / 2, hv - dv / 2, hu + du / 2, hv + dv / 2];
  const canopyTop = hood.bottom + hood.thickness;
  add('hood-canopy', 'steel', centred(hood.canopy), [hood.bottom, canopyTop]);
  add('hood-chimney', 'steel', centred(hood.chimney), [canopyTop, ceilingHeight]);

  // What the floor plan outlines.
  const outline = (box, plan) => parts.push({ name: 'outline', plan, box });
  outline(sink.rect, 'solid');
  outline(sink.bowl, 'solid');
  outline(hob.rect, 'solid');
  outline(centred(hood.canopy), 'dashed');
  return parts;
}
