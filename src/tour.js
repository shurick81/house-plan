import * as THREE from 'three';
import {
  HOUSE, doorCenterOnWall, entranceDoor, entranceWall, levels, outerDimensions, stairGeometry, zoneToHouse,
} from './house-data.js';
import { PHOTO_VIEWS, photoPose } from './photo-view.js';

// The camera tour: from outside, through the entrance, around the living room
// and kitchen, up the stairs, then the family room, the bathroom and both bedrooms.
//
// It's a list of `stops` (stand still and look around) with a walk to each.
// Points are in the floor plans' frame: u from the left wall, v from the
// garden wall. Change a point here and both the web page and Blender follow.

const EYE = 1.6;
const UPSTAIRS = levels()[1].floor;
const MAX_TURN = (50 * Math.PI) / 180; // average turning speed per move, radians/s
const LOOK_DISTANCE = 1.5; // indoors, how far ahead the orbit point sits

const at = (u, v, h) => {
  const [x, z] = zoneToHouse(u, v);
  return new THREE.Vector3(x, h, z);
};
const ground = (u, v) => at(u, v, EYE);
const upper = (u, v) => at(u, v, UPSTAIRS + EYE);

const entrance = HOUSE.openings[entranceWall()].find((o) => o.entrance);
const doorU = HOUSE.inner.width / 2 + doorCenterOnWall(entrance);
const doorV = HOUSE.inner.length + HOUSE.wallThickness - (entrance.depth ?? 0);
const house = new THREE.Vector3(0, outerDimensions().height / 2, 0);
const door = at(doorU, doorV, entranceDoor().height * 0.7);

// Up the stairs along the walking line, rising evenly.
const { walkLine } = stairGeometry();
const climb = walkLine
  .filter((_, i) => i % 6 === 0)
  .map(([u, v], i, all) => ({ p: at(u, v, EYE + (UPSTAIRS * i) / (all.length - 1)), speed: 0.9 }));

