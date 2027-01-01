import { levels, zoneToHouse } from './house-data.js';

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

// Where the seller's photos were taken from, worked out by matching points in
// them (worktop corners, ceiling corners) to the model. Same u/v frame as the
// floor plans. To add one: an entry here, a walk to it in tour.js, the photo in
// public/views, then its render with blender/photo-match.py.
//   floor, room: 'ground' or 'upper', and a word for the file name
//   title: for the picture's description, as in "Photo of the kitchen"
//   u, v, height: in meters; height is above that floor
//   turn: degrees to the right of straight toward the garden
//   pitch: degrees up (negative = down); 0 if left out
//   fov: vertical, in degrees; aspect: width / height
//   near: what's nearer than this (m) isn't drawn
//   hide: Blender objects, by the start of their name, left out of the render
//   exposure: the render's, in stops; 4.7 if left out (indoors)
const VIEWS = {
  // Agrees to about 6 pixels in a 3000 pixel wide photo.
  kitchen: {
    floor: 'ground',
    room: 'kitchen',
    title: 'the kitchen',
    u: 0.99,
    v: 6.87,
    height: 1.135,
    turn: 25.6,
    fov: 59.6, // about a 21 mm lens
    aspect: 1.5,
    // The model's laundry wall and wardrobe (both approximate) would cover the
    // photo's right edge from here.
    near: 0.6,
    hide: ['fixture-Wardrobe'],
  },
  // Island, garden wall and ceiling corners: median 3 pixels, 12 at most, in a
  // 3000 pixel wide photo. (The island's fronts end 16 cm above the floor here
  // too, over a toe-kick; the model's back panel goes down to the floor.)
  living: {
    floor: 'ground',
    room: 'living',
    title: 'the living room and kitchen',
    u: 3.38,
    v: 7.445,
    height: 1.089,
    turn: 0.04,
    pitch: 0.03,
    fov: 60.55, // about a 21 mm lens
    aspect: 1.5,
    exposure: 5.2,
  },
  // Island, garden wall, ceiling edges and worktop along the left wall: median
  // 5 pixels, 15 at most, in a 3000 pixel wide photo.
  island: {
    floor: 'ground',
    room: 'kitchen',
    title: 'the kitchen from the hall',
    u: 3.713,
    v: 6.899,
    height: 1.097,
    turn: -41.4,
    fov: 55.3, // about a 23 mm lens
    aspect: 1.5,
    // The model's wardrobe (approximate) would cover the photo's left edge.
    hide: ['fixture-Wardrobe'],
    exposure: 5.2,
  },
  // Ceiling and floor edges of the right wall, plus ceiling joints and pictures
  // on it located from the 'living' photo: median 5 pixels, 9 at most, in a 3000
  // pixel wide photo.
  sofa: {
    floor: 'ground',
    room: 'living',
    title: 'the living room',
    u: 2.944,
    v: 5.93,
    height: 1.074,
    turn: 37.5,
    fov: 52.0, // about a 25 mm lens
    aspect: 1.5,
    exposure: 5.2,
  },
};
export const PHOTO_VIEWS = Object.fromEntries(
  Object.entries(VIEWS).map(([key, view]) => [key, { near: 0.05, pitch: 0, ...view, key, name: viewName(view) }])
);

// A view's camera and a point `distance` meters ahead of it, as [x, y, z] in house coordinates.
export function photoPose({ floor, u, v, height, turn, pitch }, distance = 2) {
  const [a, b] = [turn, pitch].map((d) => (d * Math.PI) / 180);
  const y = (floor === 'upper' ? levels()[1].floor : 0) + height;
  const point = (d) => {
    const [x, z] = zoneToHouse(u + Math.sin(a) * Math.cos(b) * d, v - Math.cos(a) * Math.cos(b) * d);
    return [x, y + Math.sin(b) * d, z];
  };
  return { position: point(0), target: point(distance) };
}

// The vertical view angle at which the whole photo fits a viewport.
export function photoFov({ fov, aspect: own }, aspect) {
  const half = Math.tan((fov * Math.PI) / 360) * Math.max(1, own / aspect);
  return (Math.atan(half) * 360) / Math.PI;
}
