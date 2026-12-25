#!/usr/bin/env node
'use strict';

/**
 * Verifies the deployable current-release contract without rewriting generated
 * files. Audit 49 still owns the metadata, runtime, build, and packaging
 * efficiency layer carried forward into the current sitewide stability patch.
 */
const fs = require('fs');
const path = require('path');
const { loadInventoryContract } = require('./lib/polymythcal-inventory-contract');

const ROOT = path.resolve(__dirname, '..');
const inventory = loadInventoryContract(ROOT);
const failures = [];

function read(relative) {
  try {
    return fs.readFileSync(path.join(ROOT, relative), 'utf8');
  } catch {
    failures.push(`${relative} is missing`);
    return '';
  }
}
function parseJson(relative) {
  try {
    return JSON.parse(read(relative));
  } catch (error) {
    failures.push(`${relative} is invalid JSON: ${error.message}`);
    return {};
  }
}
function exists(relative) {
  return fs.existsSync(path.join(ROOT, relative));
}
function check(condition, message) {
  if (!condition) failures.push(message);
}

const releaseId = read('RELEASE_ID.txt').trim();
const release = parseJson('RELEASE_MANIFEST.json');
const buildManifest = parseJson('data/polymythcal-build-manifest.json');
const eventPayload = parseJson('polymythseminars/events.json');
const browsePayload = parseJson('polymythseminars/browse.json');
const watchlistPayload = parseJson('polymythseminars/watchlist.json');
const publicationSurfaces = parseJson('data/polymythcal-publication-surfaces.json');
const teacherPayload = parseJson('teacherresources/resources-data.json');
const pkg = parseJson('package.json');
const lock = parseJson('package-lock.json');
const events = Array.isArray(eventPayload.events) ? eventPayload.events : [];
const chronology = Array.isArray(browsePayload.events) ? browsePayload.events : [];
const watchlist = Array.isArray(watchlistPayload.items) ? watchlistPayload.items : [];
const teacherResources = (teacherPayload.groups || []).flatMap(group =>
  (group.categories || []).flatMap(category => category.entries || []),
);
const assetVersion = String(release.polymythcal_asset_version || '');
const geometryFinalizer = read('scripts/apply-visible-geometry.js');
const steadyUiVerifier = read('scripts/verify-steady-ui.js');

check(/^[a-z0-9][a-z0-9-]+$/.test(releaseId), 'release ID is missing or malformed');
check(release.release_id === releaseId, 'release manifest and RELEASE_ID.txt disagree');
check(/^\d{8}-[a-z0-9-]+$/.test(assetVersion), `Polymythcal asset version is missing or malformed: ${assetVersion}`);
check(
  buildManifest.release_id === releaseId
    && buildManifest.interface_release === releaseId
    && buildManifest.polymythcal_asset_version === assetVersion,
  'Polymythcal build manifest is not bound to the current release',
);
check(
  events.length >= inventory.minimum_canonical_events
    && buildManifest.record_count === events.length
    && eventPayload.count === events.length
    && eventPayload._total_events === events.length,
  `Polymythcal inventory or derived-count parity failed (${events.length}; floor ${inventory.minimum_canonical_events})`,
);
check(
  browsePayload._schema === 'polymythcal-discovery-v2'
    && watchlistPayload._schema === 'polymythcal-watchlist-v2'
    && publicationSurfaces._schema === 'polymythcal-publication-surfaces-v2'
    && chronology.length === buildManifest.chronology_count
    && watchlist.length === buildManifest.watchlist_count
    && publicationSurfaces.canonical_count === events.length
    && publicationSurfaces.chronology_count === chronology.length
    && publicationSurfaces.watchlist_count === watchlist.length
    && chronology.length + watchlist.length === events.length,
  'Discovery-v2 chronology and watchlist surfaces do not exactly partition the private canonical inventory',
);
check(
  !exists('public/polymythseminars/events.json')
    && read('public/polymythseminars/browse.json') === read('polymythseminars/browse.json')
    && read('public/polymythseminars/watchlist.json') === read('polymythseminars/watchlist.json'),
  'public deploy must omit the canonical event corpus and mirror only the safe discovery projections',
);
check(
  teacherResources.length === 648,
  `Teacher Resources does not retain 648 records (${teacherResources.length})`,
);

check(pkg.engines?.node === '24.14.0', 'package Node engine is not pinned to 24.14.0');
check(pkg.engines?.npm === '11.9.0', 'package npm engine is not pinned to 11.9.0');
check(pkg.packageManager === 'npm@11.9.0', 'package manager is not pinned to npm 11.9.0');
check(pkg.version === '1.0.7', `package version is ${pkg.version}`);
check(lock.version === '1.0.7' && lock.packages?.['']?.version === '1.0.7', 'package-lock version is not 1.0.7');
check(read('.nvmrc').trim() === '24.14.0', '.nvmrc is not pinned to Node 24.14.0');
check(pkg.scripts?.dev === 'node scripts/dev-server.js', 'npm run dev is not repository-local');
check(
  !pkg.dependencies?.vite
    && !pkg.devDependencies?.vite
    && !lock.packages?.['node_modules/vite'],
  'Vite remains in the dependency contract',
);
check(
  !fs.readdirSync(ROOT).some(name => /^vite\.config\./i.test(name)),
  'a Vite configuration remains at repository root',
);

