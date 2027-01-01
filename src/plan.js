// Floor plans drawn as SVG from the shared house data.
//
// Geometry is worked out in house coordinates (x, z in meters) and then turned
// in quarter turns so the entrance wall is at the bottom of the drawing. Text
// is placed after turning, so it always stays upright.
import {
  HOUSE,
  WALL_NORMALS,
  doorCenterOnWall,
  doorOf,
  entranceWall,
  checkZones,
  floorArea,
  measuredSizes,
  stairGeometry,
  zoneArea,
  zoneToHouse,
  levels,
  openingPlanRange,
  openingsOnLevel,
} from './house-data.js';
import { fixtureParts } from './fixtures.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
// Meters of space around the house for dimensions, labels and the compass.
const MARGIN = { side: 2.0, top: 3.0, bottom: 1.6 };

const m = (v) => `${v.toFixed(2)} m`;
const cm = (v) => `${Math.round(v * 100)} cm`;

// Quarter turns that bring the entrance wall's outward direction to screen-down.
const rotate = ([x, y], k) => {
  for (let i = 0; i < k; i++) [x, y] = [-y, x];
  return [x + 0, y + 0]; // + 0 turns -0 into 0
};
const entrance = entranceWall();
const turns = [0, 1, 2, 3].find((k) => {
  const [sx, sy] = rotate(WALL_NORMALS[entrance], k);
  return sx === 0 && sy === 1;
});
// House (x, z) → screen (x, y).
const P = (x, z) => rotate([x, z], turns);

function el(name, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

// Axis-aligned rectangle between two house-coordinate corners.
function rect([x1, z1], [x2, z2], cls) {
  const [a, b] = P(x1, z1);
  const [c, d] = P(x2, z2);
  return el('rect', {
    x: Math.min(a, c),
    y: Math.min(b, d),
    width: Math.abs(c - a),
    height: Math.abs(d - b),
    class: cls,
  });
}

// A dimension line between two house-coordinate points, with end ticks and a
// label on the outer side (above, or left when vertical), kept upright.
// With `sideways`, a vertical dimension's label is written horizontally to
// its right (for short dimensions where upright text wouldn't fit).
function dimension(p1, p2, label, { sideways = false } = {}) {
  const [x1, y1] = P(...p1);
  const [x2, y2] = P(...p2);
  const g = el('g', { class: 'dim' });
  g.append(el('line', { x1, y1, x2, y2 }));
  const tick = 0.15;
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    g.append(el('line', { x1: x - tick, y1: y + tick, x2: x + tick, y2: y - tick }));
  }
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const vertical = Math.abs(x1 - x2) < 1e-9;
  const text = vertical && sideways
    ? el('text', { x: cx + 0.15, y: cy - 0.1, class: 'sideways' }, label)
    : vertical
    ? el('text', { x: cx - 0.12, y: cy, transform: `rotate(-90 ${cx - 0.12} ${cy})` }, label)
    : el('text', { x: cx, y: cy - 0.12 }, label);
  g.append(text);
  return g;
}

// Compass rose with the north arrow. The entrance faces screen-down, so north
// is (180° − entrance bearing) clockwise from screen-up.
function compass(cx, cy) {
  const angle = 180 - HOUSE.entranceBearing;
  const r = 0.55;
  const g = el('g', { class: 'compass', transform: `translate(${cx} ${cy})` });
  g.append(el('circle', { r }));
  const arrow = el('g', { transform: `rotate(${angle})` });
  arrow.append(el('path', { d: `M 0 ${-r} L 0.16 0 L -0.16 0 Z`, class: 'north' }));
  arrow.append(el('path', { d: `M 0 ${r} L 0.16 0 L -0.16 0 Z`, class: 'south' }));
  g.append(arrow);
  const rad = (angle * Math.PI) / 180;
  const n = r + 0.28;
  g.append(el('text', { x: n * Math.sin(rad), y: -n * Math.cos(rad), class: 'compass-n' }, 'N'));
  return g;
}

