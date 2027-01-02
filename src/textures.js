// Draws the patterned finishes (see finishes.js) as images that repeat without
// seams. Every pixel is a shade from 0 to 1, looked up in the finish's colours.
// Row 0 is the bottom one. Returns { width, height, shade, relief, palette }.

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (t) => t * t * (3 - 2 * t);

// Smooth noise (0 to 1) over x and y from 0 to 1, repeating, with nx × ny bumps.
function noise(nx, ny, rand) {
  const grid = Float32Array.from({ length: nx * ny }, rand);
  return (x, y) => {
    const [gx, gy] = [mod(x, 1) * nx, mod(y, 1) * ny];
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [smooth(gx - i), smooth(gy - j)];
    const at = (a, b) => grid[mod(b, ny) * nx + mod(a, nx)];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
}

// Each takes the finish and random numbers, and returns a function from a
// point (meters) to [shade, relief].
const PATTERNS = {
  // Strip parquet: strips side by side along y, cut into staggered boards.
  // `whole` boards have no joints.
  planks({ size: [w, h], strip, whole }, rand) {
    const columns = Array.from({ length: Math.round(w / strip) }, () => {
      const count = whole ? 1 : 4 + Math.floor(rand() * 2);
      const start = rand() * h;
      return Array.from({ length: count }, (_, i) => ({
        from: start + ((i + (rand() - 0.5) * 0.35) * h) / count, tone: rand(), shift: rand(),
      }));
    });
    const fine = noise(256, 20, rand);
    const broad = noise(48, 5, rand);
    return (x, y) => {
      const c = Math.min(columns.length - 1, Math.floor(x / strip));
      const boards = columns[c];
      // The board whose start is the nearest one below y.
      let board = boards[0];
      let along = Infinity;
      for (const b of boards) if (mod(y - b.from, h) < along) [board, along] = [b, mod(y - b.from, h)];
      const side = Math.min(x - c * strip, (c + 1) * strip - x);
      const joint = !whole && Math.min(side, along) < 0.0012 ? 0.22 : 0;
      const grain = (fine(x / w + board.shift, y / h + board.shift) - 0.5) * 0.16
        + (broad(x / w + board.shift, y / h + board.shift) - 0.5) * 0.22;
      return [0.5 + (board.tone - 0.5) * 0.42 + grain - joint, 0];
    };
  },

  tiles({ size: [w, h], tile: [tw, th], offset: [ox, oy] = [0, 0], grout, mottle = 0, stagger, diagonal }, rand) {
    const tones = Array.from({ length: 64 }, rand);
    const cloud = noise(18, 18, rand);
    const speck = noise(90, 90, rand);
    return (x, y) => {
      let [p, q] = diagonal ? [(x + y) / Math.SQRT2, (x - y) / Math.SQRT2] : [x - ox, y - oy];
      if (stagger && mod(Math.floor(p / tw), 2)) q += th / 2;
      const [i, j] = [Math.floor(p / tw), Math.floor(q / th)];
      const edge = Math.min(p - i * tw, (i + 1) * tw - p, q - j * th, (j + 1) * th - q);
      const inside = smooth(clamp(edge / grout)); // grout on both sides of the joint
      // The same tile on both sides of the image's seam must get the same tone.
      const cx = mod(diagonal ? ((i + j + 1) * tw) / Math.SQRT2 : (i + 0.5) * tw, w);
      const cy = mod(diagonal ? ((i - j) * tw) / Math.SQRT2 : (j + 0.5) * th - (stagger && mod(i, 2) ? th / 2 : 0), h);
      const tone = tones[mod(Math.round((cx / w) * 24) * 7 + Math.round((cy / h) * 24) * 5, 64)];
      const clouds = cloud(x / w, y / h) * 0.65 + speck(x / w, y / h) * 0.35;
      const body = tone * (1 - mottle) + clouds * mottle;
      return [inside * (0.5 + 0.5 * clamp(body)), inside];
    };
  },

  // Overlapping trowel strokes of slightly different greys.
  plaster({ size: [w, h] }, rand) {
    const strokes = Array.from({ length: 260 }, () => {
      const angle = rand() * Math.PI;
      return {
        x: rand() * w, y: rand() * h, cos: Math.cos(angle), sin: Math.sin(angle),
        a: 0.1 + rand() * 0.14, b: 0.04 + rand() * 0.07, tone: rand() - 0.5,
      };
    });
    const broad = noise(5, 5, rand);
    const fine = noise(40, 40, rand);
    const near = (d, n) => mod(d + n / 2, n) - n / 2;
    return (x, y) => {
      let shade = 0.5;
      const wobble = (fine(x / w, y / h) - 0.5) * 0.5;
      for (const s of strokes) {
        const [dx, dy] = [near(x - s.x, w), near(y - s.y, h)];
        const d = Math.hypot((dx * s.cos + dy * s.sin) / s.a, (dy * s.cos - dx * s.sin) / s.b) + wobble;
        if (d < 1) shade += (0.5 + s.tone * 0.6 - shade) * smooth(1 - d) * 0.75;
      }
      return [shade + (broad(x / w, y / h) - 0.5) * 0.45 + (fine(x / w, y / h) - 0.5) * 0.08, 0];
    };
  },

  herringbone() {
    return (x, y) => {
      const zigzag = Math.abs(mod(x, 0.04) / 0.04 - 0.5) * 0.04;
      const r = 0.5 + 0.5 * Math.sin(((y + zigzag) / 0.008) * 2 * Math.PI);
      return [r, r];
    };
  },

  ribs() {
    return (x) => {
      const r = 0.5 + 0.5 * Math.sin((x / 0.008) * 2 * Math.PI);
      return [r, r];
    };
  },

  rough({ size: [w, h] }, rand) {
    const [a, b] = [noise(60, 40, rand), noise(120, 90, rand)];
    return (x, y) => {
      const r = a(x / w, y / h) * 0.6 + b(x / w, y / h) * 0.4;
      return [r, r];
    };
  },

  // Plain weave of uneven yarn: threads across and along take turns on top, and
  // each is lighter or darker for most of a centimetre at a time.
  weave({ size: [w, h], thread }, rand) {
    const [nx, ny] = [Math.round(w / thread), Math.round(h / thread)];
    const along = noise(nx, Math.round(ny / 5), rand);
    const across = noise(Math.round(nx / 5), ny, rand);
    return (x, y) => {
      const [p, q] = [(x / w) * nx, (y / h) * ny];
      const upright = mod(Math.floor(p) + Math.floor(q), 2) === 0;
      const yarn = upright ? along(x / w, y / h) : across(x / w, y / h);
      const round = Math.sin(mod(upright ? p : q, 1) * Math.PI); // high in the thread's middle
      return [0.5 + (yarn - 0.5) * 1.1 + (round - 0.64) * 0.25, round];
    };
  },

  // Winding stems with pairs of leaves, lighter than the background.
  leaves({ size: [w, h] }, rand) {
    const stem = (x0, y) => x0 + 0.03 * Math.sin((y / h) * 2 * Math.PI + x0 * 40);
    const stems = [w * 0.17, w * 0.5, w * 0.83];
    const leaves = stems.flatMap((x0, k) => Array.from({ length: 14 }, (_, i) => {
      const y = mod(((Math.floor(i / 2) + k / 3) * h) / 7, h);
      const side = i % 2 ? 1 : -1;
      const angle = Math.PI / 2 - side * (0.75 + rand() * 0.35);
      const length = 0.034 + rand() * 0.009;
      return { x: stem(x0, y) + Math.cos(angle) * length, y: y + Math.sin(angle) * length, angle, length };
    }));
    const near = (d, n) => mod(d + n / 2, n) - n / 2;
    return (x, y) => {
      let edge = Infinity; // below 1 inside a leaf or a stem
      for (const x0 of stems) edge = Math.min(edge, Math.abs(near(x - stem(x0, y), w)) / 0.0022);
      for (const l of leaves) {
        const [dx, dy] = [near(x - l.x, w), near(y - l.y, h)];
        const a = (dx * Math.cos(l.angle) + dy * Math.sin(l.angle)) / l.length;
        const b = (dy * Math.cos(l.angle) - dx * Math.sin(l.angle)) / 0.017;
        if (Math.abs(a) < 1) edge = Math.min(edge, Math.abs(b) / (1 - a * a) ** 0.8);
      }
      return [clamp((1.08 - edge) / 0.16), 0];
    };
  },
};

// 256 colours from the first to the last, evenly spaced.
function palette(colors) {
  const channel = (c, k) => (c >> (16 - 8 * k)) & 255;
  return Uint8Array.from({ length: 768 }, (_, n) => {
    const t = (Math.floor(n / 3) / 255) * (colors.length - 1);
    const i = Math.min(colors.length - 2, Math.floor(t));
    return Math.round(channel(colors[i], n % 3) * (1 - t + i) + channel(colors[i + 1], n % 3) * (t - i));
  });
}

export function drawTexture(finish) {
  const [width, height] = finish.pixels;
  const at = PATTERNS[finish.pattern](finish, random(7));
  const shade = new Uint8Array(width * height);
  const relief = finish.relief ? new Uint8Array(width * height) : null;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const [s, r] = at(((i + 0.5) / width) * finish.size[0], ((j + 0.5) / height) * finish.size[1]);
      shade[j * width + i] = Math.round(clamp(s) * 255);
      if (relief) relief[j * width + i] = Math.round(clamp(r) * 255);
    }
  }
  return { width, height, shade, relief, palette: palette(finish.colors) };
}
