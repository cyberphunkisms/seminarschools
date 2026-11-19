'use strict';

(() => {
  const search = document.querySelector('[data-project-search]');
  if (!search) return;
  const query = search.elements.q;
  const audience = search.elements.audience;
  const type = search.elements.type;
  const results = search.querySelector('[data-project-results]');
  const normalize = value => value.normalize('NFKD').toLowerCase()
    .replace(/\p{M}+/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const groups = Array.from(document.querySelectorAll('[data-project-group]'), group => {
    const section = group.querySelector('h2').textContent;
    const rows = Array.from(group.querySelectorAll('[data-project-row]'), row => ({
      row,
      words: normalize(`${section} ${row.textContent} ${row.dataset.searchAliases}`),
      audiences: row.dataset.audiences.split(' '),
      type: row.dataset.resourceType,
    }));
    return {group, rows};
  });

  function filterProjects() {
    const words = normalize(query.value).split(' ').filter(Boolean);
    let count = 0;
    for (const {group, rows} of groups) {
      let visible = 0;
      for (const entry of rows) {
        const match = (!audience.value || entry.audiences.includes(audience.value)) &&
          (!type.value || entry.type === type.value) && words.every(word => entry.words.includes(word));
        entry.row.hidden = !match;
        if (match) visible += 1;
      }
      group.hidden = visible === 0;
      count += visible;
    }
    results.textContent = count === 0 ? 'No matching projects.' : `${count} ${count === 1 ? 'result' : 'results'}`;
  }

  function updateFilters() {
    filterProjects();
    const url = new URL(window.location.href);
    for (const field of [query, audience, type]) {
      const value = field.value.trim();
      if (value) url.searchParams.set(field.name, value);
      else url.searchParams.delete(field.name);
    }
    window.history.replaceState(null, '', url);
  }

  const initial = new URLSearchParams(window.location.search);
  query.value = initial.get('q') || '';
  for (const select of [audience, type]) {
    const value = initial.get(select.name);
    if (Array.from(select.options).some(option => option.value === value)) select.value = value;
  }
  query.addEventListener('input', updateFilters);
  audience.addEventListener('change', updateFilters);
  type.addEventListener('change', updateFilters);
  search.addEventListener('submit', event => {
    event.preventDefault();
    updateFilters();
  });
  search.addEventListener('reset', event => {
    event.preventDefault();
    for (const field of [query, audience, type]) field.value = '';
    updateFilters();
    query.focus();
  });
  search.hidden = false;
  filterProjects();
})();
