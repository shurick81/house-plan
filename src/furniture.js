import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { finishMaterial } from './finish-material.js';

// Builds the furniture in furniture-data.js. Each piece is one group that can be
// moved and turned as a whole: 1 unit = 1 m, its origin is the back-left corner on
// the floor, +X runs to its right, +Z toward its front and +Y up.
//
// The builders below work in the data's centimetres, in that same frame: an
// [x, y, z] of the data is the point (x, z, y) here.

const CM = 0.01;
const CREASE = THREE.MathUtils.degToRad(40);

// A closed outline through `points` with its corners rounded by `radius`, or by a
// point's own radius if it has a third number.
function roundedShape(points, radius) {
  const shape = new THREE.Shape();
  points.forEach(([x, y, r = radius], i) => {
    const corner = new THREE.Vector2(x, y);
    const toward = ([px, py]) => {
      const d = new THREE.Vector2(px, py).sub(corner);
      return d.setLength(Math.min(r, d.length() / 2)).add(corner);
    };
    const a = toward(points.at(i - 1));
    const b = toward(points[(i + 1) % points.length]);
    if (i) shape.lineTo(a.x, a.y);
    else shape.moveTo(a.x, a.y);
    shape.quadraticCurveTo(x, y, b.x, b.y);
  });
  shape.closePath();
  return shape;
}

// `points` extruded from 0 to `depth`, with every edge rounded by `edge`. The
// result is exactly as large as the outline and the depth.
function roundedPrism(points, depth, edge, corner) {
  return new THREE.ExtrudeGeometry(roundedShape(points, Math.max(corner, edge * 1.5)), {
    depth: depth - 2 * edge, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 5, curveSegments: 8,
  }).translate(0, 0, edge);
}

// A prism standing upright, from a floor outline of [x, y].
const upright = (outline, [z0, z1], edge, corner = edge * 1.5) =>
  roundedPrism(outline.map(([x, y]) => [x, -y]), z1 - z0, edge, corner).rotateX(-Math.PI / 2).translate(0, z0, 0);
// A prism running from back to front, from a cross-section of [x, z].
const frontward = (section, [y0, y1], edge) => roundedPrism(section, y1 - y0, edge, edge * 1.5).translate(0, 0, y0);
// A prism running from left to right, from a cross-section of [y, z].
const sideways = (section, [x0, x1], edge, corner = edge * 1.5) =>
  roundedPrism(section, x1 - x0, edge, corner).rotateY(-Math.PI / 2).translate(x1, 0, 0);

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// Slides every point sideways by what `by` returns for its height.
function shear(geometry, by) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [dx, dz] = by(p.getY(i));
    p.setX(i, p.getX(i) + dx);
    p.setZ(i, p.getZ(i) + dz);
  }
  return geometry;
}

// A loose cushion, upright and facing +Z, centred on the origin: fullest in the
// middle, with piping around it and a slightly wavy top. `seed` varies the waves.
function looseCushion(width, height, thickness, seed) {
  const N = 28;
  const CORNER = 7;
  const SOFT = 15; // how far from the piping it reaches its full thickness
  const [hw, hh] = [width / 2, height / 2];
  // From a square grid (-1 to 1) onto the rounded outline.
  const place = (u, v) => {
    const [x, y] = [u * hw, v * hh];
    const [cx, cy] = [THREE.MathUtils.clamp(x, CORNER - hw, hw - CORNER), THREE.MathUtils.clamp(y, CORNER - hh, hh - CORNER)];
    const [dx, dy] = [x - cx, y - cy];
    const squeeze = dx && dy ? Math.max(Math.abs(dx), Math.abs(dy)) / Math.hypot(dx, dy) : 1;
    const wave = Math.max(0, v) ** 3 * 0.3 * (Math.sin(u * 9 + seed * 2.1) + 0.6 * Math.sin(u * 17 + seed * 5));
    return [cx + dx * squeeze, cy + dy * squeeze + wave];
  };
  const fullness = (d) => Math.sqrt(1 - (1 - Math.min(1, d / SOFT)) ** 2);
  const positions = [];
  const index = [];
  for (const side of [1, -1]) {
    const first = positions.length / 3;
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        // Closer together near the edges, where it curves most.
        const [u, v] = [i, j].map((k) => Math.sin(((k / N) * 2 - 1) * (Math.PI / 2)));
        const full = fullness((1 - Math.abs(u)) * hw) * fullness((1 - Math.abs(v)) * hh);
        const crown = 0.82 + 0.18 * (1 - u * u) * (1 - v * v);
        positions.push(...place(u, v), (side * full * crown * thickness) / 2);
        if (i === N || j === N) continue;
        const a = first + j * (N + 1) + i;
        const [b, c, d] = [a + 1, a + N + 2, a + N + 1];
        index.push(...(side > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]));
      }
    }
  }
  let body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  body.setIndex(index);
  body = mergeVertices(body, 1e-3); // front and back meet at the piping
  body.computeVertexNormals();

  const edge = [];
  const steps = Array.from({ length: 40 }, (_, i) => (i / 40) * 2 - 1);
  for (const t of steps) edge.push(place(t, -1));
  for (const t of steps) edge.push(place(1, t));
  for (const t of steps) edge.push(place(-t, 1));
  for (const t of steps) edge.push(place(-1, -t));
  const path = new THREE.CatmullRomCurve3(edge.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  return [body, new THREE.TubeGeometry(path, 200, 0.45, 6, true)];
}

