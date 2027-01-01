// Where each finish goes: thin faces just in front of the walls, on the floors
// and under the ceilings of every room, worked out from the zones, doorways and
// openings in house-data.js. The 3D page and Blender draw exactly these.
import {
  DOOR_HEIGHT, HOUSE, WALL_NORMALS, doorCenterOnWall, doorOf, houseToZone, levels,
  openingPlanRange, openingsOnLevel, slabOutline, zoneToHouse,
} from './house-data.js';
import { FINISHES } from './finishes.js';

const WALL_GAP = 0.003; // in front of the wall behind it
const FLOOR_LIFT = 0.015; // clears the 3D page's 1 m grid on the ground
const EPS = 0.005;

const contains = ([u0, v0, u1, v1], u, v) => u > u0 && u < u1 && v > v0 && v < v1;
const sorted = (list) => [...new Set(list.map((x) => Math.round(x * 1e6) / 1e6))].sort((a, b) => a - b);

function insideOutline(outline, u, v) {
  let inside = false;
  outline.forEach(([ua, va], i) => {
    const [ub, vb] = outline[(i + 1) % outline.length];
    if (va > v !== vb > v && u < ua + ((v - va) / (vb - va)) * (ub - ua)) inside = !inside;
  });
  return inside;
}

// Splits [a0, a1] × [b0, b1] at the given cuts, and calls `each` per piece.
function pieces([a0, a1], [b0, b1], cutsA, cutsB, each) {
  const as = sorted([a0, a1, ...cutsA.filter((x) => x > a0 && x < a1)]);
  const bs = sorted([b0, b1, ...cutsB.filter((x) => x > b0 && x < b1)]);
  for (let i = 1; i < as.length; i++) {
    for (let j = 1; j < bs.length; j++) each(as[i - 1], as[i], bs[j - 1], bs[j]);
  }
}

// Windows and doors in the outer walls and in the entrance recess's back wall, as
// the line they're on in the zone frame: `axis` 'u' or 'v' is constant at `at`.
function wallHoles(level, house) {
  const { length: L, width: W } = house.inner;
  const t = house.wallThickness;
  const inRecess = (o) => (o.windows ?? []).map((w) => ({ ...w, wall: o.wall, center: o.center + w.center, sill: o.sill + w.sill, back: o.depth }));
  return openingsOnLevel(level, house).flatMap((o) => [o, ...inRecess(o)]).map((o) => {
    const recessed = o.type === 'recess';
    const door = doorOf(o);
    const { axis, from, to } = openingPlanRange(o.wall, recessed
      ? { center: doorCenterOnWall(o), width: door.width } : o);
    const [nx, nz] = WALL_NORMALS[o.wall];
    const back = recessed ? o.depth : o.back ?? 0; // how far the wall it's in is set in
    const ends = [from, to].map((x) => (axis === 'x'
      ? houseToZone(x, nz * (W / 2 - back), house) : houseToZone(nx * (L / 2 - back), x, house)));
    const along = Math.abs(ends[0][0] - ends[1][0]) > 1e-6 ? 0 : 1; // runs along u (0) or v (1)
    return {
      along, at: ends[0][1 - along],
      s0: Math.min(ends[0][along], ends[1][along]), s1: Math.max(ends[0][along], ends[1][along]),
      h0: o.sill, h1: o.sill + (recessed ? door.height : o.height),
      // Windows sit in the middle of the wall (as in Blender); doors at a face.
      depth: door ? t - (door.leafThickness ?? 0.05) : t * 0.45,
    };
  });
}

