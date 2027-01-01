import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { createHouse, setReflections, switchLamps, HOUSE, outerDimensions, roofDimensions, PALETTES } from './house.js';
import { WALL_NORMALS, entranceWall } from './house-data.js';
import { cameraPoseAt, photoLensAt, PHOTO_STOPS, TOUR_DURATION } from './tour.js';
import { photoFov } from './photo-view.js';
import { createCompare } from './compare.js';
import { createTimeline } from './timeline.js';
import { cameraHash, linkPose, parseCameraLink } from './camera-link.js';
import { YEAR, localToDate, sunAt, utcOffsetHours } from './sun.js';
import { createWire, WIRE_BACKGROUND, WIRE_LAYER } from './wire.js';

// The row of terraced houses (radhus): how many neighbours are attached on
// each side, as seen standing outside facing the entrance.
const ROW = { right: 11, left: 2 };
const SUN_DEFAULT = { day: 91, minutes: 10 * 60 }; // 1 April, 10:00
const SUN_INTENSITY = 3;
// Nearly all the light most indoor surfaces get.
const AMBIENT_DAY = 0.9;
const AMBIENT_NIGHT = 0.25;
const SUN_DISTANCE = 800; // meters from the row to the visible sun ball
const SUN_RADIUS = 8; // ~1.1° across: twice the real sun, so it's easy to spot

const FOV = 45; // the tour's view angle, vertical
const NEAR = 0.05;

const container = document.getElementById('app');

const outer = outerDimensions();
const roof = roofDimensions();

// Renderers
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.shadowMap.enabled = true;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
container.appendChild(labelRenderer.domElement);

// Scene
const scene = new THREE.Scene();
const sky = new THREE.Color(); // set by the sun
scene.background = sky;

// Camera: driven by the tour while playing, free orbit while paused.
const camera = new THREE.PerspectiveCamera(FOV, 1, NEAR, 3000);
const controls = new OrbitControls(camera, renderer.domElement);

// Ground with a 1 m grid
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(2000, 2000),
  new THREE.MeshStandardMaterial({ color: 0xa8c49a })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(40, 40, 0x557755, 0x6f936f);
grid.position.y = 0.01;
scene.add(grid);

// The handles reflect a plain, softly lit room instead of the real one.
setReflections({ map: new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture });

// Our house, with the neighbours attached along the row.
const ourHouse = createHouse();
scene.add(ourHouse);

const entrance = entranceWall();
const [nx, nz] = WALL_NORMALS[entrance];
// Facing the entrance from outside, "right" is this direction (x, z).
const rightDir = new THREE.Vector3(nz, 0, -nx);
const pitch = Math.abs(rightDir.x) * outer.length + Math.abs(rightDir.z) * outer.width;
const unitOffsets = [0];
for (let i = 1; i <= ROW.right; i++) unitOffsets.push(i * pitch);
for (let i = 1; i <= ROW.left; i++) unitOffsets.push(-i * pitch);
// Every other house is mirrored, so balconies meet in pairs.
const isMirrored = (offset) => Math.round(offset / pitch) % 2 !== 0;
for (const offset of unitOffsets.slice(1)) {
  const neighbour = createHouse({ palette: PALETTES.neighbour, labels: false, details: false });
  neighbour.position.copy(rightDir).multiplyScalar(offset);
  if (isMirrored(offset)) neighbour.scale.set(rightDir.x ? -1 : 1, 1, rightDir.z ? -1 : 1);
  scene.add(neighbour);
}
// Half the row's length plus a house, so everything fits within this radius.
const rowRadius = (unitOffsets.length * pitch) / 2 + Math.max(outer.length, outer.width) / 2;
const rowCenter = rightDir
  .clone()
  .multiplyScalar(unitOffsets.reduce((a, b) => a + b, 0) / unitOffsets.length);

