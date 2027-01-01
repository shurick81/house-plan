import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { HOUSE, innerWalls, levels, measuredSizes, outerDimensions, roofDimensions, slabOutline, stairGeometry, zoneArea, zoneToHouse } from './house-data.js';
import { FIXTURE_MATERIALS, fixtureParts, outdoorParts } from './fixtures.js';

// The 3D model, built from the shared data in house-data.js.
// 1 scene unit = 1 m. Length runs along X, width along Z, height along Y.
export { HOUSE, outerDimensions, roofDimensions, topStoreyHeight } from './house-data.js';

export const PALETTES = {
  ours: { wall: 0xd9c7a7, slab: 0xb5a58c, roof: 0x8c6e54, edge: 0x5a4a32 },
  neighbour: { wall: 0xc9c6c0, slab: 0xb0ada8, roof: 0x77736d, edge: 0x6b6862 },
};

function materials(palette) {
  return {
    wall: new THREE.MeshStandardMaterial({ color: palette.wall, roughness: 0.8 }),
    inner: new THREE.MeshStandardMaterial({ color: palette.inner ?? 0xebe5da, roughness: 0.9 }),
    slab: new THREE.MeshStandardMaterial({ color: palette.slab, roughness: 0.9 }),
    roof: new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.9 }),
    edge: new THREE.LineBasicMaterial({ color: palette.edge }),
  };
}

function withEdges(mesh, edgeMaterial) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 1), edgeMaterial));
  return mesh;
}

// A flat wall in local coordinates: runs along +X from 0 to `length`, up +Y to
// `height`, and is `thickness` deep along +Z (outer face at z = thickness).
// Openings touching the floor (doors) are cut into the outline; the rest
// (windows) are holes.
function createWall({ length, height, thickness, openings }, mat) {
  const toSpan = (o) => {
    const u0 = length / 2 + o.center - o.width / 2;
    return { u0, u1: u0 + o.width, v0: o.sill, v1: o.sill + o.height };
  };
  const spans = openings.map(toSpan).sort((a, b) => a.u0 - b.u0);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (const s of spans.filter((s) => s.v0 === 0)) {
    shape.lineTo(s.u0, 0);
    shape.lineTo(s.u0, s.v1);
    shape.lineTo(s.u1, s.v1);
    shape.lineTo(s.u1, 0);
  }
  shape.lineTo(length, 0);
  shape.lineTo(length, height);
  shape.lineTo(0, height);
  shape.closePath();

  for (const s of spans.filter((s) => s.v0 > 0)) {
    const hole = new THREE.Path();
    hole.moveTo(s.u0, s.v0);
    hole.lineTo(s.u0, s.v1);
    hole.lineTo(s.u1, s.v1);
    hole.lineTo(s.u1, s.v0);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  return withEdges(new THREE.Mesh(geometry, mat.wall), mat.edge);
}

// A covered recess in a wall, in that wall's frame (see createWall): the
// outer wall face is at z = thickness and the inside is toward -z. The recess
// is enclosed by a back wall holding the door, two side walls, and a ceiling
// (soffit) from the recess's top up to the storey's ceiling.
function createRecess(recess, wallLength, t, house, mat) {
  const g = new THREE.Group();
  const u0 = wallLength / 2 + recess.center - recess.width / 2;
  const u1 = u0 + recess.width;
  const level = levels(house).find(
    (l) => recess.sill >= l.floor && recess.sill < l.floor + l.ceilingHeight
  );
  const bottom = recess.sill;
  const top = level.floor + level.ceilingHeight; // the storey's ceiling
  const back = t - recess.depth; // z of the recess's back face

  const box = (x0, x1, y0, y1, z0, z1, name) => {
    const mesh = withEdges(
      new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat.wall),
      mat.edge
    );
    mesh.name = name;
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return mesh;
  };

  const backWall = createWall(
    {
      length: recess.width + 2 * t,
      height: top - bottom,
      thickness: t,
      openings: [{ type: 'door', center: 0, sill: 0, ...recess.door }],
    },
    mat
  );
  backWall.name = 'recess-back-wall';
  backWall.position.set(u0 - t, bottom, back - t);
  g.add(backWall);

  g.add(createDoorLeaf(recess.door, (u0 + u1) / 2, bottom, back, mat));

  g.add(box(u0 - t, u0, bottom, top, back, 0, 'recess-side-wall'));
  g.add(box(u1, u1 + t, bottom, top, back, 0, 'recess-side-wall'));
  if (top > bottom + recess.height) {
    g.add(box(u0, u1, bottom + recess.height, top, back, 0, 'recess-soffit'));
  }
  return g;
}

