'use strict';

// Validate the forthcoming book in each learner-facing representation after
// generation and again after the last release publisher. The research
// framework has a different destination and must not be confused with it.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const title = 'polymorphousmythology';
const retiredTypo = 'polymophousmythology';
const destination = '/projects/books/#books-in-development';
const state = 'Upcoming';

function verifyBookTitle(root, {authoring=false} = {}) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const results = [];
  function check(label, condition) { results.push({label, passed: Boolean(condition)}); }
  const home = read('index.html');
  const json = home.match(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/);
  const nodes = json ? JSON.parse(json[1]).nodes : [];
  const matching = nodes.filter(node => node.catalogueId === 'upcoming-book');
  check('home interactive project identity and title', matching.length === 1 && matching[0].label === title);
  check('home interactive destination and forthcoming state', matching.length === 1 &&
    matching[0].href === destination && matching[0].comingSoon === true && matching[0].access === state);
  const fallback = home.match(/<!-- HOME_WEB_FALLBACK_START -->([\s\S]*?)<!-- HOME_WEB_FALLBACK_END -->/);
  const exact = '<a href="' + destination + '">' + title + '</a> <small>' + state + '</small>';
  check('home non-JavaScript project title and link', fallback && fallback[1].split(exact).length === 2);
  check('home retired misspelling absent', !home.includes(retiredTypo));
  for (const file of ['projects/index.html','projects/books/index.html']) {
    const page = read(file);
    const upcoming = [...page.matchAll(/<li\b[^>]*data-search-aliases="polymorphousmythology"[^>]*>[\s\S]*?<\/li>/g)];
    check(file + ' has one forthcoming book row', upcoming.length === 1);
    check(file + ' preserves title and forthcoming status', upcoming.length === 1 &&
      // The exact reviewed layout owner inserts one soft-break opportunity
      // in the long title without changing its visible letters. Accept only
      // this known rendering or the unwrapped source spelling, never arbitrary markup.
      ['<h3 class="catalogue-item-title">' + title + '</h3>',
        '<h3 class="catalogue-item-title">polymorphous<wbr>mythology</h3>'].some(markup => upcoming[0][0].includes(markup)) &&
      upcoming[0][0].includes('<p class="catalogue-status">' + state + '</p>'));
    check(file + ' retired misspelling absent', !page.includes(retiredTypo));
  }
  // The explicitly non-deployable editable projection excludes the native
  // search route. The production default always verifies all five surfaces.
  const hasSearchRoute = fs.existsSync(path.join(root, 'search/index.html'));
  const checkSearch = !authoring || hasSearchRoute;
  if (checkSearch) {
    const search = read('js/teaching-index.json');
    const matches = JSON.parse(search).filter(item => item.url === destination);
    check('search resolves one forthcoming book', matches.length === 1 && matches[0].kind === 'Project');
    check('search book title, status and token agree', matches.length === 1 &&
      matches[0].title === title && matches[0].info === state && matches[0].words.split(/\s+/).includes(title));
    check('search retired misspelling absent', !search.includes(retiredTypo));
    const version = createHash('sha256').update(search).digest('hex').slice(0,12);
    check('search page requests exact current index', read('search/index.html').includes('/js/teaching-index.json?v=' + version + '"'));
  }
  const failures = results.filter(result => !result.passed).map(result => result.label);
  if (failures.length) throw new Error('Forthcoming book identity failed: ' + failures.join('; '));
  console.log('Verified forthcoming book identity on ' + (checkSearch ? 'all five generated surfaces' : 'three editable-projection surfaces') + ' (' + results.length + ' checks).');
  return results;
}

if (require.main === module) verifyBookTitle(path.resolve(process.argv[2] || 'public'));
module.exports = {verifyBookTitle};
