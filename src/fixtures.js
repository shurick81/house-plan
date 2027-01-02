// Turns a detailed fixture (one with a `build` in house-data.js) into simple
// parts, used by the 3D model, the floor plans and Blender alike.
//
// Parts are boxes { box: [u0, v0, u1, v1], y: [bottom, top] } or round tubes
// { tube: [[u, v, height], ...], radius }, in the floor plans' u/v frame with
// heights above the storey's floor. Upright cylinders are { cylinder: [u, v], y,
// radius, topRadius }, and { light: [u, v, height] } is a spotlight shining
// straight down in a 60° beam, or toward `aim` in a beam of `beam` degrees. { rings } is a curved solid: outlines of [u, v, height] points,
// equally many in each, joined in order and closed at both ends. The ends must be
// flat and wholly visible from their first point (they're filled from there).
// `material` is a key of FIXTURE_MATERIALS.
// `plan` marks the parts outlined on the floor plan ('dashed' = overhead), by
// their box or an `outline` of [u, v] points.
// `seamless` parts touch each other and get no edge lines. `reflects: 'right'`
// marks a box whose +u side is a real mirror on the 3D page.

import { HOUSE, stairGeometry } from './house-data.js';

export const FIXTURE_MATERIALS = {
  wood: { color: 0xe2c3a0, roughness: 0.5, metalness: 0 },
  worktop: { color: 0xe6e5e1, roughness: 0.4, metalness: 0 },
  steel: { color: 0xc3c5c7, roughness: 0.3, metalness: 0.6 },
  'brushed-steel': { color: 0xb1b8c1, roughness: 0.24, metalness: 1, mirrors: true }, // the kitchen's handles
  glass: { color: 0x15161a, roughness: 0.08, metalness: 0 },
  paint: { color: 0xefeeeb, roughness: 0.8, metalness: 0 },
  bulb: { color: 0xffffff, roughness: 0.5, metalness: 0, emissive: 0xffe2b8 },
  dark: { color: 0x3a332c, roughness: 0.9, metalness: 0 },
  stained: { color: 0x3d2c24, roughness: 0.8, metalness: 0 }, // the balcony's dark wood
  appliance: { color: 0xf1f2f2, roughness: 0.25, metalness: 0 }, // white enamel
  radiator: { color: 0xe9e4da, roughness: 0.4, metalness: 0 }, // the dining area's: aged white paint
  porcelain: { color: 0xf3f3f1, roughness: 0.12, metalness: 0 },
  mirror: { color: 0xd9dedf, roughness: 0.03, metalness: 1 },
  lace: { color: 0xd5d6d8, roughness: 0.9, metalness: 0 }, // the mirror cabinet's patterned frames
  brass: { color: 0x8a6f3c, roughness: 0.35, metalness: 0.8 },
  frosted: { color: 0xe3ebf2, roughness: 0.6, metalness: 0, opacity: 0.7 }, // lets light through
  gloss: { color: 0xf1efea, roughness: 0.35, metalness: 0 }, // white gloss paint: the handrails and their posts
  sage: { color: 0xa5a79f, roughness: 0.9, metalness: 0 }, // painted like the hall's walls (finishes.js)
  track: { color: 0xd2d2cf, roughness: 0.4, metalness: 0.2 }, // the wardrobe's rails and door frames
  'grey-glass': { color: 0x8d9799, roughness: 0.12, metalness: 0 }, // the landing wardrobe's doors, frosted behind
  curtain: { color: 0x17181f, roughness: 0.95, metalness: 0 },
  'oak-strip': { color: 0xc08f58, roughness: 0.4, metalness: 0 }, // between two floors
  beech: { color: 0xd8b88c, roughness: 0.45, metalness: 0 }, // the laundry's worktops
  'grey-front': { color: 0xb4b5bb, roughness: 0.45, metalness: 0 }, // the laundry's cabinets
  'black-metal': { color: 0x1d1c1c, roughness: 0.5, metalness: 0.3 }, // the handles on the island's living-room side
  'clear-glass': { color: 0xfafdfc, roughness: 0.02, metalness: 0, opacity: 0.16 }, // the shower's doors
  anthracite: { color: 0x14161b, roughness: 0.6, metalness: 0 }, // the kitchen's light switches
  'anthracite-light': { color: 0x23272e, roughness: 0.5, metalness: 0 }, // their dimmers
  'anthracite-knob': { color: 0x4a5059, roughness: 0.5, metalness: 0 },
  concrete: { color: 0xa9a59e, roughness: 0.9, metalness: 0 },
};

const GAP = 0.004; // between cabinet fronts
const FRONT = 0.02; // thickness of fronts and panels

export function fixtureParts(f, ceilingHeight) {
  if (f.build === 'island') return islandParts(f, ceilingHeight);
  if (f.build === 'base-cabinets') return baseCabinetParts(f, ceilingHeight);
  if (f.build === 'tall-cabinets') return tallCabinetParts(f, ceilingHeight);
  if (f.build === 'ceiling-box') return ceilingBoxParts(f, ceilingHeight);
  if (f.build === 'basin') return basinParts(f);
  if (f.build === 'toilet') return toiletParts(f);
  if (f.build === 'wall-spots') return wallSpotsParts(f);
  if (f.build === 'frosted-window') return frostedWindowParts(f);
  if (f.build === 'mirror-cabinet') return mirrorCabinetParts(f);
  if (f.build === 'radiator') return radiatorParts(f);
  if (f.build === 'panel-radiator') return panelRadiatorParts(f);
  if (f.build === 'rocker-switch') return rockerSwitchParts(f);
  if (f.build === 'switch-panel') return switchPanelParts(f);
  if (f.build === 'round-dimmers') return roundDimmersParts(f);
  if (f.build === 'ceiling-vent') return ceilingVentParts(f, ceilingHeight);
  if (f.build === 'layered-radiator') return layeredRadiatorParts(f);
  if (f.build === 'sliding-wardrobe') return slidingWardrobeParts(f, ceilingHeight);
  if (f.build === 'glass-wardrobe') return glassWardrobeParts(f);
  if (f.build === 'curtain-closet') return curtainClosetParts(f, ceilingHeight);
  if (f.build === 'floor-strips') return floorStripParts(f);
  if (f.build === 'entrance-trim') return entranceTrimParts(f, ceilingHeight);
  if (f.build === 'laundry-bench') return laundryBenchParts(f);
  if (f.build === 'plain-cabinets') return plainCabinetParts(f);
  if (f.build === 'washing-machine') return washingMachineParts(f);
  if (f.build === 'lowered-ceiling') return loweredCeilingParts(f);
  if (f.build === 'vanity') return vanityParts(f);
  if (f.build === 'towel-rail') return towelRailParts(f);
  if (f.build === 'shower') return showerParts(f);
  if (f.build === 'pipes') return pipesParts(f);
  return null;
}

// Low strips and thresholds on the floor, with their long edges bevelled.
const FLOOR = 0.015; // the floors' surface (FLOOR_LIFT in surfaces.js)
function floorStripParts({ strips }) {
  return strips.flatMap(({ rect, top, material }) => {
    const [u0, v0, u1, v1] = rect;
    const k = u1 - u0 > v1 - v0 ? 0 : 1; // runs along u (0) or v (1)
    const [a, b] = [rect[1 - k], rect[3 - k]]; // across it
    const bevel = Math.min((b - a) / 4, top);
    const profile = [[a, 0], [b, 0], [b, FLOOR + top - bevel / 2], [b - bevel, FLOOR + top], [a + bevel, FLOOR + top], [a, FLOOR + top - bevel / 2]];
    return [
      { name: 'strip', material, rings: [rect[k], rect[k + 2]].map((s) => profile.map(([q, h]) => (k ? [q, s, h] : [s, q, h]))) },
      { name: 'outline', plan: 'solid', box: rect },
    ];
  });
}

// Points from `a` to `b` (both included) in `n` steps, through `at`.
const steps = (n, a, b, at) => Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n));