const fixtureMaterial = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.5 });
// Less metallic than in Blender: with no surroundings to reflect, metal is near black here.
const partMaterials = Object.fromEntries(
  Object.entries(FIXTURE_MATERIALS).map(([key, m]) => [key, new THREE.MeshStandardMaterial({ ...m, metalness: m.metalness * 0.2 })])
);
const stairMaterial = new THREE.MeshStandardMaterial({ color: 0xb98f62, roughness: 0.5 });
const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.6 });
const doorGlassMaterial = new THREE.MeshStandardMaterial({
  color: 0xbfd4dc, roughness: 0.1, transparent: true, opacity: 0.3, depthWrite: false,
});
const handleMaterial = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 0.8, roughness: 0.3 });

// A detailed fixture from its parts (see fixtures.js), standing on `floor`.
function createParts(parts, name, floor, house, mat) {
  const g = new THREE.Group();
  g.name = name;
  for (const p of parts.filter((q) => q.material || q.light)) {
    let mesh;
    if (p.light) {
      // Far brighter next to the sun than in reality, so that it shows by day.
      const [x, z] = zoneToHouse(p.light[0], p.light[1], house);
      const spot = new THREE.SpotLight(0xffd9a8, 1.5, 0, Math.PI / 6, 0.6);
      spot.position.set(x, floor + p.light[2], z);
      spot.target.position.set(x, floor, z);
      spot.castShadow = true; // or it would shine through the worktop
      spot.shadow.mapSize.set(512, 512);
      spot.shadow.camera.near = 0.02;
      spot.shadow.camera.far = 4;
      spot.shadow.bias = -0.002;
      spot.shadow.autoUpdate = false; // nothing under it moves
      spot.shadow.needsUpdate = true;
      spot.name = p.name;
      g.add(spot, spot.target);
      continue;
    }
    if (p.cylinder) {
      const [x, z] = zoneToHouse(...p.cylinder, house);
      const geometry = new THREE.CylinderGeometry(p.topRadius, p.radius, p.y[1] - p.y[0], 24);
      mesh = new THREE.Mesh(geometry, partMaterials[p.material]);
      mesh.position.set(x, floor + (p.y[0] + p.y[1]) / 2, z);
    } else if (p.tube) {
      const path = new THREE.CurvePath();
      const points = p.tube.map(([u, v, h]) => {
        const [x, z] = zoneToHouse(u, v, house);
        return new THREE.Vector3(x, floor + h, z);
      });
      for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
      const geometry = new THREE.TubeGeometry(path, points.length > 2 ? 48 : 1, p.radius, 12);
      mesh = new THREE.Mesh(geometry, partMaterials[p.material]);
      for (const end of [points[0], points.at(-1)]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(p.radius, 12, 8), partMaterials[p.material]);
        cap.position.copy(end);
        mesh.add(cap);
      }
    } else {
      const [ax, az] = zoneToHouse(p.box[0], p.box[1], house);
      const [bx, bz] = zoneToHouse(p.box[2], p.box[3], house);
      const geometry = new THREE.BoxGeometry(Math.abs(bx - ax), p.y[1] - p.y[0], Math.abs(bz - az));
      mesh = new THREE.Mesh(geometry, partMaterials[p.material]);
      if (!p.seamless && p.name !== 'handle') withEdges(mesh, mat.edge);
      mesh.position.set((ax + bx) / 2, floor + (p.y[0] + p.y[1]) / 2, (az + bz) / 2);
    }
    mesh.name = p.name;
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

// A balcony or patio from its boxes (see fixtures.js), merged into one mesh per
// material: there are many slats, and every house in the row has a balcony.
function createOutdoor(parts, name, floor, house) {
  const g = new THREE.Group();
  g.name = name;
  for (const material of new Set(parts.map((p) => p.material))) {
    const boxes = parts.filter((p) => p.material === material).map((p) => {
      const [ax, az] = zoneToHouse(p.box[0], p.box[1], house);
      const [bx, bz] = zoneToHouse(p.box[2], p.box[3], house);
      return new THREE.BoxGeometry(Math.abs(bx - ax), p.y[1] - p.y[0], Math.abs(bz - az))
        .translate((ax + bx) / 2, floor + (p.y[0] + p.y[1]) / 2, (az + bz) / 2);
    });
    const mesh = new THREE.Mesh(mergeGeometries(boxes), partMaterials[material]);
    mesh.name = `${name}-${material}`;
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

const DOOR_FRAME = 0.1; // width of a glazed door's frame

// A door leaf in a wall frame (u along the wall, rightward seen from outside;
// +z toward outside). `mid` is the u of the wall segment's middle, `face` the
// z of the wall face the door is flush with: the face it opens toward, so the
// outer one for outward doors. Rotated about its hinge edge. A `glazed` door is
// a frame around a pane.
function createDoorLeaf(door, mid, sill, face, mat) {
  const th = door.leafThickness ?? 0.05;
  const right = door.hinge !== 'left';
  const dir = right ? -1 : 1; // from the hinge toward the handle, along u
  const hingeU = mid + (door.center ?? 0) + (right ? door.width / 2 : -door.width / 2);

  const pivot = new THREE.Group();
  pivot.name = 'door';
  pivot.position.set(hingeU, sill, face);
  // Turning toward +z (outward) is +angle for a right hinge, -angle for a left one.
  const outward = door.opens !== 'inward' ? 1 : -1;
  pivot.rotation.y = (((door.openAngle ?? 0) * Math.PI) / 180) * outward * (right ? 1 : -1);

  // Closed, the leaf fills the opening just behind the face.
  const midZ = (-outward * th) / 2;
  const panel = (x0, x1, y0, y1, depth, material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth), material);
    mesh.position.set((dir * (x0 + x1)) / 2, (y0 + y1) / 2, midZ);
    pivot.add(mesh);
    return mesh;
  };
  const { width: w, height: h } = door;
  const f = DOOR_FRAME;
  const solid = door.glazed
    ? [[0, f, 0, h], [w - f, w, 0, h], [f, w - f, 0, f], [f, w - f, h - f, h]]
    : [[0, w, 0, h]];
  for (const r of solid) withEdges(panel(...r, th, doorMaterial), mat.edge).name = 'door-leaf';
  if (door.glazed) panel(f, w - f, f, h - f, 0.01, doorGlassMaterial).name = 'door-glass';

  // Lever handle on both faces, near the free edge, at 1.05 m.
  for (const side of [1, -1]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.025), handleMaterial);
    handle.position.set(dir * (door.width - 0.12), 1.05, midZ + side * (th / 2 + 0.035));
    handle.castShadow = true;
    pivot.add(handle);
  }
  return pivot;
}

