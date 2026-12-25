#!/usr/bin/env node
'use strict';

// Run the production controller functions in a small DOM fixture. These are
// state/markup regressions; browser layout and interaction are separate checks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../js/polymythcal-discovery-core.js');
const policy = require('../js/polymythcal-policy.js');
const source = fs.readFileSync(path.join(__dirname, '../js/polymythcal-discovery.js'), 'utf8');

function extract(name) {
  const found = source.match(new RegExp('  function ' + name + '\\([^]*?\\n  }'));
  assert(found, `Production controller function ${name} exists`);
  return found[0];
}

function declaration(name) {
  const start = source.indexOf(`  const ${name} = `);
  assert(start >= 0, `Production controller constant ${name} exists`);
  const end = source.indexOf('\n  });', start);
  assert(end >= 0, `${name} has its closing declaration`);
  return source.slice(start, end + '\n  });'.length);
}

function mount() {
  const listeners = new Map();
  const nodes = new Map();
  const renders = [];
  const pressed = new Map();
  const purposeButtons = ['all', 'attend', 'apply', 'sky'].map(purpose => ({
    dataset: {purpose}, setAttribute(name, value) { if (name === 'aria-pressed') pressed.set(purpose, value); }
  }));
  const axes = new Map(Object.entries({
    kind: ['attend', 'apply'], places: ['toronto-gta', 'online'],
    what: ['event:celestial-occurrence', 'event:seasonal-observance', 'event:ritual-observance', 'event:talks', 'opportunity:competitions'],
    topics: ['astronomy', 'astrology', 'literature'], celestialKinds: ['moon-phase', 'eclipse', 'meteor-shower'],
    audiences: ['public']
  }).map(([key, values]) => [key, {options: values.map(value => ({value, label: value}))}]));
  const state = {
    q: 'memory', date: '7d', sort: 'soonest', sortExplicit: false, view: 'list', month: '', page: 3,
    purpose: '', sky: 'occurrences', scope: 'all', promptStatus: '', genre: '', theme: '', kindExplicitAll: false,
    facets: {kind: new Set(['attend']), places: new Set(['toronto-gta']), audiences: new Set(['public'])}
  };
  const context = {
    state, axes, URL, URLSearchParams, Set, Map, Date, Intl,
    CORE: core, POLICY: policy, locale: 'en', UI_LOCALE: 'en-CA', CALENDAR_TIME_ZONE: 'America/Toronto',
    surface: 'main', focusedRoute: '', routeScope: '', FOCUSED_ROUTES: [], RESEARCH_ONLY_AXES: [],
    localAgenda: false, defaultContent: '', DATE_OPTIONS: [{value:'upcoming'}, {value:'7d'}, {value:'30d'}, {value:'all'}],
    LEGACY_EVENT_TYPES: {}, LEGACY_OPPORTUNITY_TYPES: {},
    events: [], filteredEvents: [], resultGroups: [], searchTimer: null,
    activeToday: new Date('2026-11-17T12:00:00Z'), expandedDays: new Set(), previewOpener: null,
    dateFormatters: new Map(), LIFECYCLE_LABELS: {},
    window: {location: {origin: 'https://seminarschools.com', search: ''}, clearTimeout() {}, addEventListener() {}},
    document: {addEventListener(type, callback) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(callback); }, dispatchEvent() {}},
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    $: selector => nodes.get(selector) || null,
    $$: selector => selector === '[data-purpose]' ? purposeButtons : [],
    renderAll: options => renders.push(options), focusToken: () => ({}),
    routeMatches: () => true, eventMatchesDate: () => true,
    detailHref: event => `/polymythseminars/events/${event.id}/`,
    trustLine: () => 'Checked source',
  };
  vm.createContext(context);
  const functions = [
    'escapeHtml', 'normalizeText', 'asArray', 'titleCase', 'selectedFor', 'setFacet', 'tr', 'safeUrl',
    'hasPrompt', 'submissionPasses', 'submissionLabel', 'submissionValueLabel', 'submissionMarkup',
    'currentPurpose', 'skyFacets', 'skyPasses', 'setPurpose', 'setSkyCategory', 'taxonomyValuesMatching', 'renderQuickControls', 'countSelections',
    'validSort', 'readStateFromUrl', 'stateParams', 'handleFilterChange', 'bindEvents',
    'dayValue', 'isoDay', 'monthValue', 'addDays', 'addMonths', 'calendarToday', 'decisionDay', 'isDateRange',
    'dayInSelectedWindow', 'eventOccursOnDay', 'calendarDayEvents', 'calendarVisibleEvents', 'calendarMonth', 'calendarMonthEvents', 'emptyMonthMarkup',
    'officialUrl', 'sourceTitleWithUtc', 'displayTitle', 'titleMarkup', 'previewButton', 'rowDate', 'rowContent', 'eventCard', 'calendarEventLink',
    'eventLanguage', 'dateFormatter', 'displayDate', 'displayTime', 'displayPlace', 'eventDescription', 'descriptionMarkup', 'eventDomId',
    'decisionSummary', 'eventActions', 'openPreview', 'selectMarkup', 'updateSearchControls',
    'renderCommonFilters', 'eventPasses', 'optionCount', 'facetActionCount', 'clearFilters'
  ];
  const simpleConstants = ['FORM_VALUES', 'SUBMISSION_TRANSLATIONS'].map(name => {
    const found = source.match(new RegExp('  const ' + name + ' = [^\\n]+;'));
    assert(found, `${name} exists`);
    return found[0];
  });
  vm.runInContext(['COPY', 'TEXT', 'ACTION_LABELS'].map(declaration).concat(simpleConstants, functions.map(extract)).join('\n'), context);
  return {context, state, nodes, renders, pressed, listeners};
}

