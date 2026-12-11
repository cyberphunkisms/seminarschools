#!/usr/bin/env node
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', 'public');
const CHROME = process.env.CHROME_EXECUTABLE || (fs.existsSync('/tmp/chromium')
  ? '/tmp/chromium'
  : '');
const CASES = [
  {width: 1440, height: 1000, zoom: 1, touch: false},
  {width: 970, height: 904, zoom: 1, touch: false},
  {width: 760, height: 900, zoom: 1, touch: false},
  {width: 375, height: 812, zoom: 1, touch: true},
  {width: 320, height: 760, zoom: 1, touch: true},
  {width: 970, height: 904, zoom: 2, touch: false},
];
const failures = [];
let assertions = 0;

function check(condition, label, detail = '') {
  assertions += 1;
  if (!condition) failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
}

function equal(actual, expected, label) {
  check(actual === expected, label, `expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
}

function mime(file) {
  return ({
    '.css': 'text/css; charset=utf-8',
    '.gif': 'image/gif',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.webp': 'image/webp',
    '.xml': 'application/xml; charset=utf-8',
  })[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function resolveSource(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://home.test').pathname);
  } catch (_) {
    return null;
  }
  const requested = path.resolve(ROOT, pathname.replace(/^\/+/, ''));
  if (requested !== ROOT && !requested.startsWith(`${ROOT}${path.sep}`)) return null;
  try {
    const stat = fs.statSync(requested);
    if (stat.isFile()) return requested;
    if (stat.isDirectory()) {
      const index = path.join(requested, 'index.html');
      if (fs.existsSync(index)) return index;
    }
  } catch (_) {}
  return null;
}

async function startServer() {
  const server = http.createServer((request, response) => {
    const file = resolveSource(request.url || '/');
    if (!file) {
      response.writeHead(404, {'content-type': 'text/plain; charset=utf-8'});
      response.end('Not found');
      return;
    }
    response.writeHead(200, {'cache-control': 'no-store', 'content-type': mime(file)});
    fs.createReadStream(file).pipe(response);
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    base: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(resolve => server.close(resolve)),
  };
}

async function runCase(browser, base, setting) {
  const context = await browser.newContext({
    viewport: { width: setting.width, height: setting.height },
    hasTouch: setting.touch,
    reducedMotion: setting.width === 760 ? 'reduce' : 'no-preference',
  });
  await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  const label = setting.width + 'px at zoom ' + setting.zoom;
  const control = id => page.locator('#branch-control-' + id);
  const visible = id => control(id).isVisible();
  const rootCount = () => page.locator('#branch-list > .branch-item:visible').count();
  const group = () => page.locator('#project-web').getAttribute('data-web-group');
  const waitForGroup = id => page.locator('#project-web[data-web-group="' + id + '"]').waitFor();
  const verifyWidth = () => page.evaluate(() => {
    const stage = document.querySelector('.branch-stage').getBoundingClientRect();
    return document.documentElement.scrollWidth <= innerWidth + 1
      && [...document.querySelectorAll('.branch-row')].every(row => {
        const rect = row.getBoundingClientRect();
        return !rect.width || (rect.left >= stage.left - 1 && rect.right <= stage.right + 1);
      });
  });
  async function open(query = '') {
    await page.goto(base + '/' + query, { waitUntil: 'domcontentloaded' });
    await page.locator('#project-web[data-web-ready="true"]').waitFor();
    if (setting.zoom !== 1) await page.evaluate(zoom => document.documentElement.style.zoom = String(zoom), setting.zoom);
  }
  try {
    await open();
    equal(await rootCount(), 6, label + ' begins with six work branches');
    check(await verifyWidth(), label + ' fits the collapsed tree');
    const anchor = await control('section-teaching').elementHandle();
    const offset = node => node.getBoundingClientRect().top - node.closest('.branch-stage').getBoundingClientRect().top;
    const initialTop = await anchor.evaluate(offset);
    await control('section-teaching').press('Enter');
    equal(await control('section-teaching').getAttribute('aria-expanded'), 'true', label + ' can open a branch with Enter');
    const expandedTop = await anchor.evaluate(offset);
    check(Math.abs(expandedTop - initialTop) < 1, label + ' preserves the branch anchor as its children grow');
    for (const id of ['learning-modules', 'lessons-art']) await control(id).click();
    check(await visible('ap-art-history-gallery'), label + ' reaches the gallery through Art');
    check(await verifyWidth(), label + ' fits the open Art branch');
    equal(await rootCount(), 6, label + ' keeps every root sibling exposed');
    equal(await page.locator('.branch-children:visible').count(), 3, label + ' opens one lineage');
    equal(await control('ap-art-history-gallery').getAttribute('href'), '/modules/aparthistory/gallery/', label + ' gallery has a direct link');
    await page.goBack();
    await waitForGroup('learning-modules');
    equal(await group(), 'learning-modules', label + ' Back restores the previous open branch');
    await page.goForward();
    await waitForGroup('lessons-art');
    equal(await group(), 'lessons-art', label + ' Forward restores Art');
    await control('ap-art-history-gallery').click();
    check(new URL(page.url()).pathname === '/modules/aparthistory/gallery/', label + ' follows the gallery destination');
    await page.goBack();
    await waitForGroup('lessons-art');
    equal(await group(), 'lessons-art', label + ' returning from the gallery restores the path');
    await control('ap-art-history-gallery').press('Escape');
    equal(await group(), 'learning-modules', label + ' Escape collapses Art');
    equal(await page.evaluate(() => document.activeElement.id), 'branch-control-lessons-art', label + ' Escape restores focus');
    await control('section-games').click();
    await control('bookworm-burrows').click();
    equal(await control('bb-first-letters').getAttribute('href'), '/bbinvite/', label + ' reaches First Letters through Games');
    check(!(await visible('lessons-art')), label + ' closes the previous descent');
    await open('?web=teacher-resources&project=ai-teacher-resources');
    equal(await control('ai-teacher-resources').getAttribute('href'), '/aitr/', label + ' restores a legacy deep link');
    await open('?web=bookworm-burrows');
    check(await visible('bb-first-letters'), label + ' restores a shared Games branch');
    check(await verifyWidth(), label + ' fits the open Games branch');
    equal(errors.length, 0, label + ' has no page JavaScript errors');
  } finally {
    await context.close();
  }
}

async function verifyCatalogue(browser, base) {
  const page = await browser.newPage();
  await page.goto(base + '/projects/#catalogue-search', { waitUntil: 'domcontentloaded' });
  await page.locator('#project-query').fill('AP Art History');
  check(await page.locator('[data-project-row]:visible .catalogue-item-title a[href="/modules/aparthistory/gallery/"]').isVisible(), 'catalogue search finds the exact gallery');
  for (const route of ['teaching', 'games', 'research', 'books', 'programmes', 'tools', 'about']) {
    await page.goto(base + '/projects/' + route + '/', { waitUntil: 'domcontentloaded' });
    equal(await page.getByRole('navigation', { name: 'Main navigation' }).count(), 1, route + ' hub shares the main navigation');
    equal(await page.locator('body').getAttribute('data-geometry'), 'indra-web', route + ' hub keeps its shared geometry');
  }
  await page.close();

  const fallback = await browser.newContext({ javaScriptEnabled: false });
  try {
    const plain = await fallback.newPage();
    await plain.goto(base + '/');
    const directory = plain.getByRole('navigation', { name: 'Project categories without JavaScript' });
    for (const name of ['Teaching', 'Lessons', 'Art']) await directory.getByText(name, { exact: true }).click();
    check(await directory.getByRole('link', { name: 'AP Art History Gallery', exact: true }).isVisible(),
      'the no-script tree reaches the Art History Gallery');
  } finally {
    await fallback.close();
  }
}

(async()=>{
  let server,browser;
  try {
    const base=process.env.HOME_WEB_URL||(server=await startServer()).base;
    browser=await chromium.launch({headless:true,...(CHROME ? { executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : {})});
    for (const setting of CASES) await runCase(browser, base, setting);
    await verifyCatalogue(browser, base);
    if(failures.length)throw new Error(failures.join('\n'));
    console.log(`PROJECT TREE BROWSER CHECK PASSED — ${assertions} assertions across tree navigation, keyboard, history, search and responsive states.`);
  } catch(error) {console.error(error.stack||String(error));process.exitCode=1;}
  finally {if(browser)await browser.close();if(server)await server.close();}
})();
