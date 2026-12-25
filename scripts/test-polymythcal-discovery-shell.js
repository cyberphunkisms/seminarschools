#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {hasAliasedClass, aliases} = require('./lib/polymythcal-compact-css.cjs');

const ROOT = path.resolve(__dirname, '..');
const assetVersion = JSON.parse(fs.readFileSync(path.join(ROOT, 'RELEASE_MANIFEST.json'), 'utf8')).polymythcal_discovery_asset_version;
const SITE = 'https://seminarschools.com';
const focused = ['writingclub', 'writingkids', 'writingjuniors', 'writingteens', 'writinggrads', 'university', 'philosophy', 'humanities', 'cfps', 'lectures', 'fellowships'];
const surfaces = [
  ['polymythseminars/index.html', '/polymythseminars/', 'en-CA', 'main'],
  ['polymythseminars/fr/index.html', '/polymythseminars/fr/', 'fr-CA', 'main'],
  ['polymythseminars/research/index.html', '/polymythseminars/research/', 'en-CA', 'research'],
  ['polymythseminars/fr/research/index.html', '/polymythseminars/fr/research/', 'fr-CA', 'research'],
  ['polymythseminars/monitoring/index.html', '/polymythseminars/monitoring/', 'en-CA', 'monitoring'],
  ['polymythseminars/fr/monitoring/index.html', '/polymythseminars/fr/monitoring/', 'fr-CA', 'monitoring'],
  ...focused.flatMap(slug => [
    [`${slug}/index.html`, `/${slug}/`, 'en-CA', 'focused'],
    [`${slug}/fr/index.html`, `/${slug}/fr/`, 'fr-CA', 'focused'],
  ])
];

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), 'utf8');
}