function record(overrides = {}) {
  return {
    id: 'test-record', title: 'A public call', description: 'Original description retained in the preview.',
    description_language: 'en', content_language: 'en', record_kind: 'event', facets: {kind:['attend'], what:['event:talks']},
    _startDay: new Date('2026-12-05T12:00:00Z'), _endDay: new Date('2026-12-05T12:00:00Z'),
    date: '2026-12-05', time_precision: 'unknown', venue: '', city: 'Toronto', country: 'Canada',
    actions: [{kind:'detail', scope:'event', url:'https://organizer.example/call'}, {kind:'details',url:'/polymythseminars/events/test-record/'}],
    ...overrides
  };
}

const outcomes = [];
const debounceCase = 'rapid search input coalesces into one delayed render, with explicit actions cancelling the timer';
const debounceOnly = process.argv.includes('--search-debounce-only');
function test(name, run) {
  if (debounceOnly && name !== debounceCase) return;
  try { run(); outcomes.push({name, status:'passed'}); }
  catch (error) { outcomes.push({name, status:'failed', error:error.message}); }
}

test('clicking the active purpose changes no state and does not rerender', () => {
  const {context, state, renders} = mount();
  const before = JSON.stringify(state, (_key, value) => value instanceof Set ? [...value] : value);
  context.setPurpose('attend');
  assert.equal(JSON.stringify(state, (_key, value) => value instanceof Set ? [...value] : value), before);
  assert.equal(renders.length, 0);
});

test('switching purpose retains date, place, query, and compatible audience', () => {
  const {context, state, renders} = mount();
  context.setPurpose('apply');
  assert.equal(state.date, '7d'); assert.equal(state.q, 'memory');
  assert.deepEqual([...state.facets.places], ['toronto-gta']);
  assert.deepEqual([...state.facets.audiences], ['public']);
  assert.deepEqual([...state.facets.kind], ['apply']); assert.equal(state.page, 1);
  assert.equal(renders.length, 1);
});

test('leaving submissions clears only its incompatible restrictions', () => {
  const {context, state} = mount();
  state.facets.kind = new Set(['apply']); state.scope = 'prompt'; state.promptStatus = 'themed'; state.genre = 'poetry'; state.theme = 'Memory';
  context.setPurpose('attend');
  assert.equal(state.scope, 'all');
  for (const key of ['promptStatus','genre','theme']) assert.equal(state[key], '');
  assert.equal(state.date, '7d'); assert.equal(state.q, 'memory');
  assert.deepEqual([...state.facets.places], ['toronto-gta']);
  assert.equal(context.submissionPasses(record()), true);
});

