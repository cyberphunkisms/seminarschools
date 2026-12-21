(() => {
  const stage = document.querySelector('[data-player]');
  if (!stage) return;
  const v = stage.querySelector('video'), toggle = stage.querySelector('button');
  const still = stage.querySelector('[data-still]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gif = stage.dataset.gif;
  const progress = stage.querySelector('progress');
  let useImage = false, moving = false, requested = false, attempt = 0;
  function state(on) {
    moving = on;
    stage.classList.toggle('playing', on);
    toggle.setAttribute('aria-label', on ? 'Pause animation' : 'Play animation');
    toggle.title = toggle.getAttribute('aria-label');
    toggle.querySelector('span').textContent = on ? 'Pause' : 'Play';
  }
  function showGif(on) {
    useImage = true;
    requested = on;
    v.autoplay = false;
    if (!v.paused) v.pause();
    v.hidden = true;
    still.src = on ? gif : v.poster;
    still.hidden = false;
    if (progress) progress.hidden = true;
    state(on);
  }
  function run() {
    if (useImage) return showGif(true);
    requested = true;
    const id = ++attempt;
    v.muted = true;
    const p = v.play();
    if (p) p.catch(err => {
      // An older play request can settle after a pause or a manual retry.
      if (id !== attempt || !requested || useImage) return;
      if (err.name === 'NotSupportedError') showGif(!document.hidden);
      else if (v.paused) pause();
    });
  }
  function pause() {
    requested = false;
    ++attempt;
    if (useImage) return showGif(false);
    v.autoplay = false;
    v.pause();
    state(false);
  }
  function change() { if(moving) pause(); else run(); }
  v.addEventListener('play', () => {
    if (!requested || useImage) v.pause();
    else if (!v.paused) state(true);
  });
  v.addEventListener('pause', () => { if (!useImage && v.paused) state(false); });
  v.addEventListener('error', () => { if (!useImage) showGif(requested && !document.hidden); });
  v.addEventListener('timeupdate', () => { if(progress && v.duration) progress.value = v.currentTime / v.duration; });
  toggle.addEventListener('click', change);
  v.addEventListener('click', change);
  still.addEventListener('click', change);
  v.controls = false; toggle.hidden = false;
  state(false);
  function preference() {
    v.autoplay = !motion.matches;
    if(motion.matches) pause();
    else run();
  }
  if (motion.addEventListener) motion.addEventListener('change', preference);
  else motion.addListener(preference);
  if(v.error) showGif(false);
  preference();
})();
