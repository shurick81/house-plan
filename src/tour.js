import * as THREE from 'three';
import {
  HOUSE, doorCenterOnWall, entranceDoor, entranceWall, levels, outerDimensions, stairGeometry, zoneToHouse,
} from './house-data.js';
import { photoPose } from './photo-view.js';

// The camera tour: from outside, through the entrance, around the living room
// and kitchen, up the stairs, then the family room and both bedrooms.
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

// The spot the seller's kitchen photo was taken from (see photo-view.js).
const photo = photoPose();
const photoSpot = new THREE.Vector3(...photo.position);
const photoLook = new THREE.Vector3(...photo.target);

// Each walk: points with the speed (m/s) to reach them. Without `look`, the
// camera looks where it's going. `looks` are what to look at once there.
// The web page pauses on arrival at the walk marked `photo`.
const WALKS = [
  {
    points: [
      { p: new THREE.Vector3(32, 17, 24), look: house },
      { p: new THREE.Vector3(19, 6, 8), look: house, speed: 9 },
      { p: at(doorU - 0.8, doorV + 7, EYE + 0.3), look: door, speed: 7 },
      { p: ground(doorU, doorV + 3.5), look: door, speed: 3 },
      { p: ground(doorU, doorV), speed: 2 },
      { p: ground(3.5, 7.2), speed: 1.6 },
      { p: ground(3.65, 4.8), speed: 1.6 },
      { p: ground(4.4, 2.7), speed: 1.4 },
    ],
    looks: [at(3.6, 0, 1.4), at(1.6, 0, 1.3), at(0.4, 3.2, 1.0)],
  },
  {
    points: [
      { p: ground(3.1, 1.7), speed: 1.2 },
      { p: ground(1.9, 1.6), speed: 1.2 },
      { p: ground(1.17, 2.6), speed: 1.1 },
      { p: ground(1.15, 4.4), speed: 1.3 },
      { p: ground(1.15, 5.5), speed: 1.3 },
      { p: photoSpot, speed: 1.0 },
    ],
    looks: [photoLook, photoLook], // twice: hold still for a second
    photo: true,
  },
  {
    points: [
      { p: ground(1.15, 6.4), speed: 0.8 },
      { p: ground(1.6, 6.17), speed: 1.0 },
      { p: ground(2.6, 6.19), speed: 1.2 },
      { p: ground(3.5, 6.19), speed: 1.2 },
      ...climb,
      { p: upper(3.5, 7.15), speed: 1.0 },
      { p: upper(3.05, 7.8), speed: 1.0 },
      { p: upper(3.03, 8.7), speed: 1.0 },
    ],
    looks: [at(4.2, 10.77, UPSTAIRS + 1.4), at(1.8, 10.77, UPSTAIRS + 1.4), at(0, 9.0, UPSTAIRS + 1.3), at(3.1, 6, UPSTAIRS + 1.5)],
  },
  {
    points: [
      { p: upper(3.12, 7.4), speed: 1.2 },
      { p: upper(3.1, 6.0), speed: 1.3 },
      { p: upper(2.72, 5.0), speed: 1.2 },
      { p: upper(2.62, 4.29), speed: 1.1 },
      { p: upper(2.3, 3.2), speed: 1.1 },
    ],
    looks: [at(1.17, 0, UPSTAIRS + 1.4), at(0, 2.6, UPSTAIRS + 1.2), at(1.2, 4.23, UPSTAIRS + 1.3), at(2.62, 4.6, UPSTAIRS + 1.5)],
  },
  {
    points: [
      { p: upper(2.62, 4.29), speed: 1.0 },
      { p: upper(2.75, 4.85), speed: 0.9 },
      { p: upper(3.17, 5.15), speed: 0.9 },
      { p: upper(3.6, 4.85), speed: 0.9 },
      { p: upper(3.73, 4.29), speed: 0.9 },
      { p: upper(3.95, 3.3), speed: 1.1 },
    ],
    looks: [at(5.0, 0, UPSTAIRS + 1.3), at(4.3, 0, UPSTAIRS + 1.2)],
  },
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

let photoKey;
let from = [];
for (const { points, looks, photo: isPhoto } of WALKS) {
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
  if (isPhoto) photoKey = keys[keys.length - 1];
  walked += lengths[lengths.length - 1];
  const here = all[n].p;
  for (const look of looks.slice(1)) addKey(walked, look.clone().sub(here), LOOK_DISTANCE, 1);
  from = [{ p: here }];
}

// Stretch to whole seconds.
export const TOUR_DURATION = Math.ceil(keys[keys.length - 1].t);
const stretch = TOUR_DURATION / keys[keys.length - 1].t;
for (const k of keys) k.t *= stretch;

// When the camera stands where the photo was taken, and how far its lens has
// changed to the photo's (0 to 1) around that time.
export const PHOTO_TIME = photoKey.t;
export function photoLensAt(t) {
  const { smoothstep } = THREE.MathUtils;
  return t <= PHOTO_TIME ? smoothstep(t, PHOTO_TIME - 2.5, PHOTO_TIME) : 1 - smoothstep(t, PHOTO_TIME, PHOTO_TIME + 3);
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
