// The furniture to choose from on the furniture page. Sizes are in centimetres.
//
// Each piece has its own frame: the origin is its back-left corner on the floor,
// as seen standing in front of it; x runs to the right, y from the back toward
// the front, and z up. `build` picks its builder in furniture.js.
//   outline: what it covers on the floor, as [x, y] corners in order
//   measures: the lines to draw with their length, from one [x, y, z] to another
//     (labelAt: how far along the line its label is, if not halfway)
export const FURNITURE = [
  {
    id: 'sofa',
    name: 'Sofa',
    product: 'Mio County, 3-seater with chaise and divan',
    article: 'M1780254',
    link: 'https://www.mio.se/p/county-3-sits-soffa-med-schaslong-vanster-och-divan-hoger/31979?id=M1780254',
    build: 'county-sofa',
    size: [317, 221, 85],
    outline: [[0, 0], [317, 0], [317, 221], [225, 221], [225, 95], [85, 95], [85, 153], [0, 153]],
    // The section widths are calculated; the heights of the frame's back and the
    // armrest, and how far the right side's backrest reaches, are estimates.
    chaise: { width: 85, depth: 153 },
    middle: { width: 140, depth: 95, seatDepth: 58 },
    divan: { width: 92, depth: 221, backTo: 150 },
    legHeight: 15,
    seatHeight: 45,
    armHeight: 62,
    materials: {
      fabric: { finish: 'rocco-grey' },
      legs: { color: 0xb08d64, roughness: 0.55 }, // light oak
      supports: { color: 0x1a1a1a, roughness: 0.6 },
    },
    facts: [
      ['Size', '317 × 221 × 85 cm'],
      ['Seat height', '45 cm'],
      ['Seat depth', '58 cm, chaise 119 cm'],
      ['Fabric', 'Rocco grey 570'],
      ['Legs', 'Light oak, 15 cm'],
    ],
    measures: [
      { from: [0, 237, 0], to: [317, 237, 0] },
      { from: [337, 0, 0], to: [337, 221, 0], labelAt: 0.88 },
      { from: [-16, 0, 0], to: [-16, 153, 0] },
      { from: [85, 165, 0], to: [225, 165, 0] },
      { from: [-16, 0, 0], to: [-16, 0, 85] },
    ],
  },
  {
    id: 'bed',
    name: 'Storage bed',
    product: 'IKEA SLÄKT, bed frame with storage and slatted base',
    article: '292.919.56',
    link: 'https://www.ikea.com/se/sv/p/slaekt-saengstomme-m-foervaring-ribbotten-vit-s29291956/',
    build: 'slakt-bed',
    size: [206, 96, 89],
    outline: [[0, 0], [206, 0], [206, 96], [0, 96]],
    // The heights between the floor and the top, the boards' thicknesses and the
    // mattress are estimates from IKEA's pictures.
    footHeight: 71,
    shelf: { width: 42, depth: 35, height: 24 }, // height: its top
    plinth: 5,
    rail: [48.5, 63], // bottom and top
    drawerHeight: 19,
    mattress: { size: [200, 90], top: 69 },
    materials: {
      white: { color: 0xd6d6d3, roughness: 0.5 },
      inside: { color: 0x17171a, roughness: 1 },
      bolts: { color: 0xa9abad, roughness: 0.35, metalness: 0.9 },
      mattress: { color: 0xd3d1cc, roughness: 0.95 },
    },
    facts: [
      ['Size', '206 × 96 × 89 cm'],
      ['Footboard', '71 cm high'],
      ['Drawers', '4, inside 72 × 57 × 14 cm'],
      ['Drawer open', '129 cm deep in total'],
      ['Shelves', '42 cm wide, 35 cm deep'],
      ['Mattress', '90 × 200 cm, sold separately'],
      ['Colour', 'White'],
    ],
    measures: [
      { from: [0, 112, 0], to: [206, 112, 0] },
      { from: [-16, 0, 0], to: [-16, 96, 0] },
      { from: [-16, 0, 0], to: [-16, 0, 89] },
      { from: [222, 96, 0], to: [222, 96, 71] },
    ],
  },
];
