import { PHOTO_VIEW } from './photo-view.js';

// The photo comparison: the prerendered Blender image and the real photo on
// top of the 3D view, with a slider that fades from one to the other.
export function createCompare() {
  const root = document.getElementById('compare');
  const photo = document.getElementById('compare-photo');
  const slider = document.getElementById('compare-slider');

  document.getElementById('compare-render').src = `./views/${PHOTO_VIEW.name}-render.jpg`;
  photo.src = `./views/${PHOTO_VIEW.name}-photo.jpg`;

  const mix = () => {
    photo.style.opacity = String(slider.value / 100);
  };
  slider.addEventListener('input', mix);
  mix();

  let shown = false;
  return {
    show(value) {
      if (value === shown) return;
      shown = value;
      if (shown) {
        slider.value = '0'; // start at the render, closest to the 3D view
        mix();
      }
      root.inert = !shown;
      document.body.classList.toggle('comparing', shown);
    },
  };
}