test('Sky topic keeps its mode, controls, filters, and URL round trip', () => {
  const {context, state, nodes, pressed} = mount();
  nodes.set('#pmdSkyControls', {hidden:true, innerHTML:''});
  context.setPurpose('sky'); context.setSkyCategory('astrology'); context.renderQuickControls();
  assert.equal(context.currentPurpose(), 'sky'); assert.equal(state.sky, 'astrology');
  assert.equal(pressed.get('sky'), 'true'); assert.equal(pressed.get('attend'), 'false');
  assert.equal(nodes.get('#pmdSkyControls').hidden, false);
  assert.match(nodes.get('#pmdSkyControls').innerHTML, /value="astrology" selected/);
  assert.deepEqual([...context.selectedFor('topics')], []);
  assert.equal(context.skyPasses(record({facets:{kind:['attend'],topics:['astrology']}})),true);
  assert.equal(context.skyPasses(record({facets:{kind:['attend'],topics:['literature']}})),false);
  assert.equal(state.date, '7d'); assert.equal(state.q, 'memory');
  context.window.location.search = '?' + context.stateParams().toString();
  context.readStateFromUrl();
  assert.equal(context.currentPurpose(), 'sky'); assert.equal(state.sky, 'astrology');
  assert.deepEqual([...context.selectedFor('topics')], []);
  assert.deepEqual([...state.facets.places], ['toronto-gta']);
});

test('independent topics survive every Sky category, reload, and leaving Sky', () => {
  const {context,state}=mount();
  state.facets.topics=new Set(['literature','astrology']);
  context.setPurpose('sky'); context.setSkyCategory('astrology');
  assert.deepEqual([...state.facets.topics],['literature','astrology']);
  context.window.location.search='?'+context.stateParams().toString(); context.readStateFromUrl();
  assert.deepEqual([...state.facets.topics].sort(),['astrology','literature']);
  context.setSkyCategory('moon'); context.setSkyCategory('astronomy');
  assert.deepEqual([...state.facets.topics].sort(),['astrology','literature']);
  context.setPurpose('all');
  assert.deepEqual([...state.facets.topics].sort(),['astrology','literature']);
  assert.equal(context.skyPasses(record()),true,'leaving Sky removes its category predicate');
});

test('legacy Sky URLs migrate their preset without retaining contradictory categories', () => {
  const {context,state}=mount();
  context.window.location.search='?purpose=sky&sky=moon&kind=attend&what=event%3Acelestial-occurrence&celestialKinds=moon-phase&topics=literature';
  context.readStateFromUrl();
  assert.deepEqual([...context.selectedFor('what')],[]);
  assert.deepEqual([...context.selectedFor('celestialKinds')],[]);
  assert.deepEqual([...state.facets.topics],['literature']);
  const moon=record({facets:{kind:['attend'],what:['event:celestial-occurrence'],celestialKinds:['moon-phase'],topics:['literature']}});
  const eclipse=record({facets:{kind:['attend'],what:['event:celestial-occurrence'],celestialKinds:['eclipse'],topics:['literature']}});
  assert.equal(context.skyPasses(moon),true); assert.equal(context.skyPasses(eclipse),false);
  context.setSkyCategory('eclipse');
  assert.equal(context.skyPasses(moon),false); assert.equal(context.skyPasses(eclipse),true);
  assert.equal(core.matchesFacets(eclipse,state.facets),true);
  const newer='?'+context.stateParams().toString();
  context.window.location.search='?purpose=sky&sky=astrology&topics=astrology,literature'; context.readStateFromUrl();
  assert.deepEqual([...state.facets.topics],['literature']);
  context.window.location.search=newer; context.readStateFromUrl();
  assert.equal(state.sky,'eclipse'); assert.equal(context.skyPasses(eclipse),true);
});

