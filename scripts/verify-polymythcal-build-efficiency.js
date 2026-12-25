#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const {
  currentTorontoDate,
  dateOneYearAfter,
  resolveSiteBuildDate,
  torontoDateFromTimestamp,
} = require('./polymythcal-build-date');

const ROOT = path.resolve(__dirname, '..');
const failures = [];
const warnings = [];
const fail = message => failures.push(message);
const read = relative => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const bytes = relative => fs.readFileSync(path.join(ROOT, relative));
const exists = relative => fs.existsSync(path.join(ROOT, relative));
const same = (left, right) => exists(left) && exists(right) && bytes(left).equals(bytes(right));
const sha = relative => crypto.createHash('sha256').update(bytes(relative)).digest('hex');

if (torontoDateFromTimestamp('2026-07-24T03:59:59Z') !== '2026-07-23'
  || torontoDateFromTimestamp('2026-07-24T04:00:00Z') !== '2026-07-24') {
  fail('shared Toronto build clock fails the UTC-midnight boundary regression');
}
if (resolveSiteBuildDate({root: ROOT, override: null}) !== currentTorontoDate()) fail('shared site build date is not current in Toronto');
if (resolveSiteBuildDate({root: ROOT, override: '2026-02-03'}) !== '2026-02-03') fail('SITE_BUILD_DATE override is not deterministic');
if (dateOneYearAfter('2024-02-29') !== '2025-03-01') fail('calendar-year horizon rollover changed');

const releaseId = read('RELEASE_ID.txt').trim();
const release = JSON.parse(read('RELEASE_MANIFEST.json'));
const buildManifest = JSON.parse(read('data/polymythcal-build-manifest.json'));
const canonicalText = read('data/polymyth-seminar-events.json');
const canonical = JSON.parse(canonicalText);
const mirrorText = read('polymythseminars/events.json');
const browseTransfer = 'polymythseminars/browse-compact-v2.json';
const browseBytes = bytes(browseTransfer);
const browse = JSON.parse(read('polymythseminars/browse.json'));
const watchlist = JSON.parse(read('polymythseminars/watchlist.json'));
const watchTransfer = 'polymythseminars/watchlist-compact-v3.json';
if (JSON.stringify(require('../js/polymythcal-discovery-core').decodeWatchlistTransport(JSON.parse(read(watchTransfer))))!==JSON.stringify(watchlist))fail('compact monitoring differs from legacy');
if(Buffer.byteLength(read(watchTransfer))>240000)fail('compact monitoring exceeds 240 KB');
const surfaces = JSON.parse(read('data/polymythcal-publication-surfaces.json'));
const chronology = browse.events || [];
const monitored = watchlist.items || [];

if (release.release_id !== releaseId) fail('RELEASE_ID.txt and RELEASE_MANIFEST.json disagree');
if (!/^[0-9]{8}-[a-z0-9-]+$/.test(String(release.polymythcal_asset_version || ''))) fail('release lacks a valid Polymythcal asset version');
if (canonicalText !== mirrorText) fail('private canonical mirrors are not byte-identical');
const expectedInventory = require('./lib/polymythcal-inventory-contract').currentInventoryCounts(ROOT, canonical);
if (chronology.length !== expectedInventory.chronology || monitored.length !== expectedInventory.watchlist) fail('publication counts differ from canonical classification');
if (browse._schema !== 'polymythcal-discovery-v2' || watchlist._schema !== 'polymythcal-watchlist-v2') fail('public projection schema is stale');
if (surfaces.schema !== 'polymythcal-publication-surfaces-v2') fail('publication-surface schema is stale');
const chronologyIds = new Set(chronology.map(event => event.id));
const watchlistIds = new Set(monitored.map(event => event.id));
if ([...chronologyIds].some(id => watchlistIds.has(id))) fail('chronology and monitoring overlap');
if (chronologyIds.size + watchlistIds.size !== canonical.events.length) fail('publication surfaces are not a complete unique partition');
const exactReason = JSON.stringify({
  code: 'monitoring-marker',
  detail: 'Displayed date is a monitoring marker, not a confirmed event or deadline date.',
});
if (Object.keys(surfaces.reasons || {}).length !== monitored.length
  || [...watchlistIds].some(id => JSON.stringify(surfaces.reasons?.[id]) !== exactReason)) {
  fail('monitoring-marker reasons are not exact');
}
if (monitored.some(item => Object.hasOwn(item, 'date') || Object.hasOwn(item, 'end_date'))) fail('monitoring payload exposes invented chronology dates');
if (browseBytes.length > 3250000) fail(`browse projection exceeds 3.25 MB (${browseBytes.length})`);
const browseGzip = zlib.gzipSync(browseBytes, {level: 9}).length;
if (browseGzip > 360000) fail(`browse projection exceeds 360 KB gzip (${browseGzip})`);

