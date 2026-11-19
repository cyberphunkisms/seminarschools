#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../js/polymythcal-discovery-core.js');
const model = require('./lib/polymythcal-discovery-model.js');
const submissions = require('./lib/polymythcal-submissions.js');

assert.deepEqual(model.buildFacets({}).audiences || [], [], 'unknown eligibility is not public access');
assert.deepEqual(model.buildFacets({public_access_status:'membership-or-delegate-restricted'}).audiences || [], [], 'restricted access does not enter public results');
assert.ok(model.buildFacets({public_access_status:'free-public-registration'}).audiences.includes('public'), 'explicit public registration remains discoverable');
assert.ok(!model.buildFacets({audience_scope:'public',public_access_status:'member-only'}).audiences?.includes('public'), 'restricted access overrides conflicting broad audience');
assert.ok(!model.buildFacets({public_access_status:'public-access-unconfirmed'}).audiences?.includes('public'), 'unconfirmed public access is not asserted');
const people = model.buildSearchGroups({presence_claims:[{person:'Timothy Snyder',status:'confirmed'},{person:'Unannounced Guest',status:'identity-unannounced'}]},{}).people;
assert.ok(people.includes('timothy snyder'), 'verified participant names reach the existing people index');
assert.ok(!people.includes('unannounced guest'), 'unannounced identities are not asserted');

assert.equal(core.normalizeText('Éclipse — 冬至'), 'eclipse 冬至');
assert.equal(core.queryIsInvalid('!!!'), true);
assert.equal(core.searchMatch({ title: 'Anything' }, '!!!').matched, false);
assert.equal(core.searchMatch({ title: 'Dongzhi 冬至' }, '冬至').matched, true);

const moon = { title: 'Full Moon over Toronto', description: 'Public astronomy evening' };
assert.equal(core.searchMatch(moon, 'full moon').matched, true, 'multi-token queries use AND');
assert.equal(core.searchMatch(moon, 'full missing').matched, false, 'every query term is required');
assert.equal(core.searchMatch(moon, '"full moon"').reason.kind, 'phrase');
assert.equal(core.searchMatch(moon, 'astro').matched, true, 'five-character forward prefixes work');
assert.equal(core.searchMatch(moon, 'astr').matched, false, 'short prefixes do not contaminate results');
assert.equal(core.searchMatch({ title: 'Full Moon', search: { aliases: ['pleine lune'] } }, 'pleine lune').matched, true, 'curated bilingual aliases are searchable');

for (const [singular, plural] of [['memory', 'memories'], ['story', 'stories'], ['poem', 'poems'], ['workshop', 'workshops'], ['church', 'churches']]) {
  assert.equal(core.searchMatch({title: plural}, singular).reason.kind, 'word form', `${singular} finds its plural`);
  assert.equal(core.searchMatch({title: singular}, plural).reason.kind, 'word form', `${plural} finds its singular`);
  assert.equal(core.searchMatch({title: plural}, `"${singular}"`).matched, false, 'quoted words remain literal');
}
assert.equal(core.searchMatch({title: 'Memories of home'}, '"memory of home"').matched, false, 'quoted phrases retain exact wording');
assert.equal(core.searchMatch({title: 'Memory'}, 'memori').matched, false, 'plural matching does not introduce fuzzy stems');
assert.equal(core.searchMatch({title: 'Mar'}, 'Mars').matched, false, 'short proper names cannot become singular fragments');
assert.equal(core.searchMatch({title: 'Memories'}, 'memory', {matchLabels: {form: 'variante du mot'}}).reason.kind, 'variante du mot', 'word form explanation is localizable');

const collisionFixture = { title: 'Come From Away at Marshall Hall', description: 'June venues and course listings' };
for (const query of ['comet', 'venus', 'mars', 'lune', 'bourse']) {
  assert.equal(core.searchMatch(collisionFixture, query).matched, false, `${query} must not fuzzy-collide`);
}

