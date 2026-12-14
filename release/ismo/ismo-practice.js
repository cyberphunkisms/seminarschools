(() => {
  'use strict';
  const group = document.querySelector('#workshop .ismo-quiz');
  if (group) {
    const key = 'seminar.quiz.1.' + group.dataset.lesson;
    const paper = document.querySelector('#workshop [data-paper]');
    const notice = group.querySelector('.choice-storage');
    const sets = Array.from(group.querySelectorAll('fieldset'));
    const state = () => sets.map(set => ({
      choice: set.querySelector('input:checked')?.value || '',
      checked: set.dataset.checked === 'true'
    }));
    function store() {
      try {
        const answers = state();
        if (paper?.checked || !answers.some(a => a.choice)) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(answers));
        notice.textContent = '';
      } catch {
        notice.textContent = 'Browser storage is unavailable. Save your practice file before leaving.';
      }
    }
    let saved;
    try {
      if (!paper?.checked) saved = JSON.parse(localStorage.getItem(key));
    } catch { /* Still allow the checks and the practice export. */ }
    function update(set, check) {
      const input = set.querySelector('input:checked');
      const reply = set.querySelector('.reply');
      const button = set.querySelector('.check-choice');
      const copy = set.querySelector('.choice-copy');
      copy.textContent = 'My choice    ' + (input ? input.value : '_____');
      set.dataset.checked = String(!!(input && check));
      reply.textContent = '';
      button.textContent = 'Check my answer';
      delete set.dataset.result;
      if (!check) return;
      if (!input) {
        reply.textContent = 'Choose an answer first.';
        set.querySelector('input').focus();
        return;
      }
      const right = input.dataset.fit === '1';
      set.dataset.result = right ? 'yes' : 'retry';
      reply.textContent = (right ? 'Correct. ' : 'Try again. ') + input.dataset.reply;
      button.textContent = right ? 'Try once more' : 'Try again';
    }
    sets.forEach((set, index) => {
      const choices = Array.from(set.querySelectorAll('input'));
      const record = Array.isArray(saved) && saved[index];
      choices.forEach(choice => {
        choice.checked = choice.value === record?.choice;
        choice.addEventListener('change', () => {
          update(set, false);
          store();
        });
      });
      update(set, !!(record?.checked && choices.some(c => c.checked)));
      const button = set.querySelector('.check-choice');
      button.hidden = false;
      button.addEventListener('click', () => {
        const retry = set.dataset.checked === 'true';
        if (retry) choices.forEach(c => { c.checked = false; });
        update(set, !retry);
        if (retry) choices[0].focus();
        store();
      });
    });
    paper?.addEventListener('change', store);
    group.querySelector('#place-reset').addEventListener('click', () => {
      sets.forEach(set => {
        set.querySelectorAll('input').forEach(c => { c.checked = false; });
        update(set, false);
      });
      store();
    });
  }

  const voice = document.querySelector('.ismo-say');
  if (!voice || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const synth = window.speechSynthesis;
  const tools = voice.querySelector('.voice-tools');
  const slow = tools.querySelector('input');
  const note = voice.querySelector('.voice-note');
  const buttons = Array.from(voice.querySelectorAll('button'));
  let current = null;
  function finish(item, failed = false) {
    if (current !== item) return;
    current = null;
    item.button.removeAttribute('data-playing');
    clearTimeout(item.timer);
    note.textContent = failed
      ? 'Audio is unavailable. Read each example aloud or ask a partner to say it.'
      : '';
  }
  function stop() {
    if (!current) return;
    finish(current);
    synth.cancel();
  }
  function play(button) {
    const repeat = current?.button === button;
    stop();
    if (repeat) return;
    const item = { button };
    current = item;
    try {
      const phrase = new SpeechSynthesisUtterance(button.textContent);
      phrase.lang = 'en-CA';
      const options = synth.getVoices();
      const match = options.find(v => /^en[-_]CA$/i.test(v.lang))
        || options.find(v => /^en[-_]US$/i.test(v.lang))
        || options.find(v => /^en([_-]|$)/i.test(v.lang));
      if (match) { phrase.voice = match; phrase.lang = match.lang; }
      phrase.rate = slow.checked ? 0.7 : 1;
      phrase.onend = () => finish(item);
      phrase.onerror = () => finish(item, true);
      item.phrase = phrase;
      item.timer = setTimeout(() => {
        if (current !== item) return;
        finish(item, true);
        synth.cancel();
      }, 15000);
      button.dataset.playing = 'true';
      note.textContent = '';
      synth.speak(phrase);
    } catch { finish(item, true); }
  }
  buttons.forEach(button => {
    button.disabled = false;
    button.addEventListener('click', () => play(button));
  });
  tools.hidden = false;
  note.textContent = '';
  window.addEventListener('pagehide', stop);
})();
