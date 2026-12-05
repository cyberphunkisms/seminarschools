(() => {
  const moduleId = document.body.dataset.moduleId;
  const notesPrefix = `seminar-schools-lesson-${moduleId}-v1/`;
  const fields = [...document.querySelectorAll('[data-note]')];
  const response = document.getElementById('response');
  const count = document.getElementById('sentence-count');
  const storageNotice = document.getElementById('save-indicator');
  const preview = document.querySelector('[data-pilot-note-preview]');
  const previewRows = [...preview.querySelectorAll('[data-note-for]')];
  const comparisons = [...document.querySelectorAll('[data-compare-note]')];
  const minimum = 6;
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en-CA', { granularity: 'sentence' })
    : null;

  function countSentences(text) {
    const normalized = text.replace(/\b(Mr|Mrs|Ms|Dr|Prof)\.(?=\s+\p{L})/gu, '$1');
    const sentences = segmenter
      ? Array.from(segmenter.segment(normalized), ({ segment }) => segment)
      : normalized.match(/.+?[.!?。！？]+['"’”)\]]*(?=\s|$)/gsu) ?? [];
    return sentences.filter((sentence) =>
      /\p{L}/u.test(sentence) && /[.!?。！？]['"’”)\]]*\s*$/u.test(sentence)
    ).length;
  }

  function displayNotes() {
    const sentences = countSentences(response.value);
    count.textContent = `${sentences} ${sentences === 1 ? 'sentence' : 'sentences'} · Minimum ${minimum}`;
    for (const row of previewRows) {
      const note = document.getElementById(row.dataset.noteFor).value.trim();
      row.hidden = !note;
      row.previousElementSibling.hidden = !note;
      row.textContent = note;
    }
    preview.hidden = previewRows.every((row) => row.hidden);
    for (const comparison of comparisons) {
      const original = document.getElementById(comparison.dataset.compareNote);
      const note = original.value.trim();
      const panel = comparison.closest('[data-earlier-answer]');
      if (panel) panel.hidden = !note;
      comparison.textContent = note || (panel ? '' : 'Your answer to Question 3 will appear here.');
    }
  }

  function warnStorage() {
    storageNotice.textContent = 'Notes are available for this visit. Download a copy before leaving.';
  }

  for (const field of fields) {
    const key = notesPrefix + field.name;
    try {
      field.value = localStorage.getItem(key) ?? '';
    } catch {
      warnStorage();
    }
    field.addEventListener('input', () => {
      try {
        localStorage.setItem(key, field.value);
      } catch {
        warnStorage();
      }
      displayNotes();
    });
  }
  displayNotes();

  const clear = document.getElementById('confirm-clear');
  if (clear) {
    clear.addEventListener('click', () => {
      for (const field of fields) {
        field.value = '';
        field.dispatchEvent(new Event('input'));
      }
      document.getElementById('clear-notes').open = false;
      fields[0].focus();
    });
  }

  const clip = document.querySelector('[data-pilot-video]');
  if (!clip) return;
  const screen = clip.querySelector('[data-video-screen]');
  const play = screen.querySelector('[data-video-play]');
  screen.hidden = false;
  play.addEventListener('click', () => {
    const player = document.createElement('iframe');
    const videoId = encodeURIComponent(clip.dataset.pilotVideo);
    const videoURL = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
    videoURL.searchParams.set('autoplay', '1');
    videoURL.searchParams.set('rel', '0');
    if (clip.dataset.clipStart) videoURL.searchParams.set('start', clip.dataset.clipStart);
    if (clip.dataset.clipEnd) videoURL.searchParams.set('end', clip.dataset.clipEnd);
    player.src = videoURL.href;
    player.title = `${document.body.dataset.moduleTitle} excerpt`;
    player.allow = 'autoplay; encrypted-media; picture-in-picture';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    screen.replaceChildren(player);
    player.focus({ preventScroll: true });
  });
})();
