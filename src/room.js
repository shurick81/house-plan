// Room demo: the room modeled in Blender (blender-demo/room.py), exported as
// glTF and lit live in the browser. Blender is Z-up and glTF is Y-up, so a
// Blender point (x, y, z) is (x, z, -y) here: the window wall is at z = -4.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const ROOM = { width: 4, depth: 4, height: 2.6 };
const WINDOW = { x0: 1.2, x1: 2.8, y0: 0.9, y1: 2.2 }; // in the back wall, z = -4
const BULB = new THREE.Vector3(0.55, 1.42, -3.1);
// The Blender camera: 20 mm lens on a 36 mm sensor, 16:9 render.
const BLENDER_CAMERA = {
  position: new THREE.Vector3(3.6, 1.45, -0.35),
  target: new THREE.Vector3(1.4, 1.0, -3.4),
  hFov: 2 * Math.atan(18 / 20),
  aspect: 16 / 9,
};
const INSIDE_MARGIN = 0.15; // keep the camera this far from walls, floor and ceiling

const MODES = {
  day: {
    sun: 4,
    sky: 0x9cc3e6,
    ground: 0x7d8f5e,
    windowGlow: 5,
    windowColor: 0xdfeaf7,
    hemi: 1.1,
    lamp: false,
  },
  evening: {
    sun: 0,
    sky: 0x1d2c4a,
    ground: 0x141a12,
    windowGlow: 0.15,
    windowColor: 0x5a78b0,
    hemi: 0.03,
    lamp: true,
  },
};
const LAMP_CANDELA = 9;

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();

const camera = new THREE.PerspectiveCamera(50, 1, 0.02, 500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.minDistance = 0.3;
controls.maxDistance = 4;

// ---------- lights ----------

const sun = new THREE.DirectionalLight(0xfff4e5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.target.position.set(ROOM.width / 2, 0, -ROOM.depth / 2);
scene.add(sun, sun.target);

// Soft daylight from the window opening: stands in for the sky light that
// Cycles traces through the glass and bounces around the room.
RectAreaLightUniformsLib.init();
const windowLight = new THREE.RectAreaLight(
  0xffffff, 1, WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0
);
windowLight.position.set((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -ROOM.depth + 0.02);
windowLight.lookAt(windowLight.position.x, windowLight.position.y, 0);
scene.add(windowLight);

// Light bounced off the walls, roughly: warm from below, cool from above.
const hemi = new THREE.HemisphereLight(0xdfe6ee, 0x8a6a4a, 0.3);
scene.add(hemi);

const bulb = new THREE.PointLight(0xffb870, LAMP_CANDELA, 0, 2);
bulb.position.copy(BULB);
bulb.castShadow = true;
bulb.shadow.mapSize.set(1024, 1024);
bulb.shadow.bias = -0.002;
bulb.shadow.camera.near = 0.05;
scene.add(bulb);
// The lamp's light bounced around the room
const lampBounce = new THREE.HemisphereLight(0xffc890, 0x8a5a30, 0);
scene.add(lampBounce);

// Outside: ground beyond the window
const outside = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ roughness: 1 })
);
outside.rotation.x = -Math.PI / 2;
outside.position.y = -0.25;
outside.receiveShadow = true;
scene.add(outside);

// ---------- materials the glTF can't carry ----------

