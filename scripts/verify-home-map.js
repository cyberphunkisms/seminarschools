#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { isGeneratedDependencyDirectory } = require('./repository-walk-policy');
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

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'public' || entry.name === 'fixtures' || entry.name.startsWith('.')
        || isGeneratedDependencyDirectory(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const escapeAsset = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasAssetTag = (html, asset) => new RegExp(`<[^>]+${escapeAsset(asset)}(?:\\?[^"']*)?["'][^>]*>`, 'i').test(html);
const geometryScopeDefects = [];
const geometryScopeStats = { included: 0, star: 0, control: 0 };
for (const file of require('./lib/current-html-files').currentHtmlFiles(root)) {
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
if (geometryScopeStats.star !== Number(geometryContracts.coverage.expected_current_star_pages)) geometryScopeDefects.push(`expected ${geometryContracts.coverage.expected_current_star_pages} star pages, found ${geometryScopeStats.star}`);
if (geometryScopeStats.control !== Number(geometryContracts.coverage.expected_current_control_pages_source)) geometryScopeDefects.push(`expected ${geometryContracts.coverage.expected_current_control_pages_source} source controls, found ${geometryScopeStats.control}`);
check(geometryScopeDefects.length === 0, `central geometry scope covers ${geometryScopeStats.included} included pages and exempts exactly ${geometryScopeStats.star} star pages plus ${geometryScopeStats.control} source control`);
if (geometryScopeDefects.length) geometryScopeDefects.slice(0, 20).forEach(defect => console.error('      ' + defect));

const cardStart = home.indexOf('<header class="business-card"');
const cardEnd = home.indexOf('</header>', cardStart);
const card = cardStart >= 0 && cardEnd > cardStart ? home.slice(cardStart, cardEnd) : '';

check(home.includes('data-homepage-contract="business-card-project-web-v2"'), 'current homepage contract is explicit');
for (const token of [
  'Saul Karim Nassau',
  'Educator &amp; Director',
  'Education · Research · Public Programs',
  'MA Philosophy · Toronto + Online',
  '416-771-0382',
  'saulnassau@protonmail.com',
  'href="/saul/"',
  'Explore the web',
]) check(card.includes(token), 'business card includes ' + token);
check(!card.includes('Reviews'), 'business card excludes Reviews');

const dataMatch = home.match(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/);
const data = dataMatch ? JSON.parse(dataMatch[1]) : null;
check(Boolean(data), 'homepage embeds its generated hierarchical catalogue data');
const {createNavigator} = require('../js/homepage-web');
const {readCatalogue, refreshHomeWeb} = require('./build-project-catalogue');
const {buildHomeWeb} = require('./lib/homepage-web-data');
const nav = createNavigator(data);
const records = readCatalogue().catalogue.flatMap(section => section.entries);
check(nav.visible().length === 7, 'the initial web contains seven subject categories');
check(data.nodes.filter(node => node.catalogueId).length === records.length && records.length === 101,
  'all 101 catalogue entries appear once in the homepage hierarchy');
for (const record of records) {
  const node=nav.nodes.get(record.id);
  check(node && node.label===record.title && node.description===record.summary && node.href===record.page,
    record.id+' preserves its canonical title, description and destination');
}
const expectedPaths = [
  ['section-teaching','teacher-resources','ai-teacher-resources'],
  ['section-games','bookworm-burrows','bb-campaigns','studio-qibla'],
  ['section-games','bookworm-burrows','bb-make-belief','bbmb-plane-crash'],
  ['section-games','dominus-mundi','scramble-for-africa'],
  ['section-programmes','the-agora','sabachtan-seminar'],
  ['section-research','polymorphousmythology','polymyth-coherence','coherence-development'],
];
for (const branch of expectedPaths) {
  check(JSON.stringify(nav.path(branch.at(-1)).map(node=>node.id))===JSON.stringify(['home',...branch]),
    'nested route '+branch.join(' / '));
}
for (const node of data.nodes) {
  nav.open(node.id);
  const group=nav.state.groupId;
  if (!node.children.length) {
    check(nav.state.selectedId===node.id && nav.visible().some(item=>item.id===node.id),node.id+' opens in its parent branch');
    nav.clear();
    check(nav.state.groupId===group && nav.state.selectedId===null,node.id+' clears without leaving its parent');
  }
  let steps=0;
  while(nav.back()) {if(++steps>data.nodes.length)throw Error('Back navigation cycle');}
  check(nav.state.groupId==='home' && nav.state.selectedId===null,node.id+' returns to all categories');
}
const beforeInvalid=JSON.stringify(nav.state);
check(nav.open('missing-project')===false && JSON.stringify(nav.state)===beforeInvalid,'an unknown project cannot corrupt the navigation state');
for (const malformed of [
  {...data,nodes:[...data.nodes,data.nodes[0]]},
  {...data,nodes:data.nodes.map(node=>node.id==='home'?{...node,children:[...node.children,'home']}:node)},
  {...data,nodes:[...data.nodes,{id:'orphan',children:[]}]},
]) {
  let rejected=false;try{createNavigator(malformed);}catch{rejected=true;}
  check(rejected,'duplicate, cyclic or unreachable navigation data is rejected');
}
for(const node of data.nodes) {
  if(!node.href)continue;
  const route=node.href.split(/[?#]/,1)[0];
  const target=path.join(root,route.slice(1),route.endsWith('/')?'index.html':'');
  check(fs.statSync(target,{throwIfNoEntry:false})?.isFile(),node.id+' points to an existing public page');
}
const js=fs.readFileSync(path.join(root,'js/homepage-web.js'),'utf8');
const css=fs.readFileSync(path.join(root,'css/seminar-schools-home.css'),'utf8');
check(home.includes('aria-hidden="true" focusable="false"'),'the visual web keeps its native text-control equivalent');
check(home.includes('id="webBreadcrumbs"')&&home.includes('id="webBack"'),'the nested web has breadcrumb and parent navigation');
check(home.includes('data-preview-layout="stacked-max-content"'),'the shared preview retains its stable stacked layout');
check(js.includes("article.toggleAttribute('inert',!active)")&&js.includes('control.tabIndex=active?0:-1'),'inactive preview controls are removed from interaction');
check(js.includes("button.type='button'")&&js.includes("button.addEventListener('click'"),'category and project navigation use native buttons');
check(js.includes("event.key==='Escape'")&&js.includes('goBack(true)'),'Escape clears a preview or returns to its parent');
check(!/addEventListener\(['"](?:mouseenter|mouseover|pointerenter|mousemove|pointermove)/.test(js),'hover never changes categories or selection');
check(js.includes('win.history.replaceState')&&js.includes("initial.searchParams.get('web')"),'the current branch can be copied and restored from its URL');
check(home.includes('HOME_WEB_FALLBACK_START')&&home.includes('<details><summary>Teaching</summary>'),'the no-script directory retains nested categories');
for (const record of records) check(home.includes('href="'+record.page.replace(/&/g,'&amp;')+'"'),record.id+' remains available without JavaScript');
check(css.includes('.web-breadcrumbs')&&css.includes('flex-wrap:wrap')&&css.includes('min-height:44px'),'the category path wraps with usable controls');
const beforeBuild=fs.readFileSync(path.join(root,'index.html'));
refreshHomeWeb();
check(beforeBuild.equals(fs.readFileSync(path.join(root,'index.html'))),'homepage data and fallback generation are idempotent');
try {new vm.Script(js,{filename:'homepage-web.js'});check(true,'homepage web JavaScript parses');}catch(error){check(false,error.message);}

for (const forbidden of [
  'Open Polymythcal',
  'priority:true',
  'class="path-card featured"',
  "selectNode(NODES.find(n=>n.id==='calendar')",
  "window.location.assign(n.href)",
  'id="mapRail"',
  'Choose a jewel',
]) check(!home.includes(forbidden), 'homepage does not restore ' + forbidden);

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
  check(fs.readFileSync(publicHome).equals(fs.readFileSync(path.join(root, 'index.html'))), 'source and deployable homepage are byte-identical');
}

if (failures.length) {
  console.error('\n' + failures.length + ' homepage redesign check(s) failed.');
  process.exit(1);
}
console.log('\nHomepage business-card and nested-project-web guard passed.');