const buildOrder = [
  'apply-polymythcal-destination-specificity.js',
  'apply-audit45-language-model.py',
  'build-polymythcal-browser-payload.js',
  'build-polymythcal-audit13.py',
  'update-polymythcal-listing-counts.js',
  'build-search-pages.js',
  'apply-polymythcal-set13-15-facets.js',
  'build-writing-shortcuts.js',
  'build-academic-shortcuts.js',
  'build-polymythcal-feeds.py',
  'apply-visible-geometry.js',
  'apply-sitewide-type-zoom-link.js',
  'apply-type-floor.js',
  'consolidate-google-fonts.js',
  'build-polymythcal-browser-payload.js',
  'build-polymythcal-candidate-surface.py',
  'apply-audit48-approved-ui.js',
  'normalize-shared-asset-references.js',
  'build-leizu-i18n-source.js',
  'build-polymythcal-i18n-source.js',
  'apply-audit49-release-stamp.js',
  'build-audit45-localized-routes.py',
  'apply-audit45-translation-ui.js',
  'apply-audit49-metadata-hygiene.js',
  'build-audit45-localized-routes.py',
  'apply-audit45-translation-ui.js',
  'apply-audit49-metadata-hygiene.js',
  'update-polymythcal-destination-contract.js',
  'apply-sitewide-type-zoom-link.js',
  'build-polymythcal-discovery-site.js',
  'build-writing-shortcuts.js',
  'build-academic-shortcuts.js',
  'apply-visible-geometry.js',
  'update-release-asset-identity.js',
  'update-polymythcal-build-manifest.js',
  'build-public-deploy.js',
  'verify-public-deploy-parity.js',
  'verify-release-asset-identity.js',
  'verify-front-facing-boundary.js',
  'verify-polymyth-entry-points.js --site-only',
  'verify-visible-geometry.js',
  'verify-meaningful-geometry.js',
  'verify-geometry.js',
  'build-asset-weight-report.js',
  'verify-polymythcal-browser-payload.js',
  'verify-polymythcal-discovery-v2.js',
  'verify-polymythcal-destination-specificity.js',
  'verify-polymythcal-build-efficiency.js',
  'verify-steady-ui.js',
  'verify-audit45-translations.py',
  'verify-audit49-metadata-surface.js',
  'verify-audit49-runtime-efficiency.js',
  'verify-audit49-build-packaging-efficiency.js',
];
const build = pkg.scripts?.['build:locked'] || '';
let previous = -1;
for (const token of buildOrder) {
  const index = build.indexOf(token, previous + 1);
  check(index > previous, `production build omits or misorders ${token}`);
  if (index > previous) previous = index;
}
check(
  (build.match(/build-polymythcal-browser-payload\.js/g) || []).length === 2
    && (build.match(/build-polymythcal-discovery-site\.js/g) || []).length === 1
    && (build.match(/verify-polymythcal-discovery-v2\.js/g) || []).length === 1,
  'production build must run the two-pass projection build and one discovery-v2 shell/gate cycle',
);
const finalGeometryApply = build.lastIndexOf('apply-visible-geometry.js');
check((build.match(/apply-visible-geometry\.js/g) || []).length === 2, 'production build must apply geometry before and after all page generators');
check(
  finalGeometryApply > build.lastIndexOf('apply-audit49-metadata-hygiene.js')
    && finalGeometryApply > build.lastIndexOf('build-polymythcal-discovery-site.js')
    && finalGeometryApply > build.lastIndexOf('build-writing-shortcuts.js')
    && finalGeometryApply > build.lastIndexOf('build-academic-shortcuts.js')
    && finalGeometryApply < build.indexOf('update-release-asset-identity.js')
    && finalGeometryApply < build.indexOf('update-polymythcal-build-manifest.js')
    && finalGeometryApply < build.indexOf('build-public-deploy.js'),
  'final geometry pass is not downstream of every HTML generator and upstream of identity/manifests/public deploy',
);
for (const [relative, source] of [
  ['scripts/apply-visible-geometry.js', geometryFinalizer],
  ['scripts/verify-steady-ui.js', steadyUiVerifier],
]) {
  check(
    source.includes('geometryExemptionForRelativeHtmlPath')
      && source.includes("require('./lib/geometry-asset-version')")
      && source.includes("'geometry-route-contracts.json'")
      && source.includes('data-shared-geometry-exempt'),
    `${relative} does not consume the exact central geometry exemption classifier`,
  );
}
const fullRunner = read('scripts/verify-all-runner.js');
const idempotenceSource = read('scripts/verify-build-idempotence.js');
for (const gate of ['verify-geometry.js', 'verify-visible-geometry.js', 'verify-meaningful-geometry.js', 'verify-visible-geometry-browser.mjs']) {
  check(fullRunner.includes(`node scripts/${gate}`), `predeploy full runner lacks ${gate}`);
}
check(
  (fullRunner.match(/node scripts\/verify-ml-dialectical-hardening\.js/g) || []).length === 1,
  'predeploy full runner must execute the no-jump semantic-authority gate exactly once',
);
const destinationSpecificityCommand = 'node scripts/verify-polymythcal-destination-specificity.js';
const concurrentSweepStart = fullRunner.indexOf('const concurrentReadOnlySweeps = [');
const concurrentSweepEnd = fullRunner.indexOf('const finalSequential = [');
const concurrentSweepSection = fullRunner.slice(concurrentSweepStart, concurrentSweepEnd);
const sequentialSection = fullRunner.slice(
  fullRunner.indexOf('const sequential = ['),
  concurrentSweepStart,
);
const idempotenceCommand = 'node scripts/verify-build-idempotence.js';
const concurrentSweepCommands = [
  'node scripts/verify-front-facing-overlap-browser.js',
  'node scripts/verify-visible-geometry-browser.mjs',
  'node scripts/verify-teacherresources-state-layout-browser.js',
  'node scripts/verify-home-map-browser.js',
  'node scripts/verify-polymythcal-sets13-15-browser.js',
  'node scripts/verify-polymythcal-destination-browser.js',
];
check(
  concurrentSweepStart > fullRunner.indexOf('const sequential = [')
    && concurrentSweepEnd > concurrentSweepStart
    && fullRunner.split(idempotenceCommand).length - 1 === 1
    && sequentialSection.includes(`'${idempotenceCommand}'`)
    && concurrentSweepCommands.every(command => (
      fullRunner.split(command).length - 1 === 1
      && concurrentSweepSection.includes(`'${command}'`)
    ))
    && fullRunner.includes('Math.min(concurrency, 3, concurrentReadOnlySweeps.length)')
    && fullRunner.indexOf('await Promise.all(Array.from({ length: sweepConcurrency }, sweepWorker))')
      > fullRunner.indexOf('for (const cmd of sequential)')
    && fullRunner.indexOf('await Promise.all(Array.from({ length: sweepConcurrency }, sweepWorker))')
      < fullRunner.indexOf('let index = 0, passed = 0'),
  'predeploy full runner must serialize idempotence before its bounded post-build browser pool',
);
check(
  build.split(' && ').filter(step => step === 'node scripts/verify-polymythcal-sets13-15-browser.js --dom-only').length === 1
    && !build.split(' && ').includes('node scripts/verify-polymythcal-sets13-15-browser.js')
    && !build.includes('verify-polymythcal-destination-browser.js')
    && !build.includes('verify-visible-geometry-browser.mjs')
    && !build.includes('verify-front-facing-overlap-browser.js'),
  'production build must run one Sets 13-15 DOM-only gate and no Chromium gate',
);
check(
  (fullRunner.match(/node scripts\/verify-polymythcal-destination-specificity\.js/g) || []).length === 1
    && fullRunner.slice(
      fullRunner.indexOf('const reusedBuildPreparation = ['),
      fullRunner.indexOf('const sequential = ['),
    ).includes(destinationSpecificityCommand)
    && build.includes('verify-polymythcal-destination-specificity.js'),
  'predeploy must enforce destination specificity once in either a canonical build or reuse-build preparation',
);
check(
  idempotenceSource.includes("'scripts/reports/audit49-build-packaging-efficiency.json'")
    && idempotenceSource.includes("'scripts/reports/release-gate-report.json'")
    && idempotenceSource.includes('SELF_UPDATING_GENERATED_EVIDENCE.has(relative)')
    && !idempotenceSource.includes("'scripts/reports/asset-weight-report.json'"),
  'idempotence excludes only the two policy-token self-updating reports, not raw-hashed build output',
);
check(
  idempotenceSource.includes("fs.mkdtempSync(path.join(os.tmpdir(), 'ss-build-idempotence-'))")
    && idempotenceSource.includes('mode: fs.constants.COPYFILE_FICLONE')
    && idempotenceSource.includes('copyProbeSource(probeRoot, canonicalBeforeTransients)')
    && idempotenceSource.includes('const canonicalBefore = snapshot(ROOT, canonicalBeforeTransients)')
    && idempotenceSource.includes('const before = snapshot(probeRoot, probeBeforeTransients)')
    && idempotenceSource.includes('const after = snapshot(probeRoot, probeAfterTransients)')
    && idempotenceSource.includes('const canonicalAfter = snapshot(ROOT, canonicalAfterTransients)')
    && idempotenceSource.includes('inspectTransientState()')
    && ['reclaim-overlay-tombstones', 'reclaim-directory-overlay', 'reclaim-post-build-overlays']
      .every(action => idempotenceSource.includes(`'${action}'`))
    && idempotenceSource.includes('verbatimSymlinks: true')
    && idempotenceSource.includes("path.join(destination, 'node_modules')")
    && idempotenceSource.includes('cwd: probeRoot')
    && idempotenceSource.includes("spawnSync(npm, ['run', 'build'], {\n      cwd: probeRoot"),
  'idempotence must rebuild an exact isolated copy and prove the canonical root remained untouched',
);
check(!build.includes('verify-visible-geometry-browser.mjs'), 'browser geometry gate must remain outside the production/Netlify build');
check(!build.includes('build-audit43-continuity-inventory.js'), 'build rewrites frozen Audit 43 evidence');