const secondaryAlias=aliases.get('pmd-more');
assert(hasAliasedClass(`<details class="pmd-more ${secondaryAlias}">`, 'details','pmd-more'));
assert(!hasAliasedClass('<details class="pmd-more">', 'details','pmd-more'));
assert(!hasAliasedClass(`<details class="pmd-more-extra ${secondaryAlias}">`, 'details','pmd-more'));
assert(!hasAliasedClass(`<span class="pmd-more ${secondaryAlias}">`, 'details','pmd-more'));
for (const [relative, route, language, kind] of surfaces) {
  const html = read(relative);
  assert.match(html, /data-pm-app="discovery-v2"/, `${relative} mounts Discovery v2`);
  assert.doesNotMatch(html, /polymythcal-revamp\.(?:js|css)/, `${relative} has no legacy assets`);
  assert.ok(html.includes(`/css/polymythcal-discovery.min.css?v=${assetVersion}`));
  const coreAt = html.indexOf(`/js/polymythcal-discovery-core.js?v=${assetVersion}`);
  const runtimeAt = html.indexOf(`/js/polymythcal-discovery.min.js?v=${assetVersion}`);
  const policyAt = html.indexOf(`/js/polymythcal-policy.js?v=${assetVersion}`);
  assert.ok(policyAt >= 0 && coreAt > policyAt && runtimeAt > coreAt, `${relative} loads core before runtime`);
  assert.match(html, new RegExp(`<html lang="${language}"`));
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE.replaceAll('.', '\\.')}${route.replaceAll('/', '\\/')}"`));
  const schemaMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(schemaMatch, `${relative} has JSON-LD`);
  const schema = JSON.parse(schemaMatch[1]);
  assert.equal(schema['@type'], 'CollectionPage');
  assert.equal(schema.url, `${SITE}${route}`);
  assert.equal(schema.inLanguage, language);
  assert.ok(schema.name && schema.description);
  if (kind === 'research') {
    assert.match(html, /id="pmdResearchFilters"/);
    assert.match(html, /id="pmdResearchCommonDrawer"/);
    assert.match(html, /id="pmdResearchCommonFilters"/);
    assert.match(html, /data-pmd-research-source="\/polymythseminars\/research\.json"/);
    assert.doesNotMatch(html, /id="pmdCommonFilters"/);
  } else {
    assert.doesNotMatch(html, /id="pmdResearchFilters"/);
    assert.match(html, /data-pmd-source="\/polymythseminars\/(?:browse|watchlist)\.json"/);
  }
  if (kind === 'focused') assert.match(html, /data-pm-route="[a-z]+"/);
  if (kind === 'monitoring') assert.doesNotMatch(html, /"@type":"Event"/);
  const drawerId = kind === 'research' ? 'pmdResearchCommonDrawer' : 'pmdFilterDrawer';
  assert.match(html, new RegExp(`<button[^>]*id="pmdFiltersToggle"[^>]*aria-expanded="false"[^>]*aria-controls="${drawerId}"`), `${relative} exposes the collapsed filters through a labelled button`);
  assert.match(html, new RegExp(`<details[^>]*id="${drawerId}"[^>]*hidden>`), `${relative} starts with one collapsed filter drawer`);
  assert.equal((html.match(/id="pmdSearch"/g) || []).length, 1, `${relative} has one search input`);
  assert(hasAliasedClass(html, "details", "pmd-more"), `${relative} keeps the secondary-tools menu and its CSS alias`);
  for (const id of ['pmdPersonalTools','pmdShare','pmdLanguageLink']) assert.match(html, new RegExp(`id="${id}"`), `${relative} retains ${id}`);
  if (kind === 'focused') {
    const alternate = language === 'fr-CA' ? route.replace(/fr\/$/,'') : route + 'fr/';
    assert.match(html, new RegExp(`id="pmdLanguageLink" href="${SITE.replaceAll('.', '\\.')}${alternate.replaceAll('/', '\\/')}"`), `${relative} switches language within its focused calendar`);
    assert.match(html, /id="polymythContext"/, `${relative} retains its focused description`);
  }
  const fallback = html.match(/<section id="pmdFallback"[^>]*>([\s\S]*?)<\/section>/);
  assert(fallback, `${relative} retains its static listing fallback`);
  const fallbackRows = [...fallback[1].matchAll(/<li>([\s\S]*?)<\/li>/g)];
  for (const [, row] of fallbackRows) {
    assert.doesNotMatch(row, /^<a href="\//, `${relative} never sends a fallback title to an internal record`);
    assert.match(row, /<a href="\/polymythseminars\/(?:fr\/)?events\/[^\"]+\/">[^<]+<\/a>$/, `${relative} keeps the explicit calendar-record link`);
    if (row.startsWith('<a ')) assert.match(row, /^<a href="https:\/\/[^\"]+" target="_blank" rel="noopener noreferrer"/, `${relative} opens the fallback official title in a protected new tab`);
    else assert.match(row, /^<span(?:\s[^>]*)?>/, `${relative} keeps an unavailable official title as plain text`);
  }
  if (kind === 'focused') {
    const noScriptRows = html.match(/<!-- SS_STATIC_EVENTS_START -->([\s\S]*?)<!-- SS_STATIC_EVENTS_END -->/);
    assert(noScriptRows, `${relative} retains its no-JavaScript listings`);
    for (const [, row] of noScriptRows[1].matchAll(/<li>([\s\S]*?)<\/li>/g)) {
      assert.doesNotMatch(row, /^<a href="\//, `${relative} keeps no-JavaScript titles separate from internal record links`);
      assert.match(row, /<a href="\/polymythseminars\/(?:fr\/)?events\/[^\"]+\/">[^<]+<\/a>$/, `${relative} retains explicit no-JavaScript record access`);
      if (row.startsWith('<a ')) assert.match(row, /^<a href="https:\/\/[^\"]+" target="_blank" rel="noopener noreferrer"/, `${relative} protects no-JavaScript external title links`);
    }
  }
}

const runtime = read('js/polymythcal-discovery.js');
for (const call of ['CORE.matchesFacets', 'CORE.facetCounts', 'CORE.sortRecords', 'CORE.compareRecords', 'CORE.groupSeries', 'CORE.paginate']) assert.match(runtime, new RegExp(call.replace('.', '\\.')));
assert.doesNotMatch(runtime, /\.map\(axisMarkup\)/, 'Array.map index must not enter axisMarkup as visibleOptions');
// Exercise both callers: Array.map's index must never be mistaken for an
// options array, whether a family is wrapped in a disclosure or shown directly.
for (const [name, rootId] of [['renderCommonFilters', '#pmdCommonFilters'], ['renderResearchFamilies', '#pmdResearchCommonFilters']]) {
  const definition = runtime.match(new RegExp('  function ' + name + '\\([^]*?\\n  }'));
  assert(definition, `${name} exists`);
  const root = {innerHTML:''};
  const called = [];
  const context = {
    $: selector => selector === rootId ? root : null, $$: () => [], surface:'main',
    COMMON_AXES:['topics','audiences'], MONITORING_AXES:['topics'], axes:new Map([['kind',{}],['places',{}],['topics',{}],['audiences',{}]]),
    axisLabel:key=>key, axisSelectionCount:()=>0, escapeHtml:value=>String(value), tr:en=>en,
    axisMarkup:(...args)=>{ assert.equal(args.length,1,'axisMarkup receives exactly its axis key'); called.push(args[0]); return `<section>${args[0]}</section>`; },
  };
  vm.createContext(context); vm.runInContext(definition[0] + `\n${name}();`,context);
  assert(called.includes('topics') && called.includes('audiences'), `${name} renders the common taxonomy`);
  assert.match(root.innerHTML, /<section>topics<\/section>/);
}
assert.match(runtime, /urlNeedsResearchProjection\(\)/);
assert.match(runtime, /event\.key !== '\/'/);
assert.doesNotMatch(runtime, /ArrowLeft|ArrowRight/);
assert.doesNotMatch(runtime, /source_languages?|identity_key|entry_family|legacyWhat|legacyPlace/);
assert.match(runtime, /sortControl\.hidden = inCalendar/);
assert.match(runtime, /sort\.disabled = inCalendar/);
assert.match(runtime, /relevanceOption\.hidden = !state\.q/);
assert.match(runtime, /relevanceOption\.disabled = !state\.q/);
assert.match(runtime, /!state\.q && state\.sort === 'relevance'/);
assert.match(runtime, /state\.sort = surface === 'monitoring' \? 'checked' : 'soonest'/);
assert.match(runtime, /kind === 'detail' && scope === 'series'/);
assert.match(runtime, /scope === 'series' && kind === 'source'/);
assert.match(runtime, /ACTION_LABELS\[kind\]/);
assert.doesNotMatch(runtime, /scope === 'series'\s*\?\s*COPY\.officialSeries\s*:\s*\(ACTION_LABELS/);

const css = read('css/polymythcal-discovery.css');
assert.match(css, /min-height:\s*44px/);
assert.match(css, /@media \(max-width:\s*47\.5rem\)/);
assert.match(css, /@media \(forced-colors:\s*active\)/);
assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);

const deploy = read('scripts/build-public-deploy.js');
assert.match(deploy, /'js\/polymythcal-revamp\.js'/);
assert.match(deploy, /'css\/polymythcal-revamp\.css'/);

console.log(`POLYMYTHCAL DISCOVERY SHELL TESTS PASSED — ${surfaces.length} routes`);
