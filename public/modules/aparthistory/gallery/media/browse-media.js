(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const index = globalThis.AP_GALLERY_INDEX;
  const count = byId('medium-count');
  if (!index) {
    count.textContent = 'The media catalogue could not load. Refresh the page to try again.';
    return;
  }

  const {works, required, bySlug, periodById, periodOptions, normalise} = index;
  const params = new URLSearchParams(location.search);
  const slug = params.get('type');
  const type = bySlug.get(slug);
  const apOnly = params.get('ap') === '1' && (!type || type.apIds.length > 0);
  const groups = [...bySlug.values()].filter(t => t.children);
  const getIds = entry => apOnly ? entry.apIds : entry.ids;
  const countLabel = (number, singular, plural = singular + 's') =>
    number.toLocaleString('en-CA') + ' ' + (number === 1 ? singular : plural);
  const pathFor = (entry, ap = apOnly) => {
    const query = new URLSearchParams();
    if (entry) query.set('type', entry.slug);
    if (ap) query.set('ap', '1');
    return query.size ? '?' + query : './';
  };
  const toggle = byId('medium-ap');
  const apCount = type ? type.apIds.length : required.size;
  const size = type ? type.ids.length : works.size;
  toggle.hidden = !apOnly && !apCount;
  toggle.href = pathFor(type, !apOnly);
  toggle.textContent = apOnly ? 'Show all (' + size.toLocaleString('en-CA') + ')' : 'AP only (' + apCount + ')';
  if (type) showArtworks(type);
  else showDirectory();

  function showDirectory() {
    if (slug) {
      const error = byId('medium-error');
      error.textContent = 'This medium was not found. Choose another from the list.';
      error.hidden = false;
    }
    if (apOnly) byId('medium-heading').textContent = 'AP 250 by medium';
    byId('medium-directory').hidden = false;
    const search = byId('medium-filter');
    const jump = byId('family-jump');
    jump.addEventListener('change', () => {
      if (jump.value) byId(jump.value).focus();
      jump.value = '';
    });
    search.value = params.get('q') || '';
    const sections = [];
    const fragment = document.createDocumentFragment();
    for (const group of groups) {
      if (!getIds(group).length) continue;
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      const parent = document.createElement('a');
      const list = document.createElement('ul');
      section.className = 'medium-group';
      parent.id = 'group-' + group.slug;
      parent.href = pathFor(group);
      parent.textContent = group.label + ' · ' + countLabel(getIds(group).length, 'work');
      heading.append(parent);
      const rows = group.children.filter(entry => getIds(entry).length).map(entry => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const quantity = document.createElement('span');
        link.href = pathFor(entry);
        link.append(entry.label);
        quantity.textContent = countLabel(getIds(entry).length, 'work');
        link.append(quantity);
        item.append(link);
        list.append(item);
        return {item, entry};
      });
      section.append(heading, list);
      fragment.append(section);
      sections.push({section, rows, parent, group});
    }
    byId('medium-groups').replaceChildren(fragment);

    function applyFilter() {
      const words = normalise(search.value).split(/\s+/).filter(Boolean);
      const distinct = new Set();
      let matches = 0;
      jump.replaceChildren(new Option('Jump to a group',''));
      for (const {section, rows, parent, group} of sections) {
        let groupMatches = 0;
        for (const {item, entry} of rows) {
          item.hidden = !words.every(word => entry.text.includes(word));
          if (item.hidden) continue;
          groupMatches++;
          for (const id of getIds(entry)) distinct.add(id);
        }
        section.hidden = !groupMatches;
        if (groupMatches) jump.add(new Option(group.label,parent.id));
        matches += groupMatches;
      }
      jump.hidden = jump.options.length <= 2;
      count.textContent = countLabel(matches, 'medium', 'media types') + ' across ' +
        countLabel(distinct.size, apOnly ? 'AP artwork' : 'artwork');
      byId('medium-empty').hidden = matches > 0;
      const target = new URL(pathFor(null, !apOnly), location.href);
      if (search.value) target.searchParams.set('q',search.value);
      toggle.href = target.href;
    }
    search.addEventListener('input', () => {
      const url = new URL(location.href);
      if (search.value) url.searchParams.set('q', search.value);
      else url.searchParams.delete('q');
      try { history.replaceState(null,'',url); } catch { /* Embeds can prohibit URL updates. */ }
      applyFilter();
    });
    applyFilter();
  }

  function showArtworks(entry) {
    const ids = getIds(entry);
    const back = byId('all-media');
    back.hidden = false;
    back.href = pathFor(null);
    back.textContent = apOnly ? 'All AP media' : 'All media';
    if (entry.parent) {
      const parent = byId('medium-parent');
      parent.href = pathFor(entry.parent);
      parent.textContent = 'All in ' + entry.parent.label;
      parent.hidden = false;
    }
    byId('medium-heading').textContent = entry.label;
    document.title = entry.label + ' | AP Art History Gallery';
    count.textContent = countLabel(ids.length, apOnly ? 'AP work' : 'work') + ' in chronological order' +
      (apOnly || !apCount ? '' : ' · ' + apCount + ' in the AP 250');
    byId('date-guide').hidden = false;
    const jump = byId('jump-period');
    byId('jump-label').hidden = periodOptions(jump, ids, 'Choose a period') < 2;
    jump.addEventListener('change', () => {
      if (jump.value === '') return;
      const id = ids.find(id => periodById.get(id) === Number(jump.value));
      byId('work-' + id).focus();
      byId('work-' + id).scrollIntoView({block:'start'});
      jump.value = '';
    });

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
      link.id = 'work-' + id;
      link.className = 'medium-artwork';
      link.href = '../?work=' + id + '&medium=' + encodeURIComponent(entry.slug) + (apOnly ? '&order=medium-ap' : '');
      preview.alt = '';
      preview.width = 98;
      preview.height = 72;
      preview.loading = 'lazy';
      preview.decoding = 'async';
      preview.referrerPolicy = 'no-referrer';
      preview.addEventListener('error', () => {
        preview.hidden = true;
        link.classList.add('without-preview');
      }, {once:true});
      preview.src = work.views[0].url;
      date.className = 'work-date';
      date.textContent = work.date;
      title.append(work.title, ' ', date);
      metadata.className = 'medium-artwork-details';
      metadata.textContent = [work.creator, work.medium].filter(Boolean).join(' · ');
      details.append(title, metadata);
      link.append(preview, details);
      if (required.has(id)) {
        const apNumber = document.createElement('span');
        apNumber.className = 'medium-ap-number';
        apNumber.textContent = 'AP #' + id;
        link.append(apNumber);
      }
      item.append(link);
      fragment.append(item);
    }
    const list = byId('medium-artworks');
    list.replaceChildren(fragment);
    list.hidden = false;
    const target = /^#work-(\d+)$/.exec(location.hash);
    if (target && ids.includes(Number(target[1]))) {
      byId('all-works').href = '../?work=' + target[1];
      byId('work-'+target[1]).scrollIntoView({block:'center'});
    }
  }
})();