// A small washbasin on the left wall: a bowl that bulges out of its flat front,
// a panel with a slot under it, a tap on its back corner, and the pipes.
function basinParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height: top, bulge, body, panel, bowl, tap, drain, supply } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  const tube = (name, material, points, radius) => parts.push({ name, material, tube: points, radius });
  const face = u1 - bulge.depth; // the flat front
  const mid = (v0 + v1) / 2;
  const half = (v1 - v0) / 2;
  const [N, M] = [32, 8]; // steps along the front and along each side

  // Outline at a height: the bulge shrinks downward, so its lower edge is an arc.
  const outer = (h, inset = 0) => {
    const k = (top - h) / bulge.height;
    const front = steps(N, -1, 1, (t) =>
      [face - inset + bulge.depth * Math.max(0, 1 - t * t - k), mid + t * (half - inset), h]);
    const side = (v) => steps(M, u0, face - inset, (u) => [u, v, h]).slice(0, -1);
    return [...side(v0 + inset), ...front, ...side(v1 - inset).reverse()];
  };
  // The bowl's outline: an oval, with a point for each of the outer one's.
  const [b0, c0, b1, c1] = bowl.rect;
  const inner = (h, scale) => {
    const [cu, cv] = [(b0 + b1) / 2, (c0 + c1) / 2];
    const at = (a) => [cu + Math.cos(a) * scale * (b1 - b0) / 2, cv + Math.sin(a) * scale * (c1 - c0) / 2, h];
    const [A, B] = [Math.PI * 0.3, Math.PI * 0.8]; // where the front's and the sides' shares end
    return [...steps(M, -B, -A, at).slice(0, -1), ...steps(N, -A, A, at), ...steps(M, A, B, at).slice(1)];
  };
  const low = top - bowl.depth;
  parts.push({
    name: 'basin', material: 'porcelain',
    rings: [
      outer(body), ...steps(8, top - bulge.height, top - 0.006, (h) => outer(h)), outer(top, 0.006),
      inner(top, 1), inner(top - 0.01, 0.96), inner(low + 0.03, 0.8), inner(low + 0.008, 0.6), inner(low, 0.35),
    ],
  });
  parts.push({ name: 'basin-drain', material: 'steel', cylinder: [(b0 + b1) / 2, (c0 + c1) / 2], y: [low, low + 0.003], radius: 0.02, topRadius: 0.02 });

  // The panel: a front with a round-ended slot, and two sides back to the wall.
  const th = 0.016;
  const [pa, pb] = [v0 + 0.004, v1 - 0.004];
  const [p0, p1] = [panel.bottom, body - 0.003];
  const [s0, s1] = panel.slot;
  const r = (s1 - s0) / 2;
  const [sa, sb] = [pa + panel.margin, pb - panel.margin];
  const x = [face - th, face];
  add('panel', 'appliance', [x[0], pa, x[1], pb], [p0, s0]);
  add('panel', 'appliance', [x[0], pa, x[1], pb], [s1, p1]);
  add('panel', 'appliance', [x[0], pa, x[1], sa], [s0, s1]);
  add('panel', 'appliance', [x[0], sb, x[1], pb], [s0, s1]);
  for (const [end, dir] of [[sa, 1], [sb, -1]]) {
    for (const [edge, up] of [[s0, 1], [s1, -1]]) {
      const arc = steps(8, 0, Math.PI / 2, (a) => [end + dir * r * (1 - Math.cos(a)), edge + up * r * (1 - Math.sin(a))]);
      // The slot's corner first; the arc's ends lie on its two edges.
      const corner = [[end, edge], ...arc];
      parts.push({ name: 'panel-corner', material: 'appliance', rings: x.map((u) => corner.map(([v, h]) => [u, v, h])) });
    }
  }
  for (const v of [pa, pb - th]) add('panel-side', 'appliance', [u0, v, x[0], v + th], [p0, p1]);

  // Tap: a body with a lever on top, and a spout arching over the bowl.
  const [tu, tv] = tap.at;
  const [du, dv] = [(b0 + b1) / 2 - tu, (c0 + c1) / 2 - tv];
  const out = (d, h) => [tu + (du / Math.hypot(du, dv)) * d, tv + (dv / Math.hypot(du, dv)) * d, top + h];
  parts.push({ name: 'tap-body', material: 'steel', cylinder: tap.at, y: [top, top + 0.075], radius: 0.024, topRadius: 0.019 });
  parts.push({ name: 'tap-head', material: 'steel', cylinder: tap.at, y: [top + 0.078, top + 0.105], radius: 0.021, topRadius: 0.017 });
  tube('tap-lever', 'steel', [out(0, 0.106), out(0.05, 0.116)], 0.006);
  tube('tap-spout', 'steel', [out(0, 0.045), out(0.03, 0.062), out(0.06, 0.068), out(0.09, 0.062), out(tap.reach, 0.048)], 0.011);

  // Drain: a wide trap, and a pipe into the floor.
  parts.push({ name: 'trap', material: 'appliance', cylinder: drain.at, y: drain.trap, radius: 0.031, topRadius: 0.031 });
  tube('drain', 'appliance', [[...drain.at, 0], [...drain.at, body]], 0.019);

  // Water pipes: down the wall, then along it, one above the other.
  const pu = u0 + supply.fromWall;
  supply.pipes.forEach(({ v, h }) => {
    const b = 0.03; // radius of the bend
    const bend = steps(6, 0, Math.PI / 2, (a) => [pu, v - b * (1 - Math.cos(a)), h + b * (1 - Math.sin(a))]);
    tube('pipe', 'steel', [[pu, v, body], bend[0]], 0.006);
    tube('pipe', 'steel', bend, 0.006);
    tube('pipe', 'steel', [bend.at(-1), [pu, supply.to, h]], 0.006);
  });
  const vs = supply.pipes.map((p) => p.v);
  for (const h of supply.clamps) {
    add('pipe-clamp', 'steel', [u0, Math.min(...vs) - 0.014, pu + 0.01, Math.max(...vs) + 0.014], [h - 0.01, h + 0.01]);
  }

  parts.push({ name: 'outline', plan: 'body', outline: outer(top).map(([u, v]) => [u, v]) });
  parts.push({ name: 'outline', plan: 'solid', outline: inner(top, 1).map(([u, v]) => [u, v]) });
  return parts;
}

// A toilet standing against the garden wall, facing the entrance: a foot and
// bowl, a closed lid and a cistern that narrows upward.
function toiletParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height: top, rim, lid, cistern } = f;
  const parts = [];
  const mid = (u0 + u1) / 2;
  const width = u1 - u0;
  // Straight sides and an oval front; `round` is how long the oval is.
  const shape = (h, from, to, w, round) => [
    [mid - w / 2, from, h],
    ...steps(28, -Math.PI / 2, Math.PI / 2, (a) => [mid + (Math.sin(a) * w) / 2, to - round + Math.cos(a) * round, h]),
    [mid + w / 2, from, h],
  ];
  const solid = (name, rings) => parts.push({ name, material: 'porcelain', rings });

  solid('bowl', [
    shape(0, v0 + 0.06, v1 - 0.17, width * 0.6, 0.12),
    shape(0.12, v0 + 0.06, v1 - 0.18, width * 0.58, 0.12),
    shape(0.22, v0 + 0.04, v1 - 0.13, width * 0.68, 0.16),
    shape(0.31, v0 + 0.02, v1 - 0.05, width * 0.88, 0.22),
    shape(rim - 0.03, v0, v1 - 0.015, width * 0.96, 0.25),
    shape(rim, v0, v1 - 0.015, width * 0.96, 0.25),
  ]);
  const e = 0.008; // the lid's rounded edge
  const lidTop = rim + lid.thickness;
  solid('lid', [
    shape(rim + 0.003, v0 + lid.from, v1 - e, width - 2 * e, 0.26),
    shape(rim + 0.003 + e, v0 + lid.from, v1, width, 0.265),
    shape(lidTop - e, v0 + lid.from, v1, width, 0.265),
    shape(lidTop, v0 + lid.from + e, v1 - e, width - 2 * e, 0.26),
  ]);

  // The cistern's outline: a rectangle with rounded front corners.
  const box = (h, depth, w) => {
    const r = 0.03;
    const corner = (u, a) => steps(6, a, a + Math.PI / 2, (b) => [u + Math.sin(b) * r, v0 + depth - r + Math.cos(b) * r, h]);
    return [[mid - w / 2, v0, h], ...corner(mid - w / 2 + r, -Math.PI / 2), ...corner(mid + w / 2 - r, 0), [mid + w / 2, v0, h]];
  };
  const [d0, d1] = cistern.depth;
  const [w0, w1] = cistern.width;
  solid('cistern', [
    box(rim, d0, w0), box(top - 0.012, d1, w1), box(top - 0.003, d1 - 0.005, w1 - 0.01), box(top, d1 - 0.014, w1 - 0.028),
  ]);
  const button = v0 + d1 / 2;
  parts.push({ name: 'flush-button', material: 'steel', box: [mid - 0.035, button - 0.022, mid + 0.035, button + 0.022], y: [top, top + 0.005], seamless: true });

  const outline = (plan, ring) => parts.push({ name: 'outline', plan, outline: ring.map(([u, v]) => [u, v]) });
  outline('body', shape(0, v0 + lid.from, v1, width, 0.265));
  outline('body', box(0, d0, w0));
  return parts;
}

