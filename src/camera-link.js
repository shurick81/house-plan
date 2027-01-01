import { HOUSE, houseToZone, zoneToHouse } from './house-data.js';

// A link to exactly what the 3D page shows: camera, lens, the sun's date
// and time, and the lamps. The page opens such links, and blender/view.js renders them.
//   u, v: meters from the left wall and from the garden wall, as on the plans
//   h: meters above the ground floor (also upstairs)
//   turn: degrees clockwise from straight toward the garden; pitch: degrees up
//   fov: vertical, in degrees; aspect: the 3D view's width / height
//   near: what's nearer than this (m) isn't drawn
//   orbit: meters ahead to the point the camera turns around when dragged
//   day: of the year; time: minutes after midnight in Sweden
//   t: seconds into the tour
//   wire: 1 in the wireframe view, otherwise left out
//   off: the lamps that are switched off, as in kitchen,bathroom; left out if none
//     (blender/view.js ignores wire and off)
const DECIMALS = {
  u: 3, v: 3, h: 3, turn: 2, pitch: 2, fov: 2, aspect: 4, near: 3, orbit: 2, day: 0, time: 0, t: 2,
};
const DEG = Math.PI / 180;

// From a camera's position and unit viewing direction ({ x, y, z }), plus the
// rest of the numbers above.
export function cameraHash(position, direction, rest) {
  const [u, v] = houseToZone(position.x, position.z);
  const [u1, v1] = houseToZone(position.x + direction.x, position.z + direction.z);
  const turn = (Math.atan2(u1 - u, v - v1) / DEG + 360) % 360;
  const pitch = Math.asin(Math.max(-1, Math.min(1, direction.y))) / DEG;
  const view = { u, v, h: position.y, turn, pitch, ...rest };
  return '#' + Object.entries(DECIMALS).map(([key, n]) => `${key}=${Number(view[key].toFixed(n))}`).join('&') +
    (rest.wire ? '&wire=1' : '') + (rest.off?.length ? `&off=${rest.off.join()}` : '');
}

// The numbers in a link (or just its # part), or null if it isn't a camera link.
export function parseCameraLink(link) {
  const params = new URLSearchParams(link.slice(link.indexOf('#') + 1));
  const view = {};
  for (const key of Object.keys(DECIMALS)) {
    const text = params.get(key);
    view[key] = Number(text);
    if (!text || !Number.isFinite(view[key])) return null;
  }
  const { fov, aspect, near, orbit, day, time } = view;
  if (!(fov > 0 && fov < 180 && aspect > 0 && near > 0 && orbit > 0)) return null;
  if (!(day >= 1 && day <= 365 && time >= 0 && time <= 1440)) return null;
  view.wire = params.get('wire') === '1';
  view.off = params.get('off')?.split(',') ?? [];
  view.pitch = Math.max(-89.9, Math.min(89.9, view.pitch)); // straight up or down has no "up" side
  return view;
}

// The camera and the point it turns around, as [x, y, z] in house coordinates.
export function linkPose({ u, v, h, turn, pitch, orbit }) {
  const [a, b] = [turn * DEG, pitch * DEG];
  const flat = Math.cos(b) * orbit;
  const [x, z] = zoneToHouse(u, v);
  const [x1, z1] = zoneToHouse(u + Math.sin(a) * flat, v - Math.cos(a) * flat);
  return { position: [x, h, z], target: [x1, h + Math.sin(b) * orbit, z1] };
}

export const isInside = ({ u, v, h }, ceiling) =>
  u > 0 && u < HOUSE.inner.width && v > 0 && v < HOUSE.inner.length && h > 0 && h < ceiling;
