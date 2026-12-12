(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const data = globalThis.AP_ART_HISTORY;
  const initialStatus = byId('image-status');

  if (!data?.works?.length) {
    initialStatus.textContent = 'The artwork list could not load. Refresh the page to try again.';
    byId('stage').setAttribute('aria-busy', 'false');
    byId('next').disabled = true;
    return;
  }

  const {works: apWorks, units, studyOrder} = data;
  const expansion = globalThis.AP_ART_HISTORY_EXPANSION;
  const works = [...apWorks, ...(expansion?.works ?? [])];
  const earlierLessons = globalThis.AP_ART_HISTORY_LESSONS ?? {};
  const guides = globalThis.AP_ART_HISTORY_STUDY_GUIDES;
  const courseSkills = {
    1: ['Visual Analysis', 'Show how the form works', 'Connect visible relationships to their effects.'],
    2: ['Contextual Analysis', 'Connect the work to its context', 'Explain how a documented detail of context changes what the artwork communicates or does.'],
    3: ['Comparison of Works of Art', 'Make the comparison', 'Use the same criterion on distinct works and explain what their similarities or differences show.'],
    4: ['Artistic Traditions', 'Trace a design decision', 'Connect a particular feature to a practice, tradition or model and explain its adaptation.'],
    5: ['Visual Analysis of Unknown Works', 'Make a finding from the image', 'Apply close visual analysis to a work beyond the required AP image set.'],
    6: ['Attribution of Unknown Works', 'Weigh the attribution evidence', 'Support an attribution using similarities to an artist, culture, style or object type represented in the AP image set.'],
    7: ['Art Historical Interpretations', 'Test an interpretation', 'Use artwork and historical evidence to evaluate a reading of the work’s meaning, function or reception.'],
    8: ['Argumentation', 'Defend a position', 'Make an art historical claim and explain how specific evidence supports it.']
  };
  const lessonSkill = id => guides?.records?.[id]?.[0] ?? guides?.previousSkills?.[id];
  const hasLesson = id => Boolean(earlierLessons[id] || guides?.records?.[id]);
  const apIds = apWorks.map(work => work.id);
  const requiredIds = new Set(apIds);
  const worksById = new Map(works.map(work => [work.id, work]));
  const catalogue = globalThis.AP_GALLERY_INDEX;
  const mediaTypes = catalogue?.bySlug ?? new Map();
  const mediaByWork = catalogue?.byWork ?? new Map();
  const browsePeriod = byId('browse-period');
  const modes = {
    chronology: expansion?.chronology ?? apIds,
    'ap-date': (expansion?.chronology ?? apIds).filter(id => requiredIds.has(id)),
    ap: apIds,
    study: [...studyOrder, ...apIds.filter(id => !studyOrder.includes(id))]
  };
  const stage = byId('stage');
  const status = initialStatus;
  const viewList = byId('views');
  const previous = byId('previous');
  const next = byId('next');
  const orderControl = byId('reading-order');
  const browseDialog = byId('browse-dialog');
  const browseQuery = byId('browse-query');
  const browseUnit = byId('browse-unit');
  const browseSkill = byId('browse-skill');
  const browseResults = byId('browse-results');
  const zoomIn = byId('zoom-in');
  const zoomOut = byId('zoom-out');
  const zoomFit = byId('zoom-fit');
  const activePointers = new Map();
  const maxZoom = 6;
  const precision = .0001;

  const initialParams = new URLSearchParams(location.search);
  const requestedMode = initialParams.get('order');
  const selectedMedium = mediaTypes.get(initialParams.get('medium'));
  if (selectedMedium) {
    modes.medium = selectedMedium.ids;
    orderControl.add(new Option('Selected medium', 'medium'));
    if (selectedMedium.apIds.length) {
      modes['medium-ap'] = selectedMedium.apIds;
      orderControl.add(new Option('AP in this medium', 'medium-ap'));
    }
  }
  const inMedium = () => mode === 'medium' || mode === 'medium-ap';
  const requestedID = Number(initialParams.get('work'));
  let mode = Object.hasOwn(modes, requestedMode) ? requestedMode : selectedMedium ? 'medium' : 'chronology';
  // A valid deep link to a work should never silently open a different work.
  if (worksById.has(requestedID) && !modes[mode].includes(requestedID)) mode = 'chronology';
  let order = modes[mode];
  let currentID = order.includes(requestedID) ? requestedID : order[0];
  let viewIndex = 0;
  let requestVersion = 0;
  let renderedImage = null;
  let imageWidth = 0;
  let imageHeight = 0;
  let fittedWidth = 0;
  let fittedHeight = 0;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let firstLook = location.hash === '#study-lesson';

  function setText(id, value) {
    byId(id).textContent = value;
  }

  function appendDate(element, date) {
    const value = document.createElement('span');
    value.className = 'work-date';
    value.textContent = date;
    element.append(' ', value);
  }

  function mediumUrl(slug) {
    return 'media/?type=' + encodeURIComponent(slug);
  }

  function syncUrl() {
    try {
      const url = new URL(location.href);
      url.searchParams.set('work', String(currentID));
      if (mode === 'chronology' || mode === 'medium') url.searchParams.delete('order');
      else url.searchParams.set('order', mode);
      if (inMedium()) url.searchParams.set('medium', selectedMedium.slug);
      else url.searchParams.delete('medium');
      if (url.hash === '#study-lesson' && !hasLesson(currentID)) url.hash = '';
      history.replaceState(null, '', url);
    } catch {
      // The gallery still works when an embedding surface locks the URL.
    }
  }

  function safeExternalAnchor(url, label) {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.textContent = label;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }

  function renderSources(work) {
    const sourceList = byId('source-list');
    const fragment = document.createDocumentFragment();

    for (const source of work.sources) {
      const li = document.createElement('li');
      li.append(safeExternalAnchor(source.url, source.label));
      fragment.append(li);
    }

    if (!work.sources.some(source => source.url === work.imageSource)) {
      const imageSource = document.createElement('li');
      imageSource.append(safeExternalAnchor(work.imageSource, 'Image set and photograph credits'));
      fragment.append(imageSource);
    }
    sourceList.replaceChildren(fragment);
  }

  function currentWork() {
    return worksById.get(currentID);
  }

  function renderLessonLinks(id, resources) {
    const list = byId(id);
    const items = resources.map(resource => {
      const item = document.createElement('li');
      const label = resource.format ? resource.title + ' (' + resource.format + ')' : resource.title;
      item.append(safeExternalAnchor(resource.url, label));
      if (resource.use) {
        const use = document.createElement('span');
        use.textContent = resource.use;
        item.append(use);
      }
      return item;
    });
    list.replaceChildren(...items);
    list.hidden = items.length === 0;
    return items.length > 0;
  }

  function renderLessonViews(id, work, views) {
    const container = byId(id);
    const figures = views.map(reference => {
      const figure = document.createElement('figure');
      const photo = document.createElement('img');
      const caption = document.createElement('figcaption');
      const other = worksById.get(reference.work) ?? work;
      const view = other.views[reference.view];
      const url = reference.image ?? view.url;
      const credit = reference.credit ?? view?.credit;
      photo.alt = reference.alt ?? view?.alt ?? reference.label;
      photo.loading = 'lazy';
      photo.decoding = 'async';
      photo.referrerPolicy = 'no-referrer';
      photo.src = url;
      photo.addEventListener('error', () => photo.remove(), {once: true});
      const link = safeExternalAnchor(url, reference.label);
      if (reference.work || reference.label.toLowerCase() === other.title.toLowerCase()) appendDate(link, other.date);
      caption.append(link);
      if (credit && credit !== view?.label) {
        const attribution = document.createElement('small');
        attribution.textContent = credit;
        caption.append(attribution);
      }
      figure.append(photo, caption);
      return figure;
    });
    container.replaceChildren(...figures);
    container.hidden = figures.length === 0;
  }

  function renderNoteVisibility(work) {
    const hideNotes = firstLook && hasLesson(work.id);
    byId('visual-section').hidden = hideNotes || !work.visual;
    byId('context-section').hidden = hideNotes || !work.context;
    byId('priority-note').hidden = hideNotes || !work.priority;
    byId('gallery-sources').hidden = hideNotes;
    setText('lesson-notes-toggle', hideNotes ? 'Show gallery notes' : 'Hide gallery notes');
  }

  function guidedLesson(work) {
    const additions = (guides?.extraSources?.[work.id] ?? []).map(([title, url]) => ({title, url}));
    const earlier = earlierLessons[work.id];
    if (earlier) {
      const revised = {...earlier, ...guides?.legacyRevisions?.[work.id]};
      const linked = [...additions, ...(revised.sources ?? [])];
      revised.sources = [...new Map(linked.map(link => [link.url, link])).values()];
      return revised;
    }
    const record = guides?.records?.[work.id];
    if (!record) return null;
    const [skill, title, observe, evidence, response, check, comparisons] = record;
    const sources = additions;
    for (const source of work.sources) {
      const ngaNumber = /^https:\/\/www\.nga\.gov\/artworks\/(\d+)\/?$/.exec(source.url);
      const url = ngaNumber ? 'https://www.nga.gov/collection/art-object-page.'+ngaNumber[1]+'.html' : source.url;
      if (!sources.some(existing => existing.url === url)) sources.push({title: source.label, url});
    }
    if (work.institution === 'The Metropolitan Museum of Art') {
      const number = work.imageSource.match(/\/search\/(\d+)\/?$/)?.[1];
      const url = 'https://collectionapi.metmuseum.org/public/collection/v1/objects/'+number;
      if (number && !sources.some(source => source.url === url)) sources.push({title: 'Met collection data', url});
    }
    if (!sources.length) sources.push({title: 'Artwork record', url: work.imageSource});
    const comparisonWorks = [work.id, ...comparisons].map(id => worksById.get(id));
    const views = comparisons.length ? comparisonWorks.map(part => ({work: part.id, view: 0, label: part.title})) : [];
    for (const view of guides.compositionViews[work.id] ?? []) views.push({view, label: work.views[view].label});
    const reveal = skill === 3 ? 'Open the comparison evidence' : skill === 7 ? 'Check the interpretation against the record' : 'Read the evidence';
    return {title, observe, reveal, evidence, response, check, views, sources};
  }

  function renderLesson(work) {
    const lesson = guidedLesson(work);
    byId('study-lesson').hidden = !lesson;
    byId('lesson-nav').hidden = !lesson;
    byId('lesson-evidence').open = false;
    byId('lesson-feedback').open = false;
    if (!lesson) return;

    const skillNumber = lessonSkill(work.id);
    const skill = courseSkills[skillNumber];
    byId('lesson-curriculum').hidden = !skill;
    if (skill) {
      setText('lesson-skill', 'AP Skill ' + skillNumber + ' · ' + skill[0]);
      setText('lesson-skill-purpose', skill[2]);
      const equivalent = guides?.courseEquivalents?.[work.id];
      const scope = equivalent ? 'Same artwork as required AP #' + equivalent
        : requiredIds.has(work.id) ? 'Required AP image set' : 'Practice work beyond the required AP image set';
      setText('lesson-curriculum-scope', scope);
    }
    setText('lesson-title', lesson.title);
    setText('lesson-observe', lesson.observe);
    setText('lesson-evidence-label', lesson.reveal);
    setText('lesson-evidence-text', lesson.evidence);
    setText('lesson-response-heading', earlierLessons[work.id] ? 'Explain your reading' : (skill?.[1] ?? 'Explain your reading'));
    setText('lesson-response', lesson.response);
    setText('lesson-check', lesson.check);
    renderLessonViews('lesson-opening-views', work, lesson.openingViews ?? []);
    renderLessonViews('lesson-views', work, lesson.views ?? []);
    renderLessonLinks('lesson-evidence-links', lesson.sources ?? []);
    byId('lesson-practice').hidden = !renderLessonLinks('lesson-practice-links', lesson.practice ?? []);
  }

  function renderWork() {
    const work = currentWork();
    const isRequired = requiredIds.has(work.id);
    const equivalent = guides?.courseEquivalents?.[work.id];
    document.documentElement.toggleAttribute('data-ap-required', isRequired || Boolean(equivalent));
    const index = order.indexOf(currentID);
    orderControl.value = mode;
    previous.disabled = index === 0;
    next.disabled = index === order.length - 1;
    setText('position', String(index + 1) + ' of ' + String(order.length));
    const unit = isRequired ? units[work.unit - 1] : null;
    setText('unit-name', unit ? 'Unit ' + work.unit + ' · ' + unit.title : work.institution);
    setText('art-number', isRequired ? 'AP #' + work.id : equivalent ? 'Gallery #' + work.id + ' · Also AP #' + equivalent : 'Gallery #' + work.id);
    setText('art-title-text', work.title);
    setText('creator', work.creator);
    setText('art-date', work.date);
    setText('medium', work.medium);
    renderMediaLinks(work);
    byId('medium-scope').hidden = !inMedium();
    if (inMedium()) {
      const link = byId('medium-scope-link');
      link.href = mediumUrl(selectedMedium.slug) + (mode === 'medium-ap' ? '&ap=1' : '') + '#work-' + currentID;
      link.textContent = selectedMedium.label;
    }
    for (const [id, value] of [['culture', work.culture], ['period', work.period]]) {
      byId('work-' + id + '-row').hidden = !value;
      setText('work-' + id, value ?? '');
    }
    setText('visual-note', work.visual ?? '');
    setText('context-note', work.context ?? '');

    if (work.priority) {
      setText('priority-heading', 'Top 20 · study rank ' + work.priority.rank);
      setText('priority-text', work.priority.note);
    }

    document.title = work.title + ' (' + work.date + ') | AP Art History Gallery';
    renderLesson(work);
    renderNoteVisibility(work);
    renderSources(work);
    renderViewChoices(work);
    loadView(work);
    syncUrl();
  }

  function renderMediaLinks(work) {
    const list = byId('art-media-links');
    const items = (mediaByWork.get(work.id) ?? []).map(({slug, label}) => {
      const item = document.createElement('li');
      const anchor = document.createElement('a');
      anchor.href = mediumUrl(slug) + '#work-' + work.id;
      anchor.textContent = label;
      item.append(anchor);
      return item;
    });
    list.replaceChildren(...items);
  }

  function changeWork(id) {
    if (!worksById.has(id) || id === currentID) return;
    currentID = id;
    viewIndex = 0;
    renderWork();
  }

  function moveWork(step) {
    const id = order[order.indexOf(currentID) + step];
    if (id) changeWork(id);
  }

  function renderViewChoices(work) {
    viewList.replaceChildren();
    viewList.hidden = work.views.length <= 1;
    if (viewList.hidden) return;

    const buttons = document.createDocumentFragment();
    work.views.forEach((view, index) => {
      const button = document.createElement('button');
      const thumb = document.createElement('img');
      const label = document.createElement('span');
      button.type = 'button';
      button.className = 'view-option';
      button.setAttribute('aria-pressed', String(index === viewIndex));
      button.setAttribute('aria-label', 'View ' + (index + 1) + ' · ' + view.label);
      button.title = view.label;
      thumb.alt = '';
      thumb.loading = 'lazy';
      thumb.decoding = 'async';
      thumb.referrerPolicy = 'no-referrer';
      thumb.src = view.url;
      label.textContent = 'View ' + (index + 1);
      button.append(thumb, label);
      button.addEventListener('click', () => selectView(index));
      buttons.append(button);
    });
    viewList.append(buttons);
  }

  function selectView(index) {
    const work = currentWork();
    if (!work.views[index] || index === viewIndex) return;
    viewIndex = index;
    [...viewList.children].forEach((button, n) => {
      button.setAttribute('aria-pressed', String(n === viewIndex));
    });
    loadView(work);
  }

  function loadView(work) {
    const view = work.views[viewIndex];
    const version = ++requestVersion;
    renderedImage?.remove();
    renderedImage = null;
    activePointers.clear();
    stage.classList.remove('is-panning');
    imageWidth = 0;
    imageHeight = 0;
    fittedWidth = 0;
    fittedHeight = 0;
    zoom = 1;
    panX = 0;
    panY = 0;
    paintTransform();

    const single = work.views.length === 1;
    const caption = single ? work.title : view.label;
    setText('view-label', caption);
    if (single || caption.toLowerCase() === work.title.toLowerCase()) appendDate(byId('view-label'), work.date);
    let credit = view.credit || '';
    if (credit === caption) credit = '';
    else if (credit.startsWith(caption) && credit.slice(caption.length).trim().startsWith('©')) {
      credit = credit.slice(caption.length).trim();
    }
    setText('image-credit', credit);
    const sourceImage = byId('open-image');
    sourceImage.href = view.url;
    sourceImage.hidden = false;

    status.hidden = false;
    status.textContent = 'Loading artwork…';
    stage.setAttribute('aria-busy', 'true');

    const photo = document.createElement('img');
    photo.className = 'art-image';
    photo.alt = view.alt ?? (view.label.toLowerCase() === work.title.toLowerCase()
      ? work.title
      : work.title + ' — ' + view.label);
    photo.draggable = false;
    photo.decoding = 'async';
    photo.referrerPolicy = 'no-referrer';

    photo.addEventListener('load', () => {
      if (version !== requestVersion) return;
      imageWidth = photo.naturalWidth;
      imageHeight = photo.naturalHeight;
      renderedImage = photo;
      stage.append(photo);
      resizeImage();
      status.hidden = true;
      stage.setAttribute('aria-busy', 'false');
      warmNextImage();
    });

    photo.addEventListener('error', () => {
      if (version !== requestVersion) return;
      stage.setAttribute('aria-busy', 'false');
      const workLink = safeExternalAnchor(work.imageSource, 'Open this artwork at the image source');
      status.replaceChildren(document.createTextNode('The image source could not load this view.'), document.createElement('br'), workLink);
      paintTransform();
    });

    photo.src = view.url;
  }

  function warmNextImage() {
    const position = order.indexOf(currentID);
    const upcoming = worksById.get(order[position + 1]);
    if (!upcoming) return;
    const upcomingId = upcoming.id;

    const preload = () => {
      if (order[order.indexOf(currentID) + 1] !== upcomingId) return;
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.src = upcoming.views[0].url;
    };

    if ('requestIdleCallback' in window) requestIdleCallback(preload, {timeout: 350});
    else setTimeout(preload, 160);
  }

  function resizeImage() {
    if (!renderedImage || !imageWidth || !imageHeight) return;
    const availableWidth = Math.max(stage.clientWidth - 32, 1);
    const availableHeight = Math.max(stage.clientHeight - 28, 1);
    const fit = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
    fittedWidth = imageWidth * fit;
    fittedHeight = imageHeight * fit;
    renderedImage.style.width = fittedWidth + 'px';
    renderedImage.style.height = fittedHeight + 'px';
    paintTransform();
  }

  function clamp(n, limit) {
    return Math.max(-limit, Math.min(limit, n));
  }

  function paintTransform() {
    const limitX = Math.max(0, (fittedWidth * zoom - stage.clientWidth) / 2);
    const limitY = Math.max(0, (fittedHeight * zoom - stage.clientHeight) / 2);
    panX = clamp(panX, limitX);
    panY = clamp(panY, limitY);

    if (renderedImage) {
      renderedImage.style.transform = 'translate(-50%, -50%) translate('
        + panX + 'px, ' + panY + 'px) scale(' + zoom + ')';
    }

    stage.classList.toggle('is-zoomed', zoom > 1 + precision);
    setText('zoom-level', Math.round(zoom * 100) + '%');
    zoomIn.disabled = !renderedImage || zoom >= maxZoom - precision;
    zoomOut.disabled = !renderedImage || zoom <= 1 + precision;
    zoomFit.disabled = !renderedImage || zoom <= 1 + precision;
  }

  function scaleTo(nextZoom, clientX, clientY) {
    if (!renderedImage) return;
    const limit = Math.min(maxZoom, Math.max(1, nextZoom));
    const bounds = stage.getBoundingClientRect();
    const anchorX = clientX === undefined ? 0 : clientX - bounds.left - bounds.width / 2;
    const anchorY = clientY === undefined ? 0 : clientY - bounds.top - bounds.height / 2;
    const ratio = limit / zoom;
    panX = anchorX - (anchorX - panX) * ratio;
    panY = anchorY - (anchorY - panY) * ratio;
    zoom = limit;
    paintTransform();
  }

  function fitImage() {
    zoom = 1;
    panX = 0;
    panY = 0;
    paintTransform();
  }

  function pairGeometry(points) {
    const [one, two] = points;
    return {
      x: (one.x + two.x) / 2,
      y: (one.y + two.y) / 2,
      distance: Math.hypot(one.x - two.x, one.y - two.y)
    };
  }

  stage.addEventListener('pointerdown', event => {
    if (!renderedImage || event.button !== 0 || activePointers.size >= 2) return;
    activePointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
    stage.setPointerCapture(event.pointerId);
    if (zoom > 1) stage.classList.add('is-panning');
  });

  stage.addEventListener('pointermove', event => {
    const lastPoint = activePointers.get(event.pointerId);
    if (!lastPoint) return;
    const oldPair = activePointers.size === 2 ? pairGeometry(activePointers.values()) : null;
    activePointers.set(event.pointerId, {x: event.clientX, y: event.clientY});

    if (oldPair?.distance > 4) {
      const newPair = pairGeometry(activePointers.values());
      panX += newPair.x - oldPair.x;
      panY += newPair.y - oldPair.y;
      scaleTo(zoom * newPair.distance / oldPair.distance, newPair.x, newPair.y);
    } else if (zoom > 1) {
      panX += event.clientX - lastPoint.x;
      panY += event.clientY - lastPoint.y;
      paintTransform();
    }
  });

  function clearPointer(event) {
    activePointers.delete(event.pointerId);
    if (!activePointers.size) stage.classList.remove('is-panning');
  }

  stage.addEventListener('pointerup', clearPointer);
  stage.addEventListener('pointercancel', clearPointer);
  stage.addEventListener('lostpointercapture', clearPointer);
  stage.addEventListener('wheel', event => {
    if (!renderedImage || !event.deltaY) return;
    event.preventDefault();
    const multiplier = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
    const direction = Math.max(-120, Math.min(120, event.deltaY * multiplier));
    scaleTo(zoom * Math.exp(-direction * .0025), event.clientX, event.clientY);
  }, {passive: false});
  stage.addEventListener('dblclick', event => {
    if (!renderedImage) return;
    if (zoom > 1) fitImage();
    else scaleTo(2, event.clientX, event.clientY);
  });

  new ResizeObserver(resizeImage).observe(stage);
  zoomIn.addEventListener('click', () => scaleTo(zoom * 1.35));
  zoomOut.addEventListener('click', () => scaleTo(zoom / 1.35));
  zoomFit.addEventListener('click', fitImage);
  previous.addEventListener('click', () => moveWork(-1));
  next.addEventListener('click', () => moveWork(1));
  byId('lesson-jump').addEventListener('click', () => {
    firstLook = true;
    renderNoteVisibility(currentWork());
    byId('lesson-title').focus({preventScroll: true});
  });
  byId('lesson-notes-toggle').addEventListener('click', () => {
    firstLook = !firstLook;
    renderNoteVisibility(currentWork());
  });

  function resetFilters() {
    browsePeriod.value = browseQuery.value = browseSkill.value = browseUnit.value = '';
  }
  function chooseOrder(value) {
    mode = value;
    order = modes[mode];
    resetFilters();
    if (mode === 'ap' || mode === 'study' || !order.includes(currentID)) {
      currentID = order[0];
      viewIndex = 0;
    }
    renderWork();
  }
  orderControl.addEventListener('change', () => chooseOrder(orderControl.value));
  byId('leave-medium').addEventListener('click', () => {
    chooseOrder('chronology');
    orderControl.focus({preventScroll:true});
  });

  const normalise = catalogue?.normalise ?? (s => s.toLowerCase().trim());
  const searchIndex = new Map(works.map(work => {
    const media = mediaByWork.get(work.id)?.map(type => type.text).join(' ');
    return [work.id, normalise([work.title, work.creator, work.date, work.medium, media,
      units[work.unit - 1]?.title, work.culture, work.institution, work.group].join(' '))];
  }));

  function showMatches() {
    const raw = browseQuery.value.trim();
    const query = normalise(raw);
    const exactID = raw.match(/^(?:(ap|gallery)\s*)?#\s*0*(\d+)$/i)
      ?? raw.match(/^(ap|gallery)\s*0*(\d+)$/i);
    const bareNumber = /^\d+$/.test(query) ? Number(query) : null;
    const namedMedium = catalogue?.exact.get(query);
    const period = browsePeriod.value;
    const unitFilter = Number(browseUnit.value) || null;
    const skillFilter = Number(browseSkill.value) || null;
    const words = query.split(/\s+/).filter(Boolean);
    const isYear = /^(?:\d{1,3},)?\d{1,5}\s*(bce|ce)$/i.exec(raw);
    const matches = order.map(id => worksById.get(id)).filter(work => {
      if (period && String(catalogue?.periodById.get(work.id)) !== period) return false;
      if (unitFilter && work.unit !== unitFilter) return false;
      if (skillFilter && lessonSkill(work.id) !== skillFilter) return false;
      if (exactID) {
        const isRequired = requiredIds.has(work.id);
        if ((exactID[1]?.toLowerCase() === 'ap' && !isRequired) || (exactID[1]?.toLowerCase() === 'gallery' && isRequired)) return false;
        return work.id === Number(exactID[2]);
      }
      if (namedMedium) return namedMedium.ids.includes(work.id);
      if (isYear) {
        const year = parseInt(raw.replace(/,/g, ''),10);
        return expansion?.sortYears[work.id] === (isYear[1].toLowerCase() === 'bce' ? -year : year);
      }
      if (bareNumber !== null) {
        return work.id === bareNumber || normalise(work.date).split(' ').includes(query);
      }
      const index = searchIndex.get(work.id);
      return words.every(word => /^\d+$|^bce$|^ce$/.test(word)
        ? index.split(' ').includes(word) : index.includes(word));
    });

    byId('clear-filters').disabled = !(raw || period || unitFilter || skillFilter);
    const entries = document.createDocumentFragment();
    setText('results-count', matches.length ? matches.length + (matches.length === 1 ? ' work' : ' works') : 'No works found.');

    for (const work of matches) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const number = document.createElement('span');
      const content = document.createElement('span');
      const title = document.createElement('strong');
      const attribution = document.createElement('small');

      button.type = 'button';
      button.className = 'browse-item';
      if (work.id === currentID) button.setAttribute('aria-current', 'true');
      number.className = 'browse-id';
      number.textContent = work.unit ? 'AP #' + work.id : 'Gallery #' + work.id;
      content.className = 'browse-text';
      title.textContent = work.title;
      appendDate(title, work.date);
      attribution.textContent = [work.creator, work.medium].filter(Boolean).join(' · ');
      content.append(title, attribution);
      button.append(number, content);
      button.addEventListener('click', () => {
        browseDialog.close();
        changeWork(work.id);
        document.querySelector('.viewer-toolbar').scrollIntoView({block: 'nearest'});
      });
      item.append(button);
      entries.append(item);
    }

    browseResults.replaceChildren(entries);
    browseResults.scrollTop = 0;
  }

  function renderMemorizationSet() {
    const destination = byId('ap-units');
    const fragment = document.createDocumentFragment();
    for (const unit of units) {
      const block = document.createElement('details');
      const title = document.createElement('summary');
      const list = document.createElement('ul');
      const entries = apWorks.filter(work => work.unit === unit.id);
      block.open = unit.id === 1;
      title.textContent = unit.title + ' · ' + entries.length;
      for (const work of entries) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = '?work=' + work.id;
        link.textContent = '#' + work.id + ' ' + work.title;
        appendDate(link, work.date);
        link.addEventListener('click', event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (!order.includes(work.id)) {
            mode = 'chronology';
            order = modes.chronology;
            resetFilters();
          }
          changeWork(work.id);
          previous.closest('nav').scrollIntoView({block: 'nearest'});
          (previous.disabled ? next : previous).focus({preventScroll: true});
        });
        item.append(link);
        list.append(item);
      }
      block.append(title, list);
      fragment.append(block);
    }
    destination.replaceChildren(fragment);
  }

  units.forEach(unit => {
    const choice = document.createElement('option');
    choice.value = unit.id;
    choice.textContent = 'Unit ' + unit.id + ' · ' + unit.title;
    browseUnit.append(choice);
  });
  for (const [number, [name]] of Object.entries(courseSkills)) {
    const choice = document.createElement('option');
    choice.value = number;
    choice.textContent = name;
    browseSkill.append(choice);
  }

  byId('browse-button').addEventListener('click', () => {
    const priorPeriod = browsePeriod.value;
    catalogue?.periodOptions(browsePeriod, order, 'All dates');
    browsePeriod.value = priorPeriod;
    setText('browse-heading', inMedium() ? (mode === 'medium-ap' ? 'AP · ' : '') + selectedMedium.label :
      mode === 'chronology' ? 'Browse works' : mode === 'study' ? 'AP 250 · Top 20 first' : mode === 'ap-date' ? 'AP 250 by date' : 'AP 250 by number');
    showMatches();
    browseDialog.showModal();
    browseQuery.focus();
  });
  byId('close-browser').addEventListener('click', () => browseDialog.close());
  browseQuery.addEventListener('input', showMatches);
  browsePeriod.addEventListener('change', showMatches);
  byId('clear-filters').addEventListener('click', () => {
    resetFilters();
    showMatches();
    browseQuery.focus();
  });
  browseUnit.addEventListener('change', showMatches);
  browseSkill.addEventListener('change', showMatches);

  document.addEventListener('keydown', event => {
    if (browseDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft') moveWork(-1);
    else if (event.key === 'ArrowRight') moveWork(1);
    else if (event.key === '+' || event.key === '=') scaleTo(zoom * 1.35);
    else if (event.key === '-' || event.key === '−') scaleTo(zoom / 1.35);
    else if (event.key === '0') fitImage();
    else return;
    event.preventDefault();
  });

  renderMemorizationSet();
  renderWork();
  if (firstLook && hasLesson(currentID)) byId('study-lesson').scrollIntoView();
})();
