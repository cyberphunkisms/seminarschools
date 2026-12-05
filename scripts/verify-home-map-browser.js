#!/usr/bin/env node
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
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

function sameArray(actual, expected, label) {
  check(
    JSON.stringify(actual) === JSON.stringify(expected),
    label,
    `expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`,
  );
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
  const context=await browser.newContext({viewport:{width:setting.width,height:setting.height},hasTouch:setting.touch});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  const label=`${setting.width}px${setting.touch?' touch':''}${setting.zoom!==1?' zoom '+setting.zoom:''}`;
  async function open(url) {
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('[data-web-ready="true"]');
    if(setting.zoom!==1)await page.evaluate(zoom=>document.documentElement.style.zoom=String(zoom),setting.zoom);
  }
  try {
    await open(base);
    equal(await page.locator('.project-list-item').count(),7,label+' starts with seven categories');
    check(await page.locator('#webBack').isHidden(),label+' has no parent above the root');
    const data=await page.locator('#home-web-data').evaluate(node=>JSON.parse(node.textContent));
    const paths=[
      ['section-teaching','teacher-resources','ai-teacher-resources'],
      ['section-games','bookworm-burrows','bb-campaigns','studio-qibla'],
      ['section-games','bookworm-burrows','bb-make-belief','bbmb-plane-crash'],
      ['section-games','dominus-mundi','scramble-for-africa'],
      ['section-programmes','the-agora','sabachtan-seminar'],
    ];
    const nodes=new Map(data.nodes.map(node=>[node.id,node]));
    const parents=new Map(data.nodes.flatMap(node=>node.children.map(id=>[id,node.id])));
    for(const route of paths) {
      await open(base);
      for(const id of route) {
        await page.locator('#project-button-'+id).click();
        const node=nodes.get(id);
        const group=node.children.length?id:parents.get(id);
        equal(await page.locator('#project-web').getAttribute('data-web-group'),group,label+' opens '+id+' in its proper branch');
        equal(await page.locator('#projectPanel').getAttribute('data-selected-id'),id,label+' previews '+id);
        equal(await page.locator('#projectPanel .is-current').count(),1,label+' has one current preview');
        check(await page.locator('#projectPanel .is-current').evaluate(node=>!node.hasAttribute('inert')),label+' current preview is interactive');
        const currentIds=await page.locator('.project-list-item').evaluateAll(items=>items.map(item=>item.dataset.id).sort());
        sameArray(currentIds,[...nodes.get(group).children].sort(),label+' text list contains exactly the immediate children');
      }
      const leaf=route.at(-1),group=parents.get(leaf);
      await page.locator('#projectPanel .is-current h3').press('Escape');
      equal(await page.locator('#project-web').getAttribute('data-web-group'),group,label+' Escape keeps the current category');
      equal(await page.locator('#projectPanel').getAttribute('data-selected-id'),group,label+' Escape clears the leaf preview');
      equal(await page.evaluate(()=>document.activeElement.id),'project-button-'+leaf,label+' Escape restores keyboard focus');
      await page.locator('#webBack').click();
      equal(await page.locator('#project-web').getAttribute('data-web-group'),parents.get(group),label+' Back returns to the parent category');
    }
    for(const node of data.nodes.filter(node=>node.children.length)) {
      await open(base+'?web='+encodeURIComponent(node.id));
      equal(await page.locator('#project-web').getAttribute('data-web-group'),node.id,label+' restores shared branch '+node.id);
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' has no horizontal overflow in '+node.id);
      const leaves=node.children.map(id=>nodes.get(id)).filter(child=>!child.children.length);
      if(leaves.length>1) {
        const initial=await page.locator('#projectPanel').evaluate(panel=>panel.getBoundingClientRect().height);
        for(const leaf of leaves.slice(0,2)) {
          await page.locator('#project-button-'+leaf.id).click();
          const height=await page.locator('#projectPanel').evaluate(panel=>panel.getBoundingClientRect().height);
          check(Math.abs(height-initial)<1,label+' keeps preview height stable in '+node.id);
        }
      }
    }
    await open(base+'?web=teacher-resources&project=ai-teacher-resources');
    check(await page.locator('#projectPanel .is-current .open-project').getAttribute('href')==='/aitr/',label+' restores a shared leaf destination');
    equal(errors.length,0,label+' has no page JavaScript errors');
  } finally {await context.close();}
}

(async()=>{
  let server,browser;
  try {
    const base=process.env.HOME_WEB_URL||(server=await startServer()).base;
    browser=await chromium.launch({headless:true,...(CHROME?{executablePath:CHROME}:{})});
    for(const setting of CASES)await runCase(browser,base,setting);
    if(failures.length)throw new Error(failures.join('\n'));
    console.log(`HOME NESTED WEB BROWSER CHECK PASSED — ${assertions} assertions across category paths, keyboard return, shared links and responsive states.`);
  } catch(error) {console.error(error.stack||String(error));process.exitCode=1;}
  finally {if(browser)await browser.close();if(server)await server.close();}
})();
