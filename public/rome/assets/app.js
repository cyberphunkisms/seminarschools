'use strict';

(async function () {
  const byId = id => document.getElementById(id);
  const escapeText = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
  const exactExcerpts = new Set(['ausonius', 'orosius', 'patrick', 'edessa', 'john', 'constantine', 'nikon', 'digenis', 'chrysoloras']);
  let corpus;
  let cartography;
  try {
    [corpus, cartography] = await Promise.all([
      fetch('data/corpus.json').then(response => { if (!response.ok) throw new Error('Evidence could not be loaded.'); return response.json(); }),
      fetch('data/cartography.json').then(response => { if (!response.ok) throw new Error('Map data could not be loaded.'); return response.json(); })
    ]);
    if (!window.d3) throw new Error('The map library could not be loaded.');
  } catch (error) {
    byId('loadStatus').textContent = error.message + ' Refresh the page to try again.';
    return;
  }

  const evidence = corpus.evidence;
  const categories = corpus.categories;
  const sources = new Map(corpus.sources.map(source => [source.id, source]));
  const params = new URLSearchParams(location.hash.slice(1));
  const yearParameter = Number(params.get('year'));
  const state = {
    year: params.has('year') && Number.isFinite(yearParameter) ? Math.max(100, Math.min(1453, Math.round(yearParameter))) : 500,
    selectedId: evidence.some(record => record.id === params.get('record')) ? params.get('record') : 'patrick',
    mode: ['near', 'past', 'all'].includes(params.get('mode')) ? params.get('mode') : 'near',
    region: 'all',
    types: new Set(Object.keys(categories)),
    borders: true,
    playing: false,
    timer: null,
    transform: d3.zoomIdentity
  };
  let visible = [];
  let activeChapter = null;
  const symbolType = {pride: d3.symbolDiamond, identity: d3.symbolCircle, law: d3.symbolSquare, reported: d3.symbolTriangle};
  const symbols = Object.fromEntries(Object.keys(categories).map(type => [type, d3.symbol().type(symbolType[type]).size(90)()]));
  const miniature = type => `<svg viewBox="-8 -8 16 16" aria-hidden="true"><path d="${symbols[type]}" fill="${categories[type].color}" transform="scale(.75)"></path></svg>`;
  const midpoint = record => Math.round((record.start + record.end) / 2);

  function sourceHtml(id) {
    const source = sources.get(id);
    if (!source) return '';
    return `<li><a href="${escapeText(source.url)}" target="_blank" rel="noopener">${escapeText(source.title)} <span aria-hidden="true">↗</span></a><small>${escapeText(source.author)} · ${escapeText(source.year)} · ${escapeText(source.kind)}</small></li>`;
  }

  byId('chapterButtons').innerHTML = corpus.chapters.map((chapter, index) => `<button class="chapter-btn" data-chapter="${chapter.id}"><span class="chapter-num">0${index + 1}</span><span class="chapter-text"><strong>${escapeText(chapter.title)}</strong><small>${chapter.year} CE</small></span></button>`).join('');
  byId('chapterButtons').addEventListener('click', event => {
    const button = event.target.closest('[data-chapter]');
    if (!button) return;
    const chapter = corpus.chapters.find(item => item.id === button.dataset.chapter);
    activeChapter = chapter.id;
    state.types = new Set(Object.keys(categories));
    state.region = 'all';
    state.mode = 'near';
    state.year = chapter.year;
    state.selectedId = chapter.record;
    stopPlayback();
    render();
  });

  byId('categoryFilters').innerHTML = Object.entries(categories).map(([type, value]) => `<button class="type-btn" data-type="${type}" aria-pressed="true">${miniature(type)}${escapeText(value.label)}</button>`).join('');
  byId('categoryFilters').addEventListener('click', event => {
    const button = event.target.closest('[data-type]');
    if (!button) return;
    const type = button.dataset.type;
    if (state.types.has(type)) state.types.delete(type);
    else state.types.add(type);
    render();
  });
  [...new Set(evidence.map(record => record.region))].sort().forEach(region => {
    const option = document.createElement('option');
    option.value = region;
    option.textContent = region;
    byId('region').appendChild(option);
  });
  byId('region').addEventListener('change', event => { state.region = event.target.value; render(); });

  const svg = d3.select('#map');
  const content = svg.select('.map-content');
  const projection = d3.geoMercator().fitExtent([[30, 40], [1170, 720]], {type: 'MultiPoint', coordinates: [[-14, 23], [51, 61]]});
  const path = d3.geoPath(projection);
  // D3 uses spherical winding. Normalize individual polygons before drawing them.
  function normalizeGeometry(geometry) {
    function normalizePolygon(coordinates) {
      if (d3.geoArea({type: 'Polygon', coordinates}) > 2 * Math.PI) return coordinates.map(ring => ring.slice().reverse());
      return coordinates;
    }
    if (geometry.type === 'Polygon') return {type: 'Polygon', coordinates: normalizePolygon(geometry.coordinates)};
    if (geometry.type === 'MultiPolygon') return {type: 'MultiPolygon', coordinates: geometry.coordinates.map(normalizePolygon)};
    return geometry;
  }
  function normalizedFeature(feature) { return {...feature, geometry: normalizeGeometry(feature.geometry)}; }
  svg.select('.graticule-layer').append('path').attr('d', path(d3.geoGraticule().step([10, 10])()));
  const regionalLand = cartography.land.features.map(normalizedFeature).filter(feature => {
    const bounds = d3.geoBounds(feature);
    return bounds[1][1] >= 15 && bounds[0][1] <= 75 && bounds[1][0] >= -30 && bounds[0][0] <= 65;
  });
  svg.select('.land-layer').selectAll('path').data(regionalLand).join('path').attr('d', path);
  cartography.snapshots.forEach(snapshot => { snapshot.normalized = snapshot.features.map(normalizedFeature); });
  const seaLabels = [{label: 'ATLANTIC', coords: [-10, 40], size: 13, angle: -80}, {label: 'MEDITERRANEAN SEA', coords: [13, 34], size: 15}, {label: 'BLACK SEA', coords: [34.5, 43], size: 12}];
  svg.select('.water-labels').selectAll('text').data(seaLabels).join('text').attr('transform', label => {
    const point = projection(label.coords);
    return `translate(${point[0]},${point[1]}) rotate(${label.angle || 0})`;
  }).attr('text-anchor', 'middle').attr('font-size', label => label.size).text(label => label.label);
  const geographicLabels = [{label:'BRITAIN', coords:[-2,56]}, {label:'GAUL',coords:[2,47]}, {label:'HISPANIA',coords:[-4,39]}, {label:'ITALY',coords:[13,43]}, {label:'NORTH AFRICA',coords:[8,30.5]}, {label:'ANATOLIA',coords:[33,39.7]}, {label:'SYRIA',coords:[39,34.3]}];
  svg.select('.place-labels').selectAll('text').data(geographicLabels).join('text').attr('x', label => projection(label.coords)[0]).attr('y', label => projection(label.coords)[1]).attr('text-anchor', 'middle').text(label => label.label);

  // Coincident city anchors receive a small screen-space offset. Geography stays in the data.
  const locationGroups = d3.group(evidence, record => record.coords.join(','));
  const offsets = new Map();
  for (const group of locationGroups.values()) group.forEach((record, index) => {
    const radius = group.length > 1 ? 13 : 0;
    const angle = -Math.PI / 2 + index * 2 * Math.PI / group.length;
    offsets.set(record.id, [Math.cos(angle) * radius, Math.sin(angle) * radius]);
  });
  const zoom = d3.zoom().scaleExtent([.85, 5]).extent([[0, 0], [1200, 760]]).translateExtent([[-350, -250], [1550, 1010]]).on('zoom', event => {
    state.transform = event.transform;
    content.attr('transform', event.transform);
    positionMarkers();
  });
  svg.call(zoom).on('dblclick.zoom', null);
  byId('zoomIn').addEventListener('click', () => svg.transition().duration(220).call(zoom.scaleBy, 1.35));
  byId('zoomOut').addEventListener('click', () => svg.transition().duration(220).call(zoom.scaleBy, 1 / 1.35));
  byId('resetMap').addEventListener('click', () => svg.transition().duration(250).call(zoom.transform, d3.zoomIdentity));

  function positionMarkers() {
    const bounds = byId('map').getBoundingClientRect();
    const screenScale = Math.min(bounds.width / 1200, bounds.height / 760) || 1;
    const scale = state.transform.k * screenScale;
    svg.selectAll('.evidence-marker').attr('transform', record => {
      const point = projection(record.coords);
      const offset = offsets.get(record.id);
      return `translate(${point[0] + offset[0] / scale},${point[1] + offset[1] / scale}) scale(${1 / scale})`;
    });
    svg.selectAll('.place-labels text').style('font-size', `${9 / screenScale}px`);
  }
  new ResizeObserver(positionMarkers).observe(byId('map'));

  function eligible(record) {
    if (!state.types.has(record.category)) return false;
    if (state.region !== 'all' && record.region !== state.region) return false;
    if (state.mode === 'past') return record.end <= state.year;
    if (state.mode === 'near') return record.start <= state.year + 75 && record.end >= state.year - 75;
    return true;
  }

  function selectRecord(record, changeYear = false) {
    stopPlayback();
    activeChapter = null;
    if (changeYear) state.year = midpoint(record);
    state.selectedId = record.id;
    state.types.add(record.category);
    if (state.region !== 'all' && state.region !== record.region) state.region = 'all';
    if (state.mode === 'past' && record.end > state.year) state.year = record.end;
    render();
    byId('announcer').textContent = `${record.title}. ${record.person}. ${record.dateLabel}. ${record.place}.`;
  }

  function renderMarkers() {
    const markers = svg.select('.marker-layer').selectAll('.evidence-marker').data(visible, record => record.id).join(
      enter => {
        const marker = enter.append('g').attr('class', 'evidence-marker').attr('tabindex', 0).attr('role', 'button');
        marker.append('circle').attr('r', 18).attr('fill', 'transparent').attr('pointer-events', 'all');
        marker.append('circle').attr('class', 'regional-ring').attr('r', 24);
        marker.append('circle').attr('class', 'selection-ring').attr('r', 15);
        marker.append('path').attr('class', 'marker-shadow');
        marker.append('path').attr('class', 'marker-core');
        marker.append('text').attr('x', 13).attr('y', -10);
        return marker;
      }
    );
    markers.attr('aria-label', record => `${record.person}, ${record.place}, ${record.dateLabel}. ${categories[record.category].label}.`).attr('aria-pressed', record => record.id === state.selectedId).on('click', (event, record) => {
      event.stopPropagation();
      selectRecord(record);
      if (innerWidth <= 800) byId('inspector').scrollIntoView({behavior: 'smooth', block: 'start'});
    }).on('keydown', (event, record) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectRecord(record); }
    }).on('mouseenter', (event, record) => {
      const rect = byId('map').getBoundingClientRect();
      const tooltip = byId('mapTooltip');
      tooltip.innerHTML = `${escapeText(record.title)}<small>${escapeText(record.person)} · ${escapeText(record.dateLabel)}<br>${escapeText(record.locationRole)}</small>`;
      tooltip.hidden = false;
      tooltip.style.left = Math.max(12, Math.min(rect.width - 265, event.clientX - rect.left + 14)) + 'px';
      tooltip.style.top = Math.max(12, Math.min(rect.height - 110, event.clientY - rect.top + 12)) + 'px';
    }).on('mouseleave', () => { byId('mapTooltip').hidden = true; });
    markers.select('.regional-ring').attr('stroke', record => categories[record.category].color).attr('display', record => record.locationPrecision === 'region' ? null : 'none');
    markers.select('.selection-ring').attr('display', record => record.id === state.selectedId ? null : 'none');
    markers.select('.marker-shadow').attr('d', record => symbols[record.category]);
    markers.select('.marker-core').attr('d', record => symbols[record.category]).attr('fill', record => categories[record.category].color);
    markers.select('text').attr('y', record => record.id === 'edessa' ? 17 : -10).text(record => record.id === state.selectedId || (innerWidth > 800 && visible.length <= 6) ? record.place.split(' · ')[0] : '');
    positionMarkers();
  }

  function renderBorders() {
    const snapshots = cartography.snapshots;
    const snapshot = snapshots.filter(item => item.year <= state.year).at(-1);
    const gap = state.year >= 476 && state.year < 500 ? '476–499 CE · political break; backdrop withheld' : state.year >= 1204 && state.year < 1279 ? '1204–1278 CE · no reconstruction in this edition' : state.year === 1453 ? '1453 endpoint · the earlier backdrop is withheld' : null;
    const layer = svg.select('.border-layer');
    layer.selectAll('*').remove();
    if (!state.borders) {
      byId('borderDate').textContent = 'Hidden · evidence remains visible';
      return;
    }
    if (gap || !snapshot) {
      byId('borderDate').textContent = gap || 'No border reconstruction for this date';
      return;
    }
    layer.selectAll('.border-fill').data(snapshot.normalized).join('path').attr('class', feature => `border-fill ${feature.properties.part}`).attr('d', path);
    layer.selectAll('.border-outline').data(snapshot.normalized).join('path').attr('class', 'border-outline').attr('d', path);
    const lag = state.year - snapshot.year;
    byId('borderDate').textContent = `Approximate snapshot · ${snapshot.year} CE${lag ? ` · ${lag} years before selected date` : ''}`;
  }

  function renderInspector() {
    const record = visible.find(item => item.id === state.selectedId);
    if (!record) {
      byId('inspector').innerHTML = '<span class="eyebrow">THE EVIDENCE</span><h2>A gap in this selection.</h2><p>No record matches the current filters. Try a different year or choose All dates to browse the full corpus.</p><button class="plain-btn" id="showAllFromPanel">Show all evidence</button>';
      byId('showAllFromPanel').addEventListener('click', () => { state.mode = 'all'; state.region = 'all'; state.types = new Set(Object.keys(categories)); render(); });
      return;
    }
    const index = visible.indexOf(record);
    const category = categories[record.category];
    byId('inspector').style.setProperty('--record-color', category.color);
    byId('inspector').innerHTML = `<div class="evidence-topline"><span class="eyebrow">A TESTIMONY</span><div class="record-navigation"><button id="previousRecord" aria-label="Previous visible evidence">‹</button><span>${index + 1} / ${visible.length}</span><button id="nextRecord" aria-label="Next visible evidence">›</button></div></div><div class="evidence-type">${miniature(record.category)}${escapeText(category.label)}</div><h2>${escapeText(record.title)}</h2><div class="evidence-person">${escapeText(record.person)}</div><div class="evidence-meta"><span>${escapeText(record.dateLabel)}</span><span>${escapeText(record.language)}</span></div><blockquote class="passage ${exactExcerpts.has(record.id) ? '' : 'summary'}"><span class="passage-label">${exactExcerpts.has(record.id) ? 'TRANSLATED EXCERPT' : 'PASSAGE IN SUMMARY'}</span>${escapeText(record.passage)}</blockquote>${record.original ? `<div class="original">${escapeText(record.original)}</div>` : ''}<h3>Reading the claim</h3><p>${escapeText(record.reading)}</p><div class="location-box"><span aria-hidden="true">⌖</span><div><strong>${escapeText(record.place)}</strong><small>${escapeText(record.locationRole)}<br>${record.locationPrecision === 'region' ? 'Regional anchor · approximate position' : 'City-scale anchor'} · ${record.coords[1].toFixed(2)}° N, ${Math.abs(record.coords[0]).toFixed(2)}° ${record.coords[0] < 0 ? 'W' : 'E'}</small></div></div><h3>Source and scholarship</h3><ul class="source-links">${record.sourceIds.map(sourceHtml).join('')}</ul><div class="limits"><h3>Keep in view</h3><p>${escapeText(record.limits)}</p></div>`;
    byId('previousRecord').addEventListener('click', () => selectRecord(visible[(index - 1 + visible.length) % visible.length]));
    byId('nextRecord').addEventListener('click', () => selectRecord(visible[(index + 1) % visible.length]));
    byId('inspector').scrollTop = 0;
  }

  function render() {
    visible = evidence.filter(eligible).sort((a, b) => midpoint(a) - midpoint(b));
    if (!visible.some(record => record.id === state.selectedId) && visible.length) state.selectedId = visible.slice().sort((a, b) => Math.abs(midpoint(a) - state.year) - Math.abs(midpoint(b) - state.year))[0].id;
    byId('mapYear').textContent = state.year;
    byId('yearRange').value = state.year;
    byId('yearInput').value = state.year;
    byId('yearRange').style.setProperty('--progress', `${(state.year - 100) / 1353 * 100}%`);
    byId('timeMode').value = state.mode;
    byId('region').value = state.region;
    byId('showBorders').checked = state.borders;
    byId('periodLabel').textContent = state.mode === 'near' ? `Source intervals overlapping ${Math.max(100, state.year - 75)}–${state.year + 75} CE` : state.mode === 'past' ? `Sources dated by ${state.year} CE` : 'All source dates · political backdrop follows the year';
    byId('evidenceCount').textContent = `${visible.length} of ${evidence.length} records visible`;
    byId('browseCount').textContent = evidence.length;
    byId('emptyMap').hidden = visible.length > 0;
    document.querySelectorAll('[data-type]').forEach(button => button.setAttribute('aria-pressed', String(state.types.has(button.dataset.type))));
    document.querySelectorAll('[data-chapter]').forEach(button => button.classList.toggle('active', button.dataset.chapter === activeChapter));
    const chapter = corpus.chapters.find(item => item.id === activeChapter);
    const nearbyEvent = corpus.events.find(event => Math.abs(event.year - state.year) <= 2);
    byId('chapterCaption').textContent = chapter ? chapter.text : nearbyEvent ? nearbyEvent.title + '. ' + nearbyEvent.text : 'Choose a marker to read the words, context, and limits of a claim.';
    renderBorders();
    renderMarkers();
    renderInspector();
    const share = new URLSearchParams({year: String(state.year), record: state.selectedId, mode: state.mode});
    history.replaceState(null, '', '#' + share.toString());
  }

  function setYear(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    state.year = Math.max(100, Math.min(1453, Math.round(numeric)));
    activeChapter = null;
    render();
  }
  function stopPlayback() {
    clearInterval(state.timer);
    state.timer = null;
    state.playing = false;
    byId('play').innerHTML = '<span aria-hidden="true">▶</span>';
    byId('play').setAttribute('aria-label', 'Play timeline');
  }
  byId('yearRange').addEventListener('input', event => { stopPlayback(); setYear(event.target.value); });
  byId('yearInput').addEventListener('input', event => {
    const value = event.target.value;
    if (/^\d{3,4}$/.test(value) && Number(value) >= 100 && Number(value) <= 1453) {
      stopPlayback();
      setYear(value);
    }
  });
  byId('yearInput').addEventListener('change', event => { stopPlayback(); setYear(event.target.value); });
  byId('timeMode').addEventListener('change', event => { state.mode = event.target.value; render(); });
  byId('showBorders').addEventListener('change', event => { state.borders = event.target.checked; renderBorders(); });
  const dateStops = [...new Set([100, 1453, ...evidence.map(midpoint), ...corpus.events.map(event => event.year)])].sort((a, b) => a - b);
  byId('prevYear').addEventListener('click', () => { stopPlayback(); setYear(dateStops.filter(year => year < state.year).at(-1) || 100); });
  byId('nextYear').addEventListener('click', () => { stopPlayback(); setYear(dateStops.find(year => year > state.year) || 1453); });
  byId('play').addEventListener('click', () => {
    if (state.playing) { stopPlayback(); return; }
    if (state.year >= 1453) state.year = 100;
    state.playing = true;
    byId('play').textContent = 'Ⅱ';
    byId('play').setAttribute('aria-label', 'Pause timeline');
    state.timer = setInterval(() => {
      setYear(Math.min(1453, state.year + 10));
      if (state.year === 1453) stopPlayback();
    }, 500);
  });
  byId('clearFilters').addEventListener('click', () => { state.types = new Set(Object.keys(categories)); state.region = 'all'; render(); });
  byId('timelineDots').innerHTML = evidence.map(record => `<span class="time-dot" style="left:${(midpoint(record) - 100) / 1353 * 100}%;background:${categories[record.category].color}" title="${escapeText(record.person)}"></span>`).join('');

  function showAtlas() {
    byId('atlas').hidden = false;
    byId('readingRoom').hidden = true;
    byId('atlasNav').classList.add('active');
    byId('readingNav').classList.remove('active');
  }
  byId('atlasNav').addEventListener('click', showAtlas);
  byId('returnAtlas').addEventListener('click', showAtlas);
  document.querySelector('.brand').addEventListener('click', event => { event.preventDefault(); showAtlas(); });
  byId('readingNav').addEventListener('click', () => {
    stopPlayback();
    byId('atlas').hidden = true;
    byId('readingRoom').hidden = false;
    byId('atlasNav').classList.remove('active');
    byId('readingNav').classList.add('active');
    renderSources();
  });
  function showMethod() { stopPlayback(); byId('methodDialog').showModal(); }
  ['methodNav', 'footerMethod', 'mapNotes'].forEach(id => byId(id).addEventListener('click', showMethod));
  document.querySelectorAll('.close-dialog').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } }));
  function renderRecordList() {
    const query = byId('recordSearch').value.toLowerCase().trim();
    const found = evidence.filter(record => [record.title, record.person, record.place, record.region, record.language, record.passage].join(' ').toLowerCase().includes(query)).sort((a, b) => midpoint(a) - midpoint(b));
    byId('recordList').innerHTML = found.length ? found.map(record => `<button class="record-row" data-record="${record.id}"><span class="row-date">${escapeText(record.dateLabel)}</span><span><strong>${escapeText(record.title)}</strong><small>${escapeText(record.person)} · ${escapeText(record.place)}<br>${escapeText(categories[record.category].label)} · ${escapeText(record.language)}</small></span><span class="row-arrow" aria-hidden="true">↗</span></button>`).join('') : '<p class="empty-list">No matching records. Try another name, place, or language.</p>';
  }
  byId('openList').addEventListener('click', () => { stopPlayback(); renderRecordList(); byId('listDialog').showModal(); });
  byId('recordSearch').addEventListener('input', renderRecordList);
  byId('recordList').addEventListener('click', event => {
    const button = event.target.closest('[data-record]');
    if (!button) return;
    const record = evidence.find(item => item.id === button.dataset.record);
    byId('listDialog').close();
    if (state.mode !== 'all') state.mode = 'near';
    selectRecord(record, true);
    if (innerWidth <= 800) byId('inspector').scrollIntoView({behavior: 'smooth', block: 'start'});
  });
  function renderSources() {
    const query = byId('sourceSearch').value.toLowerCase().trim();
    const found = corpus.sources.filter(source => [source.title, source.author, source.year, source.kind].join(' ').toLowerCase().includes(query));
    byId('sourceList').innerHTML = found.length ? found.map(source => {
      const uses = evidence.filter(record => record.sourceIds.includes(source.id)).length;
      const url = new URL(source.url);
      return `<article class="source-item"><span class="eyebrow">${escapeText(source.kind)} · ${escapeText(source.year)}</span><h2>${escapeText(source.title)}</h2><p>${escapeText(source.author)}${uses ? `<span class="source-badge">${uses} map ${uses === 1 ? 'record' : 'records'}</span>` : ''}</p><a href="${escapeText(source.url)}" target="_blank" rel="noopener">Read at ${escapeText(url.hostname)} ↗</a></article>`;
    }).join('') : '<p class="empty-list">No matching sources. Try another author or title.</p>';
  }
  byId('sourceSearch').addEventListener('input', renderSources);
  byId('exportCorpus').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(corpus, null, 2)], {type: 'application/json'});
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = 'rome-belonging-evidence.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
  byId('loadStatus').hidden = true;
  byId('atlas').hidden = false;
  render();
})();
