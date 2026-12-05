const storageKey = 'ran-three-arrows-lesson-v2';
const oldStorageKey = 'ran-three-arrows-lesson-v1';
const stepIds = ['watch', 'analyze', 'check', 'write'];
const pageIds = [...stepIds, 'notes'];
const progress = document.getElementById('progress');
const meter = document.getElementById('progress-meter');
const progressLabel = document.getElementById('progress-label');
const saveIndicator = document.getElementById('save-indicator');
const draftNote = document.getElementById('storage-note');
const writingForm = document.getElementById('writing-form');
const response = document.getElementById('response');
const sentenceCount = document.getElementById('sentence-count');
const writingStatus = writingForm.querySelector('[role="status"]');
const minimumSentences = 6;
const sentenceSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('en-CA', { granularity: 'sentence' })
  : null;
let storageAvailable = true;

function readState(key) {
  let saved;
  try {
    saved = localStorage.getItem(key);
  } catch {
    storageAvailable = false;
    return {};
  }
  try {
    return JSON.parse(saved) ?? {};
  } catch {
    return {};
  }
}

const saved = readState(storageKey);
const state = {
  notes: { ...saved.notes },
  completed: { ...saved.completed },
  visited: {
    watch: Boolean(saved.completed?.watch || saved.completed?.prediction),
    analyze: Boolean(saved.completed?.analyze),
    check: Boolean(saved.completed?.movement || saved.completed?.inference || saved.completed?.comparison || saved.completed?.check),
    write: Boolean(saved.completed?.write || saved.notes?.response),
    ...saved.visited,
  },
  revealed: {
    'reveal-title': Boolean(saved.completed?.prediction),
    'comparison-title': Boolean(saved.completed?.inference),
    'paragraph-prompt': Boolean(saved.notes?.response),
    ...saved.revealed,
  },
};
const former = readState(oldStorageKey);

function showFormerWork() {
  const previous = document.getElementById('previous-notes');
  const fields = [
    ['Observation', former.observation],
    ['Interpretation', former.interpretation],
    ['Paragraph', former.response],
  ];

  for (const [label, detail] of fields) {
    if (typeof detail !== 'string' || !detail.trim()) continue;
    const term = document.createElement('dt');
    const note = document.createElement('dd');
    term.textContent = label;
    note.textContent = detail;
    previous.append(term, note);
  }

  document.getElementById('previous-work').hidden = previous.childElementCount === 0;
}

function updateProgress() {
  let opened = 0;
  for (const step of stepIds) {
    if (!state.visited[step]) continue;
    const link = document.querySelector(`[data-step="${step}"]`);
    link.dataset.visited = 'true';
    opened += 1;
  }
  meter.value = opened;
  const label = `${opened} of ${stepIds.length} sections opened`;
  if (progressLabel.textContent !== label) {
    progressLabel.textContent = label;
  }
}

function updateRecord() {
  for (const item of document.querySelectorAll('[data-note-for]')) {
    item.textContent = state.notes[item.dataset.noteFor]?.trim() || 'No note yet.';
  }
}

function updateStorageNote() {
  const message = storageAvailable
    ? 'Notes save in this browser. Download or copy them to share your work.'
    : 'Notes are kept for this visit. Download them before leaving.';
  for (const indicator of [saveIndicator, draftNote]) {
    if (indicator && indicator.textContent !== message) indicator.textContent = message;
  }
}

function saveState() {
  if (storageAvailable) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      storageAvailable = false;
    }
  }
  updateStorageNote();
}

const revealButtons = [...document.querySelectorAll('button[data-show]')];

function reveal(panel, focus = false) {
  panel.hidden = false;
  state.revealed[panel.id] = true;
  for (const button of revealButtons.filter((control) => control.dataset.show === panel.id)) {
    button.setAttribute('aria-expanded', 'true');
  }
  if (focus) panel.focus();
  saveState();
}

const videos = [...document.querySelectorAll('[data-video]')].map((element) => {
  const screen = element.querySelector('[data-screen]');
  return { element, screen, cover: [...screen.children] };
});

function stopVideo(player) {
  if (player.screen.querySelector('iframe')) player.screen.replaceChildren(...player.cover);
}