// Each walk: points with the speed (m/s) to reach them. Without `look`, the
// camera looks where it's going. `looks` are what to look at once there.
// A walk with `photo` (a key in photo-view.js) ends where that photo was taken,
// at `speed`, looking the same way, after its own `points` (may be empty). The
// web page pauses there.
const WALKS = [
  {
    points: [
      { p: new THREE.Vector3(32, 17, 24), look: house },
      { p: new THREE.Vector3(19, 6, 8), look: house, speed: 9 },
      { p: at(doorU - 0.8, doorV + 7, EYE + 0.3), look: door, speed: 7 },
      { p: ground(doorU, doorV + 3.5), look: door, speed: 3 },
      { p: ground(doorU, doorV), speed: 2 },
    ],
    photo: 'wc',
    speed: 0.8,
  },
  { points: [{ p: ground(3.4, 8.7), speed: 0.8 }], photo: 'living', speed: 1.2 },
  { points: [], photo: 'island', speed: 1.0 },
  { points: [], photo: 'bar', speed: 0.8 },
  { points: [], photo: 'sofa', speed: 1.0 },
  {
    points: [
      { p: ground(3.65, 4.8), speed: 1.6 },
      { p: ground(4.4, 2.7), speed: 1.4 },
    ],
    looks: [at(3.6, 0, 1.4), at(1.6, 0, 1.3), at(0.4, 3.2, 1.0)],
  },
  { points: [], photo: 'dining', speed: 1.0 },
  // Along the garden wall, to look down the house and then across the living room at the stairs and the hall.
  { points: [], photo: 'across', speed: 1.0 },
  { points: [], photo: 'stairs', speed: 1.0 },
  // Into the kitchen's aisle, to look along it toward the laundry.
  { points: [{ p: ground(1.9, 1.5), speed: 1.2 }], photo: 'aisle', speed: 1.1 },
  {
    points: [
      { p: ground(1.17, 2.6), speed: 1.1 },
      { p: ground(1.15, 4.4), speed: 1.3 },
      { p: ground(1.15, 5.5), speed: 1.3 },
    ],
    photo: 'kitchen',
    speed: 1.0,
  },
  { points: [], photo: 'laundry', speed: 0.5 }, // turn around in the laundry's doorway
  {
    points: [
      { p: ground(1.02, 6.75), speed: 0.8 },
      { p: ground(1.15, 6.4), speed: 0.8 },
      { p: ground(1.6, 6.17), speed: 1.0 },
      { p: ground(2.4, 6.25), speed: 1.2 },
    ],
    photo: 'floors', // turn back to look down at the floors
    speed: 0.8,
  },
  { points: [], photo: 'hall', speed: 0.6 },
  {
    points: [
      { p: ground(3.75, 6.1), speed: 1.0 },
      ...climb,
      { p: upper(3.5, 7.15), speed: 1.0 },
      { p: upper(3.05, 7.8), speed: 1.0 },
      { p: upper(3.5, 8.45), speed: 1.0 },
    ],
    photo: 'family', // to the right in the family room, turning toward its left half
    speed: 0.9,
  },
  { points: [], photo: 'familySofa', speed: 0.7 },
  // Across to the left half, to look back at the right one and the landing.
  { points: [], photo: 'familyLanding', speed: 1.1 },
  { points: [], photo: 'familyCabinet', speed: 0.7 },
  { points: [], photo: 'landing', speed: 0.6 }, // from the family room, toward the bedrooms
  { // in through the bathroom's doorway, from the landing
    points: [{ p: upper(3.12, 7.4), speed: 1.2 }, { p: upper(3.0, 6.75), speed: 1.0 }],
    photo: 'bath',
    speed: 0.7,
  },
  {
    points: [
      { p: upper(3.0, 6.1), speed: 0.9 },
      { p: upper(2.72, 5.0), speed: 1.2 },
    ],
    photo: 'bedroom1', // in Sovrum 1's doorway
    speed: 0.8,
  },
  // To the window, and turn around to look back through the room.
  { points: [{ p: upper(2.3, 3.2), speed: 1.1 }, { p: upper(1.75, 1.7), speed: 1.1 }], photo: 'bedroom1Back', speed: 0.9 },
  {
    points: [
      { p: upper(2.2, 2.6), speed: 1.1 },
      { p: upper(2.62, 4.29), speed: 1.0 },
      { p: upper(2.75, 4.85), speed: 0.9 },
      { p: upper(3.17, 5.15), speed: 0.9 },
      { p: upper(3.6, 4.85), speed: 0.9 },
    ],
    photo: 'bedroom', // just inside Sovrum 2's doorway
    speed: 0.8,
  },
  {
    points: [{ p: upper(3.95, 3.3), speed: 1.1 }],
    looks: [at(5.0, 0, UPSTAIRS + 1.3), at(4.3, 0, UPSTAIRS + 1.2)],
  },
  // To the balcony door, and turn around to look back through the room.
  { points: [{ p: upper(4.03, 1.6), speed: 1.0 }], photo: 'bedroomBack', speed: 0.8 },
];

// --- The walks as keys over time ----------------------------------------------
// Every key: time `t`, distance walked `s`, and where the camera looks.
const PARTS = 40; // arc length samples between two points
const keys = [];
const legs = [];
let walked = 0;

function addKey(s, direction, distance, minTime) {
  const d = direction.clone().normalize();
  let yaw = Math.atan2(d.z, d.x);
  const pitch = Math.asin(d.y);
  const last = keys[keys.length - 1];
  if (!last) return keys.push({ t: 0, s, yaw, pitch, distance });
  yaw += 2 * Math.PI * Math.round((last.yaw - yaw) / (2 * Math.PI)); // turn the short way
  const time = Math.max(minTime, Math.abs(yaw - last.yaw) / MAX_TURN);
  return keys.push({ t: last.t + time, s, yaw, pitch, distance });
}