test('Sky result eligibility and facet counts use the selected category', () => {
  const {context,state}=mount(); state.q=''; state.date='all'; state.facets={};
  context.setPurpose('sky'); context.setSkyCategory('astrology');
  const astro=record({id:'astro',facets:{kind:['attend'],topics:['astrology'],places:['online']}});
  const literary=record({id:'literary',facets:{kind:['attend'],topics:['literature'],places:['online']}});
  context.events=[astro,literary]; context.optionCounts=new Map(); context.eligibleForCounts=null;
  assert.equal(context.eventPasses(astro),true); assert.equal(context.eventPasses(literary),false);
  assert.equal(context.optionCount('places','online'),1);
  assert.equal(context.facetActionCount('places',['online']),1);
  context.handleFilterChange({dataset:{axis:'topics',value:'astrology'},checked:false});
  assert.equal(context.currentPurpose(),'sky'); assert.equal(state.sky,'astrology');
  assert.equal(context.eventPasses(literary),false,'removing an independent topic cannot undo the Sky category');
});

test('real Sky records survive category URL round trips and legacy Moon links', () => {
  const {context,state}=mount();
  const browse=JSON.parse(fs.readFileSync(path.join(__dirname,'../polymythseminars/browse.json'),'utf8'));
  const research=JSON.parse(fs.readFileSync(path.join(__dirname,'../polymythseminars/research.json'),'utf8'));
  const payload=core.mergeResearchProjection(browse,research);
  context.axes=new Map(Object.entries(payload.taxonomy.axes).map(([key,axis])=>[key,{options:Object.entries(axis.values).map(([value,label])=>({value,label:label.en||value}))}]));
  state.q=''; state.date='all'; state.facets={}; context.setPurpose('sky');
  const matched=()=>payload.events.filter(event=>context.skyPasses(event)&&core.matchesFacets(event,state.facets)).map(event=>event.id).sort();
  for(const category of ['occurrences','moon','eclipse','meteor','astronomy','astrology','observances']){
    context.setSkyCategory(category); const before=matched();
    context.window.location.search='?'+context.stateParams().toString(); context.readStateFromUrl();
    assert.equal(state.sky,category); assert.deepEqual(matched(),before,`${category} survives reload`);
  }
  context.window.location.search='?purpose=sky&sky=moon&what=event%3Acelestial-occurrence&celestialKinds=moon-phase';
  context.readStateFromUrl();
  const expectedMoon=payload.events.filter(event=>event.facets.kind.includes('attend')&&event.facets.what.includes('event:celestial-occurrence')&&event.facets.celestialKinds?.includes('moon-phase')).map(event=>event.id).sort();
  assert.deepEqual(matched(),expectedMoon);
  context.setSkyCategory('eclipse');
  const expectedEclipse=payload.events.filter(event=>event.facets.kind.includes('attend')&&event.facets.what.includes('event:celestial-occurrence')&&event.facets.celestialKinds?.includes('eclipse')).map(event=>event.id).sort();
  assert.deepEqual(matched(),expectedEclipse);
});

test('multiple places stays open while successive places are selected', () => {
  const {context,nodes}=mount(); const root={innerHTML:''}; nodes.set('#pmdCommonFilters',root);
  context.COMMON_AXES=['topics']; context.MONITORING_AXES=['topics'];
  context.axisLabel=key=>key; context.axisSelectionCount=()=>0; context.axisMarkup=key=>`<input data-axis="${key}">`;
  context.$$=selector=>selector==='details[open][data-common-axis]'?[{dataset:{commonAxis:'places'}}]:[];
  context.renderAll=()=>context.renderCommonFilters();
  context.handleFilterChange({dataset:{axis:'places',value:'online'},checked:true});
  assert.match(root.innerHTML,/class="pmd-more-places" data-common-axis="places" open/);
  context.handleFilterChange({dataset:{axis:'places',value:'toronto-gta'},checked:false});
  assert.match(root.innerHTML,/class="pmd-more-places" data-common-axis="places" open/);
});

