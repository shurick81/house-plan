import * as THREE from 'three';
import { LDrawConditionalLineMaterial } from 'three/addons/materials/LDrawConditionalLineMaterial.js';
import { HOUSE } from './house-data.js';

// The wireframe view: a black and white line drawing. White surfaces hide
// what's behind them, and only edges and the outlines of round things are drawn.
// It's on its own layer, so switching is a matter of which layer the camera
// sees, and nothing in the realistic view has to change.
export const WIRE_LAYER = 1;
export const WIRE_BACKGROUND = new THREE.Color(0xffffff);

const DEG = Math.PI / 180;
const CREASE = Math.cos(35 * DEG); // faces meeting at less are one curved surface
const FLAT = Math.cos(0.5 * DEG); // and at less than this, one flat surface

// Sorts the edges between `triangles` (each [a, b, c]) into sharp ones, and those
// on curved surfaces, which are lines only where the surface turns out of sight.
function findEdges(triangles, sharp, curved) {
  const key = (p) => p.toArray().map((x) => Math.round(x * 1e5)).join();
  const open = new Map();
  for (const triangle of triangles) {
    const keys = triangle.map(key);
    if (new Set(keys).size < 3) continue; // no area
    const normal = new THREE.Triangle(...triangle).getNormal(new THREE.Vector3());
    for (let i = 0; i < 3; i++) {
      const [j, k] = [(i + 1) % 3, (i + 2) % 3];
      const id = keys[i] < keys[j] ? `${keys[i]}|${keys[j]}` : `${keys[j]}|${keys[i]}`;
      const edge = { a: triangle[i], b: triangle[j], beside: triangle[k], normal };
      const other = open.get(id);
      if (!other) {
        open.set(id, edge);
        continue;
      }
      open.delete(id);
      const cos = normal.dot(other.normal);
      if (cos < CREASE) sharp.push(edge);
      else if (cos < FLAT) curved.push({ ...edge, beyond: other.beside });
    }
  }
  sharp.push(...open.values()); // where a surface ends
}

// The line drawing of every mesh under `root` (a house), as one object to add to it.
export function createWire(root) {
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  const [sharp, curved] = [[], []];
  const faces = [];
  const trianglesOf = ({ index, attributes: { position } }) => {
    const points = Array.from({ length: index?.count ?? position.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix));
    return Array.from({ length: points.length / 3 }, (_, i) => points.slice(3 * i, 3 * i + 3));
  };
  root.traverse((mesh) => {
    // Finishes lie on walls and floors that are already drawn.
    if (!mesh.isMesh || mesh.name.startsWith('finish-')) return;
    matrix.multiplyMatrices(toRoot, mesh.matrixWorld);
    const triangles = trianglesOf(mesh.geometry);
    findEdges(triangles, sharp, curved);
    if (!mesh.material.transparent) for (const t of triangles) faces.push(...t); // see through glass
  });
  // The ground floor is only a finish, so it needs a surface of its own.
  matrix.makeRotationX(-Math.PI / 2);
  faces.push(...trianglesOf(new THREE.PlaneGeometry(HOUSE.inner.length, HOUSE.inner.width)).flat());

  const attribute = (points) => new THREE.Float32BufferAttribute(points.flatMap((p) => [p.x, p.y, p.z]), 3);
  const geometryOf = (points) => new THREE.BufferGeometry().setAttribute('position', attribute(points));
  const surfaces = new THREE.Mesh(
    geometryOf(faces),
    // Pushed back a little, so the lines along their edges stay whole.
    new THREE.MeshBasicMaterial({
      color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    })
  );
  const edges = new THREE.LineSegments(
    geometryOf(sharp.flatMap((e) => [e.a, e.b])),
    new THREE.LineBasicMaterial({ color: 0x000000 })
  );
  const outlineGeometry = geometryOf(curved.flatMap((e) => [e.a, e.b]));
  const both = (value) => attribute(curved.flatMap((e) => [value(e), value(e)])); // for both ends
  outlineGeometry.setAttribute('control0', both((e) => e.beside));
  outlineGeometry.setAttribute('control1', both((e) => e.beyond));
  outlineGeometry.setAttribute('direction', both((e) => e.b.clone().sub(e.a)));
  const outlines = new THREE.LineSegments(outlineGeometry, new LDrawConditionalLineMaterial({ color: 0x000000 }));

  const wire = new THREE.Group();
  wire.name = 'wire';
  wire.add(surfaces, edges, outlines);
  for (const part of wire.children) part.layers.set(WIRE_LAYER);
  return wire;
}
