// Writes the patterned finishes (src/finishes.js) as PNGs to public/textures/,
// for the 3D page and Blender. Runs by itself before `npm run dev`, `npm run build`
// and `npm run blender`.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { FINISHES, textureFiles } from '../src/finishes.js';
import { drawTexture } from '../src/textures.js';

const out = new URL('../public/textures/', import.meta.url);

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
}

// One byte per pixel: a palette index, or a grey level without a palette.
function png(width, height, pixels, palette) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, palette ? 3 : 0], 8);
  const rows = Buffer.alloc((width + 1) * height);
  for (let j = 0; j < height; j++) { // PNG starts at the top row
    rows.set(pixels.subarray((height - 1 - j) * width, (height - j) * width), j * (width + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...(palette ? [chunk('PLTE', Buffer.from(palette))] : []),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(out, { recursive: true });
let [count, changed] = [0, 0];
for (const [name, finish] of Object.entries(FINISHES)) {
  if (!finish.pattern) continue;
  const { width, height, shade, relief, palette } = drawTexture(finish);
  const files = textureFiles(name);
  const images = [[files.color, png(width, height, shade, palette)]];
  if (relief) images.push([files.relief, png(width, height, relief)]);
  for (const [file, data] of images) {
    count++;
    // Only touch what changed, in one go: the page or Blender may be reading it.
    const path = new URL(file, out);
    if (existsSync(path) && readFileSync(path).equals(data)) continue;
    writeFileSync(new URL(`${file}.tmp`, out), data);
    renameSync(new URL(`${file}.tmp`, out), path);
    changed++;
  }
}
console.log(`public/textures: ${count} images, ${changed} changed`);