// --- Sun and lighting -------------------------------------------------------
// Besides the lamps (house.js), two sources: the sun (a directional light, so its
// rays are parallel and its shadows sharp) and an
// ambient light that fades with the sky around sunset.
const ambient = new THREE.AmbientLight(0xffffff, AMBIENT_DAY);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffffff, SUN_INTENSITY);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.03;
// Shadows are computed over a square covering the whole row and its surroundings.
const shadowHalf = rowRadius + 15;
const sunLightDistance = rowRadius + 40;
Object.assign(sun.shadow.camera, {
  left: -shadowHalf,
  right: shadowHalf,
  top: shadowHalf,
  bottom: -shadowHalf,
  near: 1,
  far: 2 * sunLightDistance,
});
sun.target.position.copy(rowCenter);
scene.add(sun, sun.target);

const sunBall = new THREE.Mesh(
  new THREE.SphereGeometry(SUN_RADIUS, 32, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
);
scene.add(sunBall);

const NIGHT_SKY = new THREE.Color(0x0d1426);
const DAY_SKY = new THREE.Color(0xbfd5ea);
const WARM_SUN = new THREE.Color(0xffb06a);
const WHITE = new THREE.Color(0xffffff);
const smoothstep = THREE.MathUtils.smoothstep;
const sunDirection = new THREE.Vector3();
let sunState = { elevation: 0, azimuth: 0 };

function updateSun(day, minutes) {
  const position = sunAt(day, minutes);
  sunState = position;
  sunDirection.fromArray(position.direction);

  sun.position.copy(rowCenter).addScaledVector(sunDirection, sunLightDistance);
  // Fade the sun in and out around the horizon, warmer when it's low.
  sun.intensity = SUN_INTENSITY * smoothstep(position.elevation, -1, 3);
  sun.color.copy(WARM_SUN).lerp(WHITE, smoothstep(position.elevation, 2, 20));
  sunBall.position.copy(rowCenter).addScaledVector(sunDirection, SUN_DISTANCE);
  sunBall.visible = position.elevation > -1;
  sunBall.material.color.copy(sun.color).lerp(WHITE, 0.4);
  const daylight = smoothstep(position.elevation, -8, 6);
  sky.copy(NIGHT_SKY).lerp(DAY_SKY, daylight);
  ambient.intensity = THREE.MathUtils.lerp(AMBIENT_NIGHT, AMBIENT_DAY, daylight);
  setReflections({ intensity: 0.6 * ambient.intensity });
}

// --- Sun controls -------------------------------------------------------------
const timeSlider = document.getElementById('sun-time');
const daySlider = document.getElementById('sun-day');
const timeLabel = document.getElementById('sun-time-label');
const dayLabel = document.getElementById('sun-day-label');
const sunInfo = document.getElementById('sun-info');
const lookButton = document.getElementById('look-at-sun');

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compassName = (b) => COMPASS[Math.round(b / 45) % 8];

function onSunInput() {
  const minutes = Number(timeSlider.value);
  const day = Number(daySlider.value);
  updateSun(day, minutes);
  const date = new Date(Date.UTC(YEAR, 0, day));
  const zone = utcOffsetHours(localToDate(YEAR, day, minutes)) === 2 ? 'CEST' : 'CET';
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  timeLabel.textContent = `${hh}:${mm} ${zone}`;
  dayLabel.textContent = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const { elevation, azimuth } = sunState;
  sunInfo.textContent =
    elevation > 0
      ? `Sun ${elevation.toFixed(0)}° above the horizon, toward ${compassName(azimuth)} (${azimuth.toFixed(0)}°)`
      : 'The sun is below the horizon';
  lookButton.disabled = elevation <= 0;
}

timeSlider.value = String(SUN_DEFAULT.minutes);
daySlider.value = String(SUN_DEFAULT.day);
timeSlider.addEventListener('input', onSunInput);
daySlider.addEventListener('input', onSunInput);
onSunInput();

// --- Lamps ----------------------------------------------------------------------
// One switch per lamp; its value is the lamp's name in a link to a view.
const lampInputs = [...document.querySelectorAll('#lamp-controls input')];
function setLampsOff(off) {
  for (const input of lampInputs) {
    input.checked = !off.includes(input.value);
    switchLamps(ourHouse, input.dataset.fixture, input.checked);
  }
}
const lampsOff = () => lampInputs.filter((input) => !input.checked).map((input) => input.value);
for (const input of lampInputs) input.addEventListener('change', () => setLampsOff(lampsOff()));
setLampsOff([]); // browsers may restore the last choice on reload

// --- View settings --------------------------------------------------------------
// Realistic, or a black and white line drawing of our house alone. The sun and
// the lamps only matter in the realistic view.
const modeInputs = [...document.querySelectorAll('input[name="view-mode"]')];
const sunControls = document.getElementById('sun-controls');
const lampControls = document.getElementById('lamp-controls');
let wiresBuilt = false; // built the first time they're shown
let wireMode = false;
function setWireMode(on) {
  wireMode = on;
  if (on && !wiresBuilt) {
    wiresBuilt = true;
    ourHouse.add(createWire(ourHouse));
  }
  camera.layers.set(on ? WIRE_LAYER : 0);
  scene.background = on ? WIRE_BACKGROUND : sky;
  sunControls.hidden = lampControls.hidden = on;
  document.body.classList.toggle('wire-mode', on);
  for (const input of modeInputs) input.checked = (input.value === 'wire') === on;
}
for (const input of modeInputs) {
  input.addEventListener('change', () => setWireMode(input.value === 'wire'));
}
setWireMode(false); // browsers may restore the last choice on reload

// The settings stay hidden behind their icon until asked for.
const viewToggle = document.getElementById('view-toggle');
const viewPanel = document.getElementById('view-panel');
function showViewPanel(show) {
  viewPanel.hidden = !show;
  viewToggle.setAttribute('aria-expanded', String(show));
}
viewToggle.addEventListener('click', () => {
  showViewPanel(viewPanel.hidden);
  viewToggle.blur();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showViewPanel(false);
});

// --- Tour timeline ------------------------------------------------------------
// It pauses where each of the seller's photos was taken, with the photo on top.
const compare = createCompare();
let compareClosed = false; // closed by the user, until the tour moves on
let lens = { amount: 0 }; // from the tour's lens (0) to that of a photo's `view` (1)
function setLens(value) {
  lens = value;
  const { view, amount } = lens;
  camera.fov = amount ? THREE.MathUtils.lerp(FOV, photoFov(view, camera.aspect), amount) : FOV;
  camera.near = amount ? THREE.MathUtils.lerp(NEAR, view.near, amount) : NEAR;
  camera.updateProjectionMatrix();
}

const timeline = createTimeline({
  duration: TOUR_DURATION,
  stops: PHOTO_STOPS.map((stop) => stop.t),
  onChange(time, playing) {
    const { position, target } = cameraPoseAt(time);
    camera.position.copy(position);
    controls.target.copy(target);
    camera.lookAt(target);
    controls.enabled = !playing;
    setLens(photoLensAt(time));
    const stop = playing ? undefined : PHOTO_STOPS.find(({ t }) => t === time);
    if (!stop) {
      compareClosed = false;
      if (lens.amount) compare.load(lens.view);
    }
    compare.show(stop && !compareClosed ? stop.view : null);
  },
});

document.getElementById('compare-close').addEventListener('click', () => {
  compareClosed = true;
  compare.show(null);
});
// On to the next photo (after the last, the first), walking the last few seconds
// of the way there.
const photoButton = document.getElementById('go-to-photo');
photoButton.addEventListener('click', () => {
  const i = Math.max(0, PHOTO_STOPS.findIndex(({ t }) => t > timeline.time));
  timeline.playFrom(Math.max(PHOTO_STOPS[i].t - 6, PHOTO_STOPS[i - 1]?.t ?? 0));
  photoButton.blur();
});

// Stand on the far side of the row from the sun and look toward it, tilted
// down a little so the houses stay in view below the sun. Step back far enough
// that the roofs stay a few degrees below the sun.
lookButton.addEventListener('click', () => {
  timeline.pause();
  setLens({ amount: 0 });
  const horizontal = sunDirection.clone().setY(0).normalize();
  const clearance = ((sunState.elevation - 4) * Math.PI) / 180;
  const distance =
    clearance > 0 ? THREE.MathUtils.clamp(rowRadius + roof.ridgeTop / Math.tan(clearance), 40, 400) : 400;
  camera.position.copy(rowCenter).addScaledVector(horizontal, -distance).setY(1.7);
  const viewElevation = Math.max(sunState.elevation - 15, sunState.elevation / 2);
  const v = (viewElevation * Math.PI) / 180;
  const look = horizontal.multiplyScalar(Math.cos(v)).setY(Math.sin(v));
  controls.target.copy(camera.position).addScaledVector(look, 20);
  camera.lookAt(controls.target);
  lookButton.blur();
});

// --- Links to a view ------------------------------------------------------------
// "Copy view" copies a link to what's on screen at that moment, also while the
// tour plays. blender/view.js renders the same view from it.
const copyButton = document.getElementById('copy-view');
const copyLabel = document.getElementById('copy-view-label');
let copyReset;
copyButton.addEventListener('click', async () => {
  copyButton.blur();
  const hash = cameraHash(camera.position, camera.getWorldDirection(new THREE.Vector3()), {
    fov: camera.fov,
    aspect: camera.aspect,
    near: camera.near,
    orbit: camera.position.distanceTo(controls.target),
    day: Number(daySlider.value),
    time: Number(timeSlider.value),
    t: timeline.time,
    wire: wireMode,
    off: lampsOff(),
  });
  const link = location.href.split('#')[0] + hash;
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    window.prompt('Copy this link to the view:', link); // no clipboard access
    return;
  }
  copyButton.classList.add('copied');
  copyLabel.textContent = 'Link copied';
  clearTimeout(copyReset);
  copyReset = setTimeout(() => {
    copyButton.classList.remove('copied');
    copyLabel.textContent = 'Copy view';
  }, 2000);
});

