(() => {
  'use strict';
  const normalise = value => value.toLocaleLowerCase('en-CA').normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replace(/[’']/g, '');
  const region = document.querySelector('[data-study-results]');
  const form = document.querySelector('[data-study-filter]');
  const related = {
    symbolism: ['Visual symbolism', 'Allusion', 'Motif'],
  };

  if (form && region) {
    const search = form.elements.namedItem('q');
    const subject = form.elements.namedItem('subject');
    const topic = form.elements.namedItem('topic');
    const status = form.querySelector('output');
    const groups = [...region.querySelectorAll('[data-study-group]')];
    const entries = [...region.querySelectorAll('[data-study-entry]')].map(node => ({
      node,
      group: node.closest('[data-study-group]'),
      match: node.querySelector('[data-study-match]'),
      text: normalise(node.dataset.words),
      skills: (node.dataset.skills || '').split('|'),
      number: node.dataset.studyEntry,
      subject: node.dataset.subject,
      kind: node.dataset.kind,
      topic: node.dataset.topic,
    }));
    const onlyQuery = region.hasAttribute('data-open-on-search');
    const choices = new Set(entries.map(item => item.kind));
    const empty = region.querySelector('[data-no-results]');

    function update() {
      const query = normalise(search.value.trim());
      const singleNumber = /^(?:(?:lesson|module|cgc1w-?)\s*)?0*(\d+)$/.exec(query);
      const terms = query.split(/\s+/).filter(Boolean);
      const hasFilters = Boolean(query || subject?.value || topic?.value);
      const shown = new Map();
      let count = 0;
      for (const item of entries) {
        const connected = new Set();
        const geoNumber = query.startsWith('cgc1w') || /^0\d+/.test(query)
          || subject?.value === 'geography' || !choices.has('numbered');
        const matches = singleNumber
          ? Number(item.number) === Number(singleNumber[1])
            && (!choices.has('geography') || item.kind === (geoNumber ? 'geography' : 'numbered'))
          : terms.every(term => {
            const tags = related[term]?.filter(tag => item.skills.includes(tag));
            tags?.forEach(tag => connected.add(tag));
            return item.text.includes(term) || Boolean(tags?.length);
          });
        const include = matches && (!subject?.value || subject.value === item.subject)
          && (!topic?.value || topic.value === item.topic || item.skills.includes(topic.value));
        item.node.hidden = !include;
        if (item.match) {
          item.match.hidden = !include || !connected.size;
          item.match.textContent = connected.size ? 'Matching skill · ' + [...connected].join(' · ') : '';
        }
        if (include) {
          count++;
          shown.set(item.group, (shown.get(item.group) || 0) + 1);
        }
      }
      for (const group of groups) {
        const subtotal = shown.get(group) || 0;
        group.hidden = !subtotal;
        const countLabel = group.querySelector('[data-study-count]');
        if (countLabel) countLabel.textContent = subtotal + (subtotal === 1 ? ' lesson' : ' lessons');
      }
      empty.hidden = count > 0;
      region.hidden = onlyQuery && !hasFilters;
      status.textContent = hasFilters ? `Showing ${count} of ${entries.length} lessons` : '';
    }

    function formatProgress() {
      for (const {node} of entries) {
        const marker = node.querySelector('[data-study-complete]');
        if (!marker) continue;
        try {
          const recorded = JSON.parse(localStorage.getItem('seminarschools.cgc1w.v1.' + node.dataset.slug) || 'null');
          marker.hidden = recorded?.finished !== Number(node.dataset.steps);
        } catch {
          marker.hidden = true;
        }
      }
    }

    function revealDeepLink() {
      const match = /^#module-(\d+)$/.exec(location.hash);
      if (!match || !onlyQuery) return;
      search.value = match[1];
      if (subject) subject.value = '';
      if (topic) topic.value = '';
      update();
      document.getElementById('module-' + match[1])?.scrollIntoView();
    }

    for (const input of form.querySelectorAll('[disabled]')) input.disabled = false;
    form.addEventListener('submit', event => { event.preventDefault(); update(); });
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    window.addEventListener('pageshow', () => { update(); formatProgress(); revealDeepLink(); });
    window.addEventListener('hashchange', revealDeepLink);
    update();
    formatProgress();
    revealDeepLink();
  }

  for (const field of document.querySelectorAll('[data-physical-response]')) {
    const key = 'seminarschools.cgc1w.physical.' + field.id;
    const status = field.nextElementSibling;
    try { field.value = localStorage.getItem(key) || ''; } catch { /* The activity remains usable. */ }
    field.addEventListener('change', () => {
      try {
        localStorage.setItem(key, field.value);
        status.textContent = 'Saved in this browser.';
      } catch {
        status.textContent = 'Copy your response before leaving.';
      }
    });
  }
})();