test(debounceCase, () => {
  const {context,state,nodes,renders}=mount();
  const handlers={},clearHandlers={},timers=new Map(); let sequence=0,focuses=0;
  const input={value:'',addEventListener(type,callback){handlers[type]=callback;},focus(){focuses++;}};
  nodes.set('#pmdSearch',input);
  nodes.set('#pmdClearSearch',{addEventListener(type,callback){clearHandlers[type]=callback;}});
  context.window.setTimeout=(callback,delay)=>{assert.equal(delay,180); const id=++sequence; timers.set(id,callback);return id;};
  context.window.clearTimeout=id=>timers.delete(id);
  context.bindEvents();
  const type=value=>{input.value=value;handlers.input({target:input});};
  type('po'); type('poe'); type('poetry');
  assert.equal(state.q,'poetry');assert.equal(state.page,1);
  assert.equal(renders.length,0,'input must not render immediately');
  assert.equal(timers.size,1,'rapid typing must leave only one scheduled render');
  const [[id,fire]]=timers;timers.delete(id);fire();
  assert.equal(renders.length,1);assert.equal(renders[0].history,'replace');
  type('poetry art');assert.equal(timers.size,1);
  handlers.search({target:input});
  assert.equal(timers.size,0,'explicit search cancels the pending render');
  assert.equal(renders.length,2);assert.equal(renders[1].history,'push');
  type('poetry art history');
  clearHandlers.click();
  assert.equal(timers.size,0,'clear cancels the pending render');
  assert.equal(state.q,'');assert.equal(input.value,'');assert.equal(focuses,1);
  assert.equal(renders.length,3);assert.equal(renders[2].history,'push');
});

test('typing immediately before changing purpose or a filter preserves the query', () => {
  const {context,state,nodes}=mount(); const handlers={}; let pending=null;
  const input={value:'',addEventListener(type,callback){handlers[type]=callback;}};
  nodes.set('#pmdSearch',input);
  context.window.setTimeout=callback=>{pending=callback;return 1;};
  context.window.clearTimeout=()=>{pending=null;};
  context.renderAll=()=>context.updateSearchControls(); context.bindEvents();
  input.value='poetry'; handlers.input({target:input}); context.setPurpose('apply');
  assert.equal(state.q,'poetry'); assert.equal(input.value,'poetry'); assert.equal(pending,null);
  input.value='poetry memory'; handlers.input({target:input});
  context.handleFilterChange({dataset:{axis:'places',value:'online'},checked:true});
  assert.equal(state.q,'poetry memory'); assert.equal(input.value,'poetry memory');
  pending(); assert.equal(state.q,'poetry memory');
});

test('pausing between query words preserves the space through renders and clear-all clears drafts', () => {
  const {context,state,nodes}=mount(); const handlers={}; let pending=null;
  const input={value:'',addEventListener(type,callback){handlers[type]=callback;}};
  nodes.set('#pmdSearch',input);
  context.window.setTimeout=callback=>{pending=callback;return 1;};
  context.window.clearTimeout=()=>{pending=null;};
  context.renderAll=()=>context.updateSearchControls(); context.bindEvents();
  input.value='memory '; handlers.input({target:input}); pending();
  assert.equal(state.q,'memory'); assert.equal(input.value,'memory ');
  context.handleFilterChange({dataset:{axis:'places',value:'online'},checked:true});
  assert.equal(input.value,'memory ','unrelated renders preserve the draft space');
  input.value+='home'; handlers.input({target:input}); pending();
  assert.equal(input.value,'memory home'); assert.equal(state.q,'memory home');
  input.value='   '; handlers.input({target:input});
  context.clearFilters(true); context.updateSearchControls();
  assert.equal(input.value,''); assert.equal(state.q,'');
});

test('unknown brief URL cannot silently activate prompt-only results', () => {
  const {context, state} = mount();
  context.window.location.search = '?scope=prompt&promptStatus=unknown'; context.readStateFromUrl();
  assert.equal(state.scope, 'all'); assert.equal(state.promptStatus, 'unknown');
  assert.equal(context.submissionPasses(record({record_kind:'opportunity',submission:{prompt_status:'unknown'}})), true);
});

test('the actual delegated scope controls reconcile unknown brief state', () => {
  const {context, state, listeners} = mount(); context.bindEvents();
  state.promptStatus = 'unknown';
  const scope = {value:'prompt', matches: selector => selector === '[data-scope-select]', closest: () => null};
  listeners.get('change')[0]({target:scope});
  assert.equal(state.scope, 'prompt'); assert.equal(state.promptStatus, '');
  const unknown = {value:'unknown', dataset:{submissionFilter:'promptStatus'}, matches:()=>false, closest:selector=>selector==='[data-submission-filter]'?unknown:null};
  listeners.get('change')[0]({target:unknown});
  assert.equal(state.scope, 'all'); assert.equal(state.promptStatus, 'unknown');
});