// A shallow cabinet hanging on the garden wall: side by side boxes, each with a
// framed mirror door and a knob. `doors` are listed from the left wall.
function mirrorCabinetParts(f) {
  const [u0, v0, , v1] = f.rect;
  const { bottom, height, doors, frame } = f;
  const top = bottom + height;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  const body = v1 - 0.018; // where the doors start
  const side = 0.01; // of the box, seen beside the door
  let u = u0;
  for (const { width, knob } of doors) {
    const [a, b] = [u + side, u + width - side];
    const [y0, y1] = [bottom + side, top - side];
    parts.push({ name: 'cabinet', material: 'appliance', box: [u + 0.001, v0, u + width - 0.001, body], y: [bottom, top] });
    add('mirror', 'mirror', [a + frame, body, b - frame, v1 - 0.008], [y0 + frame, y1 - frame]);
    add('door-frame', 'lace', [a, body, b, v1], [y0, y0 + frame]);
    add('door-frame', 'lace', [a, body, b, v1], [y1 - frame, y1]);
    add('door-frame', 'lace', [a, body, a + frame, v1], [y0 + frame, y1 - frame]);
    add('door-frame', 'lace', [b - frame, body, b, v1], [y0 + frame, y1 - frame]);
    const at = knob === 'left' ? a + frame / 2 : b - frame / 2;
    const mid = (bottom + top) / 2;
    parts.push({ name: 'knob', material: 'steel', tube: [[at, v1, mid], [at, v1 + 0.016, mid]], radius: 0.01 });
    u += width;
  }
  parts.push({ name: 'outline', plan: 'dashed', box: f.rect });
  return parts;
}

// A small window in the entrance wall, seen from the room: boards around it on
// the wall, a frame with two handles and a stay, and a frosted pane.
function frostedWindowParts(f) {
  const [u0, v0, u1] = f.rect;
  const { bottom, casing: c, frame } = f;
  const top = bottom + f.height;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  // Four strips between an outer and an inner rectangle [u from, u to, bottom, top].
  const ring = (name, [a, b, lo, hi], [a1, b1, lo1, hi1], v) => {
    add(name, 'paint', [a, v[0], b, v[1]], [lo, lo1]);
    add(name, 'paint', [a, v[0], b, v[1]], [hi1, hi]);
    add(name, 'paint', [a, v[0], a1, v[1]], [lo1, hi1]);
    add(name, 'paint', [b1, v[0], b, v[1]], [lo1, hi1]);
  };
  const opening = [u0, u1, bottom, top];
  const glass = [u0 + frame.left, u1 - frame.right, bottom + frame.bottom, top - frame.top];
  ring('casing', [u0 - c, u1 + c, bottom - c, top + c], opening, [v0 - 0.014, v0]);
  ring('window-frame', opening, glass, [v0 + 0.02, v0 + 0.06]);
  add('window-glass', 'frosted', [glass[0], v0 + 0.037, glass[1], v0 + 0.043], glass.slice(2));
  const face = v0 + 0.02;
  const at = u1 - frame.right * 0.45;
  for (const h of [glass[2] + 0.05, glass[3] - 0.05]) {
    parts.push({ name: 'window-handle', material: 'brass', tube: [[at, face, h], [at, face - 0.03, h]], radius: 0.007 });
    parts.push({ name: 'window-handle', material: 'brass', tube: [[at, face - 0.03, h - 0.025], [at, face - 0.03, h + 0.025]], radius: 0.009 });
  }
  add('window-stay', 'steel', [u0 + 0.02, face - 0.012, u0 + 0.28, face - 0.004], [bottom + 0.02, bottom + 0.032]);
  return parts;
}

// A panel radiator on the entrance wall: a ribbed front between two bands, held
// off the wall by brackets, a valve at its right end (+u) and the pipes to it.
function radiatorParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { bottom, wall, ribs, band, valve, pipe } = f;
  const top = bottom + f.height;
  const parts = [];
  const tube = (name, material, points, radius) => parts.push({ name, material, tube: points, radius });
  // Seen from above: a flat back, and a front with a shallow groove between ribs.
  const pitch = (u1 - u0) / ribs;
  const profile = (front, h) => [
    [u0, v1, h], [u0, front + 0.004, h],
    ...Array.from({ length: ribs }, (_, i) => u0 + i * pitch).flatMap((u) => [
      [u + 0.004, front, h], [u + pitch - 0.004, front, h], [u + pitch, front + 0.004, h],
    ]),
    [u1, v1, h],
  ];
  const solid = (name, front, y0, y1) =>
    parts.push({ name, material: 'appliance', rings: [profile(front, y0), profile(front, y1)] });
  solid('radiator-panel', v0 + 0.003, bottom + band, top - band);
  solid('radiator-band', v0, bottom, bottom + band);
  solid('radiator-band', v0, top - band, top);
  for (const u of [u0 + 0.05, u1 - 0.05]) {
    parts.push({ name: 'radiator-bracket', material: 'appliance', box: [u - 0.012, v1, u + 0.012, wall], y: [bottom + 0.05, top - 0.05], seamless: true });
  }

  // The valve, its stem toward the room, and the pipe in the corner that feeds it.
  const mid = (v0 + v1) / 2;
  const [low, high] = [bottom + band / 2, top - band / 2];
  const [pu, pv] = pipe.at;
  tube('radiator-valve', 'appliance', [[valve.u, v0 - 0.022, valve.h], [valve.u, mid, valve.h]], 0.024);
  tube('radiator-stem', 'steel', [[valve.u, v0 - 0.05, valve.h], [valve.u, v0 - 0.022, valve.h]], 0.011);
  for (const h of [low, high]) tube('radiator-pipe', 'appliance', [[u1, mid, h], [pu, mid, h], [pu, pv, h]], 0.007);
  tube('radiator-pipe', 'appliance', [[pu, pv, 0], [pu, pv, pipe.top]], pipe.radius);

  parts.push({ name: 'outline', plan: 'body', outline: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
  return parts;
}

// Places things on a wall: (s, out) is a point `s` along it and `out` from it into
// the room, as [u, v]. `side` is the side of the room the wall is on, as on the plans.
const onWall = (side, wall) => (s, out) => ({
  garden: [s, wall + out], entrance: [s, wall - out], left: [wall + out, s], right: [wall - out, s],
})[side];

// A panel radiator on any wall, from `span[0]` to `span[1]` along it: a ribbed front
// between two bands. `valve`, if it's in the photos, is at one end: a bent pipe from
// the top, the valve with its knob pointing away, and the pipe down to the floor.
function panelRadiatorParts({ side, wall, span: [a, b], bottom, height, pitch, valve }) {
  const at = onWall(side, wall);
  const [back, front, band] = [0.04, 0.1, 0.04]; // from the wall, and the bands' height
  const top = bottom + height;
  const parts = [];
  const ribs = Math.round((b - a) / pitch);
  const rib = (b - a) / ribs;
  const profile = (face, h) => [
    [a, back], [a, face - 0.004],
    ...Array.from({ length: ribs }, (_, i) => a + i * rib).flatMap((s) => [
      [s + 0.004, face], [s + rib - 0.004, face], [s + rib, face - 0.004],
    ]),
    [b, back],
  ].map(([s, out]) => [...at(s, out), h]);
  const solid = (name, face, y0, y1) =>
    parts.push({ name, material: 'appliance', rings: [profile(face, y0), profile(face, y1)] });
  solid('radiator-panel', front - 0.003, bottom + band, top - band);
  solid('radiator-band', front, bottom, bottom + band);
  solid('radiator-band', front, top - band, top);
  const box = (s0, s1, o0, o1) => {
    const [[u0, v0], [u1, v1]] = [at(s0, o0), at(s1, o1)];
    return [Math.min(u0, u1), Math.min(v0, v1), Math.max(u0, u1), Math.max(v0, v1)];
  };
  for (const s of [a + 0.1, b - 0.1]) {
    parts.push({ name: 'radiator-bracket', material: 'appliance', box: box(s - 0.012, s + 0.012, 0, back), y: [bottom + 0.05, top - 0.05], seamless: true });
  }
  if (valve) {
    const [end, away] = valve === 'start' ? [a, -1] : [b, 1];
    const mid = (back + front) / 2;
    const tube = (name, material, radius, ...points) =>
      parts.push({ name, material, radius, tube: points.map(([d, h]) => [...at(end + away * d, mid), h]) });
    const knob = top - 0.09;
    tube('radiator-elbow', 'steel', 0.01, [0, top - 0.025], [0.035, top - 0.025], [0.035, knob]);
    tube('radiator-valve', 'steel', 0.014, [0.035, knob - 0.025], [0.035, knob + 0.025]);
    tube('radiator-knob', 'radiator', 0.018, [0.055, knob], [0.11, knob]);
    tube('radiator-pipe', 'appliance', 0.008, [0.035, knob - 0.025], [0.035, 0]);
  }
  parts.push({ name: 'outline', plan: 'body', outline: [at(a, back), at(b, back), at(b, front), at(a, front)] });
  return parts;
}

// An older radiator on the garden wall: several panels behind each other, each a
// ribbed sheet between two six-sided pipes. The valve and both pipes are at its +u end.
function layeredRadiatorParts(f) {
  const [u0, , u1] = f.rect;
  const { bottom, panels, ribs, header, sheet, valve, feed, drain } = f;
  const top = bottom + f.height;
  const parts = [];
  const tube = (name, material, points, radius) => parts.push({ name, material, tube: points, radius });
  const pitch = (u1 - u0) / ribs;
  const [hv, hh] = header.map((x) => x / 2); // half its depth and height
  const [low, high] = [bottom + hh, top - hh]; // the pipes' middles
  for (const v of panels) {
    for (const h of [low, high]) {
      const hexagon = [[-hv, -hh / 2], [0, -hh], [hv, -hh / 2], [hv, hh / 2], [0, hh], [-hv, hh / 2]];
      parts.push({ name: 'radiator-header', material: 'radiator', rings: [u0, u1].map((u) => hexagon.map(([a, b]) => [u, v + a, h + b])) });
      tube('radiator-plug', 'steel', [[u1, v, h], [u1 + 0.002, v, h]], 0.005);
    }
    // Seen from above: a flat back, and a front with a groove between the ribs.
    const [back, front] = [v - sheet / 2, v + sheet / 2];
    const inset = 0.004; // the sheet stops just short of the pipes' ends
    const ribbed = Array.from({ length: ribs }, (_, i) => u0 + i * pitch).flatMap((u, i) => [
      [u + (i ? 0.005 : inset), front], [u + pitch - 0.005, front], [u + pitch - (i === ribs - 1 ? inset : 0), front - 0.005],
    ]);
    const outline = [[u1 - inset, back], [u0 + inset, back], ...ribbed];
    parts.push({ name: 'radiator-sheet', material: 'radiator', rings: [low, high].map((h) => outline.map(([u, v1]) => [u, v1, h])) });
  }

  // From the back panel's top, down through the valve to the floor; the valve's
  // knob points away from the radiator. The return leaves the same panel's foot.
  const v = panels[0];
  tube('radiator-elbow', 'steel', [[u1, v, high], [feed.u, v, high], [feed.u, v, valve.h + 0.02]], 0.011);
  tube('radiator-nut', 'steel', [[feed.u, v, valve.h + 0.035], [feed.u, v, valve.h + 0.05]], 0.016);
  tube('radiator-valve', 'steel', [[feed.u, v, valve.h - 0.02], [feed.u, v, valve.h + 0.025]], 0.013);
  tube('radiator-knob', 'radiator', [[feed.u + 0.025, v, valve.h], [valve.to, v, valve.h]], 0.019);
  const [b0, b1] = feed.bend; // heights where it turns toward the wall
  tube('radiator-pipe', 'radiator', [[feed.u, v, valve.h - 0.02], [feed.u, v, b1], [feed.u, feed.v, b0], [feed.u, feed.v, 0]], 0.009);
  tube('radiator-pipe', 'radiator', [[u1, v, low], [drain.u, v, low], [drain.u, v, 0]], 0.009);
  tube('radiator-nut', 'radiator', [[drain.u, v, low - 0.05], [drain.u, v, low - 0.005]], 0.013);

  const [, v0, , v1] = f.rect;
  parts.push({ name: 'outline', plan: 'body', outline: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] });
  return parts;
}

