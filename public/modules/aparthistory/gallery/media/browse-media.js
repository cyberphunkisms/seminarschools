(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const catalog = globalThis.AP_ART_HISTORY_MEDIA;
  const ap = globalThis.AP_ART_HISTORY;
  const expansion = globalThis.AP_ART_HISTORY_EXPANSION;
  const count = byId('medium-count');
  if (!catalog || !ap || !expansion) {
    count.textContent = 'The media catalogue could not load. Refresh the page to try again.';
    return;
  }

  const types = catalog.map(([slug, family, label, ids]) => ({slug, family, label, ids}));
  const typeSlug = new URLSearchParams(location.search).get('type');
  const type = types.find(entry => entry.slug === typeSlug);
  const countLabel = (number, singular, plural = singular + 's') =>
    number.toLocaleString('en-CA') + ' ' + (number === 1 ? singular : plural);

  if (type) showArtworks(type);
  else showDirectory();

  function showDirectory() {
    if (typeSlug) byId('medium-heading').textContent = 'Choose a medium';
    byId('medium-directory').hidden = false;
    const search = byId('medium-filter');
    const groups = new Map();
    for (const entry of types) {
      if (!groups.has(entry.family)) groups.set(entry.family, []);
      groups.get(entry.family).push(entry);
    }

    const sections = [];
    const fragment = document.createDocumentFragment();
    for (const [family, entries] of groups) {
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      const list = document.createElement('ul');
      section.className = 'medium-group';
      heading.textContent = family;
      const rows = entries.sort((a, b) => a.label.localeCompare(b.label)).map(entry => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const quantity = document.createElement('span');
        link.href = '?type=' + encodeURIComponent(entry.slug);
        link.append(entry.label);
        quantity.textContent = countLabel(entry.ids.length, 'work');
        link.append(quantity);
        item.append(link);
        list.append(item);
        return {item, text: (entry.label + ' ' + entry.family).toLowerCase()};
      });
      section.append(heading, list);
      fragment.append(section);
      sections.push({section, rows});
    }
    byId('medium-groups').replaceChildren(fragment);

    function applyFilter() {
      const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let matches = 0;
      for (const {section, rows} of sections) {
        let groupMatches = 0;
        for (const {item, text} of rows) {
          const match = words.every(word => text.includes(word));
          item.hidden = !match;
          if (match) groupMatches++;
        }
        section.hidden = !groupMatches;
        matches += groupMatches;
      }
      count.textContent = words.length ? countLabel(matches, 'matching medium', 'matching media types')
        : countLabel(types.length, 'medium', 'media types') + ' across ' + countLabel(expansion.chronology.length, 'artwork');
      byId('medium-empty').hidden = matches > 0;
    }

    search.addEventListener('input', applyFilter);
    applyFilter();
  }

  function showArtworks(type) {
    const works = new Map([...ap.works, ...expansion.works].map(work => [work.id, work]));
    const members = new Set(type.ids);
    const ids = expansion.chronology.filter(id => members.has(id));
    byId('all-media').hidden = false;
    byId('medium-heading').textContent = type.label;
    document.title = type.label + ' | AP Art History Gallery';
    count.textContent = countLabel(ids.length, 'work') + ' in chronological order';

    const fragment = document.createDocumentFragment();
    for (const id of ids) {
      const work = works.get(id);
      const item = document.createElement('li');
      const link = document.createElement('a');
      const preview = document.createElement('img');
      const details = document.createElement('span');
      const title = document.createElement('strong');
      const date = document.createElement('span');
      const metadata = document.createElement('span');

      link.className = 'medium-artwork';
      link.href = '../?work=' + id + '&medium=' + encodeURIComponent(type.slug);
      preview.alt = '';
      preview.width = 98;
      preview.height = 72;
      preview.loading = 'lazy';
      preview.decoding = 'async';
      preview.referrerPolicy = 'no-referrer';
      preview.src = work.views[0].url;
      preview.addEventListener('error', () => { preview.hidden = true; }, {once: true});
      date.className = 'work-date';
      date.textContent = work.date;
      title.append(work.title, ' ', date);
      metadata.className = 'medium-artwork-details';
      metadata.textContent = work.medium;
      details.append(title, metadata);

      link.append(preview, details);
      if (work.unit) {
        const apNumber = document.createElement('span');
        apNumber.className = 'medium-ap-number';
        apNumber.textContent = 'AP #' + work.id;
        link.append(apNumber);
      }
      item.append(link);
      fragment.append(item);
    }
    const list = byId('medium-artworks');
    list.replaceChildren(fragment);
    list.hidden = false;
  }
})();