// Blender's procedural floor texture doesn't export, so the planks are drawn
// here: 18 cm wide, staggered lengths, each a slightly different shade.
function plankTexture() {
  const size = 1024; // covers 2 × 2 m
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pxPerM = size / 2;
  const plankW = 0.18 * pxPerM;
  const rows = Math.ceil(size / plankW);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 1.2 * pxPerM;
    while (x < size) {
      const len = (0.9 + rand() * 1.2) * pxPerM;
      const l = 44 + rand() * 12;
      ctx.fillStyle = `hsl(30, ${32 + rand() * 10}%, ${l}%)`;
      ctx.fillRect(x, r * plankW, len, plankW);
      // grain
      ctx.strokeStyle = `hsla(25, 50%, ${l - 10}%, 0.25)`;
      ctx.lineWidth = 1;
      for (let g = 0; g < 7; g++) {
        const y = r * plankW + rand() * plankW;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len / 3, y + (rand() - 0.5) * 6, x + (2 * len) / 3, y + (rand() - 0.5) * 6, x + len, y);
        ctx.stroke();
      }
      // joints
      ctx.fillStyle = 'rgba(40, 22, 10, 0.55)';
      ctx.fillRect(x, r * plankW, 2, plankW);
      x += len;
    }
    ctx.fillRect(0, r * plankW, size, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

// UVs in meters from the floor's top view, so the texture tiles every 2 m.
function planarUVs(geometry) {
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / 2;
    uv[i * 2 + 1] = pos.getZ(i) / 2;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const shadeMaterial = new THREE.MeshStandardMaterial({
  color: 0xe8dcc4,
  roughness: 1,
  side: THREE.DoubleSide,
  emissive: 0xffc27a,
});

// ---------- load the room ----------

// GLTFLoader turns spaces in names into underscores: 'Lamp shade' is 'Lamp_shade'.
let glass;
function loadRoom(onLoad) {
  const loader = new GLTFLoader();
  // A host that can't serve .glb files can embed the model in the page as base64.
  const embedded = window.ROOM_GLB_BASE64;
  if (embedded) {
    const bytes = Uint8Array.from(atob(embedded), (c) => c.charCodeAt(0));
    loader.parse(bytes.buffer, '', onLoad);
  } else {
    loader.load('room/room.glb', onLoad);
  }
}
loadRoom((gltf) => {
  const room = gltf.scene;
  const imported = [];
  room.traverse((obj) => {
    if (obj.isLight) imported.push(obj); // lit here instead
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  imported.forEach((light) => light.removeFromParent());

  const floor = room.getObjectByName('Floor');
  planarUVs(floor.geometry);
  floor.material = floor.material.clone();
  floor.material.map = plankTexture();
  floor.material.color.set(0xffffff);

  const shade = room.getObjectByName('Lamp_shade');
  shade.traverse((o) => {
    if (o.isMesh) {
      o.material = shadeMaterial;
      o.castShadow = false; // real linen lets light through
    }
  });
  room.getObjectByName('Lamp_pole').castShadow = false;

  glass = room.getObjectByName('Glass');
  glass.castShadow = false;
  glass.material.transparent = true;
  glass.material.opacity = 0.15;
  glass.material.transmission = 0; // plain see-through glass is cheaper and looks the same here

  scene.add(room);
  resetView();
});

// ---------- controls ----------

const dirInput = document.getElementById('sun-dir');
const heightInput = document.getElementById('sun-height');
const lampInput = document.getElementById('lamp');
const compareButton = document.getElementById('compare');
const renderFigure = document.getElementById('render');
const renderImg = renderFigure.querySelector('img');
let mode = 'day';

function updateSun() {
  const az = THREE.MathUtils.degToRad(+dirInput.value);
  const el = THREE.MathUtils.degToRad(+heightInput.value);
  // Azimuth 0 shines straight in through the window; positive comes from the right.
  const towardsSun = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  sun.position.copy(sun.target.position).addScaledVector(towardsSun, 15);
  document.getElementById('sun-dir-label').textContent = `${dirInput.value}°`;
  document.getElementById('sun-height-label').textContent = `${heightInput.value}°`;
}

function updateLamp() {
  const on = lampInput.checked;
  bulb.intensity = on ? LAMP_CANDELA : 0;
  bulb.castShadow = on;
  lampBounce.intensity = on ? 0.25 : 0;
  shadeMaterial.emissiveIntensity = on ? 2.5 : 0;
}

function setMode(next) {
  mode = next;
  const m = MODES[mode];
  sun.intensity = m.sun;
  sun.castShadow = m.sun > 0;
  scene.background.set(m.sky);
  outside.material.color.set(m.ground);
  windowLight.intensity = m.windowGlow;
  windowLight.color.set(m.windowColor);
  hemi.intensity = m.hemi;
  lampInput.checked = m.lamp;
  dirInput.disabled = heightInput.disabled = m.sun === 0;
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  renderImg.src = `room/blender-${mode}.jpg`;
  updateLamp();
}

function resetView() {
  camera.position.copy(BLENDER_CAMERA.position);
  controls.target.copy(BLENDER_CAMERA.target);
  controls.update();
}

document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
lampInput.addEventListener('change', updateLamp);
dirInput.addEventListener('input', updateSun);
heightInput.addEventListener('input', updateSun);
compareButton.addEventListener('click', () => {
  const show = renderFigure.hidden;
  renderFigure.hidden = !show;
  compareButton.setAttribute('aria-pressed', show);
  compareButton.textContent = show ? 'Back to live view' : 'Show Blender render';
  if (show) {
    // The render uses Blender's default sun and camera
    dirInput.value = 20;
    heightInput.value = 32;
    updateSun();
    resetView();
  }
});

// ---------- size and loop ----------

// Match the Blender camera's field of view, cropped the same way the render
// image is (object-fit: cover), so the comparison lines up.
function resize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  const aspect = w / h;
  const renderVFov = 2 * Math.atan(Math.tan(BLENDER_CAMERA.hFov / 2) / BLENDER_CAMERA.aspect);
  camera.fov = THREE.MathUtils.radToDeg(
    aspect >= BLENDER_CAMERA.aspect ? 2 * Math.atan(Math.tan(BLENDER_CAMERA.hFov / 2) / aspect) : renderVFov
  );
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

const min = new THREE.Vector3(INSIDE_MARGIN, INSIDE_MARGIN, -ROOM.depth + INSIDE_MARGIN);
const max = new THREE.Vector3(ROOM.width - INSIDE_MARGIN, ROOM.height - INSIDE_MARGIN, -INSIDE_MARGIN);
renderer.setAnimationLoop(() => {
  controls.update();
  camera.position.clamp(min, max); // stay inside the room
  renderer.render(scene, camera);
});

resize();
updateSun();
// room.html?mode=evening opens at dusk
setMode(new URLSearchParams(location.search).get('mode') === 'evening' ? 'evening' : 'day');