// Literal title and place wording must survive the same punctuation folding
// already applied to indexed text, including field-qualified queries.
for (const [title, query] of [
  ['Seniors Drop-In', 'drop-in'],
  ['Teen Ink year-round submissions', 'year-round'],
  ['À l’écoute des archives', 'l’écoute'],
  ['Director’s Panel', "director's"],
  ['Conseil de Montréal-Nord', 'Montréal-Nord'],
  ['Arts/Crafts workshop', 'arts/crafts'],
  ['Drop–in workshop', 'drop–in'],
]) {
  for (const qualified of [query, `title:${query}`, `"${query}"`]) {
    assert.equal(core.searchMatch({ title }, qualified).matched, true, qualified);
  }
}
assert.equal(core.searchMatch({ title: 'Drop', description: 'in' }, 'title:drop-in').matched, false, 'field scope covers every part of a punctuated term');
assert.equal(core.searchMatch({ title: 'Drop by and join in' }, '"drop-in"').matched, false, 'quoted compounds retain phrase adjacency');
assert.equal(core.searchMatch({ title: 'Drop by and join in' }, 'drop-in').matched, true, 'unquoted punctuation has the same AND semantics as spaces');
assert.equal(core.searchMatch({ title: 'Droplet Institute' }, 'drop-in').matched, false, 'compound splitting cannot enable short-prefix collisions');
assert.equal(core.searchMatch({ title: 'Montreal Nord' }, 'place:Montréal-Nord').matched, false, 'place scope cannot leak into title');
assert.equal(core.searchMatch({ title: 'Council', city: 'Montréal-Nord' }, 'place:montreal-nord').matched, true, 'place search folds accents and punctuation');

const opportunity = {
  id: 'prompt-search-fixture', record_kind: 'opportunity',
  title: 'Climate poetry prize', description: 'A publishing opportunity from a climate organization.',
  genres: ['poetry'], eligibility_audience: 'Ages 14–18', cost_details: 'Free',
  date: '2026-12-01', date_precision: 'exact', time_precision: 'date-only'
};
const verifiedBrief = {
  prompt: 'Write a poem about belonging and your childhood home.',
  prompt_status: 'themed', themes: ['belonging', 'home'], genres: ['poetry'],
  source_url: 'https://example.org/submission-guidelines', checked_on: '2026-11-17',
  evidence: {source_title: 'Official submission guidelines', edition_scope: '2026 call', applicability: 'current-edition-verified', paraphrase: true},
  exclusions: 'Do not send horror stories.', excluded_themes: ['horror']
};
const promptRecord = {...opportunity, submission: submissions.projectSubmission(opportunity, verifiedBrief)};
const fields = core.buildSearchFields(promptRecord);
const normalizedPromptRecord = {...promptRecord, search: fields.search, _searchDisplay: fields.display};
for (const record of [promptRecord, normalizedPromptRecord]) {
  assert.equal(core.searchMatch(record, 'climate').matched, true, 'ordinary search retains titles and descriptions');
  assert.equal(core.searchMatch(record, 'climate', {scope: 'prompt'}).matched, false, 'incidental topic wording is not the requested brief');
  assert.equal(core.searchMatch(record, 'home', {scope: 'prompt'}).matched, true);
  assert.equal(core.searchMatch(record, 'brief:"childhood home"').matched, true, 'brief alias preserves phrase matching');
  assert.equal(core.searchMatch(record, 'prompt:home', {scope: 'prompt'}).matched, true, 'explicit field and prompt mode combine');
  assert.equal(core.searchMatch(record, 'title:climate', {scope: 'prompt'}).matched, false, 'an explicit field cannot escape prompt scope');
  assert.equal(core.searchMatch(record, 'home climate', {scope: 'prompt'}).matched, false, 'all terms must match the brief');
  assert.equal(core.searchMatch(record, 'horror', {scope: 'prompt'}).matched, false, 'excluded topics are not indexed as a requested brief');
  assert.equal(core.searchMatch(record, 'home', {scope: 'prompt'}).reason.source, verifiedBrief.prompt, 'match snippets show actual public prompt text');
}
const detailedBrief = {...promptRecord, submission: {...promptRecord.submission,
  eligibility: 'Undergraduate students worldwide', fee: 'No entry charge',
  limits: 'Maximum thirty lines', genres: ['Flash fiction'], themes: ['Kinship']
}};
const detailedFields = core.buildSearchFields(detailedBrief);
for (const record of [detailedBrief, {...detailedBrief, search: detailedFields.search, _searchDisplay: detailedFields.display}]) {
  for (const [field, query] of [['eligibility', 'undergraduate'], ['fee', 'charge'], ['limits', 'thirty'], ['genres', 'flash'], ['themes', 'kinship']]) {
    assert.equal(core.searchMatch(record, query).reason.field, field, `${field} appears in ordinary search`);
    assert.equal(core.searchMatch(record, `${field}:${query}`).matched, true, `${field} supports explicit field searches`);
    assert.equal(core.searchMatch(record, query, {scope: 'prompt'}).matched, false, `${field} cannot leak into prompt-only search`);
  }
  assert.equal(core.searchMatch(record, 'admissibilité:undergraduate').matched, true);
  assert.equal(core.searchMatch(record, 'frais:charge').matched, true);
  assert.equal(core.searchMatch(record, 'thème:kinship').matched, true);
}
assert.deepEqual(core.queryTerms('brief:home'), [{value: 'home', phrase: false, field: 'prompt'}]);
assert.deepEqual(promptRecord.submission.themes, ['belonging', 'home']);
assert.ok(!promptRecord.submission.themes.includes('horror'), 'negative brief terms do not create a requested theme');
const uncuratedThemes = submissions.projectSubmission(opportunity, {...verifiedBrief, prompt: 'Write a poem. Do not send horror.', themes: undefined});
assert.deepEqual(uncuratedThemes.themes, [], 'theme filters are curated, never keyword guesses from a brief');

