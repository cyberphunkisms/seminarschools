#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
assert.match(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'), /ignore\s*=\s*"node \.\/scripts\/netlify-ignore-build\.js"/, 'Netlify must call the tested ignore script');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'seminarschools-netlify-ignore-'));
let checks = 0;
const git = args => execFileSync('git', ['-c', 'user.name=Deployment fixture', '-c', 'user.email=fixture@example.invalid', ...args], {cwd: temp, encoding:'utf8', stdio:['ignore','pipe','pipe']}).trim();
function write(name, content){
  const file = path.join(temp, name);
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, content);
}
function expect(from, to, status, label){
  const env = {...process.env};
  delete env.CACHED_COMMIT_REF;
  delete env.COMMIT_REF;
  if(from !== undefined) env.CACHED_COMMIT_REF = from;
  if(to !== undefined) env.COMMIT_REF = to;
  const result = spawnSync(process.execPath, ['scripts/netlify-ignore-build.js'], {cwd:temp, env, encoding:'utf8'});
  assert.ifError(result.error);
  assert.equal(result.status, status, label + '\n' + result.stdout + result.stderr);
  checks++;
}
try {
  git(['init', '--quiet']);
  fs.mkdirSync(path.join(temp, 'scripts'));
  fs.copyFileSync(path.join(root, 'scripts/netlify-ignore-build.js'), path.join(temp, 'scripts/netlify-ignore-build.js'));
  write('index.html', '<html>fixture</html>\n');
  git(['add', '.']);
  git(['commit', '--quiet', '-m', 'fixture baseline']);
  const base = git(['rev-parse', 'HEAD']);
  expect(undefined, undefined, 1, 'Missing commit refs must build');
  expect('missing-fixture-commit', base, 1, 'Unavailable diff must build');
  expect(base, base, 1, 'An empty diff must retain the conservative build outcome');
  const cases = [
    ['public/index.html', 1, 'Public-only content changes must deploy'],
    ['public/grammarlogic/catalog.csv', 1, 'Public-only asset repairs must deploy'],
    ['.github/workflows/fixture.yml', 0, 'Workflow-only changes may skip'],
    ['data/history/fixture.json', 0, 'History-only changes may skip'],
    ['data/scrape-log.json', 0, 'Scrape-log-only changes may skip'],
    ['scripts/reports/fixture.json', 0, 'Report-only changes may skip'],
    ['scripts/build-fixture.js', 1, 'Build code changes must deploy'],
    ['netlify/functions/fixture.mjs', 1, 'Function changes must deploy'],
    ['PUBLIC_FILES_SHA256.json', 1, 'Prebuilt inventory changes must deploy'],
    ['SOURCE_RESTORE_MANIFEST.json', 1, 'Source-restoration changes must deploy'],
    ['package-lock.json', 1, 'Dependency changes must deploy']
  ];
  for(const [name, status, label] of cases){
    const before = git(['rev-parse', 'HEAD']);
    write(name, label + '\n');
    git(['add', '--', name]);
    git(['commit', '--quiet', '-m', label]);
    expect(before, git(['rev-parse', 'HEAD']), status, label);
  }
  const before = git(['rev-parse', 'HEAD']);
  write('scripts/reports/fixture.json', 'updated report\n');
  write('public/index.html', '<html>updated public page</html>\n');
  git(['add', '.']);
  git(['commit', '--quiet', '-m', 'mixed change']);
  expect(before, git(['rev-parse', 'HEAD']), 1, 'Operational changes must not hide a public change');
  console.log(`NETLIFY IGNORE CONTRACT PASSED — ${checks} Git-diff behavior checks, including public-only deployment.`);
} finally {
  fs.rmSync(temp, {recursive:true, force:true});
}
