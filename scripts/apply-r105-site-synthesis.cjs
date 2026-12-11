'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const digest = value => createHash('sha256').update(value).digest('hex');

function homeVersionLinks(root, html) {
  for (const name of ['seminar-schools-home', 'first-class-notice']) {
    const stylesheet = fs.readFileSync(path.join(root, 'public/css', name + '.css'));
    const link = new RegExp('(/css/' + name + '\\.css)(?:\\?v=[^"]*)?(?=")', 'g');
    const version = digest(stylesheet).slice(0, 12);
    assert.equal([...html.matchAll(link)].length, 1, 'Unexpected home stylesheet reference');
    html = html.replace(link, (_, url) => url + '?v=' + version);
  }
  return html;
}

function sitemapLinks(xml) {
  const locations = [
    'https://seminarschools.com/aparthistory/',
    'https://seminarschools.com/modules/aparthistory/gallery/',
  ];
  const entries = locations.map(url => '  <url><loc>' + url + '</loc><lastmod>2026-12-11</lastmod></url>\n');
  assert.equal(xml.split('</urlset>').length, 2, 'Unexpected sitemap structure');
  return xml.replace('</urlset>', entries.join('') + '</urlset>').trimEnd() + '\n';
}

function applySiteSynthesis(root, successorHashes = new Map()) {
  const manifest = path.join(root, 'release/r105-site-synthesis/manifest.json');
  if (!fs.existsSync(manifest)) return;
  const plan = new Map(JSON.parse(fs.readFileSync(manifest, 'utf8')).files.map(row => [row.path, row]));
  const updates = [];
  for (const [name, transform] of [
    ['index.html', html => homeVersionLinks(root, html)],
    ['public/index.html', html => homeVersionLinks(root, html)],
    ['sitemap.xml', sitemapLinks],
    ['public/sitemap.xml', sitemapLinks],
  ]) {
    const file = path.join(root, name);
    const record = plan.get(name);
    assert(record && fs.lstatSync(file).isFile(), 'Site synthesis file missing: ' + name);
    const current = fs.readFileSync(file);
    const hash = digest(current);
    if (hash === record.sha256 ||
        (hash !== record.before && successorHashes.get(name)?.has(hash))) continue;
    assert.equal(hash, record.before, 'Site synthesis predecessor differs: ' + name);
    const updated = Buffer.from(transform(current.toString('utf8')));
    assert.equal(updated.length, record.bytes, 'Site synthesis size differs: ' + name);
    assert.equal(digest(updated), record.sha256, 'Site synthesis checksum differs: ' + name);
    updates.push({ file, updated });
  }
  for (const { file, updated } of updates) {
    const temp = file + '.site-synthesis-' + process.pid;
    try {
      fs.writeFileSync(temp, updated, { flag: 'wx' });
      fs.renameSync(temp, file);
    } finally {
      fs.rmSync(temp, { force: true });
    }
  }
}

module.exports = applySiteSynthesis;
