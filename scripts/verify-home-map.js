#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('node:assert/strict');
const {
  assertGeometryVersionScheme,
  geometryExemptionForRelativeHtmlPath,
} = require('./lib/geometry-asset-version');
const root = path.resolve(__dirname, '..');
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const footer = fs.readFileSync(path.join(root, 'js', 'footer.js'), 'utf8');
const indra = fs.readFileSync(path.join(root, 'js', 'indra.js'), 'utf8');
const geometryContracts = JSON.parse(fs.readFileSync(path.join(root, 'data', 'geometry-route-contracts.json'), 'utf8'));
assertGeometryVersionScheme(geometryContracts);
const failures = [];

function check(ok, label) {
  process.stdout.write((ok ? 'PASS  ' : 'FAIL  ') + label + '\n');
  if (!ok) failures.push(label);
}

const escapeAsset = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasAssetTag = (html, asset) => new RegExp(`<[^>]+${escapeAsset(asset)}(?:\\?[^"']*)?["'][^>]*>`, 'i').test(html);
const projectsOnly = process.argv.includes('--projects-only');
const geometryScopeDefects = [];
const geometryScopeStats = { included: 0, star: 0, control: 0 };
const geometryFiles = projectsOnly
  ? require('../release/r105-project-branches/manifest.json').files
    .filter(row => row.path.endsWith('.html')).map(row => path.join(root, row.path))
  : require('./lib/current-html-files').currentHtmlFiles(root);