// A lamp on the left wall: a bar on a round plate, with spotlights along it.
function wallSpotsParts(f) {
  const { wall, at, spots, out, aim, beam } = f;
  const [v, h] = at; // the plate's middle
  const u = wall + out;
  const parts = [
    { name: 'lamp-plate', material: 'steel', tube: [[wall, v, h], [wall + 0.012, v, h]], radius: 0.045 },
    { name: 'lamp-arm', material: 'steel', tube: [[wall, v, h], [u - 0.03, v, h]], radius: 0.01 },
    { name: 'lamp-bar', material: 'steel', tube: [[u - 0.03, Math.min(...spots), h], [u - 0.03, Math.max(...spots), h]], radius: 0.007 },
  ];
  for (const s of spots) {
    parts.push({ name: 'spot-shade', material: 'steel', cylinder: [u, s], y: [h - 0.04, h + 0.06], radius: 0.028, topRadius: 0.015 });
    parts.push({ name: 'spot-bulb', material: 'bulb', cylinder: [u, s], y: [h - 0.043, h - 0.04], radius: 0.023, topRadius: 0.023 });
    parts.push({ name: 'spot-light', light: [u, s, h - 0.05], aim: [aim[0], s + (aim[1] - s) * 0.5, 0], beam });
    parts.push({ name: 'outline', plan: 'lamp', box: [u - 0.03, s - 0.03, u + 0.03, s + 0.03] });
  }
  return parts;
}

// A smooth curve through points (Catmull-Rom), as a finer list of points.
const smoothLine = (points, n = 6) => points.slice(1).flatMap((c, i) => {
  const [a, b, d] = [points[Math.max(0, i - 1)], points[i], points[Math.min(points.length - 1, i + 2)]];
  return steps(n, 0, 1, (t) => b.map((x, k) => x + (t * (c[k] - a[k]
    + t * (2 * a[k] - 5 * x + 4 * c[k] - d[k] + t * (3 * (x - c[k]) + d[k] - a[k])))) / 2)).slice(i ? 1 : 0);
});

// A pipe through `points` with round bends, as straight and bent tubes (one long
// tube would cut the bends' corners on the 3D page).
function bentPipe(name, material, points, radius, bend) {
  const toward = (a, b, d) => {
    const length = Math.hypot(...a.map((x, k) => b[k] - x));
    return a.map((x, k) => x + ((b[k] - x) * Math.min(d, length / 2)) / length);
  };
  const tubes = [];
  let from = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const at = points[i];
    const [a, b] = [toward(at, points[i - 1], bend), toward(at, points[i + 1], bend)];
    tubes.push([from, a]);
    // A quarter circle when the corner is square.
    tubes.push(steps(8, 0, Math.PI / 2, (t) => at.map((x, k) => x + (a[k] - x) * (1 - Math.sin(t)) + (b[k] - x) * (1 - Math.cos(t)))));
    from = b;
  }
  tubes.push([from, points.at(-1)]);
  return tubes.map((tube) => ({ name, material, tube, radius }));
}

// A ceiling below the storey's own, with round spotlights set into it.
function loweredCeilingParts({ rect: [u0, v0, u1, v1], bottom, spots, light, beam }) {
  const e = 0.004; // clear of the walls' finish
  const parts = [{ name: 'ceiling', material: 'paint', box: [u0 + e, v0 + e, u1 - e, v1 - e], y: [bottom, bottom + 0.02], seamless: true }];
  for (const [u, v] of spots) {
    parts.push({ name: 'spot-ring', material: 'steel', cylinder: [u, v], y: [bottom - 0.004, bottom], radius: 0.04, topRadius: 0.042 });
    parts.push({ name: 'spot-bulb', material: 'bulb', cylinder: [u, v], y: [bottom - 0.006, bottom - 0.004], radius: 0.027, topRadius: 0.027 });
    parts.push({ name: 'outline', plan: 'lamp', box: [u - 0.03, v - 0.03, u + 0.03, v + 0.03] });
  }
  parts.push({ name: 'spot-light', light: [...light, bottom - 0.02], beam });
  return parts;
}

