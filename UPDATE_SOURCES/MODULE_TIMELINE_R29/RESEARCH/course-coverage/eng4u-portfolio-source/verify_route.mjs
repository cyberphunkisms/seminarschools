import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const staged = await mkdtemp(join(tmpdir(), 'eng4u-portfolio-'));
const source = join(staged, 'private-modules');
const baseline = join(root, '..', 'cl-timeline', 'work');
const home = '/moduletimeline/eng4u-portfolio/';
const settings = {
  MODULES_KEY: randomBytes(32).toString('base64url'),
  MODULES_PASSWORD_PREFIX: 'portfolio-test-',
  MODULES_TEACHER_PASSWORD: 'portfolio-teacher',
};
try {
  await mkdir(join(source, 'timeline'), { recursive: true });
  await writeFile(join(source, 'index.html'), '<html lang="en"><title>Test fixture</title></html>');
  const destination = join(source, 'timeline', 'eng4u-portfolio');
  await cp(join(root, 'eng4u-portfolio'), destination, { recursive: true });
  execFileSync(process.execPath, [join(baseline, 'scripts', 'seal-tutoring-modules.mjs'),
    source, join(staged, 'tutoring-modules.enc')], { env: settings });
  const handler = join(staged, 'tutoring-modules.mjs');
  await copyFile(join(baseline, 'netlify', 'functions', 'tutoring-modules.mjs'), handler);
  Object.assign(process.env, settings);
  const { default: respond } = await import(pathToFileURL(handler));
  const get = (path, cookie) => respond(new Request('https://portfolio.test' + path, {
    headers: cookie ? { Cookie: cookie } : {},
  }));
  for (const path of [home, home + 'coverage.csv', home + 'coverage.json']) {
    assert.equal((await get(path)).status, 401, path);
  }
  const signIn = await respond(new Request('https://portfolio.test' + home, {
    method: 'POST', body: new URLSearchParams({ password: settings.MODULES_PASSWORD_PREFIX + '1' }),
  }));
  assert.equal(signIn.status, 303);
  const cookie = signIn.headers.getSetCookie()[0].split(';')[0];
  assert.equal((await get(home.slice(0, -1), cookie)).headers.get('location'), home);
  for (const part of ['', 'coverage.csv', 'coverage.json']) {
    const response = await get(home + part, cookie);
    assert.equal(response.status, 200, part);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),
      await readFile(join(destination, part || 'index.html')));
  }
  console.log('Protected timeline route passes class sign-in, canonical redirect and byte-for-byte download tests.');
} finally {
  await rm(staged, { recursive: true, force: true });
}
