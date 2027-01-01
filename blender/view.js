// Renders exactly what a link from the 3D page's "Copy view" button shows, with
// the sun where it is in the link. Run from the project folder (the quotes matter):
//   npm run blender:view -- "https://…/#u=3.38&v=7.44&…" [width] [samples] [exposure]
// Writes blender/views/<camera>.png. Exposure (in stops) is picked if left out.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isInside, linkPose, parseCameraLink } from '../src/camera-link.js';
import { levels } from '../src/house-data.js';
import { sunAt } from '../src/sun.js';

const [link = '', width = '1920', samples = '128', exposure] = process.argv.slice(2);
const view = parseCameraLink(link);
if (!view) {
  console.error('That is not a complete camera link. Put it in quotes: npm run blender:view -- "<link>"');
  process.exit(1);
}

const path = (name) => fileURLToPath(new URL(name, import.meta.url));
const upper = levels()[1];
const cm = (n) => Math.round(n * 100);
const name = `view_u${cm(view.u)}_v${cm(view.v)}_h${cm(view.h)}_t${Math.round(view.turn)}` +
  `_p${Math.round(view.pitch)}_day${view.day}_${String(Math.floor(view.time / 60)).padStart(2, '0')}${String(view.time % 60).padStart(2, '0')}`;
const job = {
  ...view,
  ...linkPose(view),
  sun: sunAt(view.day, view.time),
  inside: isInside(view, upper.floor + upper.ceilingHeight),
  width: Number(width),
  samples: Number(samples),
  exposure: exposure === undefined ? null : Number(exposure),
  output: path(`./views/${name}.png`),
};

mkdirSync(path('./views'), { recursive: true });
const { status, error } = spawnSync(
  'blender',
  ['-b', path('./house.blend'), '--python-exit-code', '1', '-P', path('./view.py'), '--', JSON.stringify(job)],
  { stdio: 'inherit' }
);
if (error) console.error(error.message);
else if (status === 0) console.log(`Wrote ${job.output}`);
process.exit(status ?? 1);
