// The photo comparison: a prerendered Blender image and the real photo on top
// of the 3D view, with a slider that fades from one to the other.

// A file in public/views, with its content's hash (from vite.config.js) in the
// address, so that browsers don't show a saved copy of an older version.
const viewFile = (file) => `./views/${file}?v=${__VIEW_HASHES__[file] ?? ''}`;

export function createCompare() {
  const root = document.getElementById('compare');
  const render = document.getElementById('compare-render');
  const photo = document.getElementById('compare-photo');
  const slider = document.getElementById('compare-slider');

  // Some views also have a silent clip, shown instead of the two pictures.
  const video = document.getElementById('compare-video');
  const videoButton = document.getElementById('compare-video-toggle');
  function showVideo(on) {
    root.classList.toggle('video', on);
    videoButton.textContent = on ? 'Back to photo' : 'Play video';
    if (on) {
      const src = viewFile(`${shown.name}-video.mp4`);
      if (video.getAttribute('src') !== src) video.src = src; // not loaded until asked for
      video.currentTime = 0;
      video.play().catch(() => {}); // stopped before it started
    } else video.pause();
  }
  videoButton.addEventListener('click', () => showVideo(!root.classList.contains('video')));
  video.addEventListener('click', () => (video.paused ? video.play() : video.pause()));

  const mix = () => {
    photo.style.opacity = String(slider.value / 100);
  };
  slider.addEventListener('input', mix);
  mix();

  const load = ({ name, title }) => {
    render.src = viewFile(`${name}-render.jpg`);
    render.alt = `Blender render of ${title}`;
    photo.src = viewFile(`${name}-photo.jpg`);
    photo.alt = `Photo of ${title}`;
  };

  let shown = null;
  return {
    load, // ahead of showing it, so the images are there in time
    // Shows a view from photo-view.js, or nothing for null.
    show(view) {
      if (view === shown) return;
      if (shown) showVideo(false);
      shown = view;
      if (shown) {
        load(shown);
        videoButton.hidden = !shown.video;
        video.setAttribute('aria-label', `Video of ${shown.title}`);
        slider.value = '0'; // start at the render, closest to the 3D view
        mix();
      }
      root.inert = !shown;
      document.body.classList.toggle('comparing', Boolean(shown));
    },
  };
}