const photoKeys = [];
let from = [];
for (const walk of WALKS) {
  const view = PHOTO_VIEWS[walk.photo];
  let { points, looks } = walk;
  if (view) {
    const { position, target } = photoPose(view);
    points = [...points, { p: new THREE.Vector3(...position), speed: walk.speed ?? 1 }];
    const look = new THREE.Vector3(...target);
    looks = [look, look]; // twice: hold still for a second
  }
  const all = [...from, ...points];
  const n = all.length - 1;
  const curve = new THREE.CatmullRomCurve3(all.map((q) => q.p), false, 'centripetal');
  curve.arcLengthDivisions = n * PARTS;
  const lengths = curve.getLengths();
  legs.push({ curve, start: walked, length: lengths[lengths.length - 1] });
  for (let i = from.length; i <= n; i++) {
    const { p, look, speed } = all[i];
    const target = i === n ? looks[0] : look;
    const ahead = curve.getTangent(i / n);
    ahead.y = ahead.y * 0.5 - 0.06; // not too far up on the stairs; a little down on the flat
    const step = i ? lengths[i * PARTS] - lengths[(i - 1) * PARTS] : 0;
    addKey(walked + lengths[i * PARTS], target ? target.clone().sub(p) : ahead,
      look ? look.distanceTo(p) : LOOK_DISTANCE, i ? step / speed : 0);
  }
  if (view) photoKeys.push({ view, key: keys[keys.length - 1] });
  walked += lengths[lengths.length - 1];
  const here = all[n].p;
  for (const look of looks.slice(1)) addKey(walked, look.clone().sub(here), LOOK_DISTANCE, 1);
  from = [{ p: here }];
}

// Stretch to whole seconds.
export const TOUR_DURATION = Math.ceil(keys[keys.length - 1].t);
const stretch = TOUR_DURATION / keys[keys.length - 1].t;
for (const k of keys) k.t *= stretch;

// When the camera stands where each photo was taken, in order: { view, t }.
export const PHOTO_STOPS = photoKeys.map(({ view, key }) => ({ view, t: key.t }));

// Which photo's lens the camera is changing to or from at time t, and how far
// it has changed (0 to 1). Between two photos it's back to 0 at least once.
export function photoLensAt(t) {
  const { smoothstep } = THREE.MathUtils;
  const i = PHOTO_STOPS.findLastIndex((stop) => stop.t <= t);
  const [last, next] = [PHOTO_STOPS[i], PHOTO_STOPS[i + 1]];
  const half = last && next ? (next.t - last.t) / 2 : Infinity;
  const leaving = last ? 1 - smoothstep(t, last.t, last.t + Math.min(3, half)) : 0;
  if (leaving > 0 || !next) return { view: last?.view, amount: leaving };
  return { view: next.view, amount: smoothstep(t, next.t - Math.min(2.5, half), next.t) };
}

// Smooth curve through the keys that never overshoots and stands still where
// neighbouring keys are equal (monotone cubic interpolation).
function smooth(name) {
  const n = keys.length;
  const slope = (i) => (keys[i + 1][name] - keys[i][name]) / (keys[i + 1].t - keys[i].t);
  const m = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    const h = keys[i + 1].t - keys[i].t;
    const x = THREE.MathUtils.clamp((t - keys[i].t) / h, 0, 1);
    const [x2, x3] = [x * x, x * x * x];
    return (2 * x3 - 3 * x2 + 1) * keys[i][name] + (x3 - 2 * x2 + x) * h * m[i] +
      (3 * x2 - 2 * x3) * keys[i + 1][name] + (x3 - x2) * h * m[i + 1];
  };
}
const [sAt, yawAt, pitchAt, distanceAt] = ['s', 'yaw', 'pitch', 'distance'].map(smooth);

// Camera pose at time t (seconds): where it is, and the point it looks at.
export function cameraPoseAt(t) {
  const s = sAt(t);
  const leg = legs.findLast((l) => s >= l.start) ?? legs[0];
  const position = leg.curve.getPointAt(THREE.MathUtils.clamp((s - leg.start) / leg.length, 0, 1));
  const [yaw, pitch] = [yawAt(t), pitchAt(t)];
  const direction = new THREE.Vector3(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw));
  return { position, target: position.clone().addScaledVector(direction, distanceAt(t)) };
}