for (const [name, command] of Object.entries({
  'build:public-deploy': 'node scripts/run-python.js scripts/run-with-build-lock.py -- npm run build:public-deploy:locked',
  'build:public-deploy:locked': 'node scripts/run-python.js scripts/assert-build-lock.py && node scripts/prepare-final-authoring-sources.cjs && node scripts/update-release-asset-identity.js && node scripts/build-public-deploy.js',
  'verify:public-parity': 'node scripts/verify-public-deploy-parity.js',
  'verify:all:built': 'node scripts/run-python.js scripts/run-with-build-lock.py --delivery-root .. -- node scripts/verify-all-runner.js --reuse-build',
  'verify:repository:built': 'node scripts/run-python.js scripts/run-with-build-lock.py -- node scripts/verify-all-runner.js --reuse-build --site-only',
  'verify:build-idempotence': 'node scripts/verify-build-idempotence.js',
  'verify:ml-dialectical-hardening': 'node scripts/verify-ml-dialectical-hardening.js',
  'verify:frozen-audit43': 'node scripts/verify-frozen-audit43.js',
  'verify:audit45-translations': 'node scripts/run-python.js scripts/verify-audit45-translations.py',
  'audit:audit45-browser': 'node scripts/audit45-translation-browser.js',
  'verify:audit45-current-browser-evidence': 'node scripts/verify-audit45-browser-evidence.js',
  'apply:audit45-release-stamp': 'node scripts/apply-audit45-release-stamp.js',
  'apply:audit48-approved-ui': 'node scripts/apply-audit48-approved-ui.js',
  'verify:function-dependencies': 'node scripts/verify-function-dependency-resolution.mjs',
  'verify:audit47-technical-efficiency': 'node scripts/verify-audit47-technical-efficiency.js',
  'verify:polymythcal-audit47': 'node scripts/verify-polymythcal-audit47.js',
  'test:polymythcal-audit47': 'node scripts/run-python.js -m unittest scripts/test_polymythcal_audit47.py',
  'apply:audit48-release-stamp': 'node scripts/apply-audit48-release-stamp.js',
  'verify:audit48-assistive-technology': 'node scripts/verify-audit48-assistive-technology.js',
  'verify:audit48-browser-program': 'node scripts/verify-audit48-browser-program.js',
  'verify:audit48-calendar-clients': 'node scripts/run-python.js scripts/verify-polymythcal-calendar-clients.py',
  'test:audit48-live-harvest': 'node scripts/run-python.js -m unittest scripts/test_audit48_live_harvest.py',
  'verify:audit48-live-harvest': 'node scripts/run-python.js scripts/verify_audit48_live_harvest.py',
  'verify:audit48-live-harvest:current': 'node scripts/run-python.js scripts/verify_audit48_live_harvest.py --require-current',
  'verify:audit48-external-validation': 'node scripts/verify-audit48-external-validation.js',
  'apply:audit49-release-stamp': 'node scripts/apply-audit49-release-stamp.js',
  'apply:audit49-metadata-hygiene': 'node scripts/apply-audit49-metadata-hygiene.js',
  'verify:audit49-aa-dialog': 'node scripts/verify-audit49-aa-dialog.mjs',
  'verify:audit49-aitr-resilience': 'node scripts/verify-audit49-aitr-resilience.mjs',
  'verify:audit49-metadata-surface': 'node scripts/verify-audit49-metadata-surface.js',
  'verify:audit49-runtime-efficiency': 'node scripts/verify-audit49-runtime-efficiency.js',
  'verify:audit49-build-packaging-efficiency': 'node scripts/verify-audit49-build-packaging-efficiency.js',
  'verify:audit49-technical-efficiency': 'node scripts/verify-audit49-technical-efficiency.js',
})) {
  check(pkg.scripts?.[name] === command, `package script ${name} is not current`);
}
for (const historicalWriter of [
  'apply:audit42-release-stamp',
  'apply:audit43-release-stamp',
  'build:audit42-site-inventory',
  'build:audit43-continuity',
  'audit:audit42-inherited-browser',
  'audit:audit43-browser',
  'verify:audit43-current-browser-evidence',
]) {
  check(!pkg.scripts?.[historicalWriter], `historical writer remains exposed: ${historicalWriter}`);
}

