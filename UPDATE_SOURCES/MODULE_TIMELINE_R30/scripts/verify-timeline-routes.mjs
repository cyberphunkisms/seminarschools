import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFile, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'private-modules');
const testRoot = await mkdtemp(join(tmpdir(), 'seminar-timeline-routes-'));
const settings = {
  MODULES_KEY: randomBytes(32).toString('base64url'),
  MODULES_PASSWORD_PREFIX: 'timeline-test-class-',
  MODULES_TEACHER_PASSWORD: 'timeline-test-teacher',
};
const classPassword = settings.MODULES_PASSWORD_PREFIX + '17';
const teacherPassword = settings.MODULES_TEACHER_PASSWORD;

try {
  const routeMap = JSON.parse(await readFile(join(source, 'timeline', 'route-map.json'), 'utf8'));
  assert.equal(routeMap['english/ran'], '1');
  assert.equal(routeMap['esl/denote'], 'projects/denote');
  const moduleAliases = Object.entries(routeMap).filter(([, target]) => /^\d+$/.test(target));
  const numericEntries = (await readdir(source, { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name)).map(entry => entry.name);
  assert.deepEqual(new Set(moduleAliases.map(([, target]) => target)), new Set(numericEntries));
  execFileSync(process.execPath, [join(root, 'scripts', 'seal-tutoring-modules.mjs'), source,
    join(testRoot, 'tutoring-modules.enc')], { env: settings });
  const handler = join(testRoot, 'tutoring-modules.mjs');
  await copyFile(join(root, 'netlify', 'functions', 'tutoring-modules.mjs'), handler);
  Object.assign(process.env, settings);
  const { default: respond, config } = await import(pathToFileURL(handler));
  assert.deepEqual(config.path, ['/modules', '/modules/*', '/moduletimeline', '/moduletimeline/*']);

  const origin = 'https://timeline-route-test.invalid';
  const get = (path, cookie, method = 'GET') => respond(new Request(origin + path,
    { method, headers: cookie ? { Cookie: cookie } : {} }));
  const signIn = (path, password) => respond(new Request(origin + path,
    { method: 'POST', body: new URLSearchParams({ password }) }));

  for (const path of ['/moduletimeline', '/moduletimeline/', '/moduletimeline/ted-ed/',
    '/modules/english', '/modules/esl/', '/modules/english/ran', '/modules/esl/denote', '/modules/1/', '/modules/english/ran/lesson.pdf']) {
    assert.equal((await get(path)).status, 401, path);
  }
  const classSignIn = await signIn('/moduletimeline?subject=history', classPassword);
  assert.equal(classSignIn.status, 303);
  assert.equal(classSignIn.headers.get('location'), '/moduletimeline/?subject=history');
  const classSessions = classSignIn.headers.getSetCookie();
  assert.equal(classSessions.length, 2);
  assert.ok(classSessions[0].includes('Path=/modules;'));
  assert.ok(classSessions[1].includes('Path=/moduletimeline;'));
  assert.ok(classSessions.every(value => value.includes('Secure; HttpOnly; SameSite=Lax')));
  const classCookie = classSessions[0].split(';')[0];
  assert.equal(classCookie, classSessions[1].split(';')[0]);

  const teacherSignIn = await signIn('/modules/english/ran/teacher.html', teacherPassword);
  assert.equal(teacherSignIn.status, 303);
  assert.equal(teacherSignIn.headers.get('location'), '/modules/english/ran/teacher.html');
  const teacherCookie = teacherSignIn.headers.getSetCookie()[0].split(';')[0];
  const aliasSignIn = await signIn('/modules/english/ran?from=timeline', classPassword);
  assert.equal(aliasSignIn.headers.get('location'), '/modules/english/ran?from=timeline');
  const subjectSignIn = await signIn('/modules/esl', classPassword);
  assert.equal(subjectSignIn.status, 303);
  assert.equal(subjectSignIn.headers.get('location'), '/moduletimeline/?view=links&subject=esl');
  const subjects = JSON.parse(await readFile(join(source, 'timeline', 'subjects.json'), 'utf8'));
  for (const subject of subjects) {
    const subjectIndex = await get('/modules/' + subject + '/', classCookie);
    assert.equal(subjectIndex.status, 303);
    assert.equal(subjectIndex.headers.get('location'), '/moduletimeline/?view=links&subject=' + subject);
  }

  async function assertFile(route, file, cookie) {
    const response = await get(route, cookie);
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get('cache-control'), 'private, no-store', route);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(join(source, file)), route);
  }

  await assertFile('/moduletimeline/eng4u-portfolio/', 'timeline/eng4u-portfolio/index.html', classCookie);
  await assertFile('/moduletimeline/eng4u-portfolio/coverage.json', 'timeline/eng4u-portfolio/coverage.json', classCookie);
  assert.equal((await get('/moduletimeline/eng4u-portfolio/')).status, 401);

  for (const [alias, target] of Object.entries(routeMap)) {
    const path = '/modules/' + alias;
    const response = await get(path, classCookie);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const html = await response.text();
    assert.ok(html.includes('<base href="/modules/' + target + '/">'), path);
    if (/^\d+$/.test(target)) {
      const raw = await readFile(join(source, target, 'index.html'), 'utf8');
      const restored = html.replace('<base href="/modules/' + target + '/">', '')
        .split(path + '#').join('#');
      assert.equal(restored, raw, path);
      for (const [file, cookie] of [['teacher.html', teacherCookie], ['teacher.pdf', teacherCookie],
        ['lesson.pdf', classCookie], ['worksheet.pdf', classCookie]]) {
        if (file.startsWith('teacher.')) {
          assert.equal((await get(path + '/' + file, classCookie)).status, 401);
          assert.equal((await signIn(path + '/' + file, classPassword)).status, 401);
        }
        if (file !== 'teacher.html') await assertFile(path + '/' + file, target + '/' + file, cookie);
        else assert.equal((await get(path + '/' + file, cookie)).status, 200);
      }
    }
  }

  const ran = await get('/modules/english/ran', classCookie);
  assert.match(await ran.text(), /href="\/modules\/english\/ran#watch"/);
  assert.equal((await get('/modules/english/ran', classCookie, 'HEAD')).status, 200);
  assert.equal((await get('/modules/english/unknown', classCookie)).status, 404);
  assert.equal((await get('/modules/unknown', classCookie)).status, 404);
  assert.equal((await get('/modules/unknown/ran', classCookie)).status, 404);
  assert.equal((await get('/modules/english/ran/extra/worksheet.pdf', classCookie)).status, 404);
  assert.equal((await get('/moduletimeline/teacher.pdf', classCookie)).status, 401);
  const denote = await get('/modules/esl/denote', classCookie);
  const denotePage = await denote.text();
  assert.match(denotePage, /href="\/aitr\/#denote"/);
  assert.equal((denotePage.match(/<li>/g) ?? []).length, 7);

  await assertFile('/modules/1/', '1/index.html', classCookie);
  await assertFile('/modules/', 'index.html', classCookie);
  await assertFile('/modules/1/lesson.pdf', '1/lesson.pdf', classCookie);
  await assertFile('/modules/assets/qr/module-1.png', 'assets/qr/module-1.png', classCookie);
  await assertFile('/modules/1/teacher.html', '1/teacher.html', teacherCookie);
  await assertFile('/moduletimeline/', 'timeline/index.html', classCookie);
  await assertFile('/moduletimeline/ted-ed/', 'timeline/ted-ed/index.html', classCookie);
  assert.ok((await stat(join(source, 'timeline', 'route-map.json'))).isFile());

  const brand = pathToFileURL(join(source, 'assets', 'export-brand.js'));
  globalThis.location = new URL(origin + '/modules/english/ran');
  globalThis.document = { querySelector: () => ({ href: origin + '/modules/1/' }) };
  const { seminarSchoolsUrl } = await import(brand);
  assert.equal(seminarSchoolsUrl, 'https://seminarschools.com/modules/1/');

  console.log(`Verified ${Object.keys(routeMap).length} semantic routes, ${subjects.length} subject indexes, ${numericEntries.length} numeric targets, teacher access, the timeline, the TED playlist and original export QR destinations.`);
} finally {
  await rm(testRoot, { recursive: true, force: true });
}
