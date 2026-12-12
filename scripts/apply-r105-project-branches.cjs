'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { getHomeData, hubContent, readCatalogue, renderHomeData } = require('./build-project-catalogue');
const { renderHomeLayout, renderHubLayout } = require('./lib/project-branch-markup');

const release = 'r105-project-branches';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const assets = ['css/project-branches.css', 'js/homepage-web.js'];

function transformations(root) {
  const { catalogue, facets } = readCatalogue({r105: true});
  const data = getHomeData(catalogue);
  const layout = new Map();
  for (const prefix of ['', 'public/']) {
    layout.set(prefix + 'index.html', html => renderHomeData(renderHomeLayout(root, html), data));
    for (const [route, section] of [['/projects/', null], ...catalogue.map(item => [item.page, item])]) {
      layout.set(prefix + route.slice(1) + 'index.html',
        html => renderHubLayout(root, html, route, hubContent(catalogue, facets, section)));
    }
  }
  return layout;
}

function applyProjectBranches(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'release', release, 'manifest.json'), 'utf8'));
  assert.equal(manifest.version, 1, 'Unknown project branches release format');
  assert.equal(manifest.release, release, 'Unexpected project branches release');
  const transforms = transformations(root);
  const expected = new Set([...transforms.keys(), ...assets, ...assets.map(file => 'public/' + file)]);
  const changes = [];
  for (const row of manifest.files) {
    assert(expected.delete(row.path), 'Unapproved project branches path: ' + row.path);
    const file = path.join(root, row.path);
    assert(fs.lstatSync(file).isFile(), 'Project branches member must be a file: ' + row.path);
    const before = fs.readFileSync(file);
    const hash = digest(before);
    if (hash === row.sha256) {
      assert.equal(before.length, row.bytes, 'Project branches file length differs: ' + row.path);
      continue;
    }
    const transform = transforms.get(row.path);
    assert(transform && hash === row.before, 'Project branches predecessor differs: ' + row.path);
    const after = Buffer.from(transform(before.toString('utf8')));
    assert.equal(after.length, row.bytes, 'Project branches output length differs: ' + row.path);
    assert.equal(digest(after), row.sha256, 'Project branches output hash differs: ' + row.path);
    changes.push({ file, after });
  }
  assert.equal(expected.size, 0, 'Incomplete project branches manifest');
  for (const { file, after } of changes) {
    const temporary = file + '.project-branches-' + process.pid;
    try {
      fs.writeFileSync(temporary, after, { flag: 'wx' });
      fs.renameSync(temporary, file);
    } finally {
      fs.rmSync(temporary, { force: true });
    }
  }
  console.log(`Project branches verified on ${manifest.files.length} files. Updated ${changes.length} files.`);
}

module.exports = { applyProjectBranches, transformations, assets, release };
if (require.main === module) applyProjectBranches(path.resolve(__dirname, '..'));