// A flat solid from a zone-frame outline [[u, v], ...], between two heights.
function flatSolid(outline, y0, y1, house, material, mat) {
  const shape = new THREE.Shape(
    outline.map(([u, v]) => {
      const [x, z] = zoneToHouse(u, v, house);
      return new THREE.Vector2(x, -z);
    })
  );
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2); // drawn flat, extruded upward
  const mesh = withEdges(new THREE.Mesh(geometry, material), mat.edge);
  mesh.position.y = y0;
  return mesh;
}

function createStairs(house, mat) {
  const g = new THREE.Group();
  g.name = 'stairs';
  const { steps, rails, newel, uprights } = stairGeometry(house);
  for (const s of steps) {
    const step = flatSolid(s.outline, s.bottom, s.top, house, stairMaterial, mat);
    step.name = 'stair-step';
    g.add(step);
  }
  for (const { rect: [u0, v0, u1, v1], bottom, top } of [newel, ...uprights]) {
    const post = flatSolid([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], bottom, top, house, doorMaterial, mat);
    post.name = 'stair-post';
    g.add(post);
  }
  for (const r of rails) {
    // A unit box with its corners moved: 4 cm wide, 6 cm high, along the slope.
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const p = geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const end = p.getZ(i) > 0 ? r.to : r.from;
      const [x, z] = zoneToHouse(end[0], end[1] + p.getX(i) * 0.04, house);
      p.setXYZ(i, x, end[2] + p.getY(i) * 0.06, z);
    }
    // Moving the corners can turn the box inside out; flip its faces if so.
    if (r.to[0] > r.from[0]) geometry.index.array.reverse();
    geometry.computeVertexNormals();
    const rail = withEdges(new THREE.Mesh(geometry, doorMaterial), mat.edge);
    rail.name = 'stair-rail';
    g.add(rail);
  }
  return g;
}

