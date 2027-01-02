// Every material that the 3D page and Blender share. Sizes are in meters.

// Plain materials of the building itself.
export const MATERIALS = {
  inner: { color: 0xf0efec, roughness: 0.9, metalness: 0 }, // the walls' cores, seen only in doorways
  fixture: { color: 0xeeeae2, roughness: 0.5, metalness: 0 },
  door: { color: 0x6b4a2e, roughness: 0.6, metalness: 0 },
  handle: { color: 0xc8c8c8, roughness: 0.3, metalness: 0.8 },
  oak: { color: 0xb98f62, roughness: 0.45, metalness: 0 }, // the floor slabs in Blender
  doorInside: { color: 0xe6e5e2, roughness: 0.5, metalness: 0 }, // the front door's
  pine: { color: 0xbd8549, roughness: 0.3, metalness: 0 }, // the stairs, varnished
};

// What covers the walls, floors and ceilings. Colours are sampled from the
// seller's photos and corrected by nearby white paint, so they're estimates, not
// paint codes. Rooms pick theirs in house-data.js (`finish` on a zone).
//
// A finish is a plain `color`, or a `pattern` that textures.js draws:
//   size: how much wall or floor one image covers; pixels: the image's size
//   colors: dark to light; for tiles, the first one is the grout
//   offset: how far the tiles' joints are from the wall's u or v = 0, and from the floor
//   relief: height of the surface's bumps, if it has any
const OAK = {
  pattern: 'planks', size: [1.05, 2.1], pixels: [512, 1024], strip: 0.07, roughness: 0.4,
};
export const FINISHES = {
  ceiling: { color: 0xeeeeec, roughness: 0.95 },
  white: { color: 0xe9e8e6, roughness: 0.85 },
  'light-grey': { color: 0xbcbcc1, roughness: 0.9 },
  navy: { color: 0x2b303e, roughness: 0.8 },
  sage: { color: 0xa5a79f, roughness: 0.9 },
  greige: { color: 0xb3a598, roughness: 0.9 },
  plaster: {
    pattern: 'plaster', size: [2, 2], pixels: [512, 512], roughness: 0.85,
    colors: [0x8c8b89, 0xa9a5a2, 0xc2c1c0],
  },
  'pink-greige': {
    pattern: 'herringbone', size: [0.16, 0.16], pixels: [128, 128], roughness: 0.9, relief: 0.0006,
    colors: [0xbfb2ac, 0xc7bab4],
  },
  peach: {
    pattern: 'ribs', size: [0.16, 0.16], pixels: [128, 128], roughness: 0.9, relief: 0.0006,
    colors: [0xc8b3a7, 0xd2bdb1],
  },
  'textured-white': {
    pattern: 'rough', size: [0.5, 0.5], pixels: [256, 256], roughness: 0.85, relief: 0.001,
    colors: [0xd6d4d5, 0xe2e1e2],
  },
  'leaf-wallpaper': {
    pattern: 'leaves', size: [0.5, 0.5], pixels: [512, 512], roughness: 0.8,
    colors: [0x3f9cb4, 0x76adbb],
  },
  oak: { ...OAK, colors: [0x8f6334, 0xc29256, 0xdcb680] },
  'oak-board': { // one wide board along the edge of the parquet
    ...OAK, size: [0.5, 2.1], pixels: [256, 1024], strip: 0.5, whole: true, colors: [0x86592e, 0xb18249, 0xc8995d],
  },
  'oak-red': { ...OAK, colors: [0x93694a, 0xc49c7a, 0xd9b99b] },
  'black-tiles': {
    pattern: 'tiles', size: [0.4, 0.4], pixels: [512, 512], tile: [0.1, 0.1], grout: 0.003,
    roughness: 0.35, relief: 0.001, colors: [0x9a9aa0, 0x2b2c34, 0x3a3946],
  },
  'hall-tiles': { // every other row, along the hall, shifted by half a tile
    pattern: 'tiles', stagger: true, size: [1.32, 1.32], pixels: [512, 512], tile: [0.33, 0.33], grout: 0.005, mottle: 0.5,
    roughness: 0.6, relief: 0.001, colors: [0x8d8078, 0xaf9e95, 0xbcada3],
  },
  'white-tiles': { // the toilet's
    pattern: 'tiles', size: [0.8, 0.8], pixels: [512, 512], tile: [0.2, 0.2], grout: 0.004,
    roughness: 0.25, relief: 0.001, colors: [0xc4c4c6, 0xe6e6e8, 0xededef],
  },
  'charcoal-tiles': {
    pattern: 'tiles', size: [0.8, 0.8], pixels: [512, 512], tile: [0.2, 0.2], grout: 0.004, mottle: 1,
    roughness: 0.5, relief: 0.001, colors: [0x8a8785, 0x433e3e, 0x5f5959],
  },
  'bath-tiles': { // the joints on the left wall are where they are in the seller's photo
    pattern: 'tiles', size: [0.8, 0.5], pixels: [512, 320], tile: [0.4, 0.25], offset: [0.11, 0.05], grout: 0.003,
    roughness: 0.2, relief: 0.0008, colors: [0xbab5b1, 0xdfdad7, 0xe5e0dd],
  },
  'bath-border': { // a low row of cut floor tiles along the walls
    pattern: 'tiles', size: [0.6, 0.1], pixels: [512, 86], tile: [0.15, 0.05], grout: 0.003, mottle: 0.5,
    roughness: 0.5, colors: [0x8f8880, 0xa39b93, 0xb5ada6],
  },
  'bath-floor-tiles': { // laid diagonally
    pattern: 'tiles', diagonal: true, size: [0.15 * Math.SQRT2 * 3, 0.15 * Math.SQRT2 * 3], pixels: [512, 512],
    tile: [0.15, 0.15], grout: 0.004, mottle: 0.5,
    roughness: 0.4, relief: 0.001, colors: [0xa39c94, 0xd9d2cf, 0xe4deda],
  },
  'laundry-tiles': { // every other row shifted by half a tile
    pattern: 'tiles', stagger: true, size: [1.2, 1.2], pixels: [512, 512], tile: [0.3, 0.3], grout: 0.004,
    roughness: 0.4, relief: 0.001, colors: [0xa9a9ab, 0xd8d8da, 0xe0e0e2],
  },
  // Furniture (furniture-data.js)
  'rocco-grey': { // the sofa's woven fabric: #7f7f7f on average in Mio's photos
    pattern: 'weave', size: [0.3, 0.3], pixels: [512, 512], thread: 0.0015, roughness: 0.95, relief: 0.0006,
    colors: [0x4a4a4b, 0x7f7f7f, 0xb4b4b3],
  },
};

// A patterned finish's image files, written by scripts/textures.js.
export const textureFiles = (name) => ({
  color: FINISHES[name].pattern ? `${name}.png` : null,
  relief: FINISHES[name].relief ? `${name}-relief.png` : null,
});