test('the visible Filters button opens and closes its hidden drawer accessibly', () => {
  const {context,nodes}=mount(); const handlers={}; const attributes={};
  const toggle={addEventListener(type,callback){handlers[type]=callback;},setAttribute(name,value){attributes[name]=value;}};
  const drawer={hidden:true,open:false,addEventListener(){}};
  nodes.set('#pmdFiltersToggle',toggle); nodes.set('#pmdFilterDrawer',drawer); context.bindEvents();
  handlers.click({currentTarget:toggle});
  assert.equal(drawer.hidden,false); assert.equal(drawer.open,true); assert.equal(attributes['aria-expanded'],'true');
  handlers.click({currentTarget:toggle});
  assert.equal(drawer.hidden,true); assert.equal(drawer.open,false); assert.equal(attributes['aria-expanded'],'false');
});

test('opportunity ranges appear on closing day; ordinary ranges stay distinct', () => {
  const {context, state} = mount(); state.date = 'all';
  const opportunity = record({record_kind:'opportunity',facets:{kind:['apply']},_startDay:new Date('2026-10-01T12:00:00Z'),_endDay:new Date('2026-12-05T12:00:00Z')});
  assert.equal(context.eventOccursOnDay(opportunity,new Date('2026-10-01T12:00:00Z')),false);
  assert.equal(context.eventOccursOnDay(opportunity,new Date('2026-12-05T12:00:00Z')),true);
  assert.equal(context.eventOccursOnDay({...opportunity,temporal:{availability:'rolling'}},new Date('2026-12-05T12:00:00Z')),false);
  const exhibition = {...opportunity,id:'exhibition',record_kind:'event',facets:{kind:['attend']}};
  assert.equal(context.eventOccursOnDay(exhibition,new Date('2026-12-05T12:00:00Z')),false);
  context.filteredEvents=[opportunity,exhibition];
  assert.deepEqual(Array.from(context.calendarMonthEvents(new Date('2026-11-01T12:00:00Z')),event=>event.id),['exhibition'],'November counts only the ordinary overlapping range');
  assert.equal(context.calendarMonthEvents(new Date('2026-12-01T12:00:00Z')).length,2);
});

test('nearest matching month is chronological even when results sort latest', () => {
  const {context, state} = mount(); state.date='all'; state.month='2026-11'; state.sort='latest';
  context.filteredEvents=[record({id:'far',_startDay:new Date('2027-03-10T12:00:00Z'),_endDay:new Date('2027-03-10T12:00:00Z')}),record({id:'near'})];
  assert.match(context.emptyMonthMarkup('November 2026'),/data-next-month="2026-12"/);
  state.month='';
  assert.equal(context.monthValue(context.calendarMonth()),'2026-12','initial all-dates calendar uses earliest dated result');
});

test('UTC lunar source title labels preserve actual dates and non-lunar records', () => {
  const {context} = mount();
  const browse = JSON.parse(fs.readFileSync(path.join(__dirname, '../polymythseminars/browse.json'), 'utf8'));
  const eligible = browse.events.filter(event => {
    const m = /^(?:Full Moon|New Moon) — (\d{4}-\d{2}-\d{2})$/.exec(event.title);
    const raw = event.temporal?.start || event.date || '';
    return m && event.temporal?.type === 'global-instant' && event.time_precision === 'exact' &&
      /(?:Z|\+00:00)$/.test(raw) && Number.isFinite(Date.parse(raw)) &&
      new Date(raw).toISOString().slice(0,10) === m[1];
  });
  assert(eligible.length > 0, 'The actual current lunar fixtures are present');
  const ids = new Set(eligible.map(event=>event.id));
  for (const event of browse.events)
    assert.equal(context.sourceTitleWithUtc(event), event.title + (ids.has(event.id) ? ' (UTC)' : ''));
  const e = eligible[0];
  assert(context.previewButton(e).includes(' (UTC)'));
  for (const invalid of [
    {...e,time_precision:'minute'},
    {...e,temporal:{...e.temporal,type:'deadline'}},
    {...e,title:'Full Moon — 1900-01-01'},
    {...e,date:'invalid',temporal:{...e.temporal,start:'invalid'}},
    {...e,date:'2026-12-24T00:00:00-05:00',temporal:{...e.temporal,start:'2026-12-24T00:00:00-05:00'}},
  ]) assert.equal(context.sourceTitleWithUtc(invalid), invalid.title);
  console.log('UTC source title fixture: '+eligible.length+' qualified; '+(browse.events.length-eligible.length)+' unchanged; five controls.');
});

