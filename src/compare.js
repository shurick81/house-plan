// The photo comparison: a prerendered Blender image and the real photo on top
// of the 3D view, with a slider that fades from one to the other.
export function createCompare() {
  const root = document.getElementById('compare');
  const render = document.getElementById('compare-render');
  const photo = document.getElementById('compare-photo');
  const slider = document.getElementById('compare-slider');

  const mix = () => {
    photo.style.opacity = String(slider.value / 100);
  };
  slider.addEventListener('input', mix);
  mix();

  const load = ({ name, title }) => {
    render.src = `./views/${name}-render.jpg`;
    render.alt = `Blender render of ${title}`;
    photo.src = `./views/${name}-photo.jpg`;
    photo.alt = `Photo of ${title}`;
  };

  let shown = null;
  return {
    load, // ahead of showing it, so the images are there in time
    // Shows a view from photo-view.js, or nothing for null.
    show(view) {
      if (view === shown) return;
      shown = view;
      if (shown) {
        load(shown);
        slider.value = '0'; // start at the render, closest to the 3D view
        mix();
      }
      root.inert = !shown;
      document.body.classList.toggle('comparing', Boolean(shown));
    },
  };
}