const dependency = pkg.dependencies?.['@netlify/blobs'];
check(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(dependency || ''), '@netlify/blobs is not pinned');
check(lock.packages?.['']?.dependencies?.['@netlify/blobs'] === dependency, 'lock root dependency differs');
check(lock.packages?.['node_modules/@netlify/blobs']?.version === dependency, 'locked blobs version differs');
check(
  /^sha512-/.test(lock.packages?.['node_modules/@netlify/blobs']?.integrity || ''),
  'locked @netlify/blobs lacks SHA-512 integrity',
);
const playwright = pkg.devDependencies?.playwright;
check(playwright === '1.61.1', 'Playwright dev dependency is not pinned to 1.61.1');
check(
  lock.packages?.['']?.devDependencies?.playwright === playwright,
  'lock root Playwright dev dependency differs',
);
check(
  lock.packages?.['node_modules/playwright']?.version === playwright,
  'locked Playwright version differs',
);
check(
  /^sha512-/.test(lock.packages?.['node_modules/playwright']?.integrity || ''),
  'locked Playwright lacks SHA-512 integrity',
);

const netlify = read('netlify.toml');
// Verify the actual current host build plan. The former five-command string
// would reject every reviewed later publisher and never verify its order.
const nativePlan = require('child_process').spawnSync(
  process.execPath, ['scripts/run-python.js', 'scripts/run-native-release-build.py', '--plan'],
  { cwd: ROOT, encoding: 'utf8' },
);
let nativeStages = [];
try {
  if (nativePlan.status !== 0) throw new Error(nativePlan.stderr || 'native build plan failed');
  nativeStages = JSON.parse(nativePlan.stdout).stages;
  if (!Array.isArray(nativeStages)) throw new Error('native build plan has no stage array');
} catch (error) {
  nativeStages = [];
  failures.push(`Netlify native build plan is invalid: ${error.message}`);
}
const requiredNetlifyStages = [
  stage => stage.join(' ') === 'node scripts/restore-upload-source.cjs',
  stage => stage.join(' ') === 'node scripts/verify-prebuilt-site.cjs',
  stage => stage.join(' ') === 'node scripts/prepare-protected-learning.mjs',
  stage => stage.join(' ') === 'python3 -m pip install --disable-pip-version-check --no-input --only-binary=:all: --require-hashes --requirement requirements-native.lock --force-reinstall',
  stage => stage.join(' ') === 'npm run verify:qr-all',
  stage => stage.join(' ') === 'python3 -B scripts/verify-bb-final-print.py',
  stage => stage.join(' ') === 'node release/extensions/calendar-help/publish.cjs',
  stage => stage.join(' ') === 'node release/extensions/calendar-help/publish.cjs --check',
  stage => stage.join(' ') === 'node release/extensions/native-sitemap/publish.cjs',
  stage => stage.join(' ') === 'node release/extensions/native-sitemap/publish.cjs --check',
  stage => stage.join(' ') === 'node scripts/verify-native-public-sitemap.cjs',
  stage => stage.join(' ') === 'node release/extensions/leizu-scholarship/publish.cjs',
  stage => stage.join(' ') === 'node release/extensions/leizu-scholarship/publish.cjs --check',
  stage => stage.join(' ') === 'node release/extensions/home-lesson-links/publish.cjs',
  stage => stage.join(' ') === 'node release/extensions/home-lesson-links/publish.cjs --check',
  stage => stage.join(' ') === 'node scripts/verify-native-home-links.cjs',
  stage => stage.join(' ') === 'node release/extensions/dynamic-link-continuity/publish.cjs',
  stage => stage.join(' ') === 'node release/extensions/dynamic-link-continuity/publish.cjs --check',
  stage => stage.join(' ') === 'node release/extensions/final-route-lineage/test.cjs',
  stage => stage.join(' ') === 'node scripts/verify-visible-geometry.js',
  stage => stage.join(' ') === 'node scripts/verify-front-facing-boundary.js',
  stage => stage.join(' ') === 'node scripts/verify-front-facing-overlap-browser.js --inventory-only',
];
let earlierStage = -1;
for (const predicate of requiredNetlifyStages) {
  const matches = nativeStages.map((stage, index) => [stage, index]).filter(([stage]) => predicate(stage));
  check(matches.length === 1 && matches[0][1] > earlierStage,
    'Netlify native plan omits, duplicates or misorders a required release gate');
  if (matches.length === 1) earlierStage = matches[0][1];
}
check(earlierStage === nativeStages.length - 1, 'Netlify has unverified stages after its final release gate');
check(/NODE_VERSION\s*=\s*"24\.14\.0"/.test(netlify), 'Netlify Node version is not pinned to 24.14.0');
check(/PYTHON_VERSION\s*=\s*"3\.12\.13"/.test(netlify), 'Netlify Python version is not pinned to 3.12.13');
check(/PYTHON_BIN\s*=\s*"python3"/.test(netlify), 'Netlify Python command is not coupled to scripts/run-python.js');
check(/publish\s*=\s*"public"/.test(netlify), 'Netlify publish directory is not public');
check(netlify.includes('node ./scripts/netlify-ignore-build.js'), 'Netlify ignore command changed');

