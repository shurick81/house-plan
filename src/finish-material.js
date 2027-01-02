import * as THREE from 'three';
import { FINISHES, textureFiles } from './finishes.js';

// A finish from finishes.js as a three.js material, for faces with UVs in meters.
export function finishMaterial(name) {
  const { color, roughness, relief, size } = FINISHES[name];
  const files = textureFiles(name);
  const load = (file, colorSpace) => {
    const texture = new THREE.TextureLoader().load(`./textures/${file}`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / size[0], 1 / size[1]); // the faces' UVs are in meters
    texture.colorSpace = colorSpace;
    texture.anisotropy = 8; // sharp on floors seen at a shallow angle
    return texture;
  };
  const material = new THREE.MeshStandardMaterial({ color: color ?? 0xffffff, roughness });
  if (files.color) material.map = load(files.color, THREE.SRGBColorSpace);
  if (files.relief) Object.assign(material, { bumpMap: load(files.relief, THREE.NoColorSpace), bumpScale: relief });
  return material;
}
