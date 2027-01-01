const icon = (path) =>
  `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="${path}"/></svg>`;
const PLAY_ICON = icon('M4 2.5v11l9.5-5.5z');
const PAUSE_ICON = icon('M3.5 2.5h3v11h-3zM9.5 2.5h3v11h-3z');

// Play/pause + scrub control for a fixed-length timeline.
// Calls onChange(time, playing) whenever the time or play state changes.
// Playing pauses at each of the `stops` (seconds); pressing play again carries on.
export function createTimeline({ duration, stops = [], onChange }) {
  const button = document.getElementById('play');
  const slider = document.getElementById('scrubber');
  const label = document.getElementById('time');

  slider.max = String(duration);
  let time = 0;
  let playing = false; // starts paused
  let last = null;

  function render() {
    slider.value = String(time);
    slider.style.setProperty('--progress', `${(time / duration) * 100}%`);
    label.textContent = `${time.toFixed(1)} / ${duration.toFixed(1)} s`;
    button.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    button.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    onChange(time, playing);
  }

  function setPlaying(value) {
    playing = value;
    // Play from the start again once the end is reached.
    if (playing && time >= duration) time = 0;
    last = null;
    render();
  }

  button.addEventListener('click', () => {
    setPlaying(!playing);
    button.blur(); // so a later Space press isn't also handled as a button click
  });

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    e.preventDefault(); // keep the page from scrolling or the focused button from firing too
    setPlaying(!playing);
  });

  // Dragging the slider pauses and jumps to that moment.
  slider.addEventListener('input', () => {
    playing = false;
    time = Number(slider.value);
    time = stops.find((stop) => Math.abs(time - stop) < 0.3) ?? time; // snap to them
    render();
  });

  // Call once per animation frame.
  function tick(now) {
    if (playing) {
      const before = time;
      if (last !== null) time = Math.min(duration, time + (now - last) / 1000);
      last = now;
      const stop = stops.find((s) => before < s && time >= s);
      if (stop !== undefined) {
        time = stop;
        playing = false;
      }
      if (time >= duration) playing = false;
      render();
    }
  }

  render();
  return {
    tick,
    pause: () => setPlaying(false),
    // Pauses at time t.
    seek(t) {
      playing = false;
      time = Math.max(0, Math.min(duration, t));
      render();
    },
    playFrom(t) {
      time = t;
      setPlaying(true);
    },
    get time() {
      return time;
    },
    get playing() {
      return playing;
    },
  };
}