// A washbasin on a cabinet against the garden wall, and the mirror above it.
function vanityParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height: top, rim, bowl, tap, cabinet, mirror } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  // A rectangle with round corners (`back` ones, then `front` ones), `inset` all around.
  const rounded = ([a0, b0, a1, b1], h, inset, back, front) => [
    [a0, b0, back, Math.PI], [a1, b0, back, -Math.PI / 2], [a1, b1, front, 0], [a0, b1, front, Math.PI / 2],
  ].flatMap(([a, b, r, angle]) => {
    const [cu, cv] = [a === a0 ? a + inset + r : a - inset - r, b === b0 ? b + inset + r : b - inset - r];
    return steps(6, angle, angle + Math.PI / 2, (t) => [cu + Math.cos(t) * r, cv + Math.sin(t) * r, h]);
  });
  const outer = (h, inset = 0) => rounded(f.rect, h, inset, 0.004, 0.03);
  const inner = (h, inset) => rounded(bowl.rect, h, inset, 0.04, 0.04);
  const low = top - bowl.depth;
  const under = top - rim;
  parts.push({
    name: 'basin', material: 'porcelain',
    rings: [
      outer(under, 0.01), outer(under + 0.01), outer(top - 0.006), outer(top, 0.006),
      inner(top, 0), inner(top - 0.008, 0.005), inner(low + 0.03, 0.018), inner(low + 0.006, 0.03), inner(low, 0.05),
    ],
  });
  const [bu, bv] = [(bowl.rect[0] + bowl.rect[2]) / 2, (bowl.rect[1] + bowl.rect[3]) / 2];
  parts.push({ name: 'basin-drain', material: 'steel', cylinder: [bu, bv], y: [low, low + 0.003], radius: 0.02, topRadius: 0.02 });

  // The cabinet stops under the bowl's bottom, which hangs into it.
  const { bottom, inset, split } = cabinet;
  const [c0, c1, face] = [u0 + inset, u1 - inset, v1 - inset];
  const doorTop = under - 0.004;
  add('cabinet', 'appliance', [c0, v0, c1, face - FRONT], [bottom, low - 0.01]);
  for (const [a, b, at] of [[c0, split - GAP / 2, split - 0.055], [split + GAP / 2, c1, split + 0.055]]) {
    add('door', 'appliance', [a, face - FRONT, b, face], [bottom, doorTop]);
    add('tab', 'steel', [at - 0.03, face, at + 0.03, face + 0.012], [doorTop - 0.018, doorTop - 0.015]);
  }
  add('side', 'appliance', [c0, v0, c0 + 0.016, face - FRONT], [low - 0.01, under]);
  add('side', 'appliance', [c1 - 0.016, v0, c1, face - FRONT], [low - 0.01, under]);

  // Tap: a body, a spout over the bowl and a lever on top, turned to the left.
  const [tu, tv] = tap.at;
  const cylinder = (name, y, r0, r1) => parts.push({ name, material: 'steel', cylinder: tap.at, y: y.map((h) => top + h), radius: r0, topRadius: r1 });
  const tube = (name, points, radius) => parts.push({ name, material: 'steel', tube: points, radius });
  cylinder('tap-body', [0, 0.075], 0.023, 0.019);
  cylinder('tap-head', [0.078, 0.115], 0.02, 0.02);
  tube('tap-spout', [[tu, tv, top + 0.04], [tu, tv + tap.reach * 0.6, top + 0.066], [tu, tv + tap.reach, top + 0.06]], 0.011);
  tube('tap-lever', [[tu, tv, top + 0.1], [tu - 0.06, tv + 0.065, top + 0.113]], 0.005);

  const [m0, m1] = mirror.u;
  add('mirror-back', 'steel', [m0 + 0.01, v0, m1 - 0.01, v0 + 0.012], [mirror.y[0] + 0.01, mirror.y[1] - 0.01]);
  add('mirror', 'mirror', [m0, v0 + 0.012, m1, v0 + 0.018], mirror.y);

  const outline = (plan, ring) => parts.push({ name: 'outline', plan, outline: ring.map(([u, v]) => [u, v]) });
  outline('body', outer(top));
  outline('solid', inner(top, 0));
  return parts;
}

// A towel rail on the left wall: one pipe going back and forth, an upright one
// from its top back down, and two valves.
function towelRailParts({ rect, radius, riser, loops: [near, far], levels, valve, brackets }) {
  const u = (rect[0] + rect[2]) / 2;
  const parts = bentPipe('rail', 'steel', [[u, riser, valve], [u, riser, levels[0]], [u, far - 0.1, levels[0]]], radius, 0.05);
  const tube = (points, r = radius) => parts.push({ name: 'rail', material: 'steel', tube: points, radius: r });
  levels.slice(1).forEach((h, i) => {
    const above = levels[i];
    const r = (above - h) / 2;
    const out = i % 2 === 0; // the bend at the far end, or at the one by the upright pipe
    const centre = out ? far - r : near + r;
    tube(steps(12, Math.PI / 2, -Math.PI / 2, (a) => [u, centre + (out ? 1 : -1) * Math.cos(a) * r, h + r + Math.sin(a) * r]));
    const last = i === levels.length - 2;
    const next = last ? riser + 0.04 : out ? near + (h - levels[i + 2]) / 2 : far - (h - levels[i + 2]) / 2;
    tube([[u, centre, h], [u, next, h]]);
  });
  tube([[u, far - (levels[0] - levels[1]) / 2, levels[0]], [u, far - 0.1, levels[0]]]);
  tube([[u, riser + 0.04, levels.at(-1)], [u, riser + 0.04, valve]]);
  for (const v of [riser, riser + 0.04]) parts.push({ name: 'valve', material: 'steel', cylinder: [u, v], y: [valve - 0.02, valve + 0.01], radius: 0.015, topRadius: 0.015 });
  for (const [v, h] of brackets) tube([[0, v, h], [u, v, h]], 0.008);
  parts.push({ name: 'outline', plan: 'solid', box: rect });
  return parts;
}

// A corner shower: curved glass doors, a mixer with an overhead and a hand
// shower on an upright pipe, wire baskets in the corner, and the floor's drain.
function showerParts(f) {
  const { doors, glass, pipe: [pu, pv], mixer, slider, dish, head, hand, baskets, drain } = f;
  const [, , , corner] = f.rect; // v of the entrance wall; the other one is u = 0
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  const tube = (name, points, radius, material = 'steel') => parts.push({ name, material, tube: points, radius });
  const disc = (name, at, y, radius, topRadius = radius, material = 'steel') => parts.push({ name, material, cylinder: at, y, radius, topRadius });

  for (const { from, to, bulge } of doors) {
    const [du, dv] = [to[0] - from[0], to[1] - from[1]];
    const length = Math.hypot(du, dv);
    // Square to the door, away from the corner.
    const sign = dv * from[0] - du * from[1] + du * corner > 0 ? 1 : -1;
    const [nu, nv] = [(dv / length) * sign, (-du / length) * sign];
    const at = (t, d) => {
      const out = bulge * 4 * t * (1 - t) + d;
      return [from[0] + du * t + nu * out, from[1] + dv * t + nv * out];
    };
    const th = 0.003; // half the glass's thickness
    const [y0, y1] = glass;
    parts.push({
      name: 'glass', material: 'clear-glass',
      rings: steps(20, 0, 1, (t) => [[...at(t, -th), y0], [...at(t, th), y0], [...at(t, th), y1], [...at(t, -th), y1]]),
    });
    disc('post', from, [0.005, y1 + 0.01], 0.022);
    disc('edge', to, [y0, y1], 0.007);
    parts.push({ name: 'outline', plan: 'solid', outline: [...steps(20, 0, 1, (t) => at(t, -0.008)), ...steps(20, 1, 0, (t) => at(t, 0.008))] });
  }
  // The profiles that hold the posts to the walls.
  const [a, b] = doors.map((d) => d.from);
  add('profile', 'steel', [0, a[1] - 0.02, a[0], a[1] + 0.02], [0.005, glass[1]]);
  add('profile', 'steel', [b[0] - 0.02, b[1], b[0] + 0.02, corner], [0.005, glass[1]]);

  const [hu, hv] = head.at;
  const neck = head.h + 0.025;
  parts.push(...bentPipe('riser', 'steel', [[pu, pv, mixer.h], [pu, pv, neck + 0.06], [hu, hv, neck + 0.06], [hu, hv, neck]], 0.01, 0.05));
  disc('head', head.at, [head.h, neck], head.radius, head.radius * 0.96);
  tube('mixer', [[pu + 0.01, mixer.v[0], mixer.h], [pu + 0.01, mixer.v[1], mixer.h]], 0.022);
  for (const v of mixer.v) tube('mixer-pipe', [[0, v + (pv - v) * 0.45, mixer.h], [pu, v + (pv - v) * 0.45, mixer.h]], 0.016);
  tube('bracket', [[0, pv, slider + 0.06], [pu, pv, slider + 0.06]], 0.01);
  disc('dish', [pu + 0.02, pv], [dish - 0.012, dish], 0.045, 0.062);
  tube('slider', [[pu + 0.01, pv + 0.04, slider], [pu + 0.01, hand.at[1], slider]], 0.014);

  // The hand shower leans out from the slider; its face is black.
  const grip = [pu + 0.01, hand.at[1], slider - 0.02];
  const face = [hand.at[0], hand.at[1], hand.h];
  tube('hand-grip', [grip, face], 0.012);
  tube('hand-head', [[face[0] - 0.01, face[1], face[2] + 0.004], [face[0] + 0.012, face[1], face[2] - 0.004]], 0.042);
  tube('hand-face', [[face[0] + 0.014, face[1], face[2] - 0.005], [face[0] + 0.02, face[1], face[2] - 0.007]], 0.038, 'dark');
  tube('hose', smoothLine([
    [pu + 0.02, pv, mixer.h - 0.02], [pu + 0.03, pv + 0.035, mixer.h - 0.12], [pu + 0.035, pv + 0.02, mixer.h - 0.23],
    [pu + 0.04, pv - 0.045, mixer.h - 0.264], [pu + 0.04, pv - 0.105, mixer.h - 0.2], [pu + 0.04, pv - 0.1, mixer.h - 0.08],
    [pu + 0.035, pv - 0.045, mixer.h + 0.1], [pu + 0.03, pv - 0.03, mixer.h + 0.35], grip,
  ]), 0.007);

  const r = 0.26; // from the corner to the baskets' ends
  for (const h of baskets) {
    for (const up of [0, 0.045]) {
      tube('basket', [[0.008, corner - 0.008 - r, h + up], [0.008 + r, corner - 0.008, h + up]], 0.0025);
    }
    for (const t of [0.2, 0.4, 0.6, 0.8]) tube('basket', [[0.008, corner - 0.008 - r * (1 - t), h], [0.008 + r * t, corner - 0.008 - r * (1 - t), h]], 0.002);
  }

  // The drain, flush with the floor.
  const { at: [du, dv], half } = drain;
  const d = half * Math.SQRT2;
  const square = (k) => [[du - d * k, dv], [du, dv - d * k], [du + d * k, dv], [du, dv + d * k]];
  parts.push({ name: 'drain', material: 'steel', rings: [0, FLOOR + 0.002].map((h) => square(1).map((q) => [...q, h])) });
  const hole = (radius, count) => steps(count - 1, 0, 2 * Math.PI * (1 - 1 / count), (t) =>
    disc('drain-hole', [du + Math.cos(t) * radius, dv + Math.sin(t) * radius], [FLOOR + 0.001, FLOOR + 0.0025], 0.004, 0.004, 'dark'));
  hole(0.022, 6);
  hole(0.045, 12);
  hole(0.066, 16);
  parts.push({ name: 'outline', plan: 'solid', outline: square(1) });
  return parts;
}