// Outer walls, split around this level's openings.
function walls(level) {
  const { inner, wallThickness: t } = HOUSE;
  const L = inner.length;
  const W = inner.width;
  // Each wall: the axis it runs along, its extent, and its band across that axis.
  const defs = {
    front: { axis: 'x', from: -L / 2 - t, to: L / 2 + t, across: [W / 2, W / 2 + t] },
    back: { axis: 'x', from: -L / 2 - t, to: L / 2 + t, across: [-W / 2 - t, -W / 2] },
    right: { axis: 'z', from: -W / 2, to: W / 2, across: [L / 2, L / 2 + t] },
    left: { axis: 'z', from: -W / 2, to: W / 2, across: [-L / 2 - t, -L / 2] },
  };
  // A point given its position along the wall's axis and across it.
  const pt = (axis, along, across) => (axis === 'x' ? [along, across] : [across, along]);
  const openings = openingsOnLevel(level);
  const g = el('g');

  for (const [wall, def] of Object.entries(defs)) {
    const { axis, across } = def;
    const piece = (a, b, cls) => rect(pt(axis, a, across[0]), pt(axis, b, across[1]), cls);
    const gaps = openings
      .filter((o) => o.wall === wall)
      .map((o) => ({ ...openingPlanRange(wall, o), opening: o }))
      .sort((p, q) => p.from - q.from);

    const [nx, nz] = WALL_NORMALS[wall];
    const out = nx + nz; // +1 or -1: which way is outside along the across axis
    const face = out > 0 ? across[1] : across[0]; // the outer wall face

    let start = def.from;
    let lastLabelEnd = -Infinity; // where the previous opening's label ends, along the wall
    let row = 0;
    for (const gap of gaps) {
      g.append(piece(start, gap.from, 'wall'));
      start = gap.to;
      if (gap.opening.type === 'recess') {
        g.append(recess(gap, axis, face, -out, t));
      } else {
        g.append(piece(gap.from, gap.to, `opening ${gap.opening.type}`));
        // A door set straight in the wall: its leaf swings from the face it opens toward.
        if (gap.opening.type === 'door' && gap.opening.hinge) {
          const at = (d) => face - out * d; // `d` meters in from the outer face
          const ptWall = (along, acr) => pt(axis, along, acr);
          g.append(doorLeaf(gap.opening, gap.opening, gap, ptWall, at, 0, t));
        }
      }
      // Opening width, dimensioned 0.5 m outside the wall.
      // Dimensioned just inside the room, clear of any patio or balcony
      // drawn outside the wall. When openings sit close together, the next
      // label steps a row further in so the labels don't overlap.
      const approxMark = gap.opening.measured === false ? '≈' : '';
      const text = approxMark + cm(gap.opening.width);
      const half = (text.length * 0.28 * 0.6) / 2; // label half-width at the dimension font size
      const mid = (gap.from + gap.to) / 2;
      row = mid - half < lastLabelEnd + 0.1 ? row + 1 : 0;
      lastLabelEnd = mid + half;
      // A door opening into the room is dimensioned beyond its swing.
      const swing = gap.opening.hinge && gap.opening.opens === 'inward' ? gap.opening.width : 0;
      const inside = t + 0.35 + Math.max(row * 0.45, swing);
      // A recess's mouth is dimensioned outside, in front of the house.
      const outside =
        gap.opening.type === 'recess' ? face + 0.5 * out : face - out * inside;
      g.append(dimension(pt(axis, gap.from, outside), pt(axis, gap.to, outside), text));
    }
    g.append(piece(start, def.to, 'wall'));
  }
  return g;
}

