(() => {
  'use strict';

  const inventory = window.seminarTedInventory;
  if (!inventory) return;

  const { collectionLabels, videos } = inventory;
  const pageSize = 24;
  const collator = new Intl.Collator('en', {
    ignorePunctuation: true,
    numeric: true,
    sensitivity: 'base'
  });
  const countFormat = new Intl.NumberFormat('en-CA');

  function searchText(value) {
    return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  const all = videos.map(([slug, title, id, runtime, collections]) => ({
    slug, title, id, runtime, collections, searchable: searchText(title + ' ' + slug)
  }));
  all.sort((a, b) => collator.compare(a.title, b.title) || collator.compare(a.slug, b.slug));

  const el = (id) => document.getElementById(id);
  const input = el('video-search');
  const collection = el('video-collection');
  const list = el('video-list');
  const detail = el('video-detail');
  const title = el('video-title');
  const params = new URLSearchParams(location.search);
  let matches = [];
  let page = 0;
  let selected = -1;

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function updateAddress() {
    const url = new URL(location.href);
    const values = {
      q: input.value.trim(),
      collection: collection.value,
      video: matches[selected]?.id ?? ''
    };
    if (!values.q && !values.collection && selected === 0) values.video = '';

    for (const [key, value] of Object.entries(values)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }

    if (url.href !== location.href) {
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        history.replaceState(null, '', url);
      }
    }
  }

  function renderViewer() {
    const entry = matches[selected];
    detail.hidden = !entry;
    el('selection-empty').hidden = Boolean(entry);
    el('selection-empty').textContent = matches.length
      ? 'Select a video from the playlist.'
      : 'There are no videos in this playlist.';
    el('queue-position').textContent = entry
      ? countFormat.format(selected + 1) + ' of ' + countFormat.format(matches.length)
      : '';
    el('previous-video').disabled = !entry || selected === 0;
    el('next-video').disabled = !entry || selected === matches.length - 1;
    if (!entry) return;

    title.textContent = entry.title;
    el('video-metadata').textContent = [
      entry.runtime,
      ...entry.collections.map((slug) => collectionLabels[slug])
    ].filter(Boolean).join(' · ');
    el('video-watch').href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(entry.id);
    el('video-source').href = 'https://ed.ted.com/lessons/' + encodeURIComponent(entry.slug);
  }

  function markSelected() {
    for (const button of list.querySelectorAll('button[data-item]')) {
      if (Number(button.dataset.item) === selected) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function renderList() {
    const start = page * pageSize;
    const fragment = document.createDocumentFragment();
    for (const [offset, entry] of matches.slice(start, start + pageSize).entries()) {
      const index = start + offset;
      const li = document.createElement('li');
      const button = makeElement('button', 'video-entry');
      button.type = 'button';
      button.dataset.item = index;
      const number = makeElement('span', 'entry-index', countFormat.format(index + 1));
      number.setAttribute('aria-hidden', 'true');
      button.append(
        number,
        makeElement('span', 'entry-title', entry.title),
        makeElement('span', 'entry-time', entry.runtime)
      );
      li.append(button);
      fragment.append(li);
    }
    list.replaceChildren(fragment);
    markSelected();
    const end = Math.min(start + pageSize, matches.length);
    el('match-count').textContent = matches.length
      ? countFormat.format(start + 1) + '–' + countFormat.format(end) + ' of ' + countFormat.format(matches.length) + ' videos'
      : '0 videos';
    el('empty-results').hidden = matches.length !== 0;

    const pageCount = Math.ceil(matches.length / pageSize);
    el('page-controls').hidden = pageCount <= 1;
    el('current-page').textContent = 'Page ' + countFormat.format(page + 1) + ' of ' + countFormat.format(pageCount);
    el('previous-page').disabled = page === 0;
    el('next-page').disabled = page >= pageCount - 1;
  }

  function filter(preferredId) {
    const query = searchText(input.value);
    const words = query.split(' ').filter(Boolean);
    matches = all.filter((entry) => (
      (!collection.value || entry.collections.includes(collection.value)) &&
      words.every((word) => entry.searchable.includes(word))
    ));
    const index = matches.findIndex((entry) => entry.id === preferredId);
    selected = matches.length ? Math.max(index, 0) : -1;
    page = Math.max(0, Math.floor(selected / pageSize));
    renderList();
    renderViewer();
    updateAddress();
  }

  function choose(index, fromResults = false) {
    if (!Number.isInteger(index) || !matches[index]) return;
    selected = index;
    const nextPage = Math.floor(index / pageSize);
    if (page !== nextPage) {
      page = nextPage;
      renderList();
    } else markSelected();
    renderViewer();
    updateAddress();
    if (fromResults) title.focus();
  }

  function changePage(offset) {
    const nextPage = page + offset;
    if (nextPage < 0 || nextPage >= Math.ceil(matches.length / pageSize)) return;
    page = nextPage;
    renderList();
    el('search-results').focus();
  }

  for (const [slug, label] of Object.entries(collectionLabels).sort((a, b) => collator.compare(a[1], b[1]))) {
    const option = makeElement('option', '', label);
    option.value = slug;
    collection.append(option);
  }

  input.value = params.get('q') ?? '';
  const group = params.get('collection');
  collection.value = Object.hasOwn(collectionLabels, group) ? group : '';
  el('video-total').textContent = countFormat.format(all.length);
  el('playlist-workspace').hidden = false;

  el('video-filters').addEventListener('submit', (event) => {
    event.preventDefault();
    filter();
  });
  input.addEventListener('input', () => filter());
  collection.addEventListener('change', () => filter());
  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-item]');
    if (button) choose(Number(button.dataset.item), true);
  });
  el('previous-video').addEventListener('click', () => choose(selected - 1));
  el('next-video').addEventListener('click', () => choose(selected + 1));
  el('previous-page').addEventListener('click', () => changePage(-1));
  el('next-page').addEventListener('click', () => changePage(1));

  filter(params.get('video'));
})();
