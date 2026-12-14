(() => {
  'use strict';
  const cue = document.querySelector('.cue');
  if (!cue) return;
  const stage = document.querySelector('.stage');
  const back = document.querySelector('.back');
  const dark = document.querySelector('meta[name="theme-color"]');
  const ink = dark.content;
  let player, originalPosition;
  function close() {
    if (!player) return;
    player.remove();
    player = null;
    cue.hidden = false;
    back.hidden = true;
    document.body.classList.remove('projecting');
    dark.content = ink;
    cue.focus({preventScroll:true});
    window.scrollTo(0,originalPosition);
  }
  cue.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // Local standalone proofs cannot send the HTTPS referrer required by YouTube.
    if (!/^https?:$/.test(location.protocol)) return;
    e.preventDefault();
    originalPosition = window.scrollY;
    player = document.createElement('iframe');
    player.title = cue.dataset.title;
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.src = cue.dataset.embed;
    cue.hidden = true;
    back.hidden = false;
    document.body.classList.add('projecting');
    dark.content = '#141310';
    stage.appendChild(player);
    back.focus({preventScroll:true});
    window.scrollTo(0, Math.max(0, stage.getBoundingClientRect().top + window.scrollY - 24));
  });
  back.addEventListener('click',close);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  window.addEventListener('pagehide',close);
})();