const unknown = submissions.projectSubmission(opportunity, {});
assert.equal(unknown.prompt_status, 'unknown', 'missing evidence is not an open topic');
assert.equal(unknown.prompt, '');
assert.deepEqual(unknown.genres, ['poetry'], 'explicit genre metadata remains usable without a verified prompt');
assert.equal(unknown.eligibility, 'Ages 14–18');
assert.equal(unknown.fee, 'Free');
assert.equal(submissions.projectSubmission({title: 'Public lecture'}, verifiedBrief), undefined, 'attendance listings do not acquire submission briefs');
const openTopic = submissions.projectSubmission(opportunity, {...verifiedBrief, prompt_status: 'open-topic', prompt: 'Submit original poetry on any subject.', themes: []});
assert.equal(openTopic.prompt_status, 'open-topic', 'explicit open-topic source wording is retained');
assert.deepEqual(openTopic.themes, []);
assert.equal(submissions.projectSubmission(opportunity, {...verifiedBrief, prompt: ''}).prompt_status, 'unknown', 'a status without a brief is not searchable');
assert.equal(submissions.projectSubmission(opportunity, {...verifiedBrief, checked_on: '2026-02-30'}).prompt_status, 'unknown', 'impossible evidence dates are rejected');
assert.equal(submissions.projectSubmission(opportunity, {...verifiedBrief, evidence: {...verifiedBrief.evidence, applicability: 'previous-edition-only'}}).prompt_status, 'unknown', 'old edition evidence is not applied to a new call');
const stalePromptRecord = {...opportunity, submission: {...unknown, prompt: 'Unverified home brief'}, search: {prompt: ['home']}, _searchDisplay: {prompt: ['home']}};
assert.equal(core.searchMatch(stalePromptRecord, 'home', {scope: 'prompt'}).matched, false, 'cached text cannot make an unknown brief searchable');
assert.equal(core.searchMatch(stalePromptRecord, '', {scope: 'prompt'}).matched, false, 'empty prompt search still excludes unknown briefs');
assert.equal(core.searchMatch(promptRecord, '', {scope: 'prompt'}).matched, true, 'empty prompt search includes actual briefs');
assert.deepEqual(core.buildSearchFields(stalePromptRecord).search.prompt, [], 'reindexing drops stale unknown prompt text');
assert.deepEqual(core.buildSearchFields({submission: {}, search: {fee: ['free'], themes: ['memory']}}).search.fee, [], 'stale persisted facts cannot replace the displayed submission projection');