function showPage(focus = false) {
  const destination = document.getElementById(location.hash.slice(1));
  const destinationPage = destination?.closest('.step');
  const pageId = pageIds.includes(destinationPage?.id) ? destinationPage.id : 'watch';
  const current = document.getElementById(pageId);

  for (const id of pageIds) {
    document.getElementById(id).hidden = id !== pageId;
  }
  for (const link of document.querySelectorAll('[data-step]')) {
    if (link.dataset.step === pageId) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  }

  for (const player of videos) {
    if (!current.contains(player.element)) stopVideo(player);
  }

  const target = destinationPage === current ? destination : current;
  const requestedSpoiler = target.closest('[data-spoiler]');
  if (requestedSpoiler?.hidden) reveal(requestedSpoiler);
  if (pageId !== 'notes') state.visited[pageId] = true;
  updateProgress();
  saveState();

  if (focus) {
    if (target === current) {
      current.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else {
      if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    }
  }
}

window.addEventListener('hashchange', () => {
  if (location.hash === '#lesson') return;
  showPage(true);
});

document.addEventListener('click', (event) => {
  const revealButton = event.target.closest('button[data-show]');
  if (revealButton) {
    reveal(document.getElementById(revealButton.dataset.show), true);
    return;
  }

  const button = event.target.closest('button[data-start]');
  if (!button) return;
  const element = button.dataset.player
    ? document.getElementById(button.dataset.player)
    : button.closest('[data-video]');
  const player = videos.find((entry) => entry.element === element);
  if (!player) return;

  const url = new URL(`https://www.youtube.com/embed/${element.dataset.video}`);
  url.searchParams.set('autoplay', '1');
  url.searchParams.set('playsinline', '1');
  if (element.dataset.captions !== 'in-picture') url.searchParams.set('cc_load_policy', '1');
  url.searchParams.set('rel', '0');
  if (Number(button.dataset.start) > 0) url.searchParams.set('start', button.dataset.start);
  if (button.dataset.end) url.searchParams.set('end', button.dataset.end);

  const frame = document.createElement('iframe');
  frame.title = element.dataset.title;
  frame.src = url.href;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  for (const other of videos) {
    if (other !== player) stopVideo(other);
  }
  player.screen.replaceChildren(frame);
  frame.focus({ preventScroll: true });
});

function countSentences(text) {
  // Periods in common titles belong to the name that follows.
  const normalized = text.replace(/\b(Mr|Mrs|Ms|Dr|Prof)\.(?=\s+\p{L})/gu, '$1');
  const sentences = sentenceSegmenter
    ? Array.from(sentenceSegmenter.segment(normalized), ({ segment }) => segment)
    : normalized.match(/.+?[.!?。！？]+['"’”)\]]*(?=\s|$)/gsu) ?? [];
  return sentences.filter((sentence) =>
    /\p{L}/u.test(sentence) && /[.!?。！？]['"’”)\]]*\s*$/u.test(sentence)
  ).length;
}

function displaySentenceCount() {
  const count = countSentences(response.value);
  sentenceCount.textContent = `${count} ${count === 1 ? 'sentence' : 'sentences'} · Minimum ${minimumSentences}`;
}

for (const field of document.querySelectorAll('[data-note]')) {
  if (field.type === 'checkbox') field.checked = Boolean(state.notes[field.name]);
  else field.value = state.notes[field.name] ?? '';

  field.addEventListener('input', () => {
    field.setCustomValidity('');
    state.notes[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    if (field === response) {
      if (writingStatus.textContent) writingStatus.textContent = '';
      state.completed.write = false;
      displaySentenceCount();
    }
    updateRecord();
    saveState();
  });
}

writingForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (countSentences(response.value) < minimumSentences) {
    response.setCustomValidity(`Write at least ${minimumSentences} complete sentences.`);
    response.reportValidity();
    return;
  }
  state.completed.write = true;
  writingStatus.textContent = 'Paragraph complete.';
  saveState();
});

showFormerWork();
displaySentenceCount();
updateRecord();
for (const panel of document.querySelectorAll('[data-spoiler]')) {
  if (state.revealed[panel.id]) reveal(panel);
}
if (state.completed.write) writingStatus.textContent = 'Paragraph complete.';
showPage(Boolean(location.hash && location.hash !== '#lesson'));
progress.hidden = false;