for (const relative of [
  '.github/dependabot.yml',
  '.github/workflows/predeploy.yml',
  '.github/workflows/scrape-polymythcal-protests.yml',
  '.github/workflows/scrape-seminars.yml',
  '.github/workflows/scrape-festivals.yml',
  '.github/workflows/audit-external-links.yml',
  'scripts/verify-frozen-audit43.js',
  'data/audit43-frozen-sha256.json',
  'scripts/apply-audit45-language-model.py',
  'scripts/build-audit45-localized-routes.py',
  'scripts/apply-audit45-translation-ui.js',
  'scripts/verify-audit45-translations.py',
  'scripts/audit45-translation-browser.js',
  'scripts/verify-audit45-browser-evidence.js',
  'data/audit45-translation-governance.json',
  'data/audit45-browser/translation-browser-audit.json',
  'WEBSITE_AUDIT44_FULL_TRANSLATION_REPORT_2026-07-25.md',
  'WEBSITE_AUDIT45_FULL_TRANSLATION_IMPLEMENTATION_REPORT_2026-07-25.md',
  'WEBSITE_AUDIT48_CALENDAR_CLIENT_INTEROPERABILITY_REPORT_2026-07-26.md',
  'AUDIT48_NATIVE_DEVICE_AT_TEST_PROTOCOL_2026-07-26.md',
  'AUDIT48_CALENDAR_VENDOR_IMPORT_PROTOCOL_2026-07-26.md',
  'scripts/apply-audit48-approved-ui.js',
  'data/audit48-browser/cross-engine-preflight.json',
  'scripts/reports/audit48-assistive-technology.json',
  'scripts/reports/audit48-calendar-client-interoperability.json',
  'scripts/compose_audit48_live_harvest_evidence.py',
  'scripts/verify-audit48-external-validation.js',
  'WEBSITE_AUDIT49_TECHNICAL_EFFICIENCY_RESILIENCE_REPORT_2026-07-26.md',
  'scripts/reports/audit49-technical-efficiency.json',
  'scripts/reports/audit49-metadata-surface.json',
  'scripts/reports/audit49-runtime-efficiency.json',
  'scripts/reports/audit49-build-packaging-efficiency.json',
  'scripts/apply-audit49-metadata-hygiene.js',
  'scripts/apply-audit49-release-stamp.js',
  'scripts/verify-audit49-technical-efficiency.js',
  'scripts/verify-audit49-metadata-surface.js',
  'scripts/verify-audit49-runtime-efficiency.js',
  'scripts/verify-audit49-build-packaging-efficiency.js',
  'scripts/verify-audit49-aa-dialog.mjs',
  'scripts/verify-audit49-aitr-resilience.mjs',
  'scripts/package_selection.py',
]) {
  check(exists(relative), `${relative} is missing`);
}