const projectedPrompt = model.projectChronologyEvent(promptRecord, model.buildSeriesIndex([promptRecord]));
assert.equal(projectedPrompt.id, opportunity.id, 'submission enrichment preserves canonical identity');
assert.deepEqual(projectedPrompt.submission, promptRecord.submission, 'public projection preserves evidence and explicit empty fields');
assert.deepEqual(projectedPrompt.search.prompt, ['write a poem about belonging and your childhood home']);
assert.deepEqual(model.deriveSearchGroups(projectedPrompt).prompt, projectedPrompt.search.prompt);
assert.equal(core.searchMatch(projectedPrompt, 'home', {scope: 'prompt'}).matched, true, 'build projection reaches browser prompt search');

const chronology = JSON.parse(fs.readFileSync(path.join(__dirname, '../polymythseminars/browse.json'), 'utf8')).events;
const polyphony = chronology.find(event => event.id === 'polyphony-fall-heritage-2026');
assert.ok(polyphony && /memories/.test(polyphony.submission.prompt), 'real memory-search regression keeps its original sourced brief');
assert.equal(core.searchMatch(polyphony, 'memory', {scope: 'prompt'}).matched, true, 'memory finds Polyphony’s actual memories wording');
assert.equal(core.searchMatch(polyphony, 'Portuguese').reason.field, 'limits', 'ordinary search finds the language in public submission limits');
assert.equal(core.searchMatch(polyphony, 'Portuguese', {scope: 'prompt'}).matched, false, 'submission limits stay outside the actual prompt');
let punctuationTitleChecks = 0;
const punctuationTitleRecords = new Set();
for (const event of chronology) {
  for (const term of event.title.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)+/gu) || []) {
    assert.equal(core.searchMatch(event, term).matched, true, `${event.id}: literal title term ${term}`);
    punctuationTitleChecks += 1;
    punctuationTitleRecords.add(event.id);
  }
}
console.log(`PUNCTUATION TITLE REGRESSIONS PASSED — ${punctuationTitleChecks} terms across ${punctuationTitleRecords.size} records`);

const facetRecords = [
  { id: 'a', facets: { kind: ['attend'], topics: ['astronomy'], places: ['online'] } },
  { id: 'b', facets: { kind: ['attend'], topics: ['astrology'], places: ['toronto-gta'] } },
  { id: 'c', facets: { kind: ['apply'], topics: ['astronomy'], places: ['toronto-gta'] } },
];
assert.equal(core.matchesFacets(facetRecords[0], { kind: new Set(['attend']), topics: new Set(['astronomy', 'astrology']) }), true);
assert.equal(core.matchesFacets(facetRecords[2], { kind: new Set(['attend']), topics: new Set(['astronomy', 'astrology']) }), false);
assert.equal(core.facetCounts(facetRecords, { kind: new Set(['attend']) }, 'topics').get('astronomy'), 1);

const discovery = {
  taxonomy: { axes: { kind: { values: {} } } },
  events: [{ id: 'a', facets: { kind: ['attend'] }, search: { topics: ['public'] } }]
};
const research = {
  taxonomy: { axes: { academicForms: { values: {} } } },
  records: [{ id: 'a', facets: { academicForms: ['public-lecture'] }, search: { format: ['public lecture'] } }]
};
const merged = core.mergeResearchProjection(discovery, research);
assert.deepEqual(merged.events[0].facets, { kind: ['attend'], academicForms: ['public-lecture'] });
assert.deepEqual(merged.events[0].search, { topics: ['public'], format: ['public lecture'] });
assert.ok(merged.taxonomy.axes.academicForms);
assert.equal(discovery.events[0].facets.academicForms, undefined, 'Research merge is non-mutating');