// Pipes along the walls with their clamps [u0, v0, u1, v1, bottom, top], and a
// vent: a dark hole in the garden wall.
function pipesParts({ rect, runs, radius, bend, clamps, vent }) {
  const parts = runs.flatMap((points) => bentPipe('pipe', 'steel', points, radius, bend));
  for (const c of clamps) parts.push({ name: 'clamp', material: 'steel', box: c.slice(0, 4), y: c.slice(4), seamless: true });
  parts.push({ name: 'vent', material: 'dark', box: [vent.u[0], rect[1], vent.u[1], rect[1] + 0.006], y: vent.y, seamless: true });
  return parts;
}

// A round air vent: a ring on the ceiling and a plate below it, with the air's
// gap between them. With a `base` (thickness) it sits on a flat plate as big as `rect`.
function ceilingVentParts({ rect, ring, gap, plate, base = 0, radius = (rect[2] - rect[0]) / 2 }, ceilingHeight) {
  const [u0, v0, u1, v1] = rect;
  const centre = [(u0 + u1) / 2, (v0 + v1) / 2];
  const top = ceilingHeight - base;
  const disc = (name, material, y, r, topRadius = r) => ({ name, material, cylinder: centre, y, radius: r, topRadius });
  const under = top - ring;
  return [
    ...(base ? [
      { name: 'vent-base', material: 'appliance', box: rect, y: [top, ceilingHeight], seamless: true },
      { name: 'outline', plan: 'solid', box: rect },
    ] : []),
    disc('vent-ring', 'appliance', [under, top], radius),
    disc('vent-gap', 'dark', [under - gap, under], radius * 0.85),
    disc('vent-plate', 'appliance', [under - gap - plate, under - gap], radius * 0.96, radius),
    // Solid on the plan: it's too small for dashes.
    { name: 'outline', plan: 'solid', outline: steps(24, 0, 2 * Math.PI, (a) => [centre[0] + radius * Math.cos(a), centre[1] + radius * Math.sin(a)]) },
  ];
}

// Light switches in one upright frame on an entrance-side wall: rockers ('switch')
// and round knobs ('dimmer'), listed from the top.
function switchPanelParts({ rect: [u0, , u1, wall], middle, size: [width, height], pitch, units }) {
  const u = (u0 + u1) / 2;
  const plate = (name, half, [h0, h1], from, to, material = 'anthracite') =>
    ({ name, material, box: [u - half, wall - to, u + half, wall - from], y: [h0, h1] });
  const parts = [plate('switch-frame', width / 2, [middle - height / 2, middle + height / 2], 0, 0.009)];
  units.forEach((type, i) => {
    const h = middle + ((units.length - 1) / 2 - i) * pitch;
    const half = 0.0275;
    parts.push(plate(type, half, [h - half, h + half], 0.009, 0.012, type === 'dimmer' ? 'anthracite-light' : 'anthracite'));
    if (type !== 'dimmer') return;
    const ring = (out, r) => steps(24, 0, 2 * Math.PI, (a) => [u + r * Math.cos(a), wall - out, h - r * Math.sin(a)]);
    parts.push({ name: 'dimmer-knob', material: 'anthracite-knob', rings: [ring(0.012, 0.02), ring(0.026, 0.019), ring(0.028, 0.017)] });
  });
  return parts;
}

// Round dimmers on a wall: a flat rim, a dome on it and a knob.
function roundDimmersParts({ side = 'garden', wall, at: places, middle, radius, material = 'appliance' }) {
  const at = onWall(side, wall);
  return places.flatMap((s) => {
    const ring = (out, r) => steps(32, 0, 2 * Math.PI, (a) => [...at(s + r * Math.cos(a), out), middle + r * Math.sin(a)]).slice(0, -1);
    const part = (name, ...rings) => ({ name, material, rings: rings.map(([out, r]) => ring(out, r)) });
    return [
      part('dimmer-rim', [0, radius], [0.007, radius], [0.009, radius * 0.96]),
      part('dimmer-dome', [0.008, radius * 0.74], [0.017, radius * 0.66], [0.021, radius * 0.5]),
      part('dimmer-knob', [0.02, radius * 0.3], [0.036, radius * 0.28], [0.038, radius * 0.24]),
    ];
  });
}

// A square white switch on an entrance-side wall: a frame with `rockers` side by side.
function rockerSwitchParts({ wall, at: u, middle, size, rockers }) {
  const plate = (name, u0, u1, half, from, to) =>
    ({ name, material: 'appliance', box: [u0, wall - to, u1, wall - from], y: [middle - half, middle + half] });
  const half = size * 0.34;
  const width = (2 * half) / rockers;
  return [
    plate('switch-frame', u - size / 2, u + size / 2, size / 2, 0, 0.009),
    ...Array.from({ length: rockers }, (_, i) => u - half + i * width)
      .map((u0) => plate('switch', u0 + 0.0005, u0 + width - 0.0005, half, 0.009, 0.013)),
  ];
}

// A wardrobe between walls, facing right (+u): sliding mirror doors, each in its
// own track, and wall above them.
function slidingWardrobeParts(f, ceilingHeight) {
  const { height: top, opening: [v0, v1], front, soffit, track, frame, doors, post } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  add('wall-above', 'sage', [f.rect[0], f.rect[1] + 0.08, soffit, v1], [top, ceilingHeight]);
  // The track: a top plate with a front board, and a lower board between the doors.
  add('track', 'track', [soffit - 0.02, v0, front, v1], [top - 0.006, top]);
  add('track', 'track', [front - 0.006, v0, front, v1], [top - track, top]);
  add('floor-track', 'track', [soffit, v0, front - 0.01, v1], [0.015, 0.024]);
  const thickness = 0.025;
  const [low, high] = [0.03, top - 0.01];
  for (const { from, to, face } of doors) {
    const back = face - thickness;
    add('track', 'track', [face + 0.004, v0, face + 0.008, v1], [top - track - 0.01, top]);
    add('door-frame', 'track', [back, from, face, from + frame], [low, high]);
    add('door-frame', 'track', [back, to - frame, face, to], [low, high]);
    add('door-frame', 'track', [back, from + frame, face, to - frame], [low, low + frame]);
    add('door-frame', 'track', [back, from + frame, face, to - frame], [high - frame, high]);
    parts.push({
      name: 'mirror-door', material: 'mirror', seamless: true, reflects: 'right',
      box: [back + 0.004, from + frame, face - 0.006, to - frame], y: [low + frame, high - frame],
    });
    parts.push({ name: 'outline', plan: 'solid', box: [back, from, face, to] });
  }
  const end = f.rect[1];
  add('post', 'paint', [post[0], end - 0.012, post[1], end], [0, ceilingHeight]);
  return parts;
}

