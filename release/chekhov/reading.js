(() => {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => [...root.querySelectorAll(s)];
  const main = $('main'), story = $('#story'), book = $('#notebook');
  if (!main || !story || !book) return;

  function make(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    return el;
  }

  const paragraphs = new Map(all('p[data-p]', story).map(p => [p.dataset.p, p]));
  const key = 'ss.lesson.reading.1.292';
  const status = $('[data-draft-status]');
  const fields = all('textarea, input[type=text], input[type=radio], input[type=checkbox]', main);
  const name = (f, i) => f.id || (f.type === 'radio' ? f.name + '-' + f.value : f.name || 'field-' + i);
  const choice = f => f.type === 'radio' || f.type === 'checkbox';
  const notes = new Map();
  let saved = {}, writable = true;
  function warn() {
    writable = false;
    status.textContent = 'This browser cannot save your draft. Download your answers before leaving.';
  }
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {};
  } catch { warn(); }
  fields.forEach((f, i) => {
    const value = saved.answers?.[name(f, i)];
    if (choice(f)) {
      if (typeof value === 'boolean') f.checked = value;
    } else if (typeof value === 'string') f.value = value;
  });
  function save() {
    if (!writable) return;
    const answers = Object.fromEntries(fields.map((f, i) => [name(f, i), choice(f) ? f.checked : f.value]));
    const quotes = [...notes.values()].map(({n, from, to, input}) => ({n, from, to, note:input.value}));
    try {
      localStorage.setItem(key, JSON.stringify({answers, quotes}));
      if (status.textContent !== 'Saved in this browser.') status.textContent = 'Saved in this browser.';
    } catch { warn(); }
  }
  main.addEventListener('input', event => {
    if (event.target.matches('textarea, input')) save();
  });
  if (saved.answers && writable) status.textContent = 'Your draft is open on this device.';

  // A paragraph number and character offsets keep markings separate from the text.
  // Repaint only the affected paragraph. Glossary buttons keep their event listeners.
  function paint(p) {
    for (const mark of all('mark.kept', p)) mark.replaceWith(...mark.childNodes);
    p.normalize();
    if (story.classList.contains('clean')) return;
    const spans = [...notes.values()].filter(item => item.n === p.dataset.p).sort((a,b) => a.from - b.from);
    if (!spans.length) return;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    let offset = 0;
    for (const node of nodes) {
      const text = node.data, fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const {from, to} of spans) {
        const start = Math.max(cursor, from - offset);
        const end = Math.min(to - offset, text.length);
        if (end <= start) continue;
        fragment.append(text.slice(cursor, start), make('mark', text.slice(start, end), 'kept'));
        cursor = end;
      }
      if (cursor) {
        fragment.append(text.slice(cursor));
        node.replaceWith(fragment);
      }
      offset += text.length;
    }
  }

  const picker = make('div', '', 'paragraph-picker');
  const label = make('label', 'Paragraph');
  const select = make('select'), add = make('button', 'Keep paragraph');
  label.htmlFor = select.id = 'paragraph-choice';
  for (const n of paragraphs.keys()) select.add(new Option(n, n));
  picker.append(label, select, add);
  const list = make('div', '', 'quote-list');
  book.append(picker, list);
  function go(el) {
    for (let a = el; a; a = a.parentElement) if (a.tagName === 'DETAILS') a.open = true;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'center'});
  }
  let serial = 0;
  function keep({n, from, to, note}, restoring = false) {
    const p = paragraphs.get(n);
    if (!p || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to > p.textContent.length || from >= to) return;
    const id = [n, from, to].join('-');
    if (notes.has(id)) {
      if (!restoring) go(notes.get(id).input);
      return;
    }
    const quote = p.textContent.slice(from, to);
    const article = make('article', '', 'quote-note');
    const link = make('a', 'Back to paragraph ' + n);
    link.href = '#' + p.id;
    link.addEventListener('click', e => {
      e.preventDefault();
      p.tabIndex = -1;
      go(p);
    });
    const input = make('textarea'), prompt = make('label', 'My note on paragraph ' + n);
    input.rows = 3;
    prompt.htmlFor = input.id = 'my-note-' + (++serial);
    input.value = typeof note === 'string' ? note : '';
    // The shared written-answer exporter reads form fields. Include the source
    // even when the reader has kept a quotation without adding a note yet.
    const source = make('input');
    source.type = 'text';
    source.hidden = source.readOnly = true;
    source.id = 'quote-' + serial;
    source.setAttribute('aria-label', 'Quotation from paragraph ' + n);
    source.value = quote;
    const remove = make('button', 'Remove note'), cancel = make('button', 'Cancel');
    cancel.hidden = true;
    cancel.addEventListener('click', () => {
      cancel.hidden = true;
      remove.textContent = 'Remove note';
      remove.focus();
    });
    remove.addEventListener('click', () => {
      if (cancel.hidden) {
        cancel.hidden = false;
        remove.textContent = 'Remove quotation and note?';
        cancel.focus();
        return;
      }
      const next = article.nextElementSibling || article.previousElementSibling;
      article.remove();
      notes.delete(id);
      paint(p);
      save();
      go(next ? $('textarea', next) : select);
    });
    article.append(link, make('blockquote', quote), source, prompt, input, remove, cancel);
    list.append(article);
    notes.set(id, {n, from, to, input});
    if (!restoring) {
      paint(p);
      save();
      go(input);
    }
  }
  if (Array.isArray(saved.quotes)) {
    for (const item of saved.quotes) if (item) keep(item, true);
    for (const n of new Set([...notes.values()].map(note => note.n))) paint(paragraphs.get(n));
  }
  add.addEventListener('click', () => {
    const p = paragraphs.get(select.value);
    if (p) keep({n: select.value, from:0, to:p.textContent.length});
  });

  // Both floating controls follow their source on scroll and stay in the viewport.
  const bubble = $('[data-word-help]'), keepButton = make('button', 'Keep this quotation', 'keep-quote');
  bubble.classList.add('word-pop');
  if (!bubble.id) bubble.id = 'word-help';
  bubble.hidden = keepButton.hidden = true;
  bubble.tabIndex = -1;
  bubble.setAttribute('role', 'dialog');
  bubble.setAttribute('aria-labelledby', 'word-heading');
  bubble.setAttribute('aria-describedby', 'word-definition');
  const word = make('strong'), definition = make('p');
  word.id = 'word-heading';
  definition.id = 'word-definition';
  const keepWord = make('button', 'Keep word'), closeButton = make('button', 'Close');
  bubble.replaceChildren(word, definition, keepWord, closeButton);
  document.body.append(keepButton);
  function position(box, rect, gap = 10) {
    const w = document.documentElement.clientWidth, h = window.innerHeight;
    box.hidden = false;
    const width = box.offsetWidth, height = box.offsetHeight;
    const top = rect.bottom + gap + height <= h - 10 ? rect.bottom + gap : rect.top - gap - height;
    box.style.top = Math.max(10, Math.min(top, h - height - 10)) + 'px';
    box.style.left = Math.max(10, Math.min(w - width - 10, (rect.left + rect.right - width) / 2)) + 'px';
  }
  let activeWord = null, selection = null;
  function closeWord(restore = false) {
    if (!activeWord) return;
    const trigger = activeWord;
    activeWord = null;
    trigger.setAttribute('aria-expanded', 'false');
    bubble.hidden = true;
    if (restore) trigger.focus({preventScroll:true});
  }
  function citation(range) {
    const el = range.startContainer;
    const p = (el.nodeType === 1 ? el : el.parentElement)?.closest('p[data-p]');
    if (!p || !story.contains(p) || !p.contains(range.endContainer) || range.collapsed) return null;
    const before = document.createRange();
    before.selectNodeContents(p);
    before.setEnd(el, range.startOffset);
    const raw = range.toString(), trimmed = raw.trim();
    if (!trimmed) return null;
    const from = before.toString().length + raw.indexOf(trimmed);
    return {n:p.dataset.p, from, to:from + trimmed.length};
  }
  const glossary = all('button[data-gloss]', story).map(button => {
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', bubble.id);
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => {
      if (selection && !window.getSelection().isCollapsed) return;
      if (activeWord === button) return closeWord(true);
      closeWord();
      activeWord = button;
      button.setAttribute('aria-expanded', 'true');
      word.textContent = button.textContent;
      definition.textContent = button.dataset.gloss;
      position(bubble, button.getBoundingClientRect());
      bubble.focus({preventScroll:true});
    });
    return {button, plain:make('span', button.textContent)};
  });
  closeButton.addEventListener('click', () => closeWord(true));
  keepWord.addEventListener('click', () => {
    if (!activeWord) return;
    const range = document.createRange();
    range.selectNodeContents(activeWord);
    const item = citation(range);
    closeWord();
    if (item) keep(item);
  });
  for (const event of ['pointerdown','focusin']) document.addEventListener(event, e => {
    if (activeWord && !bubble.contains(e.target) && !activeWord.contains(e.target)) closeWord();
  });

  function hideKeep() {
    selection = null;
    keepButton.hidden = true;
  }
  function reposition() {
    if (activeWord) {
      const rect = activeWord.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight || !rect.width) closeWord();
      else position(bubble, rect);
    }
    if (selection) {
      const visible = [...selection.range.getClientRects()].filter(r => r.width && r.bottom > 0 && r.top < innerHeight);
      if (!visible.length) keepButton.hidden = true;
      else position(keepButton, visible[visible.length - 1], matchMedia('(pointer: coarse)').matches ? 36 : 10);
    }
  }
  let frame = 0;
  function placeSoon() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; reposition(); });
  }
  window.addEventListener('scroll', placeSoon, {passive:true});
  window.addEventListener('resize', placeSoon);
  document.addEventListener('selectionchange', () => {
    if (document.activeElement === keepButton) return;
    const current = window.getSelection();
    if (!current.rangeCount || current.isCollapsed || story.classList.contains('clean')) return hideKeep();
    const range = current.getRangeAt(0);
    const item = citation(range);
    if (!item) return hideKeep();
    closeWord();
    selection = {range:range.cloneRange(), item};
    placeSoon();
  });
  keepButton.addEventListener('mousedown', e => e.preventDefault());
  keepButton.addEventListener('click', () => {
    const item = selection?.item;
    hideKeep();
    window.getSelection().removeAllRanges();
    if (item) keep(item);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeWord(true);
      hideKeep();
    }
  });
  const clean = $('[data-clean]'), originalLabel = clean.textContent;
  clean.addEventListener('click', () => {
    closeWord();
    hideKeep();
    const on = story.classList.toggle('clean');
    clean.setAttribute('aria-pressed', String(on));
    if (clean.dataset.on) clean.textContent = on ? clean.dataset.on : clean.dataset.off || originalLabel;
    for (const {button, plain} of glossary) {
      if (on) button.replaceWith(plain);
      else plain.replaceWith(button);
    }
    for (const p of paragraphs.values()) paint(p);
  });

  const questions = all('#quiz fieldset[data-key]'), score = $('[data-score]');
  function resetResult(q) {
    delete q.dataset.result;
    $('.feedback', q).hidden = true;
    $('.quiz-verdict', q)?.remove();
  }
  for (const q of questions) q.addEventListener('change', () => {
    resetResult(q);
    if (score.textContent.trim()) score.textContent = 'Check your answers again for an updated score.';
  });
  $('[data-check]').addEventListener('click', e => {
    e.preventDefault();
    let answered = 0, correct = 0;
    for (const q of questions) {
      resetResult(q);
      const choice = $('input[type=radio]:checked', q);
      if (!choice) continue;
      const yes = choice.value === q.dataset.key;
      answered++;
      if (yes) correct++;
      q.dataset.result = yes ? 'yes' : 'no';
      const feedback = $('.feedback', q);
      feedback.prepend(make('strong', yes ? 'Correct. ' : 'Look again. ', 'quiz-verdict'));
      feedback.hidden = false;
    }
    score.textContent = answered
      ? correct + ' correct out of ' + answered + ' answered.' + (answered < questions.length ? ' ' + (questions.length - answered) + ' left.' : '')
      : 'Choose an answer to check it.';
  });
  const filter = $('[data-bank-filter]');
  function filterBank() {
    for (const group of all('#bank .bank-group')) group.hidden = !!filter.value && filter.value !== group.dataset.group;
  }
  filter.addEventListener('change', filterBank);
  filterBank();
})();