for (const file of geometryFiles) {
  const relative = path.relative(root, file).replace(/\\/g, '/');
  if (relative === geometryContracts.coverage.non_page_exception) continue;
  const html = fs.readFileSync(file, 'utf8');
  const body = (html.match(/<body\b[^>]*>/i) || [''])[0];
  const exemption = geometryExemptionForRelativeHtmlPath(geometryContracts, relative);
  if (exemption) {
    const expectedMarker = `${geometryContracts.coverage.exemption_attribute}="${exemption}"`;
    if (!body.includes(expectedMarker)) geometryScopeDefects.push(`${relative}: missing ${expectedMarker}`);
    if (/\bdata-(?:geometry(?:-[\w-]+)?|indra-(?:intensity|fade-source))\s*=/i.test(body)) geometryScopeDefects.push(`${relative}: exempt body retains shared geometry`);
    for (const asset of ['/js/mandala.js', '/js/indra.js']) {
      if (hasAssetTag(html, asset)) geometryScopeDefects.push(`${relative}: exempt page loads ${asset}`);
    }
    if (exemption === geometryContracts.coverage.star_page_exemption_value) geometryScopeStats.star += 1;
    else if (exemption === geometryContracts.coverage.control_page_exemption_value) geometryScopeStats.control += 1;
  } else {
    geometryScopeStats.included += 1;
    if (body.includes(geometryContracts.coverage.exemption_attribute)) geometryScopeDefects.push(`${relative}: included page is marked exempt`);
    if (!/\bdata-geometry=["']indra-web["']/.test(body)) geometryScopeDefects.push(`${relative}: included page lacks data-geometry`);
    for (const asset of ['/css/alive.css', '/js/mandala.js', '/js/indra.js']) {
      if (!hasAssetTag(html, asset)) geometryScopeDefects.push(`${relative}: included page lacks ${asset}`);
    }
  }
}
if (!projectsOnly) {
  if (geometryScopeStats.star !== Number(geometryContracts.coverage.expected_current_star_pages)) geometryScopeDefects.push(`expected ${geometryContracts.coverage.expected_current_star_pages} star pages, found ${geometryScopeStats.star}`);
  if (geometryScopeStats.control !== Number(geometryContracts.coverage.expected_current_control_pages_source)) geometryScopeDefects.push(`expected ${geometryContracts.coverage.expected_current_control_pages_source} source controls, found ${geometryScopeStats.control}`);
}
const geometrySummary = projectsOnly
  ? `all ${geometryScopeStats.included} changed source and public pages retain shared geometry`
  : `central geometry scope covers ${geometryScopeStats.included} included pages and exempts exactly ${geometryScopeStats.star} star pages plus ${geometryScopeStats.control} source control`;
check(geometryScopeDefects.length === 0, geometrySummary);
if (geometryScopeDefects.length) geometryScopeDefects.slice(0, 20).forEach(defect => console.error('      ' + defect));

const dataOf = html => JSON.parse(html.match(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/)[1]);
const data = dataOf(home);
const { createNavigator } = require('../js/homepage-web');
const { getHomeData, readCatalogue, renderHomeData } = require('./build-project-catalogue');
const nav = createNavigator(data);
const r105 = process.argv.includes('--r105');
const historicalLinks = r105 || process.argv.includes('--historical-links');
const { catalogue } = readCatalogue({r105});
const records = catalogue.flatMap(section => section.entries);

check(home.includes('data-homepage-contract="branching-project-tree-v3"'), 'the branching homepage contract is explicit');
check(JSON.stringify(data) === JSON.stringify(require('./revise-home.cjs').teachingBranches(getHomeData(catalogue), {historicalLinks})), 'the homepage tree is generated from the current public catalogue');
check(data.nodes.filter(node => node.catalogueId).length === records.length, 'every catalogue entry appears once');
check(nav.nodes.get(data.root).children.filter(id => id !== data.about).length === 6, 'the explorer opens with six work branches');
check(home.includes('href="/projects/about/"') && home.includes('aria-label="Contact and professional links"') &&
  home.includes('href="/saul/"') && /href="mailto:[^"]+"/.test(home) && /href="tel:[^"]+"/.test(home),
  'About, professional links and contact remain available');
check((home.match(/<aside class="home-leizu-offer"/g) || []).length === 1 &&
  home.includes('href="/leizu/#free-trial"'), 'one homepage tuition offer retains its trial action');
check(home.includes('href="/leizu/intake/?source=trial"') &&
  home.indexOf('<aside class="home-leizu-offer"') < home.indexOf('<header class="home-intro"'),
  'the free class has a direct intake link at the top of the homepage');
for (const prefix of ['', 'public/']) {
  const landing = fs.readFileSync(path.join(root, prefix, 'index.html'), 'utf8');
  const game = fs.readFileSync(path.join(root, prefix, 'bb/index.html'), 'utf8');
  check(!landing.includes('id="bb-home-title"') && !landing.includes('/bookwormcard/pdf/books/') &&
    game.includes('href="/bbinvite/"') && game.includes('id="burrow-print-title"') &&
    (game.match(/href="\/bookwormcard\/pdf\/books\//g) || []).length === 3,
    (prefix || 'source ') + 'character maker and three print editions belong on the game page');
  for (const href of ['/teaching/', '/teacherresources/', '/modules/', '/search/', ...(historicalLinks ? ['/modules/#film', '/modules/#fiction'] : ['/modules/english/#film', '/modules/english/#fiction'])]) {
    assert(landing.includes('href="' + href + '"'), 'Missing entry point ' + href);
  }
}

for (const record of records) {
  const node = nav.nodes.get(record.id);
  assert(node?.label === record.title && node.description === record.summary && node.href === record.page, record.id);
  assert(home.includes('href="' + record.page.replace(/&/g, '&amp;') + '"'), record.id + ' missing from the no-script tree');
}
for (const branch of [
  ['section-teaching', 'learning-modules', 'lessons-english', 'film-scenes'],
  ['section-teaching', 'learning-modules', 'lessons-english', 'short-fiction'],
  ['section-teaching', 'learning-modules', 'lessons-geography', 'explore-canada'],
  ['section-teaching', 'teacher-resources', 'ai-teacher-resources'],
  ['section-teaching', 'learning-modules', 'lessons-art', 'ap-art-history-gallery'],
  ['section-games', 'bookworm-burrows', 'bb-first-letters'],
  ['section-games', 'bookworm-burrows', 'bb-campaigns', 'studio-qibla'],
  ['section-games', 'bookworm-burrows', 'bb-make-belief', 'bbmb-plane-crash'],
  ['section-games', 'dominus-mundi', 'scramble-for-africa'],
  ['section-programmes', 'the-agora', 'sabachtan-seminar'],
  ['section-research', 'polymorphousmythology', 'polymyth-coherence', 'coherence-development'],
]) {
  assert.deepEqual(nav.path(branch.at(-1)).map(node => node.id), [data.root, ...branch]);
}
const subjects = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/student-library.json'), 'utf8')).subjects);
assert.deepEqual(nav.nodes.get('learning-modules').children, subjects.map(id => 'lessons-' + id));
check(nav.nodes.get('module-timeline').access === 'Class access' && nav.parents.get('module-timeline') === 'section-teaching',
  'the class timeline sits outside the public lesson subjects');
assert.equal(nav.nodes.get('ap-art-history-gallery').href, '/modules/aparthistory/gallery/');
assert.equal(nav.nodes.get('bb-first-letters').href, '/bbinvite/');
// The explicitly editable-only public projection deliberately excludes the
// native module/AP Art History trees. Check exact source ownership here; the
// assembled native release separately checks every destination and fragment.
const editableOnly=process.env.SS_RELEASE_ARTIFACT_PROFILE==='editable-authoring';
const nativeOnlyRoutes=new Set(['modules/index.html','modules/english/index.html','modules/esl/index.html','modules/media/index.html','modules/geography/index.html','modules/history/index.html','modules/art/index.html','modules/economics/index.html','modules/law/index.html','modules/philosophy/index.html','modules/politics/index.html','modules/science/index.html','modules/sociology/index.html','aparthistory/index.html','modules/aparthistory/gallery/index.html','modules/cgc1w/index.html']);
if(editableOnly)require('./lib/release-artifact-profile.cjs').releaseArtifactProfile(root,'editable-authoring');
let nativeOnlyCount=0;
for (const node of data.nodes) {
  assert(nav.open(node.id));
  assert.equal(nav.activeId(), node.id);
  for (const ancestor of nav.path().slice(1).reverse()) assert.equal(nav.stepUp(), ancestor.id);
  assert.equal(nav.activeId(), data.root);
  if (!node.href || node.access === 'Class access') continue;
  const route = node.href.split(/[?#]/, 1)[0];
  const target = path.join(root, 'public', route.slice(1), route.endsWith('/') ? 'index.html' : '');
  const relative=path.relative(path.join(root,'public'),target).split(path.sep).join('/');
  if(!fs.statSync(target,{throwIfNoEntry:false})?.isFile()&&editableOnly&&nativeOnlyRoutes.has(relative)){
    assert(fs.statSync(path.join(root,relative),{throwIfNoEntry:false})?.isFile(),node.id+' missing native-owned source');
    nativeOnlyCount++;
  }else assert(fs.statSync(target, { throwIfNoEntry: false })?.isFile(), node.id + ' must point to a deployed file');
}
nav.restore(new URLSearchParams('web=teacher-resources&project=ai-teacher-resources'));
assert.equal(nav.activeId(), 'ai-teacher-resources');
assert.equal(nav.toggle('section-teaching'), true);
assert.equal(nav.activeId(), data.root);
assert.equal(nav.open('missing-project'), false);
for (const malformed of [
  { ...data, nodes: [...data.nodes, data.nodes[0]] },
  { ...data, nodes: data.nodes.map(node => node.id === data.root ? { ...node, children: [...node.children, data.root] } : node) },
  { ...data, nodes: [...data.nodes, { id: 'orphan', children: [] }] },
]) {
  assert.throws(() => createNavigator(malformed));
}
check(true, 'nested paths, legacy share links, destination ownership and malformed data checks passed'+(nativeOnlyCount?' (editable projection: '+nativeOnlyCount+' native-only references verified as source; native final gate checks actual public links)':''));

const js = fs.readFileSync(path.join(root, 'js/homepage-web.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/project-branches.css'), 'utf8');
check(home.includes('<canvas class="branch-stems" aria-hidden="true"></canvas>') && home.includes('id="branch-list"'),
  'the stems are decorative and the branches have native controls');
check(css.includes('prefers-reduced-motion: reduce') && css.includes('forced-colors: active'), 'the stylesheet respects user display preferences');
check(home.includes('HOME_WEB_FALLBACK_START') && home.includes('<details><summary>Teaching</summary>'),
  'the no-script directory retains nested categories');
check(renderHomeData(home, data) === home, 'homepage data and fallback generation are idempotent');
new vm.Script(js, { filename: 'homepage-web.js' });

for (const token of ['/polymythcommons/', '/polymythlib/', '/aa/', '/agora/#sabachtan']) {
  check(footer.includes(token), 'shared footer includes ' + token);
}

const inlineScripts = [...home.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter(match => !/application\/(?:ld\+)?json/i.test(match[1]))
  .map(match => match[2])
  .filter(source => source.trim());
for (let index = 0; index < inlineScripts.length; index += 1) {
  try {
    new vm.Script(inlineScripts[index], { filename: 'index-inline-' + index + '.js' });
  } catch (error) {
    failures.push('inline script ' + index + ' has invalid JavaScript: ' + error.message);
  }
}
check(!failures.some(item => item.startsWith('inline script')), 'homepage inline JavaScript parses');

check(
  indra.includes('data-indra-intensity')
    && indra.includes("getPropertyValue('--indra-opacity')")
    && indra.includes("layer.style.setProperty('--indra-opacity-resolved'"),
  'Indra accepts bounded page-specific intensity',
);
check(!/setInterval\s*\(/.test(indra) && /panPointerId === null/.test(indra) && /panSurface\(event\.target\)/.test(indra), 'Indra has no idle or ambient pointer animation loop; pressed pan surfaces remain responsive');

const publicHome = path.join(root, 'public', 'index.html');
if (fs.existsSync(publicHome)) {
  const deployed = fs.readFileSync(publicHome, 'utf8');
  check(JSON.stringify(dataOf(deployed)) === JSON.stringify(data), 'source and deployable homepage share the exact project tree');
  for (const file of ['css/project-branches.css', 'js/homepage-web.js', 'css/revised-home.css']) {
    assert(fs.readFileSync(path.join(root, file)).equals(fs.readFileSync(path.join(root, 'public', file))), file);
  }
}

if (failures.length) {
  console.error('\n' + failures.length + ' homepage redesign check(s) failed.');
  process.exit(1);
}
console.log('\nHomepage project tree guard passed.');
