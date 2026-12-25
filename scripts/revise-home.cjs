'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// Preserve catalogue IDs and the original shared links. These destinations
// refine the subject folders without duplicating catalogue entries.
function teachingBranches(data, {historicalLinks=false} = {}) {
  // The reviewed R105 bootstrap predates the final lesson-folder repair.
  // Preserve its exact two fragment destinations only during that stage.
  const englishCollection = id => (historicalLinks ? "/modules/#" : "/modules/english/#") + id;
  const tree = structuredClone(data);
  const byId = new Map(tree.nodes.map(node => [node.id, node]));
  for (const [parent, id, label, href, description] of [
    ['lessons-english', 'film-scenes', 'Film and television scenes', englishCollection('film'),
      'Watch one scene and describe how a shot, a sound or a line of dialogue changes what you notice.'],
    ['lessons-english', 'short-fiction', 'Short fiction', englishCollection('fiction'),
      'Read a story and use details from the text to explain your interpretation.'],
    ['lessons-geography', 'explore-canada', 'Explore Canada', '/modules/cgc1w/',
      'Study Canadian geography through maps, photographs and worksheets.']
  ]) {
    const node = byId.get(parent);
    assert(node, 'Missing subject folder ' + parent);
    if (byId.has(id)) {
      assert(node.children.includes(id) && byId.get(id).href === href, 'Conflicting home link ' + id);
      continue;
    }
    node.children.push(id);
    tree.nodes.push({id, label, href, description, kind: 'Lesson collection', color: node.color, children: []});
  }
  return tree;
}

function readSection(html, pattern) {
  const match = html.match(pattern);
  assert(match, 'Could not find ' + pattern.source);
  return match[0];
}

