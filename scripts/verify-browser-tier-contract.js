#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const policy = JSON.parse(read('data/browser-test-tiers.json'));
const workflow = read('.github/workflows/browser-assurance.yml');
const runner = read('scripts/run-browser-test-tier.mjs');
const selection = read('scripts/lib/browser-test-tiers.js');
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

check(policy.schema === 'seminar-schools-browser-test-tiers-v1' && policy.contract_id === 'FP-08', 'browser contract identity drifted');
check(JSON.stringify(Object.keys(policy.tiers)) === JSON.stringify(['changed', 'family', 'full']), 'three browser tiers are not exact');
check(policy.tiers.changed.selection === 'changed-pages-with-family-expansion', 'changed-page tier lost shared-impact expansion');
check(policy.tiers.family.selection === 'every-route-type', 'release family tier no longer covers each route type');
check(policy.tiers.full.selection === 'every-renderable-page' && policy.tiers.full.full_page === true, 'scheduled tier is not full inventory/full-page');
check(policy.tiers.full.shard_count === 16, 'scheduled shard contract drifted');
check(policy.exact_exceptions.length === 1 && policy.exact_exceptions[0] === 'google20234ae70106ee9d.html', 'browser exception is not the exact verification token');
for (const token of ['pull_request:', 'push:', 'workflow_dispatch:', 'schedule:', '--tier changed', '--tier family', '--tier full', 'fail-fast: false', 'shard: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]', '--shard-count 16']) {
  check(workflow.includes(token), `browser workflow misses ${token}`);
}
for (const token of ["fullPage: contract.tiers[tier].full_page === true", "data-geometry-ready", "geometryExemptionForRelativeHtmlPath", "geometryOpacityBounds", "document.documentElement.clientWidth", "frontFacing !== 'general-audience'", "state.overflow > 1", "runtimeErrors.length", "pointerEvents !== 'none'", "value === 'Failed to load resource: net::ERR_FAILED'", "runtimeErrors.push(value)"]) {
  check(runner.includes(token), `browser runner misses ${token}`);
}
for (const token of ['familyRepresentatives(pages)', "tier === 'full'", 'index % shardCount === shardIndex', 'hasSharedImpact(changedFiles)']) {
  check(selection.includes(token), `browser page selection misses ${token}`);
}
check((policy.required_assertions || []).length === 5, 'browser assertion inventory drifted');
// The native reading-room regression must run once in every release tier:
// every changed/release job, and exactly shard zero of the scheduled matrix.
const crossingStep = 'run: node scripts/verify-reading-room-crossing-browser.cjs public';
const crossingJobs = ['changed-pages:', 'release-family-matrix:', 'scheduled-full-page-render:'];
for (let i = 0; i < crossingJobs.length; i++) {
  const start = workflow.indexOf('  ' + crossingJobs[i]);
  const end = i + 1 < crossingJobs.length ? workflow.indexOf('  ' + crossingJobs[i + 1]) : workflow.length;
  const job = workflow.slice(start, end);
  const build = job.indexOf('run: python scripts/run-native-release-build.py');
  check(start >= 0 && build >= 0 && job.split(crossingStep).length === 2 && build < job.indexOf(crossingStep), 'native reading-room crossing gate missing or misordered in ' + crossingJobs[i]);
  if (i === 2) check(job.includes('if: matrix.shard == 0\n        ' + crossingStep), 'scheduled native crossing gate must run on shard zero');
  const readerStep = 'run: node scripts/verify-ran-ielts-current-browser.cjs public';
  check(start >= 0 && build >= 0 && job.split(readerStep).length === 2 && build < job.indexOf(readerStep),
    'current lesson/guide reader gate missing or misordered in ' + crossingJobs[i]);
  if (i === 2) check(job.includes('if: matrix.shard == 0\n        ' + readerStep), 'scheduled current reader gate must run on shard zero');
  const artClipStep = 'run: node scripts/verify-native-art-clip-browser.cjs public';
  check(start >= 0 && build >= 0 && job.split(artClipStep).length === 2 && build < job.indexOf(artClipStep),
    'native artwork/clip gate missing or misordered in ' + crossingJobs[i]);
  if (i === 2) check(job.includes('if: matrix.shard == 0\n        ' + artClipStep), 'scheduled artwork/clip gate must run on shard zero');
  const cvMapStep = 'run: node scripts/verify-cv-map-heading-browser.cjs public';
  check(start >= 0 && build >= 0 && job.split(cvMapStep).length === 2 && build < job.indexOf(cvMapStep), 'native CV map gate missing or misordered in ' + crossingJobs[i]);
  if (i === 2) check(job.includes('if: matrix.shard == 0\n        ' + cvMapStep), 'scheduled CV map gate must run on shard zero');
}


if (failures.length) {
  console.error('FP-08 BROWSER TIER CONTRACT FAILED');
  failures.forEach(failure => console.error(` - ${failure}`));
  process.exit(1);
}
console.log('FP-08 BROWSER TIER CONTRACT PASSED — changed pages, every release family, and scheduled sharded full-page rendering are enforced.');
