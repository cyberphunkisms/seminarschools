'use strict';

// Apply the public reading list after the two reviewed predecessor releases.
// Keep the archived manuscripts, their detail pages and unrelated search results.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {readCatalogue, indexSection, sectionEntries, getHomeData, renderHomeData} = require('./build-project-catalogue');
const {teachingBranches} = require('./revise-home.cjs');

function replaceListing(html, before, after) {
  if (html.includes(after)) return html;
  assert.equal(html.split(before).length, 2, 'Expected the reviewed book list exactly once');
  return html.replace(before, () => after);
}

function publish(root, {historicalLinks=false} = {}) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const updates = new Map();
  const {catalogue} = readCatalogue();
  const books = catalogue.find(item => item.id === 'books');
  const previous = readCatalogue({r105: true}).catalogue.find(item => item.id === 'books');
  const removed = new Set(previous.entries.filter(item => item.status === 'in-development').map(item => item.page));
  const selected = books.entries.filter(item => item.book);
  assert.deepEqual(selected.map(item => item.id), ['carrying-over-the-burdens-of-trace', 'upcoming-book']);
  const [trace, upcoming] = selected;
  const tree = teachingBranches(getHomeData(catalogue), {historicalLinks});
  const list = sectionEntries(books);
  const group = list.slice(list.indexOf('<h2 id="books-in-development">'));
  assert.equal(group.split('data-project-row').length - 1, 2);
  assert(group.includes('href="' + trace.page + '"') && group.includes('>Upcoming</p>'));
  assert(fs.statSync(path.join(root, 'public/polymyth/trace/index.html')).isFile());

  const indexFile = 'js/teaching-index.json';
  const search = JSON.parse(read('public/' + indexFile));
  const keep = row => row.kind !== 'Project' || (!removed.has(row.url) && row.url !== upcoming.page);
  const current = search.filter(keep);
  const pos = current.findIndex(item => item.url === trace.page);
  assert(pos >= 0, 'Trace is missing from search');
  current.splice(pos + 1, 0, {
    kind: 'Project', title: upcoming.title, url: upcoming.page, info: upcoming.access,
    words: ['books', ...upcoming.keywords].join(' '), related: [],
  });
  assert.equal(new Set(current.map(item => item.url)).size, current.length);
  const json = JSON.stringify(current);
  const version = createHash('sha256').update(json).digest('hex').slice(0, 12);
  for (const prefix of ['', 'public/']) {
    const catalogueFile = prefix + 'projects/index.html';
    const booksFile = prefix + 'projects/books/index.html';
    const home = prefix + 'index.html';
    updates.set(catalogueFile, replaceListing(read(catalogueFile), indexSection(previous), indexSection(books)));
    updates.set(booksFile, replaceListing(read(booksFile), sectionEntries(previous), list));
    updates.set(home, renderHomeData(read(home), tree));
    updates.set(prefix + indexFile, json);
    const searchFile = prefix + 'search/index.html';
    const ref = '/js/teaching-index.json?v=' + version;
    const page = read(searchFile).replace(/\/js\/teaching-index\.json\?v=[a-f0-9]+/, ref);
    assert(page.includes(ref));
    updates.set(searchFile, page);
    for (const file of [catalogueFile, booksFile, home]) {
      const html = updates.get(file);
      for (const url of removed) assert(!html.includes('href="' + url + '"'), file + ' still lists ' + url);
      assert(html.includes(upcoming.title) && html.includes(trace.page), file);
    }
  }
  for (const [file, text] of updates) {
    if (read(file) !== text) fs.writeFileSync(path.join(root, file), text);
    assert.equal(read(file), text, file);
  }
  const {verifyBookTitle} = require('./verify-book-title.cjs');
  verifyBookTitle(root);
  verifyBookTitle(path.join(root, 'public'));
  console.log('Verified both books on the writing page, in the catalogue, in search and on the homepage.');
}

if (require.main === module) publish(path.resolve(__dirname, '..'), {historicalLinks: process.argv.includes('--historical-links')});
module.exports = {publish};
