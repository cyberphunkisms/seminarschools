'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function assetVersion(root, relative) {
  return createHash('sha256').update(fs.readFileSync(path.join(root, relative))).digest('hex').slice(0, 12);
}

function branchStylesheet(root) {
  return '<link rel="stylesheet" href="/css/project-branches.css?v='
    + assetVersion(root, 'css/project-branches.css') + '">';
}

function renderSiteNavigation(current) {
  const link = (href, label, section = href) =>
    `<a href="${href}"${current === section ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<header class="branch-masthead">
  <div class="branch-masthead-inner">
    <a class="branch-wordmark" href="/" aria-label="Seminar Schools home"><img src="/favicon.svg" width="22" height="22" alt="">Seminar Schools</a>
    <nav class="branch-site-links" aria-label="Main navigation">
      ${link('/modules/', 'Lessons', '/projects/teaching/')}
      ${link('/games/', 'Games', '/projects/games/')}
      <span class="branch-reading-links" role="group" aria-label="Research and writing">
        ${link('/projects/research/', 'Research')}<span aria-hidden="true"> &amp; </span>${link('/projects/books/', 'Writing')}
      </span>
      ${link('/projects/programmes/', 'Events')}
      ${link('/projects/about/', 'About')}
      ${link('/projects/#catalogue-search', 'Search', '/projects/')}
      <a class="branch-tutoring-link" href="/leizu/">Tutoring</a>
    </nav>
  </div>
</header>`;
}

function replaceOne(html, pattern, replacement) {
  assert.equal([...html.matchAll(new RegExp(pattern.source, pattern.flags + 'g'))].length, 1,
    'Expected one project layout anchor: ' + pattern.source);
  return html.replace(pattern, replacement);
}

function preserved(html, pattern) {
  const match = html.match(pattern);
  assert(match, 'Missing existing homepage content: ' + pattern.source);
  return match[1] || match[0];
}

function renderHomeLayout(root, html) {
  const title = preserved(html, /<h1><span id="site-title">[\s\S]*?<\/h1>/);
  const location = preserved(html, /<p class="home-location">[^<]*<\/p>/);
  const description = preserved(html, /<p class="home-description">[^<]*<\/p>/);
  const identity = preserved(html, /(<div class="home-meta">[\s\S]*?<\/nav>\s*<\/div>)\s*<a class="card-instruction"/);
  const offer = preserved(html, /<aside class="home-leizu-offer"[\s\S]*?<\/aside>/);
  const bookworm = preserved(html, /<section class="bb-home-start"[\s\S]*?<\/section>/);
  const agora = preserved(html, /<figure class="home-agora">[\s\S]*?<\/figure>/);

  html = replaceOne(html, /<header class="home-site-header">[\s\S]*?<\/header>/, renderSiteNavigation('/'));
  html = replaceOne(html, /data-homepage-contract="business-card-project-web-v2"/,
    'data-homepage-contract="branching-project-tree-v3"');
  html = replaceOne(html, /<a class="skip-link" href="#project-web">[^<]*<\/a>/,
    '<a class="skip-link" href="#project-web">Skip to the project tree</a>');
  html = replaceOne(html, /<link rel="stylesheet" href="\/css\/first-class-notice\.css[^"]*">\s*<script src="\/js\/first-class-notice\.js[^"]*" defer><\/script>/,
    branchStylesheet(root));
  html = replaceOne(html, /\/js\/homepage-web\.js\?v=[^"]+/, '/js/homepage-web.js?v=sha256-'
    + assetVersion(root, 'js/homepage-web.js'));
  return replaceOne(html, /<main id="main-content">[\s\S]*?<\/main>/, `<main id="main-content">
  <div class="home-cosmos">
    <header class="home-intro" aria-labelledby="site-title">
      <div class="home-title">${location}
        ${title}
      </div>
      <div class="home-entrance">${description}
        <a href="#project-web">Explore the project tree <span aria-hidden="true">↓</span></a>
      </div>
    </header>
    <section class="home-branches" id="project-web" tabindex="-1" aria-labelledby="web-title">
      <div class="branch-heading">
        <h2 id="web-title">Project tree</h2>
        <p>Open a branch to see its projects. Follow the arrow to visit a page.</p>
      </div>
      <div class="branch-explorer" id="branch-explorer" hidden>
        <nav class="branch-path" aria-label="Open branch" hidden><ol></ol></nav>
        <div class="branch-stage">
          <canvas class="branch-stems" aria-hidden="true"></canvas>
          <div class="branch-root">
            <span class="branch-root-bloom" aria-hidden="true"></span>
            <span>Seminar Schools</span>
          </div>
          <ul class="branch-list" id="branch-list" aria-label="Project branches"></ul>
        </div>
        <p class="sr-only" id="branch-status" role="status"></p>
      </div>
      <noscript><!-- HOME_WEB_FALLBACK_START --><!-- HOME_WEB_FALLBACK_END --></noscript>
    </section>
  </div>
  <div class="home-resources">
    ${bookworm}
    <section class="home-events" aria-labelledby="home-events-title">
      <h2 id="home-events-title">Public seminars</h2>
      ${agora}
      <a class="home-events-link" href="/agora/#schedule">Agora seminar dates and alerts <span aria-hidden="true">↗</span></a>
    </section>
  </div>
  <section class="home-people" aria-labelledby="home-about-title">
    <div>
      <h2 id="home-about-title">About Seminar Schools</h2>
      ${identity}
      <a class="home-about-link" href="/projects/about/">About and teaching portfolio <span aria-hidden="true">↗</span></a>
    </div>
    ${offer}
  </section>
</main>`);
}

function renderHubLayout(root, html, route, content) {
  html = replaceOne(html, /<link rel="stylesheet" href="\/css\/project-catalogue\.css">/,
    match => match + '\n  ' + branchStylesheet(root));
  html = replaceOne(html, /<main id="main-content" class="catalogue">/,
    match => renderSiteNavigation(route) + '\n  ' + match);
  return replaceOne(html, /<div class="catalogue-content">[\s\S]*?<\/main>/,
    () => `<div class="catalogue-content">${content}</div>\n  </main>`);
}

module.exports = { branchStylesheet, renderSiteNavigation, renderHomeLayout, renderHubLayout };