const workflowTexts = fs.readdirSync(path.join(ROOT, '.github/workflows'))
  .filter(name => /\.ya?ml$/.test(name))
  .map(name => read(`.github/workflows/${name}`))
  .join('\n');
check(!workflowTexts.includes('actions/checkout@v5'), 'a workflow still uses checkout v5');
check(!workflowTexts.includes('actions/upload-artifact@v6'), 'a workflow still uses artifact v6');
check(workflowTexts.includes('actions/checkout@v6'), 'workflows omit checkout v6');
check(workflowTexts.includes('actions/upload-artifact@v7'), 'workflows omit artifact v7');

const predeploy = read('.github/workflows/predeploy.yml');
for (const os of ['ubuntu-latest', 'windows-latest', 'macos-latest']) {
  check(predeploy.includes(os), `predeploy matrix omits ${os}`);
}
for (const token of [
  'fail-fast: true',
  'needs: clean-build',
  'npm run build',
  'npm run verify:repository:built',
  'npm run verify:frozen-audit43',
  'npm run verify:audit45-translations',
  'npm run test:polymythcal-audit47',
  'npm run verify:audit48-calendar-clients',
  'npm run verify:audit48-live-harvest:current',
  'npx playwright install --with-deps chromium',
  'npm run audit:audit45-browser',
  'npm run verify:audit45-current-browser-evidence',
  'npm run verify:function-dependencies',
  'data/audit43-frozen-sha256.json',
  'data/audit45-browser/**',
  'WEBSITE_AUDIT45_FULL_TRANSLATION_IMPLEMENTATION_REPORT_2026-07-25.md',
  'data/audit48-browser/**',
  'scripts/reports/audit48-*.json',
  'AUDIT48_NATIVE_DEVICE_AT_TEST_PROTOCOL_2026-07-26.md',
  'WEBSITE_AUDIT49_TECHNICAL_EFFICIENCY_RESILIENCE_REPORT_2026-07-26.md',
  'scripts/reports/audit49-*.json',
  'retention-days: 14',
  'tracked-public-regression',
  'full-audit',
]) {
  check(predeploy.includes(token), `predeploy omits ${token}`);
}
// Each GitHub Actions job starts in a separate checkout; its npm cache is
// not an installed node_modules directory. Enforce exactly one frozen install
// of both runtime and build dependencies in each build job, before its build.
const jobs = [...predeploy.matchAll(/^  (clean-build|tracked-public-regression|full-audit):\n([\s\S]*?)(?=^  [\w-]+:\s*$|(?![\s\S]))/gm)];
check(jobs.length === 3, 'predeploy is missing an independent build job');
for (const [, name, job] of jobs) {
  const installs = [...job.matchAll(/^\s+run:\s+(npm\s+(?:ci|install)\b[^\r\n]*)/gm)];
  const restore = job.indexOf('node scripts/restore-upload-source.cjs');
  const firstBuild = job.search(/run:\s+npm run build(?:\b|:)/);
  check(
    installs.length === 1
      && installs[0][1] === 'npm ci --include=dev --no-audit --no-fund'
      && (job.match(/\bnpm\s+(?:ci|install)\b/g) || []).length === 1
      && restore >= 0 && firstBuild >= 0
      && installs[0].index > restore && installs[0].index < firstBuild
      && (job.match(/^      SS_RELEASE_ARTIFACT_PROFILE: editable-authoring$/gm) || []).length === 1
      && (job.match(/^      SITE_BUILD_DATE: "2026-12-23"$/gm) || []).length === 1
      && (job.match(/^      PYTHONUTF8: "1"$/gm) || []).length === 1
      && job.includes('run: node scripts/test-release-artifact-profiles.cjs'),
    `predeploy ${name} must install locked build dependencies once and identify the pinned Dec 23 UTF-8 editable source projection`,
  );
}
// The platform-dependent text-mode regression must run against reviewed
// owner hashes on Windows/Mac and on the independent Linux audit, before build.
for (const [, name, job] of jobs.filter(([, name]) => name !== 'tracked-public-regression')) {
  const portable = 'run: python scripts/test-portable-release-writers.py';
  const first = job.indexOf(portable);
  check(first > job.indexOf('npm ci --include=dev --no-audit --no-fund')
    && first < job.search(/run:\s+npm run build(?:\b|:)/)
    && job.indexOf(portable, first + portable.length) === -1,
    `predeploy ${name} must verify portable generated bytes before the editable build`);
}
const trackedJob = jobs.find(([, name]) => name === 'tracked-public-regression')?.[2] || '';
const trackedGenerate = trackedJob.indexOf('run: npm run build\n');
const trackedReceipt = trackedJob.indexOf('run: node scripts/run-python.js scripts/run-with-build-lock.py -- node scripts/refresh-prebuilt-inventory.cjs');
const trackedRebuild = trackedJob.indexOf('run: npm run build\n',trackedReceipt);
check(trackedGenerate >= 0 && trackedReceipt > trackedGenerate && trackedRebuild > trackedReceipt
  && (trackedJob.match(/run:\s+npm run build\s*$/gm)||[]).length===2
  && !trackedJob.includes('run: npm run build:public-deploy'),
  'Tracked-public regression must build the complete editable baseline and bind its inventory before the second build');