test('each result row has one Preview and its title opens the official tab', () => {
  const {context} = mount();
  const html = context.eventCard(record());
  assert.equal((html.match(/data-preview=/g)||[]).length,1);
  assert.equal((html.match(/<button\b/g)||[]).length,1);
  assert.match(html,/<h3[^>]*><a href="https:\/\/organizer\.example\/call" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/pmd-card-actions|data-pm-save|Full calendar record/);
  const missing = context.eventCard(record({actions:[]}));
  assert.match(missing,/<h3[^>]*><span[^>]*>A public call<\/span><\/h3>/);
  assert.equal((missing.match(/<button\b/g)||[]).length,1);
  assert.doesNotMatch(missing,/<h3[^>]*><a/);
  assert.equal((context.calendarEventLink(record()).match(/data-preview=/g)||[]).length,1,'calendar retains the same preview entry');
});

test('preview retains available submission facts when no brief is recorded', () => {
  const {context, nodes} = mount();
  const event = record({record_kind:'opportunity',facets:{kind:['apply']},submission:{prompt_status:'unknown',prompt:'',eligibility:'Students aged 16 to 25',fee:'No entry fee',limits:'Two thousand words',genres:['Fiction'],themes:['Identity'],exclusions:'Previously published work excluded'}});
  const dialog = {innerHTML:'',dataset:{},open:false,showModal(){this.open=true;}};
  nodes.set('#pmdPreview',dialog); context.events=[event]; context.openPreview(event.id,{});
  for(const text of ['Students aged 16 to 25','No entry fee','Two thousand words','Fiction','Identity','Previously published work excluded',event.description]) assert.ok(dialog.innerHTML.includes(text),`Preview preserves ${text}`);
  assert.match(dialog.innerHTML,/Brief not yet recorded/);
  assert.match(dialog.innerHTML,/Full calendar record/);
  assert.match(dialog.innerHTML,/https:\/\/organizer\.example\/call" target="_blank"/);
  assert.equal(dialog.open,true);
});

test('opening another record inside a preview preserves its original return focus', () => {
  const {context,nodes}=mount(); const handlers={};
  let rowFocus=0, nestedFocus=0, closeFocus=0, modalOpens=0;
  const rowOpener={isConnected:true,focus(){rowFocus+=1;}};
  const nestedOpener={isConnected:true,focus(){nestedFocus+=1;}};
  const dialog={innerHTML:'',dataset:{},open:false,setAttribute(){},
    addEventListener(type,callback){handlers[type]=callback;},
    showModal(){this.open=true;modalOpens+=1;},
    querySelector(selector){return selector==='[data-close-preview]'?{focus(){closeFocus+=1;}}:null;},
    close(){this.open=false;handlers.close();}
  };
  context.document.createElement=tag=>{assert.equal(tag,'dialog');return dialog;};
  context.document.body={append(element){nodes.set('#pmdPreview',element);}};
  context.events=[record({id:'series-parent'}),record({id:'occurrence',title:'Individual occurrence'})];
  context.openPreview('series-parent',rowOpener);
  context.openPreview('occurrence',nestedOpener);
  assert.equal(modalOpens,1,'nested preview updates the existing modal');
  assert.equal(closeFocus,1,'replacement content gives focus a valid control');
  assert.match(dialog.innerHTML,/Individual occurrence/);
  dialog.close();
  assert.equal(rowFocus,1,'closing returns focus to the original result row');
  assert.equal(nestedFocus,0,'removed nested preview control never receives return focus');
});

console.log(JSON.stringify({status:outcomes.every(item=>item.status==='passed')?'passed':'failed',cases:outcomes,browser_automation_used:false},null,2));
if((debounceOnly && outcomes.length!==1) || outcomes.some(item=>item.status==='failed'))process.exitCode=1;