if (buildManifest.release_id !== releaseId || buildManifest.record_count !== canonical.events.length) fail('build manifest release/canonical count is stale');
if (buildManifest.chronology_count !== chronology.length || buildManifest.watchlist_count !== monitored.length) fail('build manifest publication counts are stale');
if (buildManifest.canonical_data_sha256 !== sha('data/polymyth-seminar-events.json')) fail('build manifest canonical hash is stale');
if (buildManifest.browser_payload_sha256 !== sha(browseTransfer)) fail('build manifest browse hash is stale');
if (buildManifest.browser_payload_raw_bytes !== browseBytes.length || buildManifest.browser_payload_gzip_bytes !== browseGzip) fail('build manifest browse sizes are stale');

const shell = read('polymythseminars/index.html');
const shellBytes = Buffer.byteLength(shell, 'utf8');
if (!shell.includes('id="pmdSearch"') || !shell.includes('id="pmdList"') || !shell.includes('/js/polymythcal-discovery.min.js')) fail('main calendar is not the Discovery v2 shell');
if (!shell.includes('/css/polymythcal-discovery.min.css') || !shell.includes('data-pmd-surface="main"')) fail('main calendar lacks the Discovery v2 styling/surface contract');
if (shell.includes('id="eventsContainer"') || shell.includes('id="events-fallback"') || shell.includes('/js/polymythcal-revamp.js')) fail('main calendar retains the legacy embedded/filter-wall application');
if (shellBytes >= 100000) fail(`main calendar shell exceeds 100 KB (${shellBytes})`);

for (const [relative, surface, language] of [
  ['polymythseminars/index.html', 'main', 'en-CA'],
  ['polymythseminars/fr/index.html', 'main', 'fr-CA'],
  ['polymythseminars/research/index.html', 'research', 'en-CA'],
  ['polymythseminars/fr/research/index.html', 'research', 'fr-CA'],
  ['polymythseminars/monitoring/index.html', 'monitoring', 'en-CA'],
  ['polymythseminars/fr/monitoring/index.html', 'monitoring', 'fr-CA'],
]) {
  if (!exists(relative)) { fail(`${relative} is missing`); continue; }
  const page = read(relative);
  if (!page.includes(`lang="${language}"`) || !page.includes(`data-pmd-surface="${surface}"`)) fail(`${relative} has the wrong locale or surface`);
  if (!page.includes('/js/polymythcal-discovery.min.js') || Buffer.byteLength(page, 'utf8') >= 100000) fail(`${relative} is not a lightweight shared discovery shell`);
  if (surface === 'research' && (!page.includes('id="pmdFacetSearch"') || !page.includes('id="pmdResearchFilters"'))) fail(`${relative} lacks connected Research controls`);
  if (surface === 'monitoring' && (!page.includes('/polymythseminars/watchlist.json')||!page.includes('/polymythseminars/watchlist-compact-v3.json'))) fail(`${relative} lacks the date-free monitoring source`);
}

const focusedRoutes = ['writingclub','writingkids','writingjuniors','writingteens','writinggrads','university','philosophy','humanities','cfps','lectures','fellowships'];
for (const slug of focusedRoutes) {
  const relative = `${slug}/index.html`;
  if (!exists(relative)) { fail(`${relative} is missing`); continue; }
  const page = read(relative);
  const canonicalUrl = page.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
  if (canonicalUrl !== `https://seminarschools.com/${slug}/`) fail(`${slug} canonical URL is stale`);
  if (!page.includes('data-pmd-browse-transport="/polymythseminars/browse-compact-v2.json"')) fail(`${slug} lacks compact chronology transport`);
  if (!page.includes(`data-pm-route="${slug}"`) || !page.includes('id="pmdList"') || !page.includes('/js/polymythcal-discovery.min.js')) fail(`${slug} does not use the shared route-restricted Discovery v2 shell`);
  // The public publisher adds a deterministic, cited epigraph after the
  // source copy. Compare the authorized rendered bytes, not the raw source.
  const { epigraphPageKind, withPageEpigraph } = require('./lib/page-epigraphs.mjs');
  const sourceBytes = bytes(relative);
  const expectedBytes = epigraphPageKind(relative, page) === 'page'
    ? Buffer.from(withPageEpigraph(page, relative), 'utf8')
    : sourceBytes;
  if (!exists(`public/${relative}`) || !bytes(`public/${relative}`).equals(expectedBytes)) {
    fail(`${slug} source/public rendered mirror differs`);
  }
}