const fullJob=jobs.find(([,name])=>name==='full-audit')?.[2]||'';
const mirrorRefresh='run: node scripts/run-python.js scripts/run-with-build-lock.py -- node scripts/refresh-current-meaninglib.cjs';
check(fullJob.indexOf('run: npm run build\n')>=0 &&
  fullJob.indexOf(mirrorRefresh)>fullJob.indexOf('run: npm run build\n') &&
  fullJob.indexOf('run: npm run verify:repository:built')>fullJob.indexOf(mirrorRefresh),
  'Full editable audit must refresh the exact public-source retrieval mirror before verification');
// The independent native browser assurance workflow is the production
// gate, and it must never inherit the editable-source exception.
const nativeAssurance = read('.github/workflows/browser-assurance.yml');
check(!read('.github/workflows/check-polymythcal-scanner.yml').includes('SITE_BUILD_DATE'), 'Live scanner fixture workflow must not inherit the editable snapshot date');
check(
  !nativeAssurance.includes('SS_RELEASE_ARTIFACT_PROFILE')
    && !nativeAssurance.includes('SITE_BUILD_DATE')
    && (nativeAssurance.match(/run: python scripts\/run-native-release-build\.py/g) || []).length === 3
    && nativeAssurance.includes('--tier changed')
    && nativeAssurance.includes('--tier family')
    && nativeAssurance.includes('--tier full'),
  'Native browser assurance must run the exact host build with the full native boundary, in all three tiers',
);
check(nativeAssurance.indexOf('run: node scripts/verify-pilot-fallback-browser.mjs public')>nativeAssurance.indexOf('run: python scripts/run-native-release-build.py')&&nativeAssurance.indexOf('run: node scripts/verify-pilot-fallback-browser.mjs public')<nativeAssurance.indexOf('--tier changed'),'Native PR assurance must verify the actual pilot fallback after build and before changed-page rendering');
check(nativeAssurance.indexOf('run: node scripts/verify-leizu-language-browser.mjs public')>nativeAssurance.indexOf('run: python scripts/run-native-release-build.py')&&nativeAssurance.indexOf('run: node scripts/verify-leizu-language-browser.mjs public')<nativeAssurance.indexOf('--tier changed'),'Native PR assurance must verify actual Leizu language navigation before changed-page rendering');
check(nativeAssurance.indexOf('run: node scripts/verify-polymythcal-current-ui-browser.mjs public')>nativeAssurance.indexOf('run: python scripts/run-native-release-build.py')&&nativeAssurance.indexOf('run: node scripts/verify-polymythcal-current-ui-browser.mjs public')<nativeAssurance.indexOf('--tier changed'),'Native PR assurance must verify real calendar search help, preview and keyboard focus before changed-page rendering');
for(const script of ['verify-leizu-scholarship-browser.mjs','verify-home-lesson-links-browser.mjs','verify-hidden-dynamic-links-browser.mjs']){
 const needle='run: node scripts/'+script+' public';
 check(nativeAssurance.indexOf(needle)>nativeAssurance.indexOf('run: python scripts/run-native-release-build.py')&&nativeAssurance.indexOf(needle)<nativeAssurance.indexOf('--tier changed'),'Native PR assurance must execute '+script+' after final host assembly');
}
for (const staleCurrentCommand of [
  'python scripts/audit43-approved-browser.py',
  'npm run verify:audit43-current-browser-evidence',
  'python scripts/run-audit42-inherited-browser-all.py',
  'npm run verify:audit42-current-browser-evidence',
]) {
  check(!predeploy.includes(staleCurrentCommand), `predeploy still executes ${staleCurrentCommand}`);
}
const chromiumInstall = 'npx playwright install --with-deps chromium';
check(
  (predeploy.match(/npx playwright install --with-deps chromium/g) || []).length === 1
    && predeploy.indexOf(chromiumInstall) > predeploy.indexOf('npm ci')
    && predeploy.indexOf(chromiumInstall) < predeploy.indexOf('npm run verify:repository:built'),
  'Chromium must be installed exactly once before the full runner executes its browser geometry gate',
);
check(
  predeploy.indexOf('npm run verify:audit45-current-browser-evidence')
    > predeploy.indexOf('npm run audit:audit45-browser'),
  'Audit 45 browser evidence is verified before fresh generation',
);

