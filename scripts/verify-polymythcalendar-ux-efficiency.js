#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const vm = require('vm');
const uiContract = require('./lib/polymythcal-current-ui-contract.cjs');
uiContract.exactControls();
const discoveryCore = require('../js/polymythcal-discovery-core');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const read = relative => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const exists = relative => fs.existsSync(path.join(ROOT, relative));
const need = (source, token, label) => { if (!source.includes(token)) failures.push(`missing ${label}`); };
const forbid = (source, expression, label) => { if (expression.test(source)) failures.push(label); };

const app = read('js/polymythcal-discovery.js');
const css = read('css/polymythcal-discovery.css');
const browseTransfer = 'polymythseminars/browse-compact-v2.json';
const browseText = read(browseTransfer);
const watchText = read('polymythseminars/watchlist.json');
const watchTransfer='polymythseminars/watchlist-compact-v3.json';
const watchCompactText=read(watchTransfer);
const browse = JSON.parse(read('polymythseminars/browse.json'));
const watchlist = JSON.parse(watchText);
const surfaces = [
  ['polymythseminars/index.html', 'en-CA', 'main'],
  ['polymythseminars/fr/index.html', 'fr-CA', 'main'],
  ['polymythseminars/research/index.html', 'en-CA', 'research'],
  ['polymythseminars/fr/research/index.html', 'fr-CA', 'research'],
  ['polymythseminars/monitoring/index.html', 'en-CA', 'monitoring'],
  ['polymythseminars/fr/monitoring/index.html', 'fr-CA', 'monitoring'],
];

for (const [relative, lang, surface] of surfaces) {
  const html = read(relative);
  if (!new RegExp(`<html\\b[^>]*lang=["']${lang}["']`, 'i').test(html)) failures.push(`${relative} does not declare ${lang}`);
  for (const [token, label] of [
    [`data-pmd-surface="${surface}"`, `${surface} identity`],
    ['id="pmdSearch"', 'one primary search'],
    ['maxlength="240"', 'bounded search URL input'],
    ['class="skip-link" href="#pmdResultsTitle"', 'focusable results skip target'],
    ['id="pmdResults"', 'results region'],
    ['id="pmdPagination"', 'URL pagination'],
    ['/js/polymythcal-discovery.min.js', 'shared discovery app'],
    ['/css/polymythcal-discovery.min.css', 'shared discovery CSS'],
    ['/js/mandala.js', 'mandala geometry'],
    ['/js/indra.js', 'Indra geometry'],
    ['/css/alive.css', 'alive surface'],
  ]) need(html, token, `${relative} ${label}`);
  if (!uiContract.closedDetail(html,'pmd-focused') || !uiContract.closedDetail(html,'pmd-more')) failures.push(`${relative}: calendar shortcuts and secondary tools must stay collapsed`);
  if (!uiContract.one(html,'p',{id:'pmdSearchHelp'}) || !uiContract.closedDetail(html,'pmd-search-tips')) failures.push(`${relative}: exact search guidance must be reachable in its disclosure`);
  if ((html.match(/id="pmdSearch"/g) || []).length !== 1) failures.push(`${relative} must expose exactly one search input`);
  if (Buffer.byteLength(html, 'utf8') >= 100000) failures.push(`${relative} exceeds the 100 KB shell budget`);
  forbid(html, /id="(?:pmQuickStarts|pmJumpResults|eventsContainer|events-fallback|watchlistPanel)"|data-preset=/, `${relative} restores a redundant legacy discovery layer`);
  forbid(html, /pm-lang-pending|visibility\s*:\s*hidden/, `${relative} hides content behind a language startup gate`);
  if (surface === 'research') {
    need(html, 'id="pmdFacetSearch"', `${relative} filter finder`);
    need(html, 'id="pmdResearchFilters"', `${relative} staged filter families`);
    if (!/<div id="pmdResearchFilters"[^>]*><\/div>/.test(html)) failures.push(`${relative} embeds the specialist taxonomy instead of staging it`);
    const mobileButton = html.match(/<button id="pmdMobileFilters"[^>]*>/)?.[0] || '';
    const controlledIds = (mobileButton.match(/aria-controls="([^"]+)"/)?.[1] || '').split(/\s+/);
    if (!controlledIds.includes('pmdResearchFilters')) failures.push(`${relative} Research mobile filter jump does not target the taxonomy`);
    if (mobileButton.includes('aria-expanded=')) failures.push(`${relative} Research mobile filter jump falsely exposes toggle state`);
  } else {
    need(html, 'id="pmdFilterDrawer"', `${relative} collapsed filter drawer`);
    if (/<details[^>]*id="pmdFilterDrawer"[^>]*\sopen(?:\s|=|>)/i.test(html)) failures.push(`${relative} filter drawer starts open`);
    const mobileButton = html.match(/<button id="pmdMobileFilters"[^>]*>/)?.[0] || '';
    if (!mobileButton.includes('aria-controls="pmdFilterDrawer"') || !mobileButton.includes('aria-expanded="false"')) failures.push(`${relative} mobile drawer control lacks its initial relationship/state`);
  }
  if (surface === 'monitoring') {
    need(html, 'data-pmd-source="/polymythseminars/watchlist.json"', `${relative} monitoring fallback`);
    need(html, 'data-pmd-watch-transport="/polymythseminars/watchlist-compact-v3.json"', `${relative} compact monitoring projection`);
    if (html.includes('id="pmdCalendar"')) failures.push(`${relative} renders monitoring markers as calendar dates`);
    need(html, '<option value="relevance">', `${relative} visible search-relevance sort`);
  } else {
    need(html, 'data-pmd-source="/polymythseminars/browse.json"', `${relative} chronology projection`);
    need(html, 'id="pmdCalendar"', `${relative} calendar view`);
  }
  if (lang === 'fr-CA') {
    for (const field of ['titre:', 'personne:', 'organisme:', 'lieu:', 'sujet:', 'forme:']) need(html, field, `${relative} French ${field} search alias help`);
    need(html, 'au moins cinq caractères', `${relative} honest prefix threshold help`);
  } else {
    need(html, 'at least five characters', `${relative} honest prefix threshold help`);
  }
}