// A covered recess: outside space reaching `depth` into the house from the
// outer face, enclosed by side walls and a back wall with the door. `inward`
// is +1 or -1 along the across axis. The dashed line marks the house above.
function recess(gap, axis, face, inward, t) {
  const { from, to, opening } = gap;
  const { depth, door } = opening;
  const pt = (along, acr) => (axis === 'x' ? [along, acr] : [acr, along]);
  const at = (d) => face + inward * d; // `d` meters in from the outer face
  const g = el('g');
  g.append(rect(pt(from, at(0)), pt(to, at(depth)), 'outside'));
  // Side walls, and the back wall split around the door.
  const d = openingPlanRange(opening.wall, { center: doorCenterOnWall(opening), width: door.width });
  g.append(rect(pt(from - t, at(0)), pt(from, at(depth)), 'wall'));
  g.append(rect(pt(to, at(0)), pt(to + t, at(depth)), 'wall'));
  g.append(rect(pt(from - t, at(depth)), pt(d.from, at(depth + t)), 'wall'));
  g.append(rect(pt(d.from, at(depth)), pt(d.to, at(depth + t)), 'opening door'));
  g.append(rect(pt(d.to, at(depth)), pt(to + t, at(depth + t)), 'wall'));
  for (const w of opening.windows ?? []) {
    const r = openingPlanRange(opening.wall, { center: opening.center + w.center, width: w.width });
    g.append(rect(pt(r.from, at(depth)), pt(r.to, at(depth + t)), 'opening window'));
  }
  g.append(doorLeaf(opening, door, d, pt, at, depth, t));
  // Edge of the house above the recess.
  const [x1, y1] = P(...pt(from, at(0)));
  const [x2, y2] = P(...pt(to, at(0)));
  g.append(el('line', { x1, y1, x2, y2, class: 'overhead' }));
  // Door width just inside the house, and the recess depth along the
  // recess's free side (away from the door), both kept within the recess's
  // own footprint so they don't cover the rooms beside it.
  const inside = at(depth + t + 0.3);
  g.append(dimension(pt(d.from, inside), pt(d.to, inside), cm(door.width)));
  const free = Math.abs(d.from - from) > Math.abs(to - d.to) ? from : to; // side with more room
  const side = free + Math.sign((from + to) / 2 - free) * 0.2;
  g.append(dimension(pt(side, at(0)), pt(side, at(depth)), cm(depth), { sideways: true }));
  return g;
}

// The door leaf drawn open at its `openAngle`, with the arc its free edge
// sweeps from the closed position. `d` is the door's range along the wall.
function doorLeaf(opening, door, d, pt, at, depth, t) {
  const g = el('g');
  const c = doorCenterOnWall(opening);
  const edge = (offset) => openingPlanRange(opening.wall, { center: c + offset, width: 0 }).from;
  const right = door.hinge !== 'left';
  const hingeAlong = edge(right ? door.width / 2 : -door.width / 2);
  const freeAlong = edge(right ? -door.width / 2 : door.width / 2);
  const toFree = Math.sign(freeAlong - hingeAlong);
  // The leaf swings out of the face it's flush with: the recess side when
  // opening outward, the room side when opening inward.
  const outward = door.opens !== 'inward';
  const faceD = outward ? depth : depth + t;
  const swing = outward ? -1 : 1; // direction in "meters in from the outer face"
  const a = ((door.openAngle ?? 90) * Math.PI) / 180;
  const th = door.leafThickness ?? 0.05;

  // Points as [along, depth-in] → plan → screen.
  const S = (along, dIn) => P(...pt(along, at(dIn)));
  const hinge = S(hingeAlong, faceD);
  const closedFree = S(freeAlong, faceD);
  const openAt = (r) =>
    S(hingeAlong + toFree * r * Math.cos(a), faceD + swing * r * Math.sin(a));
  const openFree = openAt(door.width);

  // Leaf: a thin quadrilateral from the hinge to the open free edge.
  const nx = (openFree[1] - hinge[1]) / door.width;
  const ny = -(openFree[0] - hinge[0]) / door.width;
  const side = Math.sign((closedFree[0] - hinge[0]) * nx + (closedFree[1] - hinge[1]) * ny) || 1;
  const off = [nx * th * side, ny * th * side];
  const pts = [hinge, openFree, [openFree[0] + off[0], openFree[1] + off[1]], [hinge[0] + off[0], hinge[1] + off[1]]];
  g.append(el('polygon', { points: pts.map((p) => p.join(',')).join(' '), class: 'door-leaf' }));

  // Swing arc from the closed free edge to the open one.
  const cross =
    (closedFree[0] - hinge[0]) * (openFree[1] - hinge[1]) -
    (closedFree[1] - hinge[1]) * (openFree[0] - hinge[0]);
  const large = a > Math.PI ? 1 : 0;
  g.append(
    el('path', {
      d: `M ${closedFree.join(' ')} A ${door.width} ${door.width} 0 ${large} ${cross > 0 ? 1 : 0} ${openFree.join(' ')}`,
      class: 'door-swing',
    })
  );
  return g;
}