for (const [relative, cron] of [
  ['.github/workflows/scrape-polymythcal-protests.yml', '18 8 * * 3'],
  ['.github/workflows/scrape-seminars.yml', '47 8 * * 1'],
  ['.github/workflows/scrape-festivals.yml', '42 9 * * 2'],
  ['.github/workflows/audit-external-links.yml', '17 10 * * 0'],
]) {
  const source = read(relative);
  const schedules = [...source.matchAll(/\bcron:\s*["']([^"']+)["']/g)]
    .map(match => match[1]);
  check(
    schedules.length === 1 && schedules[0] === cron,
    `${relative} must run exactly once weekly at ${cron}`,
  );
}

const deployer = read('scripts/package-deployer-compatible.py');
const sourcePackager = read('scripts/package-netlify-source.py');
const packageIntegrity = read('scripts/package_integrity.py');
const runner = read('scripts/verify-all-runner.js');
check(deployer.includes('run_production_build()'), 'deployer skips production build');
check(
  deployer.includes('run_portable_verification()')
    && deployer.includes("'verify:all:built'"),
  'deployer skips portable release gates',
);
check(
  runner.includes('node scripts/verify-audit45-browser-evidence.js')
    && !deployer.includes("'verify:audit45-current-browser-evidence'"),
  'deployer does not inherit exactly one Audit 45 browser-evidence gate from the full runner',
);
check(
  runner.includes('node scripts/verify-public-deploy-parity.js')
    && !deployer.includes('def verify_public_parity'),
  'deployer does not inherit exactly one post-build public-parity gate from the full runner',
);
check(
  sourcePackager.includes('run_release_verification()')
    && sourcePackager.includes("'verify:all:built'"),
  'source packager skips full release gates',
);
for (const [label, source] of [['deployer', deployer], ['source', sourcePackager]]) {
  check(
    source.includes('verify:audit48-live-harvest:current'),
    `${label} package skips current Audit 48 live evidence`,
  );
}
for (const [label, source] of [['deployer', deployer], ['source', sourcePackager]]) {
  check(
    source.includes('write_verified_archive')
      && packageIntegrity.includes('sidecar = Path(str(output) + ".sha256")'),
    `${label} package lacks verified SHA-256 output`,
  );
}
check(!runner.includes('package-deployer-compatible.py'), 'verify:all would recurse into packager');
for (const relative of [
  'WEBSITE_AUDIT48_EXTERNAL_VALIDATION_INTEROPERABILITY_REPORT_2026-07-26.md',
  'scripts/reports/audit48-live-harvest-endpoints.json',
  'scripts/reports/audit48-external-validation.json',
]) {
  check(deployer.includes(relative), `deployer does not require ${relative}`);
  check(sourcePackager.includes(relative), `source packager does not require ${relative}`);
}
for (const relative of [
  'WEBSITE_AUDIT49_TECHNICAL_EFFICIENCY_RESILIENCE_REPORT_2026-07-26.md',
  'scripts/reports/audit49-technical-efficiency.json',
  'scripts/reports/audit49-metadata-surface.json',
  'scripts/reports/audit49-runtime-efficiency.json',
  'scripts/reports/audit49-build-packaging-efficiency.json',
  'scripts/apply-audit49-metadata-hygiene.js',
  'scripts/apply-audit49-release-stamp.js',
  'scripts/verify-audit49-technical-efficiency.js',
  'scripts/verify-audit49-metadata-surface.js',
  'scripts/verify-audit49-runtime-efficiency.js',
  'scripts/verify-audit49-build-packaging-efficiency.js',
  'scripts/verify-audit49-aa-dialog.mjs',
  'scripts/verify-audit49-aitr-resilience.mjs',
  'scripts/package_selection.py',
]) {
  check(deployer.includes(relative), `deployer does not require ${relative}`);
  check(sourcePackager.includes(relative), `source packager does not require ${relative}`);
}
for (const token of [
  'verify-audit49-aa-dialog.mjs',
  'verify-audit49-aitr-resilience.mjs',
  'verify-audit49-metadata-surface.js',
  'verify-audit49-runtime-efficiency.js',
  'verify-audit49-build-packaging-efficiency.js',
  'verify-audit49-technical-efficiency.js',
]) {
  check(runner.includes(token), `full runner omits ${token}`);
}

if (failures.length) {
  console.error(`PRE-DEPLOY AUTOMATION CONTRACT FAILED (${failures.length})`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(
  `PRE-DEPLOY AUTOMATION CONTRACT PASSED — ${events.length} events, `
  + 'Audit 43 frozen, Audit 48 external-validation evidence active, Audit 49 technical-efficiency gates current, exact weekly workflows, portable gates, '
  + 'Chromium verification wiring, and both deployment formats aligned.',
);