const grouped = core.groupSeries([
  { id: 'parent', date: '2026-09-01', relations: { series_id: 's1', role: 'parent', occurrence_count: 2 } },
  { id: 'one', date: '2026-09-02', relations: { series_id: 's1', role: 'occurrence', parent_id: 'parent', occurrence_count: 2 } },
  { id: 'two', date: '2026-09-03', relations: { series_id: 's1', role: 'occurrence', parent_id: 'parent', occurrence_count: 2 } },
  { id: 'solo', date: '2026-09-04' },
]);
assert.equal(grouped.length, 2, 'list grouping collapses a series');
assert.equal(grouped.find(group => group.type === 'series').occurrences.length, 2);
const filteredSeries = core.groupSeries([
  { id: 'one', title: 'A specific talk', date: '2026-09-02', relations: { series_id: 's1', role: 'occurrence' } }
], 'relevance', 'en-CA', [
  { id: 'parent', title: 'The actual series', relations: { series_id: 's1', role: 'parent', occurrence_count: 2 } }
]);
assert.equal(filteredSeries[0].parent.title, 'The actual series', 'filtered occurrences retain their parent identity');
assert.deepEqual(filteredSeries[0].events.map(record => record.id), ['one'], 'parent context cannot inflate matching records');
assert.equal(filteredSeries[0].occurrences.length, 1, 'nonmatching occurrences stay excluded');
assert.equal(core.paginate(Array.from({ length: 50 }), 2, 24).items.length, 24);
assert.equal(core.paginate(Array.from({ length: 50 }), 9, 24).page, 3);
assert.deepEqual(core.sortRecords([
  { id: 'old', title: 'A', checked_on: '2026-08-01' },
  { id: 'new', title: 'Z', checked_on: '2026-08-20' },
], 'checked').map(record => record.id), ['new', 'old']);

const crossingTemporal = { type: 'global-instant', timezone: 'America/Toronto' };
assert.equal(core.zonedCalendarDay('2026-09-11T03:27+00:00', crossingTemporal), '2026-09-10');
assert.match(core.temporalClock('2026-09-11T03:27+00:00', crossingTemporal, 'en-CA').text, /11:27/);
assert.equal(core.zonedCalendarDay('2026-09-11', { type: 'all-day-local-date' }), '2026-09-11');

assert.equal(core.safeHttpUrl(''), '');
assert.equal(core.safeHttpUrl('javascript:alert(1)'), '');
assert.equal(core.safeHttpUrl('/polymythseminars/'), 'https://seminarschools.com/polymythseminars/');
assert.equal(core.safeHttpUrl('https://example.org/rules?q=poetry#entry'), 'https://example.org/rules?q=poetry#entry');
for (const invalid of [
  'not a real page', 'rules.html', 'www.example.org', '//example.org/rules',
  'https:example.org/rules', 'https:///example.org/rules', 'https://',
  'https://example.org:invalid/rules', 'https://user:password@example.org/rules',
  'https://example.org/\nmisleading', 'https://example.org\\misleading', 'javascript:alert(1)'
]) {
  assert.equal(core.safeHttpUrl(invalid), '', `invalid action URL is rejected: ${JSON.stringify(invalid)}`);
  assert.equal(submissions.sourceUrl(invalid), '', `invalid evidence URL is rejected: ${JSON.stringify(invalid)}`);
  assert.equal(submissions.projectSubmission(opportunity, {...verifiedBrief, source_url: invalid}).prompt_status, 'unknown', 'a malformed evidence link cannot validate a prompt');
}
assert.equal(submissions.sourceUrl('/polymythseminars/'), '', 'evidence provenance requires an absolute source URL');

console.log('POLYMYTHCAL DISCOVERY CORE TESTS PASSED');