// A wardrobe facing left (-u): two glass doors in wooden frames over a plinth, with
// the handle where they meet.
function glassWardrobeParts({ rect: [u0, v0, u1, v1], height: top, plinth, below, frame, handle }) {
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  const back = u0 + 0.02; // of the doors
  const middle = (v0 + v1) / 2;
  add('carcass', 'paint', [back + 0.002, v0, u1, v1], [0, top]);
  add('side-below', 'paint', [u0 + 0.005, v1 - 0.06, u1, v1 - 0.001], [-below, 0]);
  add('plinth', 'paint', [u0 + 0.004, v0, back + 0.002, v1], [0, plinth - GAP]);
  for (const [from, to] of [[v0, middle - GAP / 2], [middle + GAP / 2, v1]]) {
    add('door-frame', 'oak-strip', [u0, from, back, from + frame], [plinth, top]);
    add('door-frame', 'oak-strip', [u0, to - frame, back, to], [plinth, top]);
    add('door-frame', 'oak-strip', [u0, from + frame, back, to - frame], [plinth, plinth + frame]);
    add('door-frame', 'oak-strip', [u0, from + frame, back, to - frame], [top - frame, top]);
    add('glass-door', 'grey-glass', [u0 + 0.005, from + frame, back, to - frame], [plinth + frame, top - frame]);
    parts.push({ name: 'outline', plan: 'solid', box: [u0, from, back, to] });
  }
  add('handle', 'steel', [u0 - 0.018, middle - 0.03, u0, middle - 0.006], [handle - 0.025, handle + 0.025]);
  return parts;
}

// A closet in the entrance-side wall of a nook: the wall around its hole, a shelf,
// a clothes rail, and a curtain on a double rod. Also the nook's own opening.
function curtainClosetParts(f, ceilingHeight) {
  const [u0, v0, u1, v1] = f.rect;
  const { wall, hole, shelf, rail, curtain, soffit, opening } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y, seamless: true });
  const [a, b] = hole.u;
  const [lo, hi] = hole.y;
  const back = v0 + wall;
  add('closet-wall', 'paint', [u0, v0, a, back], [0, ceilingHeight]);
  add('closet-wall', 'paint', [b, v0, u1, back], [0, ceilingHeight]);
  add('closet-wall', 'paint', [a, v0, b, back], [0, lo]);
  add('closet-wall', 'paint', [a, v0, b, back], [hi, ceilingHeight]);
  add('closet-floor', 'paint', [u0, back, u1, v1], [0.02, lo]);
  add('closet-shelf', 'paint', [u0, back, u1, v1], [shelf - 0.02, shelf]);
  const middle = (back + v1) / 2;
  parts.push({ name: 'closet-rail', material: 'wood', tube: [[u0, middle, rail], [u1, middle, rail]], radius: 0.014 });
  add('nook-ceiling', 'paint', [u0, soffit[0], u1, v0], [soffit[1], ceilingHeight]);

  // The curtain in folds: thin upright panels along a wave.
  const [c0, c1] = curtain.u;
  const hang = v0 - 0.07;
  const fold = steps(48, 0, 1, (t) => [c0 + (c1 - c0) * t, hang + 0.014 * Math.sin(t * 7 * 2 * Math.PI)]);
  for (let i = 1; i < fold.length; i++) {
    const [[p, q], [r, s]] = [fold[i - 1], fold[i]];
    const at = (h) => [[p, q - 0.002, h], [r, s - 0.002, h], [r, s + 0.002, h], [p, q + 0.002, h]];
    parts.push({ name: 'curtain', material: 'curtain', rings: curtain.y.map(at) });
  }
  curtain.rods.forEach((h, i) => {
    const v = hang + (i ? 0.03 : 0);
    parts.push({ name: 'curtain-rod', material: 'curtain', tube: [[u0 + 0.02, v, h], [u1, v, h]], radius: 0.01 });
  });
  const bracket = u0 + 0.05;
  parts.push({ name: 'rod-bracket', material: 'curtain', tube: [[bracket, hang, curtain.rods[0]], [bracket, v0, curtain.rods[0] - 0.05]], radius: 0.006 });

  // White boards on the hall's side of the opening.
  const [o0, o1] = opening.v;
  const [w0, w1] = opening.casing;
  const u = opening.u;
  add('casing', 'paint', [u - 0.014, o0 - w0, u, o0], [0, ceilingHeight]);
  add('casing', 'paint', [u - 0.014, o1, u, o1 + w1], [0, ceilingHeight]);
  parts.push({ name: 'outline', plan: 'solid', box: [a, v0, b, back] });
  return parts;
}

// A boxed-in beam under the ceiling along the entrance wall, and the boards
// around the door below it.
function entranceTrimParts(f, ceilingHeight) {
  const { rect, bottom, door } = f;
  const parts = [{ name: 'beam', material: 'sage', box: rect, y: [bottom, ceilingHeight], seamless: true }];
  const wall = rect[3];
  const [a, b] = door.u;
  const c = door.casing;
  const add = (box, y) => parts.push({ name: 'door-casing', material: 'paint', box, y, seamless: true });
  add([a - c, wall - 0.016, a, wall], [0, door.height + c]);
  add([b, wall - 0.016, b + c, wall], [0, door.height + c]);
  add([a, wall - 0.016, b, wall], [door.height, door.height + c]);
  parts.push({ name: 'outline', plan: 'dashed', box: rect });
  return parts;
}

// A worktop on a wall to the right (+u), with drawers under it except at its
// free, narrower end. `modules` are listed from that (kitchen) end.
function laundryBenchParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height: top, worktopThickness, narrow, face, toeKick, from, modules } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y });
  const under = top - worktopThickness;
  const shape = [[u1, v0], [narrow.u, v0], [u0, narrow.to], [u0, v1], [u1, v1]];
  parts.push({ name: 'worktop', material: 'beech', rings: [under, top].map((h) => shape.map((p) => [...p, h])) });

  const end = from + modules.reduce((sum, m) => sum + m.width, 0);
  add('carcass', 'grey-front', [face + FRONT + 0.002, from, u1, end], [toeKick, under]);
  add('toe-kick', 'grey-front', [face + 0.06, from, u1, end], [0, toeKick]);
  let v = from;
  for (const { width, fronts } of modules) {
    const total = fronts.reduce((sum, h) => sum + h, 0);
    const mid = v + width / 2;
    let y = under;
    for (const share of fronts) {
      const h = ((under - toeKick) * share) / total;
      add('drawer', 'grey-front', [face, v + GAP / 2, face + FRONT, v + width - GAP / 2], [y - h + GAP / 2, y - GAP / 2]);
      // A small tab on the front's top edge.
      add('handle', 'appliance', [face - 0.03, mid - 0.04, face, mid + 0.04], [y - 0.014, y - 0.008]);
      y -= h;
    }
    v += width;
  }
  parts.push({ name: 'outline', plan: 'body', outline: shape });
  parts.push({ name: 'outline', plan: 'dashed', box: [face, from, u1, end] });
  return parts;
}

// Cabinets along the left wall with plain doors over their full height, and a
// worktop if `worktopThickness` is given. `widths` are listed from the garden end.
function plainCabinetParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height, face, worktopThickness = 0, toeKick, widths } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y });
  const top = height - worktopThickness;
  add('carcass', 'grey-front', [u0, v0, face - FRONT - 0.002, v1], [toeKick, top]);
  add('toe-kick', 'grey-front', [u0, v0, face - 0.06, v1], [0, toeKick]);
  if (worktopThickness) add('worktop', 'beech', [u0, v0, u1, v1], [top, height]);
  let v = v0;
  for (const width of widths) {
    add('door', 'grey-front', [face - FRONT, v + GAP / 2, face, v + width - GAP / 2], [toeKick, top - GAP / 2]);
    if (v > v0) parts.push({ name: 'outline', plan: 'solid', box: [u0, v, face, v] });
    v += width;
  }
  return parts;
}