// A zone's name (Swedish, with English below), size and area, centred in its
// largest rectangle. The text shrinks to fit, and turns sideways in a narrow
// room that is taller than it is wide on screen.
// `shownRect`, when given, is where the label goes (a shortened drawing);
// the sizes in the label always come from the zone's real rectangles.
function zoneLabel(zone, shownRect) {
  const area = zoneArea(zone);
  const largest = zone.rects.reduce((a, b) =>
    (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a
  );
  const [u0, v0, u1, v1] = largest;
  const place = shownRect ?? largest;
  const [ax, ay] = P(...zoneToHouse(place[0], place[1]));
  const [bx, by] = P(...zoneToHouse(place[2], place[3]));
  // Centred in the largest rectangle, unless the zone says where (`labelAt`).
  const [cx, cy] = zone.labelAt ? P(...zoneToHouse(...zone.labelAt)) : [(ax + bx) / 2, (ay + by) / 2];
  // Room for the text: the rectangle, or around `labelAt` up to its nearest edges.
  let w = zone.labelAt ? 2 * Math.min(cx - Math.min(ax, bx), Math.max(ax, bx) - cx) : Math.abs(bx - ax);
  let h = zone.labelAt ? 2 * Math.min(cy - Math.min(ay, by), Math.max(ay, by) - cy) : Math.abs(by - ay);
  const sideways = h > 1.6 * w && w < 1.5;
  if (sideways) [w, h] = [h, w];

  // Measured sizes are shown as they are; calculated ones are marked ≈.
  const known = measuredSizes(zone);
  const approx = (isMeasured) => (isMeasured ? '' : '≈');
  const lines = [zone.name, zone.en !== zone.name ? zone.en : null,
    zone.rects.length === 1
      ? `${approx(known.width)}${(u1 - u0).toFixed(2)} × ${approx(known.depth)}${(v1 - v0).toFixed(2)}`
      : null,
    `${approx(known.width && known.depth)}${area.toFixed(1)} m²`].filter(Boolean);
  const longest = Math.max(...lines.map((l) => l.length));
  // Roughly 0.55 em per character; keep a margin inside the room.
  const size = Math.min(0.3, (w * 0.9) / (longest * 0.55), (h * 0.85) / (lines.length * 1.25));
  const text = el('text', {
    class: `zone-label${zone.outside ? ' outdoor' : ''}`,
    'font-size': size,
    transform: sideways ? `rotate(-90 ${cx} ${cy})` : '',
  });
  const top = cy - ((lines.length - 1) * size * 1.25) / 2;
  lines.forEach((line, i) => {
    const span = el('tspan', { x: cx, y: top + i * size * 1.25, 'dominant-baseline': 'central' }, line);
    if (i === 0) span.setAttribute('class', 'zone-name');
    if (i === 1 && zone.en !== zone.name) span.setAttribute('class', 'zone-en');
    text.append(span);
  });
  return text;
}

// Long outdoor zones on the garden side (a deep patio) are drawn shortened,
// the way plans break a long element: the part next to the house, a gap
// marked by zigzag break lines, then the far edge. The data stays real size.
const BREAK = { longerThan: 3.5, near: 2.4, gap: 0.45, far: 0.6 };

function shortened(zone) {
  const rects = [];
  const breaks = [];
  let labelRect = null;
  for (const r of zone.rects) {
    const [u0, v0, u1, v1] = r;
    if (v1 > 0 || v1 - v0 <= BREAK.longerThan) {
      rects.push(r);
      continue;
    }
    const cut = v1 - BREAK.near; // edge of the part kept next to the house
    const farEnd = cut - BREAK.gap; // where the far edge's strip starts
    const near = [u0, cut, u1, v1];
    rects.push(near, [u0, farEnd - BREAK.far, u1, farEnd]);
    breaks.push({ u0, u1, v: cut }, { u0, u1, v: farEnd });
    labelRect = near;
  }
  return { rects, breaks, labelRect: labelRect ?? undefined };
}

// A zigzag break line across [u0, u1] at depth v.
function breakLine({ u0, u1, v }) {
  const steps = 16;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const u = u0 + ((u1 - u0) * i) / steps;
    const dv = i === 0 || i === steps ? 0 : (i % 2 ? 0.09 : -0.09);
    points.push(P(...zoneToHouse(u, v + dv)).join(','));
  }
  return el('polyline', { points: points.join(' '), class: 'break-line' });
}