const main = read('polymythseminars/index.html');
if (!uiContract.mainHierarchy(main)) failures.push('main hierarchy must put shortcuts inside closed More before visible search, filters and results');
if (!/<div id="pmdCommonFilters"[^>]*><\/div>/.test(main)) failures.push('main shell embeds a filter wall instead of a data-driven common mount');
const focusedLinks = [...main.matchAll(/href="\/(writingclub|writingkids|writingjuniors|writingteens|writinggrads|university|philosophy|humanities|cfps|lectures|fellowships)\/"/g)].map(match => match[1]);
if (new Set(focusedLinks).size !== 11) failures.push(`focused calendar inventory changed: ${new Set(focusedLinks).size}/11`);

for (const [token, label] of [
  ['const PAGE_SIZE = 24', '24-group pagination'],
  ["const COMMON_AXES = Object.freeze(['topics', 'audiences', 'formats'])", 'three bounded filter families alongside independent quick purpose/date/place controls'],
  ['const RESEARCH_ORDER', 'separate specialist taxonomy registry'],
  ['function renderResearchFamilies()', 'staged specialist families'],
  ['function filterResearchFamilies()', 'filter finder'],
  ['function renderableOptions(key)', 'live Research family availability'],
  ['optionIsSelected(key, option.value) || optionCount(key, option.value) > 0', 'selected-zero escape and unselected-zero suppression'],
  ['function renderSelected()', 'visible selected-filter summary'],
  ['function renderQuickControls()', 'independent quick purpose/date/place controls'],
  ['function openPreview(id, opener)', 'accessible preview details'],
  ["dialog.setAttribute('aria-labelledby', 'pmdPreviewTitle')", 'named preview dialog'],
  ["dialog.addEventListener('close', () => previewOpener?.isConnected && previewOpener.focus())", 'preview returns focus'],
  ["const visible = items", 'complete removable selected-filter summary'],
  ["if (count === 0 && !checked) return ''", 'zero-option suppression with selected-zero escape'],
  ['function routeMatches(event)', 'focused-route restriction'],
  ["if (routeScope && !focusedRoute) items.push({ key: 'route'", 'visible connected-view route scope'],
  ["if (key === 'route' && !focusedRoute) routeScope = ''", 'removable connected-view route scope'],
  ['const defaultContent = document.body.dataset.pmDefaultContent', 'focused-route default kind'],
  ['state.kindExplicitAll', 'focused-route explicit all override'],
  ['routeScope', 'focused-route Research handoff'],
  ['function buildResultGroups(list)', 'series grouping'],
  ['function groupSortEvent(group', 'matching-event series sort key'],
  ['return CORE.groupSeries(list, effectiveSort(), UI_LOCALE, events).sort((left, right) => compareGroups(left, right))', 'group-aware result ordering'],
  ['const representative = groupSortEvent(group, effectiveSort())', 'group-aware chronology heading'],
  ["return state.q && !state.sortExplicit ? 'relevance' : state.sort", 'explicit sort authority'],
  ['function renderPagination(totalPages)', 'real URL pagination'],
  ['function updateStateLinks()', 'connected view state'],
  ['class="pmd-match-reason"', 'query match explanations'],
  ['function queryIsInvalid(query', 'punctuation-only query rejection'],
  ['event._queryMatched = match.matched', 'cached query truth for facet counts'],
  ['activeQueryMatchCount ? [] : correctionSuggestions(state.q)', 'query-only spelling suggestion authority'],
  ['function validCalendarDay(value)', 'strict shared chronology validator'],
  ['const end = addDays(today, days - 1)', 'inclusive 7/30-day boundary'],
  ["view: element.dataset.view || ''", 'view-toggle focus token'],
  ['if (!target && token.view)', 'view-toggle focus restoration'],
  ["window.addEventListener('pageshow'", 'back-forward cache recovery'],
  ['pageIsHiding = false', 'back-forward abort-lock reset'],
  ['celestialTitle:', 'celestial intent explanation'],
  ['astronomyTitle:', 'astronomy/astrology topic choice'],
  ['data-intent-values=', 'multi-value astronomy/astrology topic action'],
  ['observanceTitle:', 'separate observance choice'],
  ['matchingOccurrences:', 'filtered series occurrence truth'],
  ['const count = group.occurrences.length < total ? COPY.matchingOccurrences', 'filtered series occurrence label selection'],
  ['const CONFIRMATION_LABELS', 'bilingual confirmation trust labels'],
  ['const DESTINATION_LABELS', 'bilingual destination trust labels'],
  ['function eventOccursOnDay(event, day)', 'individual calendar sessions'],
  ['const ranges = calendarMonthEvents(month).filter(event => isDateRange(event) && !POLICY.isOpportunity(event))', 'separate calendar date-range inventory'],
  ['<details class="pmd-ongoing"><summary>', 'reachable date-range disclosure'],
  ['${rangeList(ranges)}</details>', 'date-range listing links inside the disclosure'],
  ['function calendarVisibleEvents()', 'calendar-visible count authority'],
  ["const targetDate = surface === 'monitoring' && targetSurface !== 'monitoring' ? 'upcoming'", 'monitoring-to-calendar date reset'],
  ['timeZone: CALENDAR_TIME_ZONE', 'fixed-zone date rendering'],
  ['date.getUTCFullYear()', 'client-zone-independent calendar arithmetic'],
  ["event.date_precision === 'month'", 'month-only precision display'],
  ["event.time_precision === 'approximate'", 'approximate time disclosure'],
  ["const event = (!group.occurrences.length && group.parent) || groupSortEvent(group)", 'series date/place/trust authority'],
  ['escapeHtml(trustLine(event))', 'series trust disclosure in accessible preview'],
  ['if (loadFailed) return', 'stale-data render lock'],
  ['events = [];', 'stale-data clearing'],
]) need(app, token, label);
need(read('js/polymythcal-discovery-core.js'), '[...term.value].length >= 5', 'five-code-point prefix threshold');
forbid(app, /displayPlace\(event\)\}\$\{surface === 'monitoring'/, 'ordinary cards still duplicate their date beside the place');

