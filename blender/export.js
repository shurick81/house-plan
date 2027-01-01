// Writes house.json: everything Blender needs, worked out by the same code the
// web pages use (sizes, inner walls, camera tour, sun positions).
// Coordinates are the web model's: X length, Y up, Z width. house.py converts.
import { writeFileSync } from 'node:fs';
import {
  DOOR_HEIGHT, HOUSE, WALL_NORMALS, checkZones, entranceWall, innerWalls, levels,
  measuredSizes, outerDimensions, roofDimensions, slabOutline, stairGeometry, zoneArea, zoneToHouse,
} from '../src/house-data.js';
import { FIXTURE_MATERIALS, fixtureParts, outdoorParts, stairParts } from '../src/fixtures.js';
import { FINISHES, MATERIALS, textureFiles } from '../src/finishes.js';
import { surfacesByFinish } from '../src/surfaces.js';
import { PALETTES } from '../src/house.js';
import { PHOTO_VIEWS, photoPose } from '../src/photo-view.js';
import { TOUR_DURATION, cameraPoseAt } from '../src/tour.js';
import { sunAt } from '../src/sun.js';

// Same as in src/main.js
const ROW = { right: 11, left: 2 };
// 1 April, 15:30: the sun shines in through the garden windows. (The web page
// starts at 10:00, when it only grazes them.)
const TOUR_SUN = { day: 91, minutes: 15 * 60 + 30 };

// The second shot: one day passing, seen from the garden side.
const SUN_DAY = { day: 91, from: 6 * 60, to: 20 * 60, duration: 10 };
const FPS = 24;

const problems = checkZones();
if (problems.length) console.warn(problems.join('\n'));

// A zone-frame rectangle as [x0, z0, x1, z1] in house coordinates.
const toHouse = ([u0, v0, u1, v1]) => {
  const [ax, az] = zoneToHouse(u0, v0);
  const [bx, bz] = zoneToHouse(u1, v1);
  return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
};

const lift = ([u, v, h], level) => { const [x, z] = zoneToHouse(u, v); return [x, level.floor + h, z]; };
// Parts (see fixtures.js) in house coordinates; null stays null.
const placed = (parts, level) => parts?.filter((p) => p.material || p.light).map((p) => (p.light
  ? { ...p, light: lift(p.light, level), ...(p.aim && { aim: lift(p.aim, level) }) }
  : p.rings ? { ...p, rings: p.rings.map((ring) => ring.map((q) => lift(q, level))) }
  : p.cylinder ? { ...p, cylinder: zoneToHouse(...p.cylinder), y: p.y.map((h) => level.floor + h) }
  : p.tube
  ? { ...p, tube: p.tube.map((q) => lift(q, level)) }
  : { ...p, box: toHouse(p.box), y: p.y.map((h) => level.floor + h) })) ?? null;