// A front-loading washing machine facing left (-u), on a stand with a wire basket.
function washingMachineParts(f) {
  const [u0, v0, u1, v1] = f.rect;
  const { height: top, stand, panel, door } = f;
  const parts = [];
  const add = (name, material, box, y) => parts.push({ name, material, box, y });
  const tube = (name, material, points, radius) => parts.push({ name, material, tube: points, radius });
  const mid = (v0 + v1) / 2;
  add('body', 'appliance', [u0, v0, u1, v1], [stand, panel.bottom - 0.003]);
  // The top, with the controls leaning back.
  const side = [[u0, panel.bottom], [u0 + panel.slant, top], [u1, top], [u1, panel.bottom]];
  parts.push({ name: 'top', material: 'appliance', rings: [v0, v1].map((v) => side.map(([u, h]) => [u, v, h])) });
  const disc = (name, material, from, to, radius) => parts.push({ // flat, unlike a tube's round ends
    name, material,
    rings: [from, to].map((d) => steps(40, 0, 2 * Math.PI, (a) =>
      [u0 - d, mid + Math.cos(a) * radius, door.height + Math.sin(a) * radius]).slice(0, -1)),
  });
  disc('door', 'steel', 0, 0.025, door.radius);
  disc('door-glass', 'glass', 0.025, 0.03, door.radius * 0.72);

  // The stand: a frame on four legs, and the basket under it.
  const leg = 0.05;
  add('stand', 'appliance', [u0, v0, u1, v1], [stand - 0.045, stand - 0.003]);
  for (const u of [u0, u1 - leg]) {
    for (const v of [v0, v1 - leg]) {
      add('leg', 'appliance', [u, v, u + leg, v + leg], [0.03, stand - 0.045]);
      parts.push({ name: 'foot', material: 'dark', cylinder: [u + leg / 2, v + leg / 2], y: [0, 0.03], radius: 0.025, topRadius: 0.025 });
    }
  }
  const [a, b, c, d] = [u0 + 0.01, v0 + leg + 0.01, u1 - 0.02, v1 - leg - 0.01];
  const [low, high] = [0.09, stand - 0.06];
  const wire = (...points) => tube('basket', 'appliance', points, 0.002);
  for (const h of steps(4, low, high, (x) => x)) wire([a, b, h], [c, b, h], [c, d, h], [a, d, h], [a, b, h]);
  for (const u of steps(10, a, c, (x) => x)) wire([u, b, high], [u, b, low], [u, d, low], [u, d, high]);
  for (const v of steps(8, b, d, (x) => x)) wire([a, v, high], [a, v, low], [c, v, low], [c, v, high]);
  parts.push({ name: 'outline', plan: 'solid', box: [u0 - 0.03, mid - door.radius, u0, mid + door.radius] });
  return parts;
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
function addHandle(add, face, dir, [v0, v1], [y0, y1], material = 'brushed-steel') {
  const across = (from, to) => [face + dir * from, face + dir * to].sort((a, b) => a - b);
  const part = (from, to, v, y) => {
    const [a, b] = across(from, to);
    add('handle', material, [a, v[0], b, v[1]], y);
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
  const { overhang, worktopThickness, toeKick, cabinetDepth, modules, livingSide, bar, sink, tap, hob, hood } = f;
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
  const barEnd = end - livingSide.reduce((sum, m) => sum + m.width, 0); // the living-room side's cabinets start here
  add('inside', 'dark', [face + FRONT, start, bar.back - FRONT, barEnd], [toeKick, under - 0.2]);
  add('inside', 'dark', [face + FRONT, barEnd, back - FRONT, end], [toeKick, under - 0.2]);
  add('toe-kick', 'wood', [face + 0.06, start, face + 0.08, end], [0, toeKick]);
  add('toe-kick', 'wood', [back - 0.08, barEnd, back - 0.06, end], [0, toeKick]);
  // Panels down to the floor: the garden end, and two at the hall end.
  add('end-panel', 'wood', [face, start - FRONT, bar.back, start], [0, under]);
  add('end-panel', 'wood', [face, end, split - GAP, end + FRONT], [0, under]);
  add('end-panel', 'wood', [split + GAP, end, back, end + FRONT], [0, under]);
  // The bar: the worktop sticks out over a set-back panel, as far as the cabinets' side.
  add('bar-panel', 'wood', [bar.back - FRONT, start, bar.back, barEnd - FRONT], [0, bar.seam - GAP / 2]);
  add('bar-panel', 'wood', [bar.back - FRONT, start, bar.back, barEnd - FRONT], [bar.seam + GAP / 2, under]);
  add('bar-baseboard', 'oak-strip', [bar.back, start, bar.back + 0.012, barEnd - FRONT], [0, bar.baseboard]);
  add('side-panel', 'wood', [bar.back - FRONT, barEnd - FRONT, back, barEnd], [toeKick, under]);
  add('side-panel', 'wood', [bar.back - FRONT, barEnd - FRONT, back - 0.06, barEnd], [0, toeKick], { seamless: true });

  // Living-room side: a drawer above a door in each cabinet, with black handles.
  let w0 = barEnd;
  for (const { width, drawer } of livingSide) {
    const [a, b] = [w0 + GAP / 2, w0 + width - GAP / 2];
    const mid = (a + b) / 2;
    add('drawers', 'wood', [back - FRONT, a, back, b], [drawer + GAP / 2, under - GAP]);
    add('door', 'wood', [back - FRONT, a, back, b], [toeKick, drawer - GAP / 2]);
    addHandle(add, back, 1, [mid - 0.085, mid + 0.085], [drawer + 0.06, drawer + 0.07], 'black-metal');
    addHandle(add, back, 1, [a + 0.03, a + 0.04], [drawer - 0.22, drawer - 0.07], 'black-metal');
    w0 += width;
  }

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

  // Worktop: four pieces around the hole for the sink bowl. The corner over the bar is round.
  const [b0, c0, b1, c1] = sink.bowl;
  const slab = (box) => add('worktop', 'worktop', box, [under, top], { seamless: true });
  const turn = bar.radius;
  const round = [[u0, v0], ...Array.from({ length: 13 }, (_, i) => {
    const a = (Math.PI / 2) * (i / 12);
    return [u1 - turn + turn * Math.sin(a), v0 + turn - turn * Math.cos(a)];
  })];
  const upTo = (v2) => [...round, [u1, v2], [u0, v2]];
  parts.push({ name: 'worktop', material: 'worktop', rings: [under, top].map((h) => upTo(c0).map((q) => [...q, h])) });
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
  parts.push({ name: 'outline', plan: 'body', outline: upTo(v1) });
  outline([bar.back, start, back, barEnd], 'dashed'); // the open space under the bar
  outline(sink.rect, 'solid');
  outline(sink.bowl, 'solid');
  outline(hob.rect, 'solid');
  outline(centred(hood.canopy), 'dashed');
  return parts;
}

// What goes with the stairs' steps: handrails on brackets, posts, the white
// boards along the sides and the wall between the flights (see stairGeometry).
export function stairParts(house = HOUSE) {
  const { rails, posts, stringers, innerWall, riser } = stairGeometry(house);
  const radius = house.stairs.railRadius;
  const block = (name, material, { rect, bottom, top }) => ({ name, material, box: rect, y: [bottom, top] });
  const parts = [block('inner-wall', 'paint', innerWall), ...posts.map((p) => block('post', 'gloss', p))];

  for (const { points, open } of stringers) {
    const board = (name, top, bottom, extra) => parts.push({
      name, material: 'gloss',
      rings: points.map((p) => {
        const edge = p.in.map((x, k) => x + (x - p.at[k]) * extra);
        const [low, high] = [bottom(p), p.top + top];
        return [[...p.at, low], [...edge, low], [...edge, high], [...p.at, high]];
      }),
    });
    board('stringer', 0, (p) => (open ? 0 : Math.max(0, p.top - 2 * riser)), 0);
    if (!open) board('stringer-edge', 0.012, (p) => p.top - 0.012, 0.3); // the moulding along the top
  }

  for (const { from, to, across, brackets } of rails) {
    const point = (t) => from.map((x, k) => x + (to[k] - x) * t);
    // A flat-ended round bar: rings square to it, in a frame along its slope.
    const d = to.map((x, k) => x - from[k]);
    const flat = Math.hypot(d[0], d[1]);
    const long = Math.hypot(flat, d[2]);
    const sideways = [-d[1] / flat, d[0] / flat, 0];
    const upward = [(-d[0] * d[2]) / (flat * long), (-d[1] * d[2]) / (flat * long), flat / long];
    parts.push({
      name: 'handrail', material: 'gloss',
      rings: [from, to].map((c) => Array.from({ length: 24 }, (_, i) => {
        const [x, y] = [Math.cos((i * Math.PI) / 12) * radius, Math.sin((i * Math.PI) / 12) * radius];
        return c.map((q, k) => q + sideways[k] * x + upward[k] * y);
      })),
    });
    // Brackets: a round plate, and a rod that comes out and bends up under the rail.
    const axis = across === 'u' ? 0 : 1;
    for (const { at, face } of brackets) {
      const c = point(at);
      const low = c[2] - 0.075;
      const out = (x) => c.map((q, k) => (k === axis ? x : k === 2 ? low : q));
      const way = Math.sign(c[axis] - face);
      parts.push(
        { name: 'rail-plate', material: 'steel', tube: [out(face), out(face + way * 0.005)], radius: 0.022 },
        { name: 'rail-bracket', material: 'steel', radius: 0.006, tube: [
          out(face), out(c[axis] - way * 0.012), [c[0], c[1], low + 0.012], [c[0], c[1], c[2] - radius + 0.004],
        ] },
      );
    }
  }
  return parts;
}