for (const [pattern, label] of [
  [/\.pmd-search-panel\s*\{/, 'prominent search panel'],
  [/#pmdSearch\s*\{[^}]*min-height:\s*54px/s, 'large primary search target'],
  [/\.pmd-option\s*\{[^}]*min-height:\s*44px/s, '44px facet targets'],
  [/\.pmd-card-actions :is\(a, button\)\s*\{[^}]*min-height:\s*44px/s, '44px result actions'],
  [/@media \(max-width:\s*47\.5rem\)[\s\S]*?\.pmd-filter-grid\s*\{\s*grid-template-columns:\s*1fr;/s, 'single-column mobile filters'],
  [/@media \(max-width:\s*47\.5rem\)[\s\S]*?\.pmd-calendar-table-wrap\s*\{\s*display:\s*none;[\s\S]*?\.pmd-calendar-agenda\s*\{\s*display:\s*block;/s, 'mobile/high-zoom agenda'],
  [/@media \(forced-colors:\s*active\)/, 'forced-colours support'],
  [/@media \(prefers-reduced-motion:\s*reduce\)/, 'reduced-motion support'],
]) if (!pattern.test(css)) failures.push(`discovery CSS missing ${label}`);

const budgets = [
  ['js/polymythcal-discovery.min.js', Buffer.byteLength(read('js/polymythcal-discovery.min.js')), 100000],
  ['css/polymythcal-discovery.min.css', Buffer.byteLength(read('css/polymythcal-discovery.min.css')), 26000],
  [browseTransfer, Buffer.byteLength(browseText), 3200000],
  [watchTransfer, Buffer.byteLength(watchCompactText), 240000],
];
for (const [relative, size, ceiling] of budgets) if (size > ceiling && !require('./lib/technical-repair-size-receipt').exactAsset(JSON.parse(read('RELEASE_MANIFEST.json')),relative,size)) failures.push(`${relative} exceeds its efficiency ceiling: ${size}/${ceiling} bytes`);
if (Buffer.byteLength(watchCompactText)>240000) failures.push('compact monitoring exceeds 240 KB transport budget');
if(JSON.stringify(require('../js/polymythcal-discovery-core').decodeWatchlistTransport(JSON.parse(watchCompactText)))!==JSON.stringify(watchlist))failures.push('compact monitoring differs from legacy');
if (Buffer.byteLength(read('css/polymythcal-discovery.min.css'))>26000) failures.push('compact calendar stylesheet exceeds 26 KB');
if (Buffer.byteLength(read('js/polymythcal-discovery.min.js'))>100000) failures.push('compact calendar controller exceeds 100 KB');
const browseGzip = zlib.gzipSync(Buffer.from(browseText), {level: 9}).length;
if (browseGzip > 350000) failures.push(`browse payload gzip exceeds 350 KB: ${browseGzip}`);
if (!Array.isArray(browse.events) || browse.events.length !== browse.count) failures.push('browse chronology count is inconsistent');
if (!Array.isArray(watchlist.items) || watchlist.items.length !== watchlist.count) failures.push('monitoring count is inconsistent');

function runtimeFor(lang = 'en-CA', dataset = {}) {
  const marker = '\n  bindEvents();';
  const markerIndex = app.lastIndexOf(marker);
  if (markerIndex < 0) {
    failures.push('discovery runtime test seam is missing');
    return null;
  }
  const source = `${app.slice(0, markerIndex)}
  globalThis.__pmdTest = Object.freeze({
    queryTerms,
    queryIsInvalid,
    termMatch: CORE.termMatch,
    searchMatch,
    validCalendarDay,
    validSort,
    effectiveSort,
    matchingOccurrences: COPY.matchingOccurrences,
    trustLine,
    setAxis(key, options) {
      axes.set(key, { key, label: key, options });
    },
    readUrl(search) {
      window.location.search = search;
      readStateFromUrl();
      return {
        routeScope,
        sort: state.sort,
        sortExplicit: state.sortExplicit,
        effectiveSort: effectiveSort(),
        kindExplicitAll: state.kindExplicitAll,
        facets: Object.fromEntries(Object.entries(state.facets).map(([key, values]) => [key, [...values]])),
      };
    },
    dateMatches(mode, today, start, end = '') {
      state.date = mode;
      activeToday = dayValue(today);
      activeNow = new Date(today + 'T12:00:00-05:00');
      return eventMatchesDate({ date:start, end_date:end || start, date_status:'confirmed', _startDay: dayValue(start), _endDay: dayValue(end || start) });
    },
    calendarOccursOnDay(start, end, day) {
      state.date = 'all';
      return eventOccursOnDay({ _startDay: dayValue(start), _endDay: dayValue(end || start), series: null }, dayValue(day));
    },
    rangePresentation(start, end) {
      state.date = 'all';
      const event = normalizeEvent({ id: 'range-fixture', title: 'Exhibition date range', date: start, end_date: end, date_precision: 'range', time_precision: 'unknown', facets: { kind: ['attend'] } });
      filteredEvents = [event];
      const month = dayValue(start.slice(0, 7) + '-01');
      return {
        isRange: isDateRange(event),
        inStartMonth: calendarMonthEvents(month).length,
        afterEndMonth: calendarMonthEvents(addMonths(dayValue(end.slice(0, 7) + '-01'), 1)).length,
        markup: rangeList([event]),
        actions: eventActions(event),
        displayedDate: displayDate(event),
      };
    },
    dayKey(value) {
      return isoDay(dayValue(value));
    },
    displayValue(date, datePrecision = 'exact', timePrecision = 'exact', end = '') {
      const event = { date, date_precision: datePrecision, time_precision: timePrecision, _start: parseDate(date), _startDay: dayValue(date), _endDay: dayValue(end || date) };
      return { date: displayDate(event), time: displayTime(event) };
    },
    groupKey(sort, parentSpec, occurrenceSpecs) {
      const make = (spec, role) => ({ id: spec.id, title: spec.id, date: spec.date, last_checked_at: spec.checked || '', _matchScore: spec.score || 0, _start: parseDate(spec.date), _startDay: dayValue(spec.date), _endDay: dayValue(spec.date), series: { role, title: 'Series' } });
      const parent = make(parentSpec, 'parent');
      const occurrences = occurrenceSpecs.map(spec => make(spec, 'occurrence'));
      return groupSortEvent({ type: 'series', parent, occurrences, events: [parent, ...occurrences] }, sort)?.id || '';
    },
    sampleSeriesMarkup() {
      const make = (id, role, date) => ({ id, title: 'Series ' + role, description: 'Series description', facets: { kind: ['attend'] }, series: { id: 'series', role, title: 'Trusted Series', occurrence_count: 4 }, date, date_precision: 'exact', time_precision: 'approximate', _start: parseDate(date), _startDay: dayValue(date), _endDay: dayValue(date), venue: 'Civic Hall', city: 'Toronto', country: 'Canada', confirmation_status: 'confirmed', destination_status: 'official-series-page', last_checked_at: '2026-08-24T10:00:00-04:00', destination_url: 'https://example.test/series', source_url: 'https://example.test/source' });
      const parent = make('parent', 'parent', '2026-08-30T09:00:00-04:00');
      const occurrence = make('occurrence', 'occurrence', '2026-08-25T13:30:00-04:00');
      const group = { type: 'series', parent, occurrences: [occurrence], events: [parent, occurrence] };
      state.q=''; state.date='all'; state.sort='soonest'; events=[parent,occurrence];resultGroups=[group];
      const card=seriesCard(group);
      const representative=groupSortEvent(group);
      openPreview(representative.id,{isConnected:true,focus(){}});
      return {card,preview:document.querySelector('#pmdPreview').innerHTML,id:representative.id};
    },
    connectedQuery(targetSurface) {
      return stateParams({}, targetSurface).toString();
    },
    calendarCount(items) {
      filteredEvents = items.map((item, index) => ({ id: String(index), series: item.parent ? { role: 'parent' } : null, _startDay: item.dated ? dayValue('2026-08-24') : null }));
      return calendarVisibleEvents().length;
    },
    queryOnlyState() {
      routeScope = '';
      state.q = 'moon';
      state.date = 'all';
      state.facets = Object.create(null);
      state.facets.topics = new Set(['history']);
      events = [{ id: 'moon', title: 'Moon', facets: { topics: ['astronomy'] }, search: { title: ['moon'] }, _searchDisplay: { title: ['Moon'] }, _start: parseDate('2026-08-24'), _startDay: dayValue('2026-08-24'), _endDay: dayValue('2026-08-24') }];
      applyFiltersAndSort();
      return { queryMatches: activeQueryMatchCount, filtered: filteredEvents.length };
    },
    celestialTopics(options) {
      axes.set('topics', { key: 'topics', label: 'Topics', options });
      return taxonomyValuesMatching('topics', /astronom|astrolog/);
    },
    researchOptions(options, eventValues, chosen = []) {
      routeScope = '';
      state.q = '';
      state.date = 'all';
      state.facets = Object.create(null);
      state.facets.topics = new Set(chosen);
      axes.set('topics', { key: 'topics', label: 'Topics', options });
      events = eventValues.map((values, index) => ({ id: String(index), facets: { topics: values }, _queryMatched: true, _startDay: dayValue('2026-08-24'), _endDay: dayValue('2026-08-24') }));
      return renderableOptions('topics').map(option => option.value);
    },
  });
})();`;
  const windowObject = {
    __polymythcalDiscoveryMounted: false,
    PolymythcalDiscoveryCore: discoveryCore,
    PolymythcalPolicy: require('../js/polymythcal-policy'),
    location: { origin: 'https://example.test', pathname: '/polymythseminars/', search: '', hash: '' },
    history: { pushState() {}, replaceState() {} },
  };
  let preview;
  const documentObject = {
    documentElement: { lang },
    body: { dataset: { ...dataset },append(el){preview=el;} },
    activeElement: null,
    querySelector(selector) { return selector==='#pmdPreview' ? (preview || null) : null; },
    createElement(tag){
      if(tag!=='dialog') throw Error('Unexpected fixture DOM element '+tag);
      return {dataset:{},innerHTML:'',open:false,setAttribute(){},addEventListener(){},showModal(){this.open=true;},querySelector(){return {focus(){}}}};
    },
    dispatchEvent(){},

    querySelectorAll() { return []; },
    getElementById() { return null; },
  };
  const context = {
    window: windowObject,
    document: documentObject,
    URL,
    URLSearchParams,
    Intl,
    Date,
    console,
    HTMLElement: class HTMLElement {},
    CustomEvent: class CustomEvent {},
    CSS: { escape: value => String(value) },
  };
  try {
    vm.runInNewContext(source, context, { filename: 'polymythcal-discovery.runtime-test.js', timeout: 2000 });
    return context.__pmdTest;
  } catch (error) {
    failures.push(`discovery runtime regression harness failed: ${error.message}`);
    return null;
  }
}

const check = (condition, label) => { if (!condition) failures.push(`runtime regression: ${label}`); };
const englishRuntime = runtimeFor();
const frenchRuntime = runtimeFor('fr-CA');
if (englishRuntime && frenchRuntime) {
  check(englishRuntime.termMatch('AI symposium', { value: 'ai', phrase: false })?.kind === 'exact wording', 'short exact token must still match');
  check(!englishRuntime.termMatch('Astronomy', { value: 'a', phrase: false }), 'one-character token must not prefix-match');
  check(!englishRuntime.termMatch('Astronomy', { value: 'as', phrase: false }), 'two-character token must not prefix-match');
  check(!englishRuntime.termMatch('冬至祭', { value: '冬至', phrase: false }), 'two-code-point token must not prefix-match');
  check(!englishRuntime.termMatch('冬至祭典', { value: '冬至祭', phrase: false }), 'three-code-point Unicode token must not prefix-match');
  check(englishRuntime.termMatch('冬至祭典会場', { value: '冬至祭典会', phrase: false })?.kind === 'word prefix', 'five-code-point Unicode prefix must match');
  check(!englishRuntime.termMatch('Astronomy', { value: 'ast', phrase: false }), 'three-character Latin token must not prefix-match');
  check(englishRuntime.termMatch('Astronomy', { value: 'astro', phrase: false })?.kind === 'word prefix', 'five-character Latin prefix must match');
  check(englishRuntime.queryIsInvalid('!!!', englishRuntime.queryTerms('!!!')), 'punctuation-only query must be invalid instead of matching everything');

  const frenchFields = frenchRuntime.queryTerms('titre:"Pleine lune" personne:Saul organisme:NASA lieu:Toronto sujet:astronomie forme:"en ligne"').map(term => term.field);
  check(JSON.stringify(frenchFields) === JSON.stringify(['title', 'people', 'organizer', 'place', 'topics', 'format']), 'French field aliases must map to searchable fields');
  const searchable = {
    search: { title: ['astronomy night'], people: ['alice chen'], organizer: ['science centre'], place: ['toronto'], topics: ['astronomy'], format: ['online'] },
    _searchDisplay: { title: ['Astronomy Night'], people: ['Alice Chen'], organizer: ['Science Centre'], place: ['Toronto'], topics: ['Astronomy'], format: ['Online'] },
  };
  const exactMatch = englishRuntime.searchMatch(searchable, englishRuntime.queryTerms('title:astronomy person:alice'));
  const prefixMatch = englishRuntime.searchMatch(searchable, englishRuntime.queryTerms('title:astro'));
  check(exactMatch.matched && exactMatch.reason?.field === 'title', 'all fielded terms must match with an accurate reason');
  check(!englishRuntime.searchMatch(searchable, englishRuntime.queryTerms('title:astronomy person:bob')).matched, 'fielded terms must use AND semantics');
  check(exactMatch.score > prefixMatch.score, 'exact title matches must outrank prefixes');
  check(!englishRuntime.searchMatch(searchable, englishRuntime.queryTerms('astronimy')).matched, 'spelling suggestions must not silently add fuzzy results');

  check(englishRuntime.validCalendarDay('2026-08-24'), 'exact real calendar date must validate');
  check(englishRuntime.validCalendarDay('2026-08-24T14:30:00-04:00'), 'parseable timestamp with a real prefix day must validate');
  check(!englishRuntime.validCalendarDay('2026-08-24junk'), 'malformed date suffix must fail');
  check(!englishRuntime.validCalendarDay('2026-02-30'), 'impossible calendar day must fail');
  check(!englishRuntime.validCalendarDay('2026-08-24Tnot-a-time'), 'malformed timestamp must fail');
  check(englishRuntime.dateMatches('7d', '2026-08-24', '2026-08-30'), 'inclusive seven-day window must include day seven');
  check(!englishRuntime.dateMatches('7d', '2026-08-24', '2026-08-31'), 'inclusive seven-day window must exclude day eight');
  check(englishRuntime.dateMatches('30d', '2026-08-24', '2026-09-22'), 'inclusive thirty-day window must include day thirty');
  check(!englishRuntime.dateMatches('30d', '2026-08-24', '2026-09-23'), 'inclusive thirty-day window must exclude day thirty-one');
  check(!englishRuntime.calendarOccursOnDay('2026-08-24', '2026-08-26', '2026-08-25'), 'a date range must not invent an individual session on an intermediate day');
  check(englishRuntime.calendarOccursOnDay('2026-08-25', '', '2026-08-25'), 'a genuine single-day event must appear on its own calendar day');
  check(!englishRuntime.calendarOccursOnDay('2026-08-25', '', '2026-08-26'), 'a genuine single-day event must not appear on another day');
  const range = englishRuntime.rangePresentation('2026-08-24', '2026-08-26');
  check(range.isRange && range.inStartMonth === 1 && range.afterEndMonth === 0, 'date ranges must remain in their overlapping month and leave the calendar after their end');
  check(range.markup.includes('class="pmd-range-list"') && range.markup.includes('data-preview="range-fixture"') && range.actions.includes('/polymythseminars/events/range-fixture/') && range.displayedDate.includes('Aug 24, 2026') && range.displayedDate.includes('Aug 26, 2026'), 'date ranges must retain an accessible preview, stable listing link and both boundary dates');
  check(englishRuntime.dayKey('2026-08-24T23:59:00+14:00') === '2026-08-24', 'source calendar day must not shift with timestamp offset or visitor zone');
  const monthOnly = englishRuntime.displayValue('2027-09-01', 'month', 'unknown');
  check(monthOnly.date === 'September 2027', 'month precision must not invent the first day');
  check(englishRuntime.displayValue('2026-09-23T12:00:00-04:00', 'estimated', 'exact').date.startsWith('Estimated date:'), 'estimated date must disclose uncertainty');
  check(englishRuntime.displayValue('2026-09-23T12:00:00-04:00', 'exact', 'approximate').time.includes('Approx.') && englishRuntime.displayValue('2026-09-23T12:00:00-04:00', 'exact', 'approximate').time.includes('UTC−04:00'), 'approximate source time and offset must remain explicit');
  check(englishRuntime.displayValue('2026-09-23', 'date', 'all-day').time === 'All day', 'all-day precision must not appear unpublished');
  check(englishRuntime.displayValue('2026-09-23', 'date', 'not-applicable').time === 'Time not applicable', 'not-applicable time must remain explicit');

  check(englishRuntime.groupKey('soonest', { id: 'parent', date: '2026-01-01' }, [{ id: 'august', date: '2026-08-01' }, { id: 'september', date: '2026-09-01' }]) === 'august', 'series soonest key must use the earliest matching occurrence');
  check(englishRuntime.groupKey('latest', { id: 'parent', date: '2027-12-01' }, [{ id: 'august', date: '2026-08-01' }, { id: 'september', date: '2026-09-01' }]) === 'september', 'series latest key must use the latest matching occurrence');
  check(englishRuntime.groupKey('relevance', { id: 'parent', date: '2026-01-01', score: 20 }, [{ id: 'occurrence', date: '2026-08-01', score: 4 }]) === 'parent', 'series relevance key must use the strongest matching event');
  check(englishRuntime.calendarCount([{ parent: true, dated: true }, { parent: false, dated: true }, { parent: false, dated: false }]) === 1, 'calendar totals must count only visible dated non-parent records');
  const queryOnlyState = englishRuntime.queryOnlyState();
  check(queryOnlyState.queryMatches === 1 && queryOnlyState.filtered === 0, 'spelling authority must distinguish a valid query from an excluding facet');

  const celestialTopics = englishRuntime.celestialTopics([
    { value: 'astronomy', label: 'Astronomy' },
    { value: 'astrology', label: 'Astrology' },
    { value: 'science', label: 'Science' },
  ]);
  check(JSON.stringify([...celestialTopics]) === JSON.stringify(['astronomy', 'astrology']), 'celestial topic intent must apply astronomy and astrology together');
  const researchOptions = [
    { value: 'astronomy', label: 'Astronomy' },
    { value: 'astrology', label: 'Astrology' },
    { value: 'history', label: 'History' },
  ];
  check(JSON.stringify([...englishRuntime.researchOptions(researchOptions, [['astronomy']], [])]) === JSON.stringify(['astronomy']), 'unselected zero-count Research options must hide');
  check(JSON.stringify([...englishRuntime.researchOptions(researchOptions, [['astronomy']], ['history'])]) === JSON.stringify(['astronomy', 'history']), 'selected zero-count Research options must remain removable');

  check(englishRuntime.matchingOccurrences(1, 46) === '1 matching of 46 occurrences', 'English filtered series count must disclose matching and total occurrences');
  check(frenchRuntime.matchingOccurrences(1, 46) === '1 occurrence correspondante sur 46', 'French filtered series count must disclose matching and total occurrences');
  check(englishRuntime.trustLine({ confirmation_status: 'confirmed', destination_status: 'official-event-page' }) === 'Field evidence needs review · Review overdue · link: official event page', 'English trust line must use public labels');
  check(frenchRuntime.trustLine({ confirmation_status: 'unconfirmed', destination_status: 'unavailable-specific-page' }) === 'Preuves par champ à vérifier · Révision à renouveler · lien : page précise indisponible', 'French trust line must not leak English slugs');
  const seriesMarkup = englishRuntime.sampleSeriesMarkup();
  check(seriesMarkup.card.includes('1 matching of 4 occurrences')&&seriesMarkup.card.includes('Civic Hall · Toronto · Canada')&&seriesMarkup.card.includes('data-preview="'+seriesMarkup.id+'"'),'series row shows filtered count and place with correctly linked preview');
  for (const [token, label] of [
    ['Approx.', 'time precision'],
    ['UTC−04:00', 'source time zone'],
    ['Field evidence needs review · Review overdue · link: official series page', 'confirmation/destination trust'],
    ['Last checked', 'verification date'],
  ]) check(seriesMarkup.preview.includes(token), `series preview must expose ${label}`);

  englishRuntime.setAxis('kind', [{ value: 'attend', label: 'Attend' }, { value: 'apply', label: 'Apply' }]);
  const scopedState = englishRuntime.readUrl('?route=writingclub&sort=bogus&q=moon');
  check(scopedState.routeScope === 'writingclub', 'valid connected-view route scope must restore from URL');
  check(!scopedState.sortExplicit && scopedState.effectiveSort === 'relevance', 'invalid URL sort must not suppress automatic relevance ranking');
  check(englishRuntime.readUrl('?route=not-a-route').routeScope === '', 'unknown route scope must be discarded');

  const focusedRuntime = runtimeFor('en-CA', { pmRoute: 'writingclub', pmDefaultContent: 'apply' });
  focusedRuntime?.setAxis('kind', [{ value: 'attend', label: 'Attend' }, { value: 'apply', label: 'Apply' }]);
  const focusedState = focusedRuntime?.readUrl('?kind=bogus');
  check(focusedState?.facets.kind?.includes('apply'), 'invalid kind URL must not disable the focused-route default');
  const monitoringRuntime = runtimeFor('en-CA', { pmdSurface: 'monitoring' });
  check(monitoringRuntime?.validSort('relevance') === 'relevance', 'monitoring search relevance must be a visible valid sort');
  monitoringRuntime?.readUrl('');
  check(!new URLSearchParams(monitoringRuntime?.connectedQuery('main')).has('date'), 'Monitoring must not carry hidden date=all into Calendar');
  check(!new URLSearchParams(monitoringRuntime?.connectedQuery('research')).has('date'), 'Monitoring must not carry hidden date=all into Research');
  const monitoringSeries = monitoringRuntime?.sampleSeriesMarkup();
  check(monitoringSeries?.card.includes('Civic Hall · Toronto · Canada') && monitoringSeries?.preview.includes('Last checked'), 'Monitoring series row and preview must expose place and recently-checked trust context');
}

const routes = {writingclub: 'apply', writingkids: 'apply', writingjuniors: 'apply', writingteens: 'apply', writinggrads: 'apply', university: 'both', philosophy: 'both', humanities: 'both', cfps: 'apply', lectures: 'attend', fellowships: 'apply'};
for (const [route, mode] of Object.entries(routes)) {
  const relative = `${route}/index.html`;
  if (!exists(relative)) { failures.push(`${relative} is missing`); continue; }
  const html = read(relative);
  for (const [token, label] of [
    [`data-pm-route="${route}"`, 'route identity'],
    [`data-pm-default-content="${mode}"`, 'route default'],
    ['Browse all Polymythcal listings', 'escape path'],
    ['id="pmdSearch"', 'shared search'],
    ['id="pmdResults"', 'shared results'],
    ['/js/polymythcal-discovery.min.js', 'discovery-v2 controller'],
    ['data-pmd-browse-transport="/polymythseminars/browse-compact-v2.json"','focused compact chronology'],
    ['/css/polymythcal-discovery.min.css', 'discovery-v2 CSS'],
  ]) need(html, token, `${relative} ${label}`);
  if (Buffer.byteLength(html, 'utf8') >= 100000) failures.push(`${relative} exceeds 100 KB`);
  forbid(html, /id="(?:pmQuickStarts|pmJumpResults|eventsContainer|watchlistPanel)"|data-preset=/, `${relative} restores legacy discovery controls`);
}

const pkg = read('package.json');
need(pkg, 'verify-polymythcalendar-ux-efficiency.js', 'package verification wiring');
try { require('child_process').execFileSync(process.execPath, ['--check', path.join(ROOT, 'js/polymythcal-discovery.js')], {stdio: 'pipe'}); }
catch (_) { failures.push('js/polymythcal-discovery.js fails node --check'); }

if (failures.length) {
  console.error('POLYMYTHCALENDAR UX/EFFICIENCY CHECK FAILED');
  failures.forEach(failure => console.error(` - ${failure}`));
  process.exit(1);
}
console.log(`POLYMYTHCALENDAR UX/EFFICIENCY CHECK PASSED — six compact EN/FR discovery shells, six common facets, staged Research taxonomy, separate monitoring, 24-group pagination, 11 route-restricted entry pages, and ${browseGzip} byte gzip chronology payload.`);