// UVs in meters, looking straight at whichever side each triangle faces most.
function projectUVs(geometry) {
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 3) {
    const n = [0, 1, 2].map((axis) => Math.abs([0, 1, 2].reduce((sum, k) => sum + normal.getComponent(i + k, axis), 0)));
    const facing = n.indexOf(Math.max(...n));
    const [a, b] = [[2, 1], [0, 2], [0, 1]][facing];
    for (let k = i; k < i + 3; k++) {
      uv[2 * k] = position.getComponent(k, a) * CM;
      uv[2 * k + 1] = position.getComponent(k, b) * CM;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Collects a piece's parts as meshes, from centimetres to meters.
function assembler(group, materials) {
  return (name, material, geometry, { smooth = false, place } = {}) => {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (!smooth) g = toCreasedNormals(g, CREASE);
    projectUVs(g); // before it's placed, so the weave follows the part
    if (place) g.applyMatrix4(place);
    const mesh = new THREE.Mesh(g.scale(CM, CM, CM), materials[material]);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
}

// Mio's County: a sofa with a chaise on the left and a longer divan on the right.
function countySofa(f, add) {
  const [W, D, H] = f.size;
  const { chaise, middle, divan, legHeight: LEG, seatHeight: SEAT, armHeight: ARM } = f;
  const right = W - divan.width; // where the divan starts
  const FRAME = 30; // top of the frame under the seats
  const GAP = 0.3; // between cushions
  const LEAN = 4; // how far the arm and the backs lean out on their way up
  const lean = (z) => (LEAN * (ARM - z)) / (ARM - LEG);

  // The frame, set in a little from the cushions on it.
  const frame = (name, r) => add(name, 'fabric', upright(rect(...r), [LEG, FRAME], 1, 2.5));
  frame('chaise-frame', [1, middle.depth - 2, chaise.width - 0.7, chaise.depth - 1.2]);
  frame('middle-frame', [8, 6, right + 4, middle.depth - 2]);
  frame('divan-frame', [right + 0.7, 6, W - 1.2, D - 1.2]);

  // The backs and the arm are thinner at the top. The arm covers the left end.
  add('back', 'fabric', sideways([[LEAN + 0.5, LEG], [17, LEG], [11, ARM - 0.5], [0.5, ARM - 0.5]], [9, W - 3], 1.2));
  add('side-back', 'fabric', frontward([[W - 17, LEG], [W - LEAN, LEG], [W, ARM], [W - 11, ARM]], [0, divan.backTo], 1.2));
  const ARM_WIDTH = 11;
  const armSide = [[LEAN, LEG], [middle.depth - 1.5, LEG], [middle.depth, ARM], [0, ARM]];
  const flare = (z) => [lean(z), 0];
  add('arm', 'fabric', shear(sideways(armSide, [0, ARM_WIDTH], 1.2, 6), flare));
  // Piping along both edges of the arm, sunk halfway into the rounding.
  const inset = [[LEAN + 0.5, LEG + 0.5], [middle.depth - 2, LEG + 0.5], [middle.depth - 0.5, ARM - 0.5], [0.5, ARM - 0.5]];
  for (const x of [0.5, ARM_WIDTH - 0.5]) {
    const line = roundedShape(inset, 6).getSpacedPoints(160).slice(0, -1).map((p) => new THREE.Vector3(x, p.y, p.x));
    const piping = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line, true), 240, 0.4, 6, true);
    add('arm-piping', 'fabric', shear(piping, flare));
  }

  // The seat cushions. Those at the ends reach back beside the arm and the back.
  const seat = (name, outline) => add(name, 'fabric', upright(outline, [FRAME + GAP, SEAT], 3, 5));
  const BACK = 12; // where the cushions start, behind the loose ones
  seat('chaise-seat', [
    [ARM_WIDTH + 1, BACK], [chaise.width - GAP / 2, BACK], [chaise.width - GAP / 2, chaise.depth],
    [0, chaise.depth], [0, middle.depth + GAP], [ARM_WIDTH + 1, middle.depth + GAP],
  ]);
  for (const i of [0, 1]) {
    const x = chaise.width + (i * middle.width) / 2;
    seat('middle-seat', rect(x + GAP / 2, BACK, x + middle.width / 2 - GAP / 2, middle.depth));
  }
  const inner = W - 14;
  seat('divan-seat', [
    [right + GAP / 2, BACK], [inner, BACK], [inner, divan.backTo + GAP], [W, divan.backTo + GAP], [W, D], [right + GAP / 2, D],
  ]);
  // Loose back cushions, leaning on the back: each is turned to face the seat,
  // then put with its top at the sofa's full height and its front at the seat's depth.
  const TILT = THREE.MathUtils.degToRad(14);
  const front = middle.depth - middle.seatDepth;
  const cushion = (name, width, middleAt, sideOn, seed) => {
    const parts = looseCushion(width, 41.5, 20, seed);
    const turn = new THREE.Matrix4().makeRotationX(-TILT);
    if (sideOn) turn.premultiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2));
    const box = new THREE.Box3();
    for (const g of parts) {
      const points = g.attributes.position;
      for (let i = 0; i < points.count; i++) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(points, i).applyMatrix4(turn));
    }
    const up = H - box.max.y;
    const place = new THREE.Matrix4().makeTranslation(
      sideOn ? W - front - box.min.x : middleAt, up, sideOn ? middleAt : front - box.max.z
    ).multiply(turn);
    parts.forEach((g, i) => {
      const geometry = g.toNonIndexed();
      add(i ? `${name}-piping` : name, 'fabric', geometry, { smooth: true, place });
    });
  };
  const half = middle.width / 2;
  const fromArm = ARM_WIDTH + 1;
  cushion('back-cushion', chaise.width - fromArm, (fromArm + chaise.width) / 2, false, 1);
  cushion('back-cushion', half, chaise.width + half / 2, false, 2);
  cushion('back-cushion', half, chaise.width + half * 1.5, false, 3);
  const corner = W - 20;
  cushion('back-cushion', corner - right, (corner + right) / 2, false, 4);
  const sideStart = front - 9; // tucked in front of the corner's cushion
  const sideWidth = (divan.backTo - sideStart) / 2;
  cushion('side-cushion', sideWidth, sideStart + sideWidth / 2, true, 5);
  cushion('side-cushion', sideWidth, sideStart + sideWidth * 1.5, true, 6);

  // Tapered legs, angled out toward the corner they stand at. [x, y] is the top.
  const leg = (x, y, outX, outY) => add('leg', 'legs', shear(
    new THREE.CylinderGeometry(2.6, 1.5, LEG + 0.5, 24).translate(x, (LEG + 0.5) / 2, y),
    (z) => [outX, outY].map((out) => out * 3.5 * (1 - z / LEG))
  ));
  leg(10, 11, -1, -1);
  leg(10, middle.depth - 9, -1, 1);
  leg(9, chaise.depth - 9, -1, 1);
  leg(chaise.width - 9, chaise.depth - 9, 1, 1);
  for (const [x, outX] of [[right + 9, -1], [W - 10, 1]]) {
    leg(x, 11, outX, -1);
    leg(x, D - 9, outX, 1);
  }
  // Black support legs, half a centimetre off the floor (as Mio's instructions say).
  for (const [x, y] of [
    [chaise.width, middle.depth / 2], [chaise.width + half, middle.depth / 2],
    [chaise.width * 0.28, middle.depth + 6], [chaise.width * 0.72, middle.depth + 6],
  ]) {
    add('support', 'supports', new THREE.CylinderGeometry(1.5, 1.5, LEG - 0.5, 16).translate(x, LEG / 2 + 0.25, y));
    add('support', 'supports', new THREE.CylinderGeometry(2.2, 2.2, 1.2, 16).translate(x, 1.1, y));
  }
}