function label(text, position, className = 'dim-label', subtitle) {
  const div = document.createElement('div');
  div.className = className;
  div.textContent = text;
  if (subtitle) {
    const small = document.createElement('small');
    small.textContent = subtitle;
    div.append(small);
  }
  const obj = new CSS2DObject(div);
  obj.position.copy(position);
  return obj;
}

const fmt = (m) => `${+m.toFixed(2)} m`;

// Options: `palette` (colours), `labels` (show the outer dimensions) and
// `details` (build detailed fixtures; otherwise they're plain blocks).
export function createHouse({ house = HOUSE, palette = PALETTES.ours, labels = true, details = true } = {}) {
  const mat = materials(palette);
  const { inner, wallThickness: t, atticFloorThickness, openings } = house;
  const outer = outerDimensions(house);
  const L = inner.length;
  const W = inner.width;
  const H = inner.height;

  const group = new THREE.Group();
  group.name = 'house';

  // Front and back walls span the full outer length; side walls fit between them.
  const walls = [
    { name: 'front', length: outer.length, position: [-outer.length / 2, 0, W / 2], rotationY: 0 },
    { name: 'back', length: outer.length, position: [outer.length / 2, 0, -W / 2], rotationY: Math.PI },
    { name: 'right', length: W, position: [L / 2, 0, W / 2], rotationY: Math.PI / 2 },
    { name: 'left', length: W, position: [-L / 2, 0, -W / 2], rotationY: -Math.PI / 2 },
  ];

  for (const w of walls) {
    // Each wall gets its own frame (see createWall), shared by any recesses in it.
    const frame = new THREE.Group();
    frame.name = `wall-${w.name}`;
    frame.position.set(...w.position);
    frame.rotation.y = w.rotationY;
    frame.add(createWall({ length: w.length, height: H, thickness: t, openings: openings[w.name] }, mat));
    for (const o of openings[w.name].filter((o) => o.type === 'recess')) {
      frame.add(createRecess(o, w.length, t, house, mat));
    }
    // Door leaves for doors set straight in the wall, flush with
    // the face they open toward.
    for (const o of openings[w.name].filter((o) => o.type === 'door' && o.hinge)) {
      frame.add(createDoorLeaf(o, w.length / 2, o.sill, o.opens === 'inward' ? 0 : t, mat));
    }
    group.add(frame);
  }

  // Floor slabs between storeys, fitted inside the walls.
  let y = 0;
  for (const s of house.storeys) {
    y += s.ceilingHeight;
    const slab = flatSolid(slabOutline(s.name, house), y, y + s.slabThickness, house, mat.slab, mat);
    slab.name = `slab-above-${s.name}`;
    group.add(slab);
    y += s.slabThickness;
  }

  if (house.stairs) group.add(createStairs(house, mat));

  // Attic floor: a slab over the outer footprint, on top of the walls.
  const atticFloor = withEdges(
    new THREE.Mesh(new THREE.BoxGeometry(outer.length, atticFloorThickness, outer.width), mat.slab),
    mat.edge
  );
  atticFloor.name = 'attic-floor';
  atticFloor.position.y = H + atticFloorThickness / 2;
  group.add(atticFloor);

  // Gable roof. Its cross-section (in the X-Y plane) is extruded along Z, the
  // direction of the ridge, across the house's width.
  const r = roofDimensions(house);
  const eaveX = r.halfSpan + r.overhang;
  const profile = new THREE.Shape();
  profile.moveTo(-eaveX, r.eaveUnderside);
  profile.lineTo(0, r.ridgeUnderside);
  profile.lineTo(eaveX, r.eaveUnderside);
  profile.lineTo(eaveX, r.eaveUnderside + r.verticalThickness);
  profile.lineTo(0, r.ridgeTop);
  profile.lineTo(-eaveX, r.eaveUnderside + r.verticalThickness);
  profile.closePath();
  const roof = withEdges(
    new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth: outer.width, bevelEnabled: false }), mat.roof),
    mat.edge
  );
  roof.name = 'roof';
  roof.position.z = -outer.width / 2;
  group.add(roof);

  // Gable walls: the triangles closing the attic at both ends of the ridge.
  // In the row these are the walls shared with the neighbours.
  const triangle = new THREE.Shape();
  triangle.moveTo(-r.halfSpan, r.wallTop);
  triangle.lineTo(r.halfSpan, r.wallTop);
  triangle.lineTo(0, r.ridgeUnderside);
  triangle.closePath();
  const gableGeometry = new THREE.ExtrudeGeometry(triangle, { depth: t, bevelEnabled: false });
  for (const [name, z] of [['gable-front', W / 2], ['gable-back', -W / 2 - t]]) {
    const gable = withEdges(new THREE.Mesh(gableGeometry, mat.wall), mat.edge);
    gable.name = name;
    gable.position.z = z;
    group.add(gable);
  }

  // Inner walls between rooms, from the zones (the same walls the plans draw).
  // Doorways are open up to DOOR_HEIGHT, with wall above them.
  const DOOR_HEIGHT = 2.1;
  for (const level of levels(house)) {
    const { walls: inner, lintels } = innerWalls(level, house);
    const block = ([u0, v0, u1, v1], y0, y1, name) => {
      const [ax, az] = zoneToHouse(u0, v0, house);
      const [bx, bz] = zoneToHouse(u1, v1, house);
      const mesh = withEdges(
        new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx - ax), y1 - y0, Math.abs(bz - az)), mat.inner),
        mat.edge
      );
      mesh.name = name;
      mesh.position.set((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2);
      return mesh;
    };
    const top = level.floor + level.ceilingHeight;
    for (const r of inner) group.add(block(r, level.floor, top, 'inner-wall'));
    if (level.ceilingHeight > DOOR_HEIGHT) {
      for (const r of lintels) group.add(block(r, level.floor + DOOR_HEIGHT, top, 'inner-lintel'));
    }
  }

  // Built-in fixtures: detailed ones from their parts, the rest as solid blocks.
  for (const level of levels(house)) {
    for (const f of house.fixtures?.[level.name] ?? []) {
      const parts = details && fixtureParts(f, level.ceilingHeight);
      if (parts) {
        group.add(createParts(parts, `fixture-${f.en}`, level.floor, house, mat));
        continue;
      }
      if (f.overhead) continue;
      const [u0, v0, u1, v1] = f.rect;
      const [ax, az] = zoneToHouse(u0, v0, house);
      const [bx, bz] = zoneToHouse(u1, v1, house);
      const block = withEdges(
        new THREE.Mesh(new THREE.BoxGeometry(Math.abs(bx - ax), f.height, Math.abs(bz - az)), fixtureMaterial),
        mat.edge
      );
      block.name = `fixture-${f.en}`;
      block.position.set((ax + bx) / 2, level.floor + f.height / 2, (az + bz) / 2);
      group.add(block);
    }
  }

  for (const level of levels(house)) {
    for (const zone of house.zones?.[level.name] ?? []) {
      if (zone.patio && !details) continue; // the neighbours' patios are unknown
      const parts = outdoorParts(zone, level.ceilingHeight);
      if (parts) group.add(createOutdoor(parts, zone.en.toLowerCase(), level.floor, house));
    }
  }

  if (!labels) return group;

  // Zone names, lying just above each room's floor in its largest rectangle.
  for (const level of levels(house)) {
    for (const zone of (house.zones?.[level.name] ?? []).filter((z) => !z.outside)) {
      const [u0, v0, u1, v1] = zone.rects.reduce((a, b) =>
        (b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a
      );
      const [x, z] = zoneToHouse(...(zone.labelAt ?? [(u0 + u1) / 2, (v0 + v1) / 2]), house);
      const known = measuredSizes(zone);
      const area = `${known.width && known.depth ? '' : '≈'}${zoneArea(zone).toFixed(1)} m²`;
      const sub = zone.en !== zone.name ? `${zone.en} · ${area}` : area;
      group.add(label(zone.name, new THREE.Vector3(x, level.floor + 0.05, z), 'zone-label', sub));
    }
  }

  // Outer dimension labels. The long walls are shared with neighbours and
  // covered by the roof, so the length is only on the floor plans.
  group.add(label(`ridge ${fmt(r.ridgeTop)}`, new THREE.Vector3(0, r.ridgeTop, 0)));
  group.add(label(fmt(outer.width), new THREE.Vector3(outer.length / 2 + 0.6, 0, 0)));
  group.add(
    label(fmt(outer.height), new THREE.Vector3(outer.length / 2, outer.height / 2, outer.width / 2))
  );

  return group;
}
