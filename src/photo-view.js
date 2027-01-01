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
//   video: there's also a silent clip of the room, <name>-video.mp4
//   off: Blender lights, by the start of their name, switched off in the render
//   lamps: keep the assumed ceiling lamps on in the render, with daylight's colour
//   exposure: the render's, in stops; 4.7 if left out (indoors)
const VIEWS = {
  // The basin wall's corners and the top of its dark tiles. Less exact than the
  // others: the room's size in the model is approximate.
  wc: {
    floor: 'ground',
    room: 'wc',
    title: 'the toilet room',
    u: 3.153,
    v: 9.176,
    height: 0.9,
    turn: 271.7,
    pitch: 0.5,
    fov: 67.4, // an 18 mm lens, from the photo's metadata
    aspect: 1.5,
    lamps: true, // its small window under the entrance's roof lets in too little
    off: ['Toilet lamp'], // the photo was taken by daylight
    video: true,
    exposure: 6.4,
  },
  // The front door, the ceiling's edges along both walls and the entrance beam. The
  // lens is from the photo's metadata, and the photo is straight and level.
  hall: {
    floor: 'ground',
    room: 'hall',
    title: 'the hall',
    u: 3.333,
    v: 5.985,
    height: 0.934,
    turn: 180.19,
    pitch: 0.17,
    fov: 67.4, // an 18 mm lens
    aspect: 1.5,
    exposure: 5.8,
  },
  // The window wall's edges, the floor tiles' joints and the tall cabinets: 3 pixels at
  // most in a 3000 pixel wide photo, given the room's width and a 2.4 m ceiling.
  laundry: {
    floor: 'ground',
    room: 'laundry',
    title: 'the laundry room',
    u: 0.93,
    v: 7.218,
    height: 1.082,
    turn: 181.16,
    pitch: -0.3,
    fov: 57.25, // a 22 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.6,
  },
  // Not a photo but a still from the owners' video of the floors, turned upright.
  // The island, the tall cabinets and the wardrobe's wall: 11 pixels on average in
  // the 1920 pixel high frame, so it's good to a few cm.
  floors: {
    floor: 'ground',
    room: 'hall',
    title: 'where the hall, kitchen and laundry floors meet',
    u: 2.88,
    v: 6.459,
    height: 1.289,
    turn: -65.4,
    pitch: -42.1,
    fov: 77.34,
    aspect: 0.6,
    video: true,
    exposure: 5.6,
  },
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
    // The short wall beside the model's wardrobe (approximate) would cover the
    // photo's left edge.
    near: 1.28,
    hide: ['fixture-Wardrobe'],
    exposure: 5.2,
  },
  // Not a photo but a still from the owners' video of the island, turned upright. The
  // island, the wall cabinets and the hood: median 4 pixels in the 1920 pixel high frame.
  bar: {
    floor: 'ground',
    room: 'kitchen',
    title: 'the kitchen island from the living room side',
    u: 3.155,
    v: 5.979,
    height: 1.482,
    turn: -30.23,
    pitch: -16.46,
    fov: 87.01, // the phone's wide lens
    aspect: 0.6,
    video: true,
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
  // The kitchen cabinets along the left wall, its ceiling edge and the garden wall's,
  // the ceiling's joints: median 1 pixel, 14 at most, in a 3000 pixel wide photo.
  dining: {
    floor: 'ground',
    room: 'dining',
    title: 'the dining area',
    u: 4.812,
    v: 1.359,
    height: 1.075,
    turn: -90.05,
    fov: 53.13, // a 24 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The entrance beam, the hall's ceiling corners, the hall floor's edge, the island
  // and the ceiling's edge along the right wall: median 2 pixels, 20 at most (the
  // island's garden end), in a 3000 pixel wide photo.
  across: {
    floor: 'ground',
    room: 'living',
    title: 'the living room, the kitchen island and the hall from the garden wall',
    u: 3.618,
    v: 0.777,
    height: 1.148,
    turn: 180.59,
    pitch: -0.21,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The island and the floor cabinets' worktop, the tall cabinets, the wall cabinets,
  // the ceiling box and the navy wall: median 7 pixels, 22 at most (the island's near
  // edge), in a 3000 pixel wide photo.
  aisle: {
    floor: 'ground',
    room: 'kitchen',
    title: 'the kitchen toward the laundry',
    u: 1.071,
    v: 2.147,
    height: 1.145,
    turn: 181.05,
    pitch: 0.21,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The ceiling's edge along the right wall, the stairwell's corners, the lower
  // handrail, the hall floor's edge, the entrance beam and the front door: median 4
  // pixels, 9 at most, in a 3000 pixel wide photo. Except the front door's top, which
  // is about 25 pixels (10 cm) lower in the photo than in the model.
  stairs: {
    floor: 'ground',
    room: 'living',
    title: 'the living room toward the stairs and the hall',
    u: 2.8,
    v: 0.78,
    height: 1.08,
    turn: 146,
    fov: 53.13, // a 24 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The family room, from four photos: the ceiling's edges, the room's corners and, where
  // it's in sight, the floor's edge, given the room's size and a 2.4 m ceiling. Median 1
  // pixel, 9 at most, in a 3000 pixel wide photo.
  family: {
    floor: 'upper',
    room: 'allrum',
    title: 'the family room',
    u: 4.594,
    v: 8.406,
    height: 1.04,
    turn: -120.36,
    pitch: -0.73,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // Median 1 pixel, 7 at most.
  familySofa: {
    floor: 'upper',
    room: 'allrum',
    title: 'the family room from the window',
    u: 4.509,
    v: 9.436,
    height: 1.032,
    turn: -88.7,
    pitch: -1.31,
    fov: 57.25, // a 22 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // Median 1 pixel, 9 at most.
  familyCabinet: {
    floor: 'upper',
    room: 'allrum',
    title: 'the other half of the family room',
    u: 2.386,
    v: 8.238,
    height: 0.981,
    turn: 114.72,
    pitch: -1.06,
    fov: 55.11, // a 23 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // Median under 1 pixel, 3 at most.
  familyLanding: {
    floor: 'upper',
    room: 'allrum',
    title: 'the family room toward the landing and the stairs',
    u: 1.917,
    v: 9.312,
    height: 0.965,
    turn: 60.31,
    pitch: -0.95,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The far wall's corners and edges, the ceiling's edges along both side walls, and the
  // bedrooms' ceiling and floor at the window wall, given a 2.4 m ceiling. The right wall
  // and the bedrooms agree with the render by eye within a few cm; the landing's left
  // wall is about 9 cm further right in the photo than in the model.
  landing: {
    floor: 'upper',
    room: 'landing',
    title: 'the landing toward the bedrooms',
    u: 3.31,
    v: 8.3,
    height: 0.94,
    turn: -0.38,
    fov: 57.25, // a 22 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The ceiling's corners, edges and joints and the window wall's baseboard: median 3
  // pixels, 7 at most, in a 3000 pixel wide photo, given the room's width and a 2.4 m
  // ceiling. The camera stood in the doorway.
  bedroom1: {
    floor: 'upper',
    room: 'sovrum1',
    title: 'bedroom 1',
    u: 2.715,
    v: 4.243,
    height: 1.051,
    turn: -34.94,
    pitch: 0.51,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // Bedroom 1 from the garden wall, toward the landing. The ceiling's corners and its
  // edges along both side walls, the corner at the left wall and the baseboard: 1 pixel
  // at most, in a 3000 pixel wide photo, given the room's size and a 2.4 m ceiling.
  bedroom1Back: {
    floor: 'upper',
    room: 'sovrum1',
    title: 'bedroom 1 toward the landing',
    u: 1.649,
    v: 0.53,
    height: 0.946,
    turn: 179.65,
    pitch: -0.11,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The ceiling's corners, edges and joints, the floor's corner and the top of the
  // balcony door and window: median 3 pixels, 13 at most, in a 3000 pixel wide photo,
  // given the room's width. That puts the ceiling at about 2.4 m.
  bedroom: {
    floor: 'upper',
    room: 'sovrum2',
    title: 'bedroom 2 with the balcony door',
    u: 3.556,
    v: 4.153,
    height: 1.0,
    turn: 34.33,
    pitch: 0.76,
    fov: 61.93, // a 20 mm lens, from the photo's metadata
    aspect: 1.5,
    exposure: 5.2,
  },
  // The wall and floor tiles' joints and the room's corners: median 2 pixels, 8 at most,
  // in a 3000 pixel wide photo. The photo was cropped off centre, so public/views has it
  // cropped again, around the lens axis; the lens is the metadata's 20 mm.
  bath: {
    floor: 'upper',
    room: 'bath',
    title: 'the bathroom',
    u: 2.451,
    v: 6.457,
    height: 0.978,
    turn: 273.03,
    fov: 60.04,
    aspect: 1.5,
    lamps: true, // it has no window
    exposure: 5.6,
  },
  // Bedroom 2 from the garden wall, toward the landing. The photo was cropped off
  // centre, so its metadata's 20 mm doesn't apply: public/views has it cropped again,
  // around the lens axis. From the back wall's corners, the ceiling's edges and a joint,
  // the right wall's baseboard, and two pictures located from the 'bedroom' photo.
  bedroomBack: {
    floor: 'upper',
    room: 'sovrum2',
    title: 'bedroom 2 toward the landing',
    u: 4.046,
    v: 0.384,
    height: 1.028,
    turn: 180,
    fov: 52.45,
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