const storeys = levels().map((level) => {
  const { walls, lintels } = innerWalls(level);
  const zones = HOUSE.zones[level.name] ?? [];
  return {
    ...level,
    walls: walls.map(toHouse),
    lintels: lintels.map(toHouse),
    fixtures: (HOUSE.fixtures?.[level.name] ?? []).map((f) => ({
      name: f.en, height: f.height, rect: toHouse(f.rect), overhead: !!f.overhead, parts: placed(fixtureParts(f, level.ceilingHeight), level),
    })),
    outside: zones.filter((z) => z.outside).map((z) => ({
      name: z.en, rects: z.rects.map(toHouse), parts: placed(outdoorParts(z, level.ceilingHeight), level),
    })),
    labels: zones.filter((z) => !z.outside).map((z) => {
      const [u0, v0, u1, v1] = z.rects.reduce((a, b) =>
        (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a);
      const known = measuredSizes(z);
      const approx = known.width && known.depth ? '' : '≈';
      return {
        name: z.name,
        sub: `${z.en} · ${approx}${zoneArea(z).toFixed(1)} m²`,
        at: zoneToHouse(...(z.labelAt ?? [(u0 + u1) / 2, (v0 + v1) / 2])),
        width: u1 - u0,
      };
    }),
  };
});

const tour = [];
for (let f = 0; f <= TOUR_DURATION * FPS; f++) {
  const { position, target } = cameraPoseAt(f / FPS);
  tour.push({ position: position.toArray(), target: target.toArray() });
}

const sunFrames = SUN_DAY.duration * FPS;
const sunDay = [];
for (let f = 0; f <= sunFrames; f++) {
  sunDay.push(sunAt(SUN_DAY.day, SUN_DAY.from + ((SUN_DAY.to - SUN_DAY.from) * f) / sunFrames));
}

// Stairs and the slab with its stairwell, in house coordinates.
const stair = stairGeometry();
const flat = (outline) => outline.map(([u, v]) => zoneToHouse(u, v));
const stairs = {
  steps: stair.steps.map((s) => ({ ...s, outline: flat(s.outline), tread: flat(s.tread) })),
  board: HOUSE.stairs.nosing.thickness, // of the treads
  parts: placed(stairParts(), levels()[0]),
};
const slabs = HOUSE.storeys.map((s) => flat(slabOutline(s.name)));

// Ceiling lamps (assumed): one per room, more in large rooms, about 3.5 m apart,
// and none in closets, niches and rooms with their own (`lamps: false`).
const lamps = levels().flatMap((level) => (HOUSE.zones[level.name] ?? [])
  .filter((z) => !z.outside && z.lamps !== false && !(z.en === 'Stairs' && level.name === HOUSE.stairs?.from))
  .flatMap((z) => z.rects.filter(([u0, v0, u1, v1]) => Math.min(u1 - u0, v1 - v0) > 0.8).flatMap(([u0, v0, u1, v1]) => {
    const [nu, nv] = [Math.ceil((u1 - u0) / 3.5), Math.ceil((v1 - v0) / 3.5)];
    return Array.from({ length: nu * nv }, (_, i) => {
      const [x, z] = zoneToHouse(u0 + ((u1 - u0) * ((i % nu) + 0.5)) / nu, v0 + ((v1 - v0) * (Math.floor(i / nu) + 0.5)) / nv);
      return { level: level.name, at: [x, level.floor + level.ceilingHeight - 0.18, z] };
    });
  })));

const outer = outerDimensions();
const [nx, nz] = WALL_NORMALS[entranceWall()];
const right = [nz, -nx]; // "right", facing the entrance from outside
const pitch = Math.abs(right[0]) * outer.length + Math.abs(right[1]) * outer.width;
// Every other house is mirrored along the row, as in src/main.js.
const neighbours = [];
for (let i = -ROW.left; i <= ROW.right; i++) {
  if (!i) continue;
  const flip = i % 2 !== 0;
  neighbours.push({
    at: [right[0] * i * pitch, right[1] * i * pitch],
    scale: [flip && right[0] ? -1 : 1, flip && right[1] ? -1 : 1], // along x and z
  });
}

// The finished faces per storey (so Blender can hide storeys), then per finish.
function levelSurfaces() {
  const upper = levels()[1].floor;
  const byLevel = [{}, {}];
  for (const [name, faces] of Object.entries(surfacesByFinish())) {
    for (const f of faces) {
      const level = Math.min(...f.corners.map((c) => c[1])) < upper - 0.01 ? 0 : 1;
      (byLevel[level][name] ??= []).push(f);
    }
  }
  return byLevel;
}

const data = {
  photoViews: Object.values(PHOTO_VIEWS).map((view) => ({ ...view, ...photoPose(view) })),
  fixtureMaterials: FIXTURE_MATERIALS,
  materials: MATERIALS,
  doorHeight: DOOR_HEIGHT,
  finishes: Object.fromEntries(Object.entries(FINISHES).map(([name, f]) => [name, { ...f, files: textureFiles(name) }])),
  surfaces: levelSurfaces(),
  house: HOUSE, outer, roof: roofDimensions(), storeys, stairs, slabs, lamps, neighbours, palettes: PALETTES,
  fps: FPS, tour, tourSun: sunAt(TOUR_SUN.day, TOUR_SUN.minutes), sunDay,
  stills: { morning: sunAt(91, 600), afternoon: sunAt(91, 930), evening: sunAt(91, 1290) },
};
writeFileSync(new URL('./house.json', import.meta.url), JSON.stringify(data, null, 1));
console.log(`house.json: ${storeys.map((s) => `${s.name} ${s.walls.length} inner walls`).join(', ')}; ` +
  `${neighbours.length} neighbours; tour ${tour.length} frames, day ${sunDay.length} frames`);
