(() => {
  const { entries, subjects, periods } = window.MODULE_ATLAS;
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const kinds = {
    event: 'Historical event', setting: 'Story setting', artifact: 'Work or object',
    publication: 'Publication or release', context: 'Historical context',
  };
  const readiness = { ready: 'Ready to teach', reference: 'Teaching resource', 'in-development': 'In development' };
  const params = new URLSearchParams(location.search);
  const valid = (value, choices, fallback) => choices.includes(value) ? value : fallback;
  const state = {
    subject: valid(params.get('subject'), ['all', ...Object.keys(subjects)], 'all'),
    era: valid(params.get('era'), ['all', ...periods.map(period => period.id), 'undated'], 'all'),
    type: valid(params.get('type'), ['all', 'lesson', 'project', 'ready'], 'all'),
    view: valid(params.get('view'), ['timeline', 'links'], 'timeline'),
    placement: valid(params.get('dates'), ['main', 'all'], 'main'),
    q: (params.get('q') || '').slice(0, 180),
  };
  const $ = id => document.getElementById(id);
  const results = $('results');
  const search = $('search');
  const dialog = $('sources');
  const locationIsFile = location.protocol === 'file:';
  const localPreview = document.body.hasAttribute('data-preview') || locationIsFile;
  const origin = 'https://seminarschools.com';

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value != null) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function anchor(label, href) {
    const link = element('a', label);
    link.href = href;
    return link;
  }

  function button(label, action, className) {
    const item = element('button', label, className);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  }

  function labelYear(year) {
    return year < 0 ? `${Math.abs(year).toLocaleString('en-CA')} BCE` : `${year}`;
  }

  function labelDate(date) {
    if (!date) return 'Undated';
    return date.display || (date.end && date.end !== date.start
      ? `${labelYear(date.start)} to ${labelYear(date.end)}` : labelYear(date.start));
  }

  function fold(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  }

  function eraFor(date) {
    if (!date) return 'undated';
    return periods.find(period => date.start >= period.from && date.start <= period.to)?.id || 'undated';
  }

  function overlaps(date, era) {
    if (era === 'all') return true;
    if (!date || era === 'undated') return !date && era === 'undated';
    const period = periods.find(item => item.id === era);
    return date.start <= period.to && (date.end || date.start) >= period.from;
  }

  function datesFor(entry) {
    if (!entry.anchors.length) return [null];
    return state.placement === 'all' ? entry.anchors : [entry.anchors.find(date => date.primary) || entry.anchors[0]];
  }

  function publishHref(entry) {
    if (!localPreview) return entry.route;
    const path = entry.existing || entry.legacy || entry.route;
    return path.startsWith('/') ? origin + path : path;
  }

  function paramsFor() {
    const next = new URLSearchParams();
    if (state.subject !== 'all') next.set('subject', state.subject);
    if (state.era !== 'all') next.set('era', state.era);
    if (state.type !== 'all') next.set('type', state.type);
    if (state.view !== 'timeline') next.set('view', state.view);
    if (state.placement !== 'main') next.set('dates', state.placement);
    if (state.q.trim()) next.set('q', state.q.trim());
    return next;
  }

  function updateUrl() {
    const query = paramsFor().toString();
    const base = locationIsFile || localPreview ? location.pathname : '/moduletimeline/';
    try { history.replaceState(null, '', base + (query ? '?' + query : '')); } catch { /* Local file URL restrictions */ }
  }

  async function copyText(value, feedback) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const field = element('textarea', value);
      field.setAttribute('aria-label', 'Link to copy');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.append(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      feedback.focus();
      if (!copied) {
        const block = element('p');
        const input = element('input');
        input.type = 'text';
        input.readOnly = true;
        input.setAttribute('aria-label', 'Link to copy');
        input.value = value;
        block.append(input);
        feedback.after(block);
        input.select();
        input.addEventListener('blur', () => block.remove(), { once: true });
        return;
      }
    }
    $('status').textContent = 'Link copied.';
    const original = feedback.textContent;
    feedback.textContent = 'Copied';
    setTimeout(() => { feedback.textContent = original; }, 1600);
  }

  function matchingEntries(ignoreSubject = false) {
    const query = fold(state.q).trim().split(/\s+/).filter(Boolean);
    return entries.filter(entry =>
      (ignoreSubject || state.subject === 'all' || entry.subjects.includes(state.subject)) &&
      (state.type === 'all' || state.type === entry.type || (state.type === 'ready' && entry.readiness === 'ready')) &&
      query.every(term => entry.search.includes(term)));
  }

  function matchesFor(selectedEntries) {
    return selectedEntries.flatMap(entry => datesFor(entry).map(date => ({ entry, date, era: eraFor(date) })))
      .sort((a,b) => (a.date?.start ?? Infinity) - (b.date?.start ?? Infinity) ||
        (a.date?.month ?? 0) - (b.date?.month ?? 0) || (a.date?.day ?? 0) - (b.date?.day ?? 0) ||
        a.entry.title.localeCompare(b.entry.title));
  }

  function renderEras(matches) {
    const controls = [{ id: 'all', label: 'All time' }, ...periods, { id: 'undated', label: 'Undated' }];
    const eraNav = $('eras');
    eraNav.replaceChildren();
    for (const control of controls) {
      const hits = matches.filter(x => overlaps(x.date, control.id));
      const count = new Set(hits.map(x => x.entry.id)).size;
      const item = button(null, () => {
        state.era = control.id; render();
        $('eras').querySelector(`[data-era="${control.id}"]`)?.focus();
      }, 'era-control');
      item.dataset.era = control.id;
      item.setAttribute('aria-pressed', state.era === control.id);
      const parts = new Map();
      for (const { entry } of hits) parts.set(entry.subject, (parts.get(entry.subject) || 0) + 1);
      const bar = element('span', null, 'era-spectrum');
      bar.setAttribute('aria-hidden', 'true');
      for (const [subject, occurrences] of parts) {
        const mark = element('i');
        mark.style.setProperty('--subject', subjects[subject].color);
        mark.style.flexGrow = occurrences;
        bar.append(mark);
      }
      item.append(element('span', `${control.label} · ${count}`), bar);
      eraNav.append(item);
    }
  }

  function renderSubjects() {
    const available = matchingEntries(true).filter(entry =>
      datesFor(entry).some(date => overlaps(date, state.era)));
    const list = $('subjects');
    list.replaceChildren();
    const categories = [['all', { label: 'All subjects', color: 'var(--teal)' }], ...Object.entries(subjects)];
    for (const [id, detail] of categories) {
      const count = id === 'all' ? available.length : available.filter(entry => entry.subjects.includes(id)).length;
      const option = button(null, () => {
        state.subject = state.subject === id ? 'all' : id;
        render();
        $('subjects').querySelector(`[data-subject="${id}"]`)?.focus();
      }, 'subject-button');
      option.dataset.subject = id;
      option.style.setProperty('--subject', detail.color);
      option.setAttribute('aria-pressed', state.subject === id);
      const dot = element('span', null, 'subject-dot');
      dot.setAttribute('aria-hidden', 'true');
      option.append(dot, element('span', detail.label), element('span', count));
      list.append(option);
    }
  }

  function renderMatrix() {
    const matrix = $('subject-matrix');
    if (!matrix.parentElement.open) return;
    const matches = matchesFor(matchingEntries(true));
    const eraList = [...periods, { id: 'undated', label: 'Undated' }];
    const table = element('table');
    table.append(element('caption', 'Lessons and projects by subject and period', 'visually-hidden'));
    const header = table.createTHead().insertRow();
    for (const label of ['Subject', ...eraList.map(era => era.label)]) {
      const column = element('th', label);
      column.scope = 'col';
      header.append(column);
    }
    const body = table.createTBody();
    for (const [subjectId, detail] of Object.entries(subjects)) {
      const row = body.insertRow();
      row.style.setProperty('--subject', detail.color);
      const label = element('th', detail.label);
      label.scope = 'row';
      row.append(label);
      for (const period of eraList) {
        const count = new Set(matches.filter(({ entry, date }) =>
          entry.subjects.includes(subjectId) && overlaps(date, period.id)).map(({ entry }) => entry.id)).size;
        const cell = row.insertCell();
        if (!count) {
          cell.textContent = '0';
          continue;
        }
        const control = button(count, () => {
          state.subject = subjectId;
          state.era = period.id;
          matrix.parentElement.open = false;
          render();
          $('results-heading').focus();
        });
        control.style.setProperty('--weight', `${Math.min(34, 8 + count * 2)}%`);
        control.setAttribute('aria-label', `${detail.label}, ${period.label}, ${count} ${count === 1 ? 'entry' : 'entries'}`);
        cell.append(control);
      }
    }
    matrix.replaceChildren(table);
  }

  function sourceDialog(id) {
    const entry = byId.get(id);
    $('source-title').textContent = entry.title;
    const sourceList = $('source-list');
    sourceList.replaceChildren();
    for (const date of entry.anchors) {
      const row = element('div', null, 'record');
      row.append(element('p', `${labelDate(date)} · ${kinds[date.kind]}`));
      const sourcePanel = entry.stagedSources ? element('details') : row;
      if (entry.stagedSources) sourcePanel.append(element('summary', 'Open the source after the lesson reveal'));
      sourcePanel.append(element('p', date.label));
      if (date.note) sourcePanel.append(element('p', date.note));
      sourcePanel.append(anchor(date.source.title, date.source.url));
      if (entry.stagedSources) row.append(sourcePanel);
      sourceList.append(row);
    }
    if (entry.source) {
      const row = element('div', null, 'record');
      row.append(anchor(entry.source.title, entry.source.url));
      sourceList.append(row);
    } else if (!entry.anchors.length) {
      sourceList.append(element('p', 'This lesson teaches a concept without a documented time setting.'));
    }
    dialog.showModal();
  }

  function timelineCard({ entry, date }) {
    const colour = subjects[entry.subject];
    const row = element('div', null, 'moment');
    row.style.setProperty('--subject', colour.color);
    const dateLabel = element('div', null, 'date');
    dateLabel.append(element('strong', labelDate(date)));
    if (date) dateLabel.append(element('span', kinds[date.kind]));
    const card = element('article', null, 'card');
    const header = element('div', null, 'card-head');
    header.append(element('span', colour.label, 'subject-name'),
      element('span', entry.type === 'lesson' ? 'Interactive lesson' : readiness[entry.readiness], 'readiness'));
    const title = element('h4');
    title.append(anchor(entry.title, publishHref(entry)));
    card.append(header, title);
    if (date && !entry.stagedSources) card.append(element('p', date.label, 'context'));
    if (entry.description) card.append(element('p', entry.description));
    const actions = element('div', null, 'card-actions');
    actions.append(button(date ? 'Dates and sources' : 'About this placement', () => sourceDialog(entry.id)));
    if (!date || date.primary) {
      const open = anchor(entry.type === 'lesson' ? 'Open lesson' : 'Open module', publishHref(entry));
      open.setAttribute('aria-label', `Open ${entry.title}`);
      actions.prepend(open);
    }
    card.append(actions);
    row.append(dateLabel, card);
    return row;
  }

  function renderTimeline(matches) {
    const fragment = document.createDocumentFragment();
    const eras = [...periods, { id: 'undated', label: 'Undated', caption: 'Skills and activities without a historical setting' }];
    for (const period of eras) {
      const hits = matches.filter(match => state.era === 'all' ? match.era === period.id : state.era === period.id);
      if (!hits.length) continue;
      const section = element('section', null, 'period');
      section.id = period.id;
      const heading = element('header', null, 'period-heading');
      heading.append(element('h3', period.label));
      if (period.caption) heading.append(element('span', period.caption));
      const track = element('div', null, 'track');
      track.append(...hits.map(timelineCard));
      section.append(heading, track);
      fragment.append(section);
    }
    results.replaceChildren(fragment);
  }

  function renderLinks(matches) {
    const visible = [...new Map(matches.map(({ entry }) => [entry.id, entry])).values()];
    const catalogue = element('div', null, 'catalogue-view');
    for (const [id, detail] of Object.entries(subjects)) {
      if (state.subject !== 'all' && id !== state.subject) continue;
      const group = state.subject === 'all' ? visible.filter(entry => entry.subject === id) : visible;
      if (!group.length) continue;
      const section = element('section', null, 'subject-group');
      section.style.setProperty('--subject', detail.color);
      const heading = element('h3', detail.label);
      const links = element('ul', null, 'route-list');
      for (const entry of group) {
        const item = element('li', null, 'route-row');
        const copy = button('Copy', () => copyText(origin + entry.route, copy));
        copy.setAttribute('aria-label', `Copy ${entry.title} link`);
        item.append(anchor(entry.title, publishHref(entry)), element('code', entry.route), copy);
        links.append(item);
      }
      section.append(heading, links);
      catalogue.append(section);
    }
    results.replaceChildren(catalogue);
  }

  function render() {
    const all = matchesFor(matchingEntries());
    const visible = all.filter(match => overlaps(match.date, state.era));
    const total = new Set(visible.map(match => match.entry.id)).size;
    $('results-heading').textContent = state.view === 'links' ? 'Link map' : 'Timeline';
    $('counts').textContent = `${total} ${total === 1 ? 'lesson or project' : 'lessons and projects'}`
      + (state.placement === 'all' && visible.length !== total ? ` · ${visible.length} placements` : '');
    for (const [id, current] of [['nav-timeline', state.view === 'timeline'], ['nav-links', state.view === 'links']]) {
      if (current) $(id).setAttribute('aria-current', 'page');
      else $(id).removeAttribute('aria-current');
    }
    renderEras(all);
    renderSubjects();
    renderMatrix();
    if (!visible.length) results.replaceChildren(element('p', 'No lessons match this view. Change a filter or try a different search.', 'empty'));
    else if (state.view === 'links') renderLinks(visible);
    else renderTimeline(visible);
    updateUrl();
  }

  for (const [link, view] of [['nav-timeline', 'timeline'], ['nav-links', 'links']]) {
    $(link).addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      state.view = view;
      render();
    });
  }
  if (locationIsFile) {
    $('nav-ted').href = 'ted-ed/index.html';
    $('footer-ted').href = 'ted-ed/index.html';
  }
  $('filters').addEventListener('submit', event => event.preventDefault());
  $('subject-matrix').parentElement.addEventListener('toggle', renderMatrix);
  search.value = state.q;
  search.maxLength = 180;
  $('type').value = state.type;
  $('placement').value = state.placement;
  search.addEventListener('input', () => { state.q = search.value; render(); });
  $('type').addEventListener('change', event => { state.type = event.target.value; render(); });
  $('placement').addEventListener('change', event => { state.placement = event.target.value; render(); });
  $('reset').addEventListener('click', () => {
    Object.assign(state, { subject: 'all', era: 'all', type: 'all', placement: 'main', q: '' });
    search.value = '';
    $('type').value = 'all';
    $('placement').value = 'main';
    render();
    search.focus();
  });
  $('share').addEventListener('click', event => {
    const query = paramsFor().toString();
    copyText(`${origin}/moduletimeline${query ? '?' + query : ''}`, event.currentTarget);
  });
  $('lesson-total').textContent = entries.length;
  $('dated-total').textContent = entries.filter(entry => entry.anchors.length).length;
  render();
})();