// A patio's fence: a line along its sides and garden edge, with its height.
// `rects` are the parts of the patio that are drawn (see `shortened`).
function patioFence(fence, rects) {
  const g = el('g', { class: 'fence' });
  const line = (...points) =>
    g.append(el('polyline', { points: points.map((p) => P(...zoneToHouse(...p)).join(',')).join(' '), class: 'fence-line' }));
  const garden = rects.reduce((a, b) => (b[1] < a[1] ? b : a));
  for (const [u0, v0, u1, v1] of rects) {
    if (v0 === garden[1]) line([u0, v1], [u0, v0], [u1, v0], [u1, v1]);
    else {
      line([u0, v0], [u0, v1]);
      line([u1, v0], [u1, v1]);
    }
  }
  const [x, y] = P(...zoneToHouse((garden[0] + garden[2]) / 2, garden[1] + 0.3));
  g.append(el('text', { x, y, class: 'fence-label', 'font-size': 0.2, 'dominant-baseline': 'central' }, `Fence ≈${cm(fence.railHeight)} high`));
  return g;
}

// A built-in fixture (cabinets, an island): outlined on the floor with its
// name and size, and dimension lines for where it was measured from.
function fixture(f, level) {
  const body = el('g', { class: 'fixture' });
  const g = el('g', { class: 'fixture-overlay' });
  const [u0, v0, u1, v1] = f.rect;
  const details = (fixtureParts(f, level.ceilingHeight) ?? []).filter((q) => q.plan);
  // A plain rectangle, unless the parts give the fixture's own outline ('body').
  const shaped = details.some((p) => p.plan === 'body');
  if (!f.overhead && !shaped) body.append(rect(zoneToHouse(u0, v0), zoneToHouse(u1, v1), 'fixture-body'));
  for (const p of details) {
    if (p.outline) {
      const points = p.outline.map((q) => P(...zoneToHouse(...q)).join(',')).join(' ');
      body.append(el('polygon', { points, class: p.plan === 'body' ? 'fixture-body' : `fixture-detail ${p.plan}` }));
      continue;
    }
    body.append(rect(zoneToHouse(...p.box.slice(0, 2)), zoneToHouse(...p.box.slice(2)), `fixture-detail ${p.plan}`));
  }
  // Just the dashed outline, or a shape that's easy to recognise and too small for text
  // (unless it has a place for it).
  if (f.overhead || (shaped && !f.labelRect)) return { body, overlay: g };
  const ms = f.measured ?? {};
  const mark = (key, value) => (ms[key] != null && Math.abs(ms[key] - value) <= 0.02 ? '' : '≈');
  const w = u1 - u0;
  const d = v1 - v0;
  // The label goes in the middle, or in `labelRect` if that part is taken.
  const [l0, k0, l1, k1] = f.labelRect ?? f.rect;
  const [ax, ay] = P(...zoneToHouse(l0, k0));
  const [bx, by] = P(...zoneToHouse(l1, k1));
  const cx = (ax + bx) / 2;
  const cy = (ay + by) / 2;
  const sw = Math.abs(bx - ax);
  const sh = Math.abs(by - ay);
  const sideways = sh > sw;
  const lines = [f.name, `${mark('width', w)}${w.toFixed(2)} × ${mark('depth', d)}${d.toFixed(2)}`];
  const size = Math.min(0.22, (Math.max(sw, sh) * 0.9) / (Math.max(...lines.map((l) => l.length)) * 0.55), (Math.min(sw, sh) * 0.8) / (lines.length * 1.2));
  const text = el('text', { class: 'fixture-label', 'font-size': size, transform: sideways ? `rotate(-90 ${cx} ${cy})` : '' });
  lines.forEach((line, i) =>
    text.append(el('tspan', { x: cx, y: cy + (i - (lines.length - 1) / 2) * size * 1.2, 'dominant-baseline': 'central' }, line))
  );
  g.append(text);
  // Measured offsets from the walls, drawn as dimensions.
  if (ms.fromGarden != null && v0 > 0.05) {
    const u = (u0 + u1) / 2;
    g.append(dimension(zoneToHouse(u, 0), zoneToHouse(u, v0), m(v0), { sideways: true }));
  }
  if (ms.fromLeft != null && u0 > 0.05) {
    const v = v0 + 0.4;
    g.append(dimension(zoneToHouse(0, v), zoneToHouse(u0, v), m(u0)));
  }
  return { body, overlay: g };
}