// IKEA's SLÄKT: a bed with its headboard on the left, and under it two open shelves
// and two stacks of two drawers, all opening to the front.
function slaktBed(f, add) {
  const [W, D, H] = f.size;
  const { footHeight, shelf, plinth, rail: [RAIL, RAIL_TOP], drawerHeight, mattress } = f;
  const END = 2; // thickness of the headboard and footboard
  const BOARD = 1.6; // and of the other boards
  const EDGE = 0.25;
  const FRONT = D - 0.3; // the front is just inside the ends' edges
  const box = (name, material, [x0, x1], [y0, y1], z, edge = EDGE) => add(name, material, upright(rect(x0, y0, x1, y1), z, edge));

  // The ends, rounded at the top, each on two low feet.
  const end = (name, x, height) => add(name, 'white', sideways([
    [0, 0], [6, 0], [7.5, 1.5], [D - 7.5, 1.5], [D - 6, 0], [D, 0], [D, height, 9], [0, height, 9],
  ], [x, x + END], EDGE, 0.5));
  end('headboard', 0, H);
  end('footboard', W - END, footHeight);
  for (const x of [0, W]) {
    for (const y of [2.5, D - 2.5]) {
      for (const z of [RAIL + 3, RAIL_TOP - 3]) {
        add('bolt', 'bolts', new THREE.CylinderGeometry(0.7, 0.7, 0.3, 20).rotateZ(Math.PI / 2).translate(x, z, y));
      }
    }
  }

  const across = [END, W - END];
  box('back', 'white', across, [0.3, 0.3 + BOARD], [plinth, RAIL_TOP]);
  box('rail', 'white', across, [FRONT - BOARD, FRONT], [RAIL, RAIL_TOP]);
  box('plinth', 'white', across, [FRONT - BOARD, FRONT], [0.5, plinth]);

  // The shelves, at the headboard.
  const shelfEnd = END + shelf.width;
  const shelfSpan = [END, shelfEnd];
  const shelfBack = FRONT - shelf.depth;
  box('shelf-back', 'white', shelfSpan, [shelfBack - BOARD, shelfBack], [plinth - BOARD, RAIL + BOARD]);
  box('shelf-floor', 'white', shelfSpan, [shelfBack, FRONT - BOARD], [plinth - BOARD, plinth]);
  box('shelf', 'white', shelfSpan, [shelfBack, FRONT - 0.5], [shelf.height - BOARD, shelf.height]);
  box('shelf-top', 'white', shelfSpan, [shelfBack, FRONT - BOARD], [RAIL, RAIL + BOARD]);

  // The drawers fill the rest. Above each front is a dark gap to pull it out by.
  const stack = (W - END - shelfEnd - 2 * BOARD) / 2;
  const GAP = 0.3;
  for (const i of [0, 1]) {
    const x = shelfEnd + i * (stack + BOARD);
    const inner = [x + BOARD, x + BOARD + stack];
    box('partition', 'white', [x, x + BOARD], [0.3 + BOARD, FRONT - 0.2], [plinth, RAIL]);
    box('drawers', 'inside', inner, [20, FRONT - 6], [plinth, RAIL + 1]);
    for (const j of [0, 1]) {
      const z0 = plinth + GAP + (j * (RAIL - plinth)) / 2;
      const corners = rect(inner[0] + GAP, z0, inner[1] - GAP, z0 + drawerHeight).map((p) => [...p, 2]);
      add('drawer-front', 'white', frontward(corners, [FRONT - BOARD, FRONT], 0.35));
    }
  }

  const [length, width] = mattress.size;
  const [x, y] = [(W - length) / 2, (D - width) / 2];
  add('mattress', 'mattress', upright(rect(x, y, x + length, y + width), [RAIL + 3, mattress.top], 3, 6));
}

const BUILDERS = { 'county-sofa': countySofa, 'slakt-bed': slaktBed };

export function createFurniture(f) {
  const group = new THREE.Group();
  group.name = f.id;
  const materials = Object.fromEntries(Object.entries(f.materials).map(([key, { finish, ...plain }]) =>
    [key, finish ? finishMaterial(finish) : new THREE.MeshStandardMaterial(plain)]));
  BUILDERS[f.build](f, assembler(group, materials));
  return group;
}