// Every finished face: { finish, corners (4 × [x, y, z] in house coordinates,
// counter-clockwise seen from the room), uv (4 × meters along the face) }.
export function finishSurfaces(house = HOUSE) {
  const faces = [];
  // `points` are [u, v, height], around the face; `normal` is in the same terms.
  const add = (finish, points, uv, normal) => {
    if (!FINISHES[finish]) throw new Error(`No finish called "${finish}" in finishes.js`);
    const place = ([u, v, h]) => { const [x, z] = zoneToHouse(u, v, house); return [x, h, z]; };
    const corners = points.map(place);
    const [o, n] = [place([0, 0, 0]), place(normal)];
    const [a, b] = [1, 3].map((k) => corners[k].map((c, i) => c - corners[0][i]));
    const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const flip = cross.reduce((sum, c, i) => sum + c * (n[i] - o[i]), 0) < 0;
    faces.push({ finish, corners: flip ? corners.reverse() : corners, uv: flip ? [...uv].reverse() : uv });
  };

  const all = levels(house);
  all.forEach((level, index) => {
    const zones = (house.zones?.[level.name] ?? []).filter((z) => !z.outside && z.finish);
    const rects = zones.flatMap((z) => z.rects);
    const doorways = house.doorways?.[level.name] ?? [];
    const open = house.open?.[level.name] ?? [];
    const holes = wallHoles(level, house);
    const ceiling = level.floor + level.ceilingHeight;
    const above = index < all.length - 1 ? slabOutline(level.name, house) : null;
    const below = index > 0 ? slabOutline(all[index - 1].name, house) : null;

    // Floors and ceilings, leaving out the stairwell.
    // `turned` patterns run along u instead of v.
    const flat = (finish, [u0, v0, u1, v1], h, outline, up, turned = false) => {
      const cuts = (k) => outline?.map((p) => p[k]) ?? [];
      pieces([u0, u1], [v0, v1], cuts(0), cuts(1), (a, b, c, d) => {
        if (outline && !insideOutline(outline, (a + b) / 2, (c + d) / 2)) return;
        const uv = [[a, c], [b, c], [b, d], [a, d]];
        add(finish, uv.map((p) => [...p, h]), turned ? uv.map(([p, q]) => [q, p]) : uv, [0, 0, up]);
      });
    };
    const floorY = level.floor + FLOOR_LIFT;
    // The floors: the room's finish, except where `floors` has another one.
    const patches = house.floors?.[level.name] ?? [];
    const ground = (finish, [u0, v0, u1, v1]) => {
      const cuts = (k) => patches.flatMap((p) => [p.rect[k], p.rect[k + 2]]);
      pieces([u0, u1], [v0, v1], cuts(0), cuts(1), (a, b, c, d) => {
        const patch = patches.find((p) => contains(p.rect, (a + b) / 2, (c + d) / 2));
        flat(patch?.finish ?? finish, [a, c, b, d], floorY, below, 1, patch?.along === 'u');
      });
    };
    for (const z of zones) {
      for (const r of z.rects) {
        ground(z.finish.floor, r);
        flat(z.finish.ceiling ?? 'ceiling', r, ceiling - WALL_GAP, above, -1);
      }
    }
    // Doorways and open sides take the floor of the first room they touch.
    const touching = ([u0, v0, u1, v1]) => zones.find((z) => z.rects.some((r) =>
      r[0] < u1 + EPS && r[2] > u0 - EPS && r[1] < v1 + EPS && r[3] > v0 - EPS));
    for (const r of [...doorways, ...open]) ground(touching(r).finish.floor, r);
    for (const r of open) flat('ceiling', r, ceiling - WALL_GAP, above, -1);

    // Walls: each side of each rectangle, where there's wall beyond it.
    for (const z of zones) {
      for (const [u0, v0, u1, v1] of z.rects) {
        for (const [side, along, at, s0, s1, inward] of [
          ['left', 1, u0, v0, v1, 1], ['right', 1, u1, v0, v1, -1],
          ['garden', 0, v0, u0, u1, 1], ['entrance', 0, v1, u0, u1, -1],
        ]) {
          const point = (s, d) => (along ? [at + d * inward, s] : [s, at + d * inward]);
          const beyond = (s) => point(s, -EPS);
          const areas = (z.finish.areas ?? []).filter((a) => a.side === side);
          const here = holes.filter((o) => o.along === along && Math.abs(o.at - at) < 1e-3);
          // In the stairwell the wall carries on past the floor slab's edge.
          const top = ceiling + (above ? house.storeys[index].slabThickness : 0);
          const cutsS = [
            ...[...rects, ...doorways, ...open].flatMap((r) => [r[along], r[along + 2]]),
            ...(above ?? []).map((p) => p[along]),
            ...here.flatMap((o) => [o.s0, o.s1]), ...areas.flatMap((a) => [a.from ?? s0, a.to ?? s1]),
          ];
          const cutsH = [
            ceiling, level.floor + DOOR_HEIGHT, ...here.flatMap((o) => [o.h0, o.h1]),
            ...areas.flatMap((a) => [level.floor + (a.bottom ?? 0), level.floor + (a.top ?? level.ceilingHeight)]),
          ];
          pieces([s0, s1], [level.floor, top], cutsS, cutsH, (a, b, c, d) => {
            const [s, h] = [(a + b) / 2, (c + d) / 2];
            const [bu, bv] = beyond(s);
            const outside = bu < 0 || bv < 0 || bu > house.inner.width || bv > house.inner.length;
            if (h > ceiling) {
              const inWell = !insideOutline(above, ...point(s, EPS));
              if (!inWell || !(outside || insideOutline(above, bu, bv))) return;
            }
            if ([...rects, ...open].some((r) => contains(r, bu, bv))) return;
            if (h < level.floor + DOOR_HEIGHT && doorways.some((r) => contains(r, bu, bv))) return;
            if (here.some((o) => s > o.s0 && s < o.s1 && h > o.h0 && h < o.h1)) return;
            const area = areas.findLast((r) => s > (r.from ?? s0) && s < (r.to ?? s1)
              && h > level.floor + (r.bottom ?? 0) && h < level.floor + (r.top ?? Infinity));
            const uv = [[a, c], [b, c], [b, d], [a, d]];
            add(area?.finish ?? z.finish.walls,
              uv.map(([p, q]) => [...point(p, WALL_GAP), q]),
              uv.map(([p, q]) => [p, q - level.floor]),
              along ? [inward, 0, 0] : [0, inward, 0]);
          });

          // White sides in the window and door openings of this wall.
          for (const o of here.filter((h) => h.s0 > s0 - EPS && h.s1 < s1 + EPS)) {
            const [near, far] = [WALL_GAP, -o.depth];
            const reveal = (ends, normal) => add('white',
              [[ends[0], near], [ends[1], near], [ends[1], far], [ends[0], far]].map(([[p, q], d]) => [...point(p, d), q]),
              [[0, 0], [1, 0], [1, 1], [0, 1]], normal);
            const [l, r, lo, hi] = [o.s0 + WALL_GAP, o.s1 - WALL_GAP, o.h0 + WALL_GAP, o.h1 - WALL_GAP];
            const across = (d) => (along ? [0, d, 0] : [d, 0, 0]);
            reveal([[l, o.h0], [l, o.h1]], across(1));
            reveal([[r, o.h0], [r, o.h1]], across(-1));
            reveal([[o.s0, lo], [o.s1, lo]], [0, 0, 1]);
            reveal([[o.s0, hi], [o.s1, hi]], [0, 0, -1]);
          }
        }
      }
    }
  });
  return faces;
}

// The same faces, sorted by finish: { oak: [face, …], … }.
export const surfacesByFinish = (house = HOUSE) => Object.groupBy(finishSurfaces(house), (f) => f.finish);
