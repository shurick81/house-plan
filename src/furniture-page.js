import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { FURNITURE } from './furniture-data.js';
import { createFurniture } from './furniture.js';
import { finishMaterial } from './finish-material.js';

// The furniture page: one piece of furniture-data.js at a time, chosen in the panel,
// on a floor.
const CM = 0.01;
const BACKGROUND = 0xe8eaec;
const FLOOR_RADIUS = 9; // beyond the largest piece; it fades out toward its edge
const VIEW = new THREE.Vector3(-0.32, 0.6, 1).normalize(); // from the piece to the camera

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
Object.assign(labelRenderer.domElement.style, { position: 'absolute', top: '0', pointerEvents: 'none' });
container.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKGROUND);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;

const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.maxPolarAngle = THREE.MathUtils.degToRad(88); // stay above the floor
controls.minDistance = 0.8;
controls.maxDistance = 14;

// A white-to-black picture drawn on a canvas, for how opaque something is.
function mask(size, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const context = canvas.getContext('2d');
  context.fillRect(0, 0, size, size);
  draw(context);
  return new THREE.CanvasTexture(canvas);
}

// --- The furniture ------------------------------------------------------------
const lineMaterial = new THREE.LineBasicMaterial({ color: 0x5a4a32 });
const measures = []; // a group per piece
const labels = [];

function createMeasures(f) {
  const group = new THREE.Group();
  const points = [];
  const LIFT = 0.006; // clear of the floor
  for (const { from, to, labelAt = 0.5 } of f.measures) {
    const [a, b] = [from, to].map(([x, y, z]) => new THREE.Vector3(x * CM, z * CM + LIFT, y * CM));
    const along = b.clone().sub(a).normalize();
    // A short tick across each end, flat on the floor.
    const tick = (Math.abs(along.x) > 0.5 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)).multiplyScalar(0.05);
    points.push(a, b);
    for (const end of [a, b]) points.push(end.clone().sub(tick), end.clone().add(tick));
    const element = document.createElement('div');
    element.className = 'measure';
    element.textContent = `${Math.round(a.distanceTo(b) / CM)} cm`;
    const label = new CSS2DObject(element);
    label.position.lerpVectors(a, b, labelAt);
    labels.push(label);
    group.add(label);
  }
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), lineMaterial));
  return group;
}

// The soft shade under a piece, where little of the room's light gets in.
function createShade(f) {
  const [w, d] = f.size.map((x) => x * CM);
  const MARGIN = 0.4;
  const side = Math.max(w, d) + 2 * MARGIN;
  const PIXELS = 512;
  const scale = (PIXELS / side) * CM;
  const alphaMap = mask(PIXELS, (context) => {
    // Only the shadow of the outline is on the canvas; the outline itself is left of it.
    context.shadowColor = '#fff';
    context.shadowBlur = 0.3 * (PIXELS / side);
    context.shadowOffsetX = PIXELS * 2;
    context.fillStyle = '#fff';
    context.beginPath();
    for (const [x, y] of f.outline) context.lineTo((x + MARGIN / CM) * scale - PIXELS * 2, (y + MARGIN / CM) * scale);
    context.fill();
  });
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(side, side).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1c130a, alphaMap, transparent: true, opacity: 0.5, depthWrite: false })
  );
  shade.position.set(side / 2 - MARGIN, 0.002, side / 2 - MARGIN);
  shade.renderOrder = 1; // on top of the floor
  return shade;
}

const pieces = new THREE.Group();
for (const f of FURNITURE) {
  const piece = new THREE.Group();
  const measure = createMeasures(f);
  measures.push(measure);
  piece.add(createFurniture(f), measure, createShade(f));
  piece.position.set((-f.size[0] * CM) / 2, 0, (-f.size[1] * CM) / 2);
  pieces.add(piece);
}
scene.add(pieces);
scene.updateMatrixWorld(true);

// --- Floor and light ------------------------------------------------------------
const largest = Math.max(...FURNITURE.flatMap((f) => f.size)) * CM;
const floorSize = 2 * (largest / 2 + FLOOR_RADIUS);
const floorGeometry = new THREE.PlaneGeometry(floorSize, floorSize);
// Finishes take UVs in meters. The boards run from left to right.
const uv = floorGeometry.attributes.uv;
for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * floorSize, uv.getX(i) * floorSize);
const floorMaterial = finishMaterial('oak');
floorMaterial.roughness = 0.75; // less glare than in the house, with nothing around it
floorMaterial.alphaMap = mask(512, (context) => {
  const fade = context.createRadialGradient(256, 256, 0, 256, 256, 256);
  fade.addColorStop(0.35, '#fff');
  fade.addColorStop(1, '#000');
  context.fillStyle = fade;
  context.fillRect(0, 0, 512, 512);
});
floorMaterial.alphaMap.repeat.set(1 / floorSize, 1 / floorSize);
floorMaterial.transparent = true;
const floor = new THREE.Mesh(floorGeometry.rotateX(-Math.PI / 2), floorMaterial);
floor.receiveShadow = true;
scene.add(floor);