// The stairs: step outlines and an arrow pointing up, along the walking line.
// On the storey they start from, the part above eye height is dashed.
function stairs(level) {
  const { steps, walkLine, innerWall, posts, rails } = stairGeometry();
  const g = el('g', { class: 'stairs' });
  const point = ([u, v]) => P(...zoneToHouse(u, v)).join(',');
  for (const s of steps) {
    const high = s.top - level.floor > 1.6;
    g.append(el('polygon', { points: s.outline.map(point).join(' '), class: high ? 'step high' : 'step' }));
  }
  for (const r of rails) {
    const [x1, y1] = P(...zoneToHouse(r.from[0], r.from[1]));
    const [x2, y2] = P(...zoneToHouse(r.to[0], r.to[1]));
    // A white rail, on a wider dark line that outlines it.
    for (const c of ['rail-outline', 'rail']) g.append(el('line', { x1, y1, x2, y2, class: c }));
  }
  for (const [{ rect: r }, c] of [[innerWall, 'inner-wall'], ...posts.filter((p) => p.top > level.floor).map((p) => [p, 'post'])]) {
    g.append(rect(zoneToHouse(...r.slice(0, 2)), zoneToHouse(...r.slice(2)), c));
  }
  g.append(el('polyline', { points: walkLine.map(point).join(' '), class: 'walk-line' }));
  const [ax, ay] = P(...zoneToHouse(...walkLine.at(-2)));
  const [bx, by] = P(...zoneToHouse(...walkLine.at(-1)));
  const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  g.append(el('path', { d: 'M 0 0 L -0.16 0.07 L -0.16 -0.07 Z', class: 'walk-arrow', transform: `translate(${bx} ${by}) rotate(${angle})` }));
  return g;
}

