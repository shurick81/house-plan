import { zoneToHouse } from './house-data.js';

// Names a view's images after its camera, as in ground-kitchen_u099_v687_h114_t026:
//   floor and room, then in cm: u from the left wall, v from the garden wall,
//   h above that floor; t is the direction in degrees (0-359), clockwise from
//   straight toward the garden (90 = right on the plan, 180 = the entrance).
// The files are public/views/<name>-photo.jpg and <name>-render.jpg, so they
// need renaming if the camera's numbers change.
export function viewName({ floor, room, u, v, height, turn }) {
  const digits = (n) => String(Math.round(n)).padStart(3, '0');
  const t = ((Math.round(turn) % 360) + 360) % 360;
  return `${floor}-${room}_u${digits(u * 100)}_v${digits(v * 100)}_h${digits(height * 100)}_t${digits(t)}`;
}

// Where the seller's kitchen photo was taken from, worked out by matching
// points in it (worktop corners, ceiling corners) to the model: they agree to
// about 6 pixels in a 3000 pixel wide photo. Same u/v frame as the floor plans.
const KITCHEN = {
  floor: 'ground',
  room: 'kitchen',
  u: 0.99,
  v: 6.87,
  height: 1.135,
  turn: 25.6, // degrees to the right of straight toward the garden; level
  fov: 59.6, // vertical, in degrees (about a 21 mm lens)
  aspect: 1.5,
  // The model's laundry wall and wardrobe (both approximate) would cover the
  // photo's right edge from here, so what's nearer than this isn't drawn.
  near: 0.6,
};
export const PHOTO_VIEW = { ...KITCHEN, name: viewName(KITCHEN) };

// The camera and a point `distance` meters ahead of it, as [x, y, z] in house coordinates.
export function photoPose(distance = 2) {
  const { u, v, height, turn } = PHOTO_VIEW;
  const a = (turn * Math.PI) / 180;
  const point = (pu, pv) => {
    const [x, z] = zoneToHouse(pu, pv);
    return [x, height, z];
  };
  return { position: point(u, v), target: point(u + Math.sin(a) * distance, v - Math.cos(a) * distance) };
}

// The vertical view angle at which the whole photo fits a viewport.
export function photoFov(aspect) {
  const { fov, aspect: own } = PHOTO_VIEW;
  const half = Math.tan((fov * Math.PI) / 360) * Math.max(1, own / aspect);
  return (Math.atan(half) * 360) / Math.PI;
}