function openLink() {
  const view = parseCameraLink(location.hash);
  if (!view) return;
  daySlider.value = String(view.day);
  timeSlider.value = String(view.time);
  onSunInput();
  setWireMode(view.wire);
  setLampsOff(view.off);
  compareClosed = true; // show the 3D view, also where a photo was taken
  timeline.seek(view.t);
  compareClosed = true; // seeking away from a photo clears it
  compare.show(null);
  const { position, target } = linkPose(view);
  camera.position.fromArray(position);
  controls.target.fromArray(target);
  camera.lookAt(controls.target);
  setLens({ view, amount: 1 }); // the whole linked view, whatever this window's shape
  // The address would go stale as soon as the camera moves.
  history.replaceState(null, '', location.pathname + location.search);
}
window.addEventListener('hashchange', openLink);

// Resize to the viewport area above the timeline.
function resize() {
  const { clientWidth: w, clientHeight: h } = container;
  camera.aspect = w / h;
  setLens(lens);
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();
openLink();

// Dimension labels are drawn on top of everything, so hide each one when a
// house is between it and the camera.
const houseMeshes = [];
const labels = [];
scene.traverse((o) => {
  if (o.isMesh && o !== ground && o !== sunBall && o.parent.name !== 'wire') houseMeshes.push(o);
  if (o.isCSS2DObject) {
    labels.push(o);
    o.layers.enable(WIRE_LAYER);
  }
});
const ourMeshes = houseMeshes.filter((mesh) => ourHouse.getObjectById(mesh.id));
const raycaster = new THREE.Raycaster();
const labelPos = new THREE.Vector3();
function updateLabelVisibility() {
  const meshes = wireMode ? ourMeshes : houseMeshes; // the wireframe has no neighbours
  for (const label of labels) {
    label.getWorldPosition(labelPos);
    const distance = labelPos.distanceTo(camera.position);
    raycaster.set(camera.position, labelPos.sub(camera.position).normalize());
    raycaster.far = distance - 0.4; // labels sit on edges; ignore the edge itself
    label.visible = raycaster.intersectObjects(meshes, false).length === 0;
  }
}

// Render loop
renderer.setAnimationLoop((now) => {
  timeline.tick(now);
  updateLabelVisibility();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});