function reviseHome(html, tree) {
  const {renderHomeData} = require('./build-project-catalogue');
  const identity = readSection(html, /<div class="home-meta">[\s\S]*?<\/nav>\s*<\/div>/);
  const title = readSection(html, /<h1><span id="site-title">[\s\S]*?<\/h1>/);
  const about = readSection(html, /<a class="home-about-link"[\s\S]*?<\/a>/);
  const events = readSection(html, /<section class="home-events"[\s\S]*?<\/section>/);
  const explorer = readSection(html, /<div class="branch-explorer"[\s\S]*?<\/noscript>/);
  const subjects = tree.nodes.find(n => n.id === 'learning-modules').children.map(id => {
    const {href, label} = tree.nodes.find(n => n.id === id);
    assert(/^\/modules\/[a-z-]+\/$/.test(href), 'Unexpected subject link');
    return '<li><a href="' + href + '">' + label.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</a></li>';
  }).join('\n        ');

  html = html.replace(/<style>\s*\.bb-home-start\{[^]*?<\/style>\s*/, '')
    .replace('href="/projects/#catalogue-search">Search', 'href="/search/">Search')
    .replace(/<main id="main-content">[\s\S]*?<\/main>/, () => `<main id="main-content" data-teaching-directory>
  <div class="home-cosmos">
    <div class="home-arrival">
      <aside class="home-leizu-offer" aria-labelledby="home-leizu-offer-title">
        <p class="home-leizu-offer-brand">Leizu tutoring</p>
        <p id="home-leizu-offer-title" class="home-leizu-offer-title">Try an 80-minute tutoring class for <em>free.</em></p>
        <p class="home-leizu-offer-details">If you continue, <strong>$480 CAD</strong> covers nine more 80-minute classes, an assessment and a written report.</p>
        <a href="/leizu/intake/?source=trial">Request a free class <span aria-hidden="true">↗</span></a>
        <a href="/leizu/#free-trial">See plans</a>
      </aside>
      <header class="home-intro" aria-labelledby="site-title">
        <div class="home-title">
          <p class="home-location">Toronto and online</p>
          ${title}
        </div>
        <p class="home-description">Study a film scene, teach a lesson, play a story with your class or join a public seminar.</p>
        <nav class="home-actions" aria-label="Teaching and learning">
          <a class="home-primary" href="/modules/">Find a lesson <span aria-hidden="true">↗</span></a>
          <a class="home-secondary" href="/teacherresources/">Teacher resources</a>
        </nav>
      </header>
      <section class="home-portrait" aria-label="About Seminar Schools">
        ${identity}
        ${about}
      </section>
      <section class="home-branches" id="project-web" tabindex="-1" aria-labelledby="web-title">
        <div class="branch-heading">
          <h2 id="web-title">Project tree</h2>
          <a class="directory-link" href="/projects/">All projects <span aria-hidden="true">↗</span></a>
          <p>Choose a branch to see what’s inside. Use the arrow to visit its page.</p>
        </div>
        ${explorer}
        <nav class="home-trails" aria-label="More ways to explore">
          <a href="/teaching/">Teaching library</a>
          <a href="#subjects">Browse by subject</a>
          <a href="/polymythseminars/?kind=attend">Find an event</a>
        </nav>
      </section>
    </div>
  </div>
  <div class="home-resources">
    <nav class="subject-index" id="subjects" aria-labelledby="subjects-title">
      <h2 id="subjects-title">Browse by subject</h2>
      <ul>
        ${subjects}
      </ul>
    </nav>
    ${events}
  </div>
</main>`);
  return renderHomeData(html, tree);
}

function reviseBurrow(html, books) {
  const clean = html.replace(/\n    <section class="burrow-print"[\s\S]*?<\/section>/, '');
  assert(clean.includes('<nav class="entry-path"'), 'Missing Burrows start menu');
  return clean.replace(/<h1>bookwormburrows[\s\S]*?<\/h1>/, '<h1>Bookworm Burrows</h1>')
    .replace(/<p class="lede">[\s\S]*?<\/p>/,
      '<p class="lede">Bookworm Burrows is a reading game. Create a character, step into a story with your group and tell your guide what you want to do. Your choices shape what happens next.</p>')
    .replace('Make a character online</a>', 'Create a character online</a>')
    .replace(/<nav class="entry-path"[\s\S]*?<\/nav>/, menu => menu + `
    <section class="burrow-print" aria-labelledby="burrow-print-title">
      <h2 id="burrow-print-title">Make a character on paper</h2>
      <p>Choose a booklet, then write or draw your character’s story in the letters. Bring it to your group.</p>
      ${books}
    </section>`)
    .replace('Make your wormcard.', 'Make a character card.')
    .replace('Run a burrow with wormcards.', 'Guide a group through a story.')
    .replace('AI-assisted BB is the priority workflow. The human Dimensional Master and AI work together; the human Dimensional Master mediates the table and protects the source. A paper or document version remains playable.',
      'As the guide, you describe the scene and decide how each choice fits the text. Use the AI board to track the group’s decisions, or keep your own notes on paper.')
    .replace('How BB is played', 'How to play Bookworm Burrows');
}

function apply(root = path.resolve(__dirname, '..'), {sourceOnly=false} = {}) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const write = (file, content) => {
    const location = path.join(root, file);
    if (!fs.existsSync(location) || read(file) !== content) fs.writeFileSync(location, content);
  };
  const css = read('css/revised-home.css');
  const version = crypto.createHash('sha256').update(css).digest('hex').slice(0, 12);
  const sheet = '<link rel="stylesheet" href="/css/revised-home.css?v=' + version + '">';
  const style = page => page.replace(/<link rel="stylesheet" href="\/css\/revised-home\.css[^"]*">\s*/g, '')
    .replace('</head>', sheet + '\n</head>');
  const {getHomeData, readCatalogue} = require('./build-project-catalogue');
  const r105 = process.argv.includes('--r105');
  const tree = teachingBranches(getHomeData(readCatalogue({r105}).catalogue), {historicalLinks: r105 && !sourceOnly});
  const pages = new Map();
  for (const prefix of sourceOnly ? [''] : ['', 'public/']) {
    const home = read(prefix + 'index.html');
    const bb = read(prefix + 'bb/index.html');
    const books = readSection(home.includes('class="bb-home-start"') ? home : bb,
      /<nav aria-label="Print a blank character booklet">[\s\S]*?<\/nav>/);
    assert.equal((books.match(/\.pdf"/g) || []).length, 3);
    const updated = style(reviseHome(home, tree));
    const burrow = style(reviseBurrow(bb, books));
    assert(updated.includes('data-teaching-directory') && !updated.includes('id="bb-home-title"'));
    assert(burrow.includes(books) && burrow.includes('href="/bbinvite/"'));
    assert.equal(style(reviseHome(updated, tree)), updated, 'Home generation drifted');
    assert.equal(style(reviseBurrow(burrow, books)), burrow, 'Game generation drifted');
    pages.set(prefix + 'index.html', updated);
    pages.set(prefix + 'bb/index.html', burrow);
  }
  if (!sourceOnly) write('public/css/revised-home.css', css);
  for (const [file, html] of pages) write(file, html);
}

if (require.main === module) apply();
module.exports = {apply, teachingBranches};