const missingDetails = chronology.filter(event => !exists(`polymythseminars/events/${event.id}/index.html`));
const missingIcs = chronology.filter(event => !exists(`polymythseminars/ics/${event.id}.ics`));
if (missingDetails.length) fail(`${missingDetails.length} chronology detail pages are missing`);
if (missingIcs.length) fail(`${missingIcs.length} chronology ICS files are missing`);
const missingWatchDetails = monitored.filter(event => !exists(`polymythseminars/events/${event.id}/index.html`) || !exists(`public/polymythseminars/events/${event.id}/index.html`));
// The public publisher preserves only explicitly reviewed, byte-exact empty
// legacy calendars. Keep every other monitoring ICS blocked.
const { loadActivePreservedDownloads, verifyActivePreservedDownloads } = require('./lib/preserved-public-downloads');
const preservedDownloads = loadActivePreservedDownloads(ROOT);
for (const failure of verifyActivePreservedDownloads(ROOT, path.join(ROOT, 'public'))) fail(failure);
const EMPTY_UNDATED_FEED = Buffer.from('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Seminar Schools//Polymythcal//EN\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:Date not yet announced\r\nEND:VCALENDAR\r\n');
const leakedIcs = monitored.filter(event => {
  const rel = `polymythseminars/ics/${event.id}.ics`;
  const published = `public/${rel}`;
  if (!exists(published)) return false;
  const row = preservedDownloads.get(rel);
  return !(row?.kind === 'undated-feed-placeholder'
    && bytes(row.source).equals(EMPTY_UNDATED_FEED)
    && bytes(published).equals(EMPTY_UNDATED_FEED));
});
const invalidWatchDetails = monitored.filter(event => {
  const relative = `public/polymythseminars/events/${event.id}/index.html`;
  if (!exists(relative)) return false;
  const detail = read(relative);
  return !detail.includes('data-publication-surface="watchlist"')
    || /<time\s+datetime=/i.test(detail.match(/<dl class="pm-event-facts">([\s\S]*?)<\/dl>/)?.[1] || '')
    || detail.includes(`/polymythseminars/ics/${event.id}.ics`)
    || /"@type"\s*:\s*"Event"/.test(detail);
});
if (missingWatchDetails.length || invalidWatchDetails.length || leakedIcs.length) {
  fail(`monitoring publication boundary changed (${missingWatchDetails.length} missing details, ${invalidWatchDetails.length} dated details, ${leakedIcs.length} ICS)`);
}
if (exists('public/polymythseminars/events.json')) fail('private canonical corpus is present in public/');
if (!same(browseTransfer, 'public/' + browseTransfer)) fail('public chronology transfer differs from source');
if (!same('polymythseminars/browse.json', 'public/polymythseminars/browse.json')) fail('public browse projection differs from source');
if (!same(watchTransfer, 'public/'+watchTransfer)) fail('public compact monitoring differs from source');
if (!same('polymythseminars/watchlist.json', 'public/polymythseminars/watchlist.json')) fail('public monitoring projection differs from source');

