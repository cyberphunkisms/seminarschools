import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const modules = join(root, 'private-modules');
const routes = (await readdir(modules, { withFileTypes: true }))
  .filter(entry => entry.isDirectory() && /^\d+$/.test(entry.name))
  .map(entry => entry.name)
  .sort((a, b) => Number(a) - Number(b));
assert.ok(routes.length, 'No numbered modules are available to test.');

const isolated = await mkdtemp(join(tmpdir(), 'seminar-tutoring-verify-'));
const functionFile = 'tutoring-modules.mjs';
const bundle = 'tutoring-modules.enc';
const prefix = 'fake-class-prefix';
const teacherPassword = 'fake-teacher-password';
const testingEnvironment = {
  MODULES_KEY: randomBytes(32).toString('base64url'),
  MODULES_PASSWORD_PREFIX: prefix,
  MODULES_TEACHER_PASSWORD: teacherPassword,
};

try {
  const sealer = join(root, 'scripts', 'seal-tutoring-modules.mjs');
  const result = spawnSync(process.execPath, [sealer, modules, join(isolated, bundle)], {
    env: { ...process.env, ...testingEnvironment },
    stdio: 'inherit',
  });
  assert.equal(result.status, 0);
  await copyFile(join(root, 'netlify', 'functions', functionFile), join(isolated, functionFile));
  Object.assign(process.env, testingEnvironment);
  const { default: respond } = await import(pathToFileURL(join(isolated, functionFile)));
  const origin = 'https://tutoring-test.invalid';
  const request = (path, cookie, method = 'GET') => respond(new Request(origin + path, {
    method,
    headers: cookie ? { Cookie: cookie } : {},
  }));
  const signIn = (path, password) => respond(new Request(origin + path, {
    method: 'POST',
    body: new URLSearchParams({ password }),
  }));

  assert.equal((await request('/modules/')).status, 401);
  assert.equal((await signIn('/modules/', prefix)).status, 401);
  assert.equal((await signIn('/modules/', prefix + 'x')).status, 401);
  assert.equal((await signIn('/modules/', prefix + '009')).status, 303);

  const classAttempt = await signIn('/modules/', prefix + '5');
  const teacherAttempt = await signIn(`/modules/${routes[0]}/teacher.html`, teacherPassword);
  assert.equal(classAttempt.status, 303);
  assert.equal(teacherAttempt.status, 303);
  const classCookie = classAttempt.headers.get('set-cookie').split(';')[0];
  const teacherCookie = teacherAttempt.headers.get('set-cookie').split(';')[0];

  async function assertAsset(path, diskPath, cookie, mime) {
    const response = await request(path, cookie);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), mime, path);
    assert.equal(response.headers.get('cache-control'), 'private, no-store', path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(diskPath), path);
  }

  await assertAsset('/modules/', join(modules, 'index.html'), classCookie, /^text\/html/);
  await assertAsset('/modules/assets/seminarschools-qr-2in.png', join(modules, 'assets', 'seminarschools-qr-2in.png'), classCookie, /^image\/png/);
  for (const id of routes) {
    const url = `/modules/${id}/`;
    const dir = join(modules, id);
    const qr = `module-${id}.png`;
    await assertAsset(`/modules/assets/qr/${qr}`, join(modules, 'assets', 'qr', qr), classCookie, /^image\/png/);
    const files = await readdir(dir);
    assert.equal((await request(url)).status, 401, url);
    await assertAsset(url, join(dir, 'index.html'), classCookie, /^text\/html/);
    for (const name of ['teacher.html', 'teacher.pdf']) {
      assert.equal((await request(url + name, classCookie)).status, 401, url + name);
      await assertAsset(url + name, join(dir, name), teacherCookie, /^(text\/html|application\/pdf)/);
    }
    for (const name of ['lesson.pdf', ...files.filter(file => file === 'worksheet.pdf')]) {
      assert.equal((await request(url + name)).status, 401, url + name);
      await assertAsset(url + name, join(dir, name), classCookie, /^application\/pdf/);
    }
    for (const name of files.filter(file => /\.jpe?g$/i.test(file))) {
      assert.equal((await request(url + name)).status, 401, url + name);
      await assertAsset(url + name, join(dir, name), classCookie, /^image\/jpeg/);
    }
  }
  console.log(`Verified ${routes.length} numbered modules with separate anonymous, class and teacher sessions.`);
} finally {
  await rm(isolated, { recursive: true, force: true });
}