function floorPlan(level) {
  const { inner, wallThickness: t } = HOUSE;
  const L = inner.length;
  const W = inner.width;

  // Screen bounds of the outer walls.
  const corners = [P(-L / 2 - t, -W / 2 - t), P(L / 2 + t, W / 2 + t)];
  const minX = Math.min(corners[0][0], corners[1][0]);
  const maxX = Math.max(corners[0][0], corners[1][0]);
  const minY = Math.min(corners[0][1], corners[1][1]);
  const maxY = Math.max(corners[0][1], corners[1][1]);

  // Grow the drawing to fit outdoor zones (a patio, a balcony) beyond the walls,
  // keeping room around them for their dimension lines.
  const outdoor = (HOUSE.zones?.[level.name] ?? [])
    .filter((z) => z.outside)
    .flatMap((z) => shortened(z).rects.flatMap(([u0, v0, u1, v1]) => [P(...zoneToHouse(u0, v0)), P(...zoneToHouse(u1, v1))]));
  const left = Math.min(minX - MARGIN.side, ...outdoor.map(([x]) => x - 1.2));
  const right = Math.max(maxX + MARGIN.side, ...outdoor.map(([x]) => x + 1.2));
  const top = Math.min(minY - MARGIN.top, ...outdoor.map(([, y]) => y - 1.2));
  const bottom = Math.max(maxY + MARGIN.bottom, ...outdoor.map(([, y]) => y + 1.2));

  const svg = el('svg', {
    viewBox: [left, top, right - left, bottom - top].join(' '),
    role: 'img',
    'aria-label': `${level.name} plan`,
  });

  const zones = HOUSE.zones?.[level.name] ?? [];
  const doorways = HOUSE.doorways?.[level.name] ?? [];
  const zoneRect = ([u0, v0, u1, v1], cls) => rect(zoneToHouse(u0, v0), zoneToHouse(u1, v1), cls);

  // Outdoor zones, then the inside: everything not covered by a zone or a
  // doorway is inner wall.
  for (const z of zones.filter((z) => z.outside)) {
    const shown = shortened(z);
    for (const r of shown.rects) svg.append(zoneRect(r, 'outside-zone'));
    for (const b of shown.breaks) svg.append(breakLine(b));
    if (z.patio?.fence) svg.append(patioFence(z.patio.fence, shown.rects));
  }
  svg.append(rect([-L / 2, -W / 2], [L / 2, W / 2], zones.length ? 'inner-wall' : 'room'));
  for (const z of zones.filter((z) => !z.outside)) for (const r of z.rects) svg.append(zoneRect(r, 'room'));
  for (const r of HOUSE.open?.[level.name] ?? []) svg.append(zoneRect(r, 'room'));
  for (const r of doorways) svg.append(zoneRect(r, 'room'));
  for (const p of HOUSE.floors?.[level.name] ?? []) if (p.board) svg.append(zoneRect(p.rect, 'fixture-detail solid'));
  if (HOUSE.stairs) svg.append(stairs(level));
  // Fixture outlines first, then their labels and dimensions on top of all of them.
  const fixtures = (HOUSE.fixtures?.[level.name] ?? []).map((f) => fixture(f, level));
  for (const f of fixtures) svg.append(f.body);
  svg.append(walls(level));
  for (const z of zones) svg.append(z.outside ? zoneLabel(z, shortened(z).labelRect) : zoneLabel(z));
  for (const f of fixtures) svg.append(f.overlay);

  // Overall inside size, dimensioned outside the house (beyond any garden-side zone).
  const gardenReach = Math.min(0, ...zones.flatMap((z) => (z.outside ? shortened(z).rects : z.rects).map((r) => r[1])));
  // Plain if measured on site, ≈ if calculated.
  const measured = HOUSE.innerMeasured ?? {};
  const mark = (value, fact) => (fact != null && Math.abs(fact - value) <= 0.02 ? '' : '≈');
  svg.append(dimension(zoneToHouse(0, gardenReach - 0.5), zoneToHouse(W, gardenReach - 0.5), `${mark(W, measured.width)}${m(W)} inside`));
  svg.append(dimension(zoneToHouse(-t - 0.5, 0), zoneToHouse(-t - 0.5, L), `${mark(L, measured.length)}${m(L)} inside`));
  // Measured from the door wall (back of the entrance recess) to the window wall.
  const recessHere = openingsOnLevel(level).find((o) => o.type === 'recess');
  if (measured.doorToWindowWall && recessHere) {
    const d = measured.doorToWindowWall;
    svg.append(dimension(zoneToHouse(W + t + 0.5, 0), zoneToHouse(W + t + 0.5, d), `${m(d)} door → window wall`));
  }

  const entranceHere = openingsOnLevel(level).find((o) => o.wall === entrance && doorOf(o));
  if (entranceHere) {
    const text = entranceHere.type === 'recess' ? `Entrance · covered, ${cm(entranceHere.height)} high` : 'Entrance';
    svg.append(el('text', { x: 0, y: maxY + 1.2, class: 'side-label' }, text));
  }
  svg.append(compass(maxX + 0.9, minY - 1.1));
  return svg;
}

for (const problem of checkZones()) console.warn('House data:', problem);

const container = document.getElementById('plans');
for (const level of levels()) {
  const section = document.createElement('section');
  section.className = 'plan';
  const h2 = document.createElement('h2');
  h2.textContent = level.name;
  const rooms = (HOUSE.zones?.[level.name] ?? []).filter((z) => !z.outside);
  const info = document.createElement('p');
  info.className = 'plan-info';
  info.textContent =
    `Ceiling ${m(level.ceilingHeight)}` +
    (rooms.length ? ` · rooms ≈${rooms.reduce((sum, z) => sum + zoneArea(z), 0).toFixed(1)} m²` : '') +
    ` · inside ${floorArea(level).toFixed(1)} m² between the outer walls`;
  section.append(h2, info, floorPlan(level));
  container.append(section);
}