const reach = largest / 2 + 2.5; // the shadows cover this far from the middle
const sun = new THREE.DirectionalLight(0xfffaf4, 1.7);
sun.position.set(-3, 7, 4.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 5;
sun.shadow.normalBias = 0.02;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 20 });
scene.add(sun);

// --- Camera -----------------------------------------------------------------------
const narrow = window.matchMedia('(max-width: 640px)'); // the panel is at the bottom
const panel = document.getElementById('panel');
let shown = 0; // the chosen piece
let touched = false; // the visitor has moved the camera since
controls.addEventListener('start', () => { touched = true; });

// Points the camera at the chosen piece, from as far as it takes to see all of it,
// also its measurements.
function lookAtShown() {
  touched = false;
  const box = new THREE.Box3().setFromObject(pieces.children[shown].children[0]).union(new THREE.Box3().setFromObject(measures[shown]));
  const target = box.getCenter(new THREE.Vector3());
  camera.position.copy(target).add(VIEW);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const across = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  let distance = 0;
  for (let k = 0; k < 8; k++) {
    const p = new THREE.Vector3(...['x', 'y', 'z'].map((axis, bit) => box[k & (1 << bit) ? 'max' : 'min'][axis])).sub(target);
    const nearer = p.dot(VIEW);
    distance = Math.max(distance, Math.abs(p.dot(up)) / tan + nearer, Math.abs(p.dot(across)) / (tan * camera.aspect) + nearer);
  }
  distance *= 1.06; // room for the labels
  camera.position.copy(target).addScaledVector(VIEW, distance);
  controls.maxDistance = Math.max(14, distance * 1.5);
  controls.target.copy(target);
  controls.update();
}

function resize() {
  const { clientWidth: w, clientHeight: h } = container;
  // Centre the view in the part that the panel leaves free.
  const [left, bottom] = narrow.matches ? [0, panel.offsetHeight + 12] : [panel.offsetWidth + 16, 0];
  camera.aspect = (w - left) / (h - bottom);
  camera.setViewOffset(w - left, h - bottom, -left, 0, w, h);
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
  if (!touched) lookAtShown();
}

// --- Panel --------------------------------------------------------------------------
const list = document.getElementById('pieces');
const element = (tag, text, children = []) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  e.append(...children);
  return e;
};
const sections = FURNITURE.map((f, i) => {
  const button = element('button', f.name);
  button.type = 'button';
  button.addEventListener('click', () => {
    history.replaceState(null, '', `#${f.id}`); // so that a link or a reload shows it again
    choose(i);
  });
  const details = element('div', '', [
    element('p', f.product),
    element('dl', '', f.facts.flatMap(([key, value]) => [element('dt', key), element('dd', value)])),
  ]);
  const link = element('a', 'Product page');
  Object.assign(link, { href: f.link, target: '_blank', rel: 'noopener' });
  details.append(link);
  const section = element('section', '', [element('h2', '', [button]), details]);
  section.className = 'piece';
  list.append(section);
  return { button, details };
});

const showMeasures = document.getElementById('show-measures');
const updateMeasures = () => { for (const m of measures) m.visible = showMeasures.checked; };
showMeasures.addEventListener('change', updateMeasures);
updateMeasures(); // browsers may restore the last choice on reload

// Labels are drawn on top of everything, so hide those behind a piece.
const solids = pieces.children.map((piece) => piece.children[0].children);
const raycaster = new THREE.Raycaster();
const labelAt = new THREE.Vector3();
const seenFrom = new THREE.Vector3(Infinity);
function updateLabels() {
  if (!showMeasures.checked || seenFrom.equals(camera.position)) return;
  seenFrom.copy(camera.position);
  for (const label of labels) {
    label.getWorldPosition(labelAt);
    raycaster.far = labelAt.distanceTo(camera.position) - 0.02;
    raycaster.set(camera.position, labelAt.sub(camera.position).normalize());
    label.visible = raycaster.intersectObjects(solids[shown], false).length === 0;
  }
}

// Shows one piece and its details, and hides the others.
function choose(i) {
  shown = i;
  pieces.children.forEach((piece, k) => { piece.visible = k === i; });
  sections.forEach(({ button, details }, k) => {
    button.setAttribute('aria-expanded', k === i);
    button.title = k === i ? 'Show this piece from the front again' : 'Show this piece';
    details.hidden = k !== i;
  });
  seenFrom.set(Infinity, Infinity, Infinity); // check the labels again
  touched = false;
  resize(); // the panel's height may have changed
}
const chooseFromAddress = () => choose(Math.max(0, FURNITURE.findIndex((f) => `#${f.id}` === location.hash)));

window.addEventListener('hashchange', chooseFromAddress);
window.addEventListener('resize', resize);
chooseFromAddress();

renderer.setAnimationLoop(() => {
  updateLabels();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});