const pkg = JSON.parse(read('package.json'));
const build = String(pkg.scripts?.['build:locked'] || '');
// Match complete executable steps, not substrings of the delegation
// assertion's quoted arguments near the very beginning of the build.
const buildSteps = build.split(' && ');
const firstPayloadIndex = buildSteps.indexOf('node scripts/build-polymythcal-browser-payload.js');
const secondPayloadIndex = buildSteps.lastIndexOf('node scripts/build-polymythcal-browser-payload.js');
const finalLocalizationIndex = Math.max(
  buildSteps.lastIndexOf('node scripts/run-python.js scripts/build-audit45-localized-routes.py'),
  buildSteps.lastIndexOf('node scripts/apply-audit49-metadata-hygiene.js'),
);
const orderedBuildIndexes = [
  buildSteps.indexOf('node scripts/run-python.js scripts/apply-audit45-language-model.py'),
  firstPayloadIndex,
  buildSteps.indexOf('node scripts/run-python.js scripts/build-polymythcal-audit13.py'),
  buildSteps.indexOf('node scripts/build-search-pages.js'),
  buildSteps.indexOf('node scripts/run-python.js scripts/build-polymythcal-feeds.py'),
  secondPayloadIndex,
  finalLocalizationIndex,
  buildSteps.lastIndexOf('node scripts/build-polymythcal-discovery-site.js'),
  buildSteps.lastIndexOf('node scripts/build-writing-shortcuts.js'),
  buildSteps.lastIndexOf('node scripts/build-academic-shortcuts.js'),
  buildSteps.lastIndexOf('node scripts/apply-sitewide-keyboard-link.js'),
  buildSteps.lastIndexOf('node scripts/prepare-final-authoring-sources.cjs'),
  buildSteps.lastIndexOf('node scripts/update-release-asset-identity.js'),
  buildSteps.lastIndexOf('node scripts/update-polymythcal-build-manifest.js'),
  buildSteps.lastIndexOf('node scripts/build-public-deploy.js'),
];
if (orderedBuildIndexes.some((index, position) => index < 0 || (position && index <= orderedBuildIndexes[position - 1]))) {
  fail('canonical build omits or misorders the Discovery v2 truth/site/identity/public sequence');
}
if (buildSteps.filter(step => step === 'node scripts/build-polymythcal-browser-payload.js').length !== 2 || firstPayloadIndex === secondPayloadIndex) fail('canonical build must generate the safe projection before pages and again at fixed point');
if (!build.includes('verify-polymythcal-discovery-v2.js')) fail('canonical build lacks the Discovery v2 release gate');
const expectedEntrypoint = 'node scripts/run-python.js scripts/run-with-build-lock.py -- npm run build:locked';
const lockedSteps = build.split(' && ');
const lockedPrefix = [
  'node scripts/run-python.js scripts/assert-build-lock.py',
  'node scripts/restore-upload-source.cjs',
  'node release/ielts-rubric-successor/publish.cjs authoring',
  'node scripts/assert-canonical-build-delegation.js "node scripts/run-python.js scripts/build-polymythcal-audit13.py" "node scripts/build-search-pages.js"',
];
const refreshInventory = 'node scripts/refresh-prebuilt-inventory.cjs';
if (pkg.scripts?.build !== expectedEntrypoint
    || lockedPrefix.some((step,index) => lockedSteps[index] !== step)
    || lockedSteps.at(-1) !== refreshInventory
    || [...lockedPrefix,refreshInventory].some(step => lockedSteps.filter(value => value === step).length !== 1)) {
  fail('production build writers do not run in the required locked order');
}
if (build.includes('update-polymythcal-editable-master-')) fail('deploy build mutates private editable masters');

const publicationFinalizer = read('scripts/finalize-polymythcal-publication.py');
if (!publicationFinalizer.includes("['npm','run','build']")
    || !publicationFinalizer.includes('ReleaseBuildLock')
    || publicationFinalizer.includes('build-polymythcal-translation-inventory.py')) {
  fail('harvest publication must delegate to the locked canonical build, without a competing legacy generator chain');
}

const app = read('js/polymythcal-discovery.js');
if (!same('js/polymythcal-discovery.min.js','public/js/polymythcal-discovery.min.js'))fail('public compact controller differs from source');
if (bytes('js/polymythcal-discovery.min.js').length>100000)fail('compact calendar controller exceeds 100 KB');
if(!same('css/polymythcal-discovery.min.css','public/css/polymythcal-discovery.min.css'))fail('compact calendar stylesheet public mirror differs');
if(bytes('css/polymythcal-discovery.min.css').length>26000)fail('compact calendar stylesheet exceeds 26 KB');
for (const token of ['const PAGE_SIZE = 24', 'URLSearchParams', "mode === 'push' ? 'pushState' : 'replaceState'", 'pmdResearchFilters', 'pmdCalendar']) {
  if (!app.includes(token)) fail(`Discovery controller lacks ${token}`);
}
if (app.includes('/polymythseminars/events.json')) fail('Discovery controller references the private canonical corpus');
if (!exists('public/site-release.json')) fail('public release marker is missing');
else {
  const siteRelease = JSON.parse(read('public/site-release.json'));
  if (siteRelease.release_id !== releaseId || siteRelease.generated_at !== release.generated_at) fail('public release marker is stale');
}

const gitignore = exists('.gitignore') ? read('.gitignore') : '';
if (!/^\/?public\/$/m.test(gitignore)) warnings.push('public/ is absent from .gitignore');

if (failures.length) {
  console.error('POLYMYTHCAL BUILD/EFFICIENCY CHECK FAILED');
  failures.forEach(message => console.error(` - ${message}`));
  process.exit(1);
}
console.log(`POLYMYTHCAL BUILD/EFFICIENCY CHECK PASSED — ${shellBytes} byte shell; ${canonical.events.length} canonical = ${chronology.length} chronology + ${monitored.length} monitoring; ${browseBytes.length} raw / ${browseGzip} gzip discovery payload; ${focusedRoutes.length} focused routes.`);
if (warnings.length) warnings.forEach(message => console.warn(`WARNING ${message}`));
