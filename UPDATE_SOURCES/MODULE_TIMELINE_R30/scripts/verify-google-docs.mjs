import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { applyGoogleDocs } from './apply-google-docs.mjs';
import { addGoogleDocsExport, createGoogleDoc, requestFileAccess } from '../private-modules/assets/google-docs.js';

const source = resolve(process.argv[2] ?? 'cl-timeline/work');
const staging = await mkdtemp(join(tmpdir(), 'seminar-docs-test-'));
const fakeClient = '123-example.apps.googleusercontent.com';
const fakeToken = 'simulated-scope-token';
const testOrigin = 'https://seminar-test.example';
const fileScope = 'https://www.googleapis.com/auth/drive.file';
const sourceFiles = [
  'netlify/functions/tutoring-modules.mjs', 'private-modules/assets/pilot-exports.js',
  'private-modules/assets/note-files.js', 'private-modules/1/lesson-notes.js',
];
const lessonRoot = join(source, 'private-modules');
const numericLessons = (await readdir(lessonRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory() && /^[1-9]\d*$/.test(entry.name));
assert.ok(numericLessons.length);
for (const { name } of numericLessons) {
  const studentPage = await readFile(join(lessonRoot, name, 'index.html'), 'utf8');
  assert.match(studentPage, name === '1' ? /src="lesson-notes\.js"/ : /src="\.\.\/assets\/pilot-exports\.js"/, `Export engine for lesson ${name}`);
  assert.ok(studentPage.includes('data-export="copy"'), `Local copy fallback for lesson ${name}`);
}
try {
  for (const file of sourceFiles) {
    const target = join(staging, file);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(join(source, file), target);
  }
  const changed = await applyGoogleDocs(staging);
  const hash = async (file) => createHash('sha256').update(await readFile(join(staging, file))).digest('hex');
  const afterFirst = await Promise.all(changed.map(hash));
  await applyGoogleDocs(staging);
  assert.deepEqual(await Promise.all(changed.map(hash)), afterFirst, 'Installer must be idempotent');
  for (const name of changed) execFileSync(process.execPath, ['--check', join(staging, name)]);

  const privateRoot = join(staging, 'private-modules');
  for (const file of ['index.html', '1/index.html', '1/teacher.html']) {
    await writeFile(join(privateRoot, file), '<!doctype html><meta charset="utf-8"><title>Fixture lesson</title>');
  }
  process.env.MODULES_KEY = randomBytes(32).toString('base64url');
  process.env.MODULES_PASSWORD_PREFIX = 'mockstudent';
  process.env.MODULES_TEACHER_PASSWORD = 'mockteacher';
  const bundle = join(staging, 'netlify/functions/tutoring-modules.enc');
  execFileSync(process.execPath, [join(source, 'scripts/seal-tutoring-modules.mjs'), privateRoot, bundle], {
    env: { MODULES_KEY: process.env.MODULES_KEY },
  });
  const { default: serve } = await import(pathToFileURL(join(staging, sourceFiles[0])));
  const configPath = '/modules/assets/google-docs-config.json';
  const loggedIn = await serve(new Request(`${testOrigin}/modules/1/`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'password=mockstudent1',
  }));
  assert.equal(loggedIn.status, 303);
  const cookie = loggedIn.headers.getSetCookie()[0].split(';')[0];
  const get = (path, origin = testOrigin) => serve(new Request(`${origin}${path}`, { headers: { cookie } }));
  delete process.env.MODULES_GOOGLE_DOCS_CLIENT_ID;
  delete process.env.MODULES_GOOGLE_DOCS_ORIGIN;
  assert.deepEqual(await (await get(configPath)).json(), {});
  assert.equal((await get('/modules/1/')).headers.get('Cross-Origin-Opener-Policy'), null);
  process.env.MODULES_GOOGLE_DOCS_CLIENT_ID = fakeClient;
  process.env.MODULES_GOOGLE_DOCS_ORIGIN = `${testOrigin}/modules`;
  assert.deepEqual(await (await get(configPath)).json(), {});
  process.env.MODULES_GOOGLE_DOCS_ORIGIN = testOrigin;
  process.env.MODULES_GOOGLE_DOCS_CLIENT_ID = 'nonclient';
  assert.deepEqual(await (await get(configPath)).json(), {});
  process.env.MODULES_GOOGLE_DOCS_CLIENT_ID = fakeClient;
  const anonymous = await serve(new Request(`${testOrigin}${configPath}`));
  assert.ok(anonymous.headers.get('content-type').includes('text/html'));
  assert.ok(!(await anonymous.text()).includes(fakeClient));
  const gated = await get(configPath);
  assert.equal(gated.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(await gated.json(), { clientId: fakeClient, origin: testOrigin });
  assert.deepEqual(await (await get(configPath, 'https://wrong-origin.example')).json(), {});
  assert.equal((await get('/modules/1/')).headers.get('Cross-Origin-Opener-Policy'), 'same-origin-allow-popups');
  assert.equal((await get('/modules/1/teacher.html')).headers.get('Cross-Origin-Opener-Policy'), null);
} finally {
  await rm(staging, { recursive: true, force: true });
}

function simulateOAuth(response, grant = true) {
  return {
    initTokenClient(options) {
      assert.equal(options.scope, fileScope);
      assert.equal(options.client_id, fakeClient);
      assert.equal(options.include_granted_scopes, false);
      return { requestAccessToken({ prompt }) {
        assert.ok(prompt.includes('consent'));
        options.callback(response);
      } };
    },
    hasGrantedAllScopes(_response, scope) {
      assert.equal(scope, fileScope);
      return grant;
    },
  };
}
assert.equal(await requestFileAccess(simulateOAuth({ access_token: fakeToken }), fakeClient), fakeToken);
await assert.rejects(requestFileAccess(simulateOAuth({ error: 'access_denied' }), fakeClient), /not granted/);
await assert.rejects(requestFileAccess(simulateOAuth({ access_token: fakeToken }, false), fakeClient), /not granted/);
const sample = { title: 'Synthetic English notes', html: '<p>Invented notes only.</p>' };
let uploadCount = 0;
function simulatedUpload(path, options) {
  uploadCount++;
  assert.equal(path, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Authorization, `Bearer ${fakeToken}`);
  assert.equal(options.credentials, 'omit');
  assert.equal(options.redirect, 'error');
  const [, boundary] = options.headers['Content-Type'].split('boundary=');
  assert.ok(options.body.startsWith(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8`));
  assert.ok(options.body.includes('"mimeType":"application/vnd.google-apps.document"'));
  assert.ok(options.body.includes('Invented notes only.'));
  assert.ok(options.body.endsWith(`--${boundary}--\r\n`));
  return new Response(JSON.stringify({ id: 'synthetic-doc-id' }));
}
assert.equal(await createGoogleDoc(sample, fakeToken, simulatedUpload), 'https://docs.google.com/document/d/synthetic-doc-id/edit');
await assert.rejects(createGoogleDoc(sample, fakeToken, () => new Response('', { status: 403 })), /could not confirm/);
await assert.rejects(createGoogleDoc(sample, fakeToken, () => new Response(JSON.stringify({ id: '//example.com' }))), /usable link/);

// Browser controls use only these DOM and Google calls. Any unlisted request throws.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = new Map(); this.disabled = false; }
  addEventListener(event, callback) { this.listeners.set(event, callback); }
  setAttribute() {}
  append(...nodes) { this.children.push(...nodes); }
  insertAdjacentElement(_position, element) { this.next = element; }
  focus() { this.focused = true; }
  showModal() { this.open = true; }
  close() { this.open = false; return this.listeners.get('close')?.(); }
  click() { if (!this.disabled) return this.listeners.get('click')?.(); }
}
globalThis.document = { createElement: (tag) => new Element(tag), body: new Element('body') };
globalThis.HTMLDialogElement = Element;
globalThis.window = { isSecureContext: true };
globalThis.location = { origin: testOrigin };
globalThis.MutationObserver = class { observe() {} };
const copyButton = new Element('button');
const status = new Element('p');
const fields = [new Element('textarea')];
let available = false;
globalThis.fetch = (path, options) => {
  if (path === '/modules/assets/google-docs-config.json') {
    const settings = available ? { clientId: fakeClient, origin: testOrigin } : {};
    return new Response(JSON.stringify(settings), { headers: { 'Content-Type': 'application/json' } });
  }
  return simulatedUpload(path, options);
};
let note = '';
const args = {
  copyButton, status, fields,
  makeNotes: () => ({ title: sample.title, sections: [{ items: [{ answer: note }] }] }),
  makeArticle: () => ({ outerHTML: sample.html }),
};
await addGoogleDocsExport(args);
assert.equal(copyButton.next, undefined, 'Unconfigured lesson must preserve local control only');
available = true;
globalThis.google = { accounts: { oauth2: simulateOAuth({ error: 'access_denied' }) } };
await addGoogleDocsExport(args);
const save = copyButton.next;
const dialog = document.body.children.at(-1);
const [proceed, cancel] = dialog.children[2].children;
assert.ok(save.disabled);
note = 'Invented notes only.';
fields[0].listeners.get('input')();
assert.equal(save.disabled, false);
await save.click();
assert.ok(dialog.open);
assert.equal(uploadCount, 1, 'Opening the consent panel must not send notes');
await proceed.click();
assert.equal(uploadCount, 1, 'Refusing Google authorization must not send notes');
await cancel.click();
assert.equal(dialog.open, false);

globalThis.google = { accounts: { oauth2: simulateOAuth({ access_token: fakeToken }) } };
await addGoogleDocsExport(args);
const goodDialog = document.body.children.at(-1);
await copyButton.next.click();
assert.equal(uploadCount, 1, 'A selected account is not itself authorization to export notes');
await goodDialog.children[2].children[0].click();
assert.equal(uploadCount, 2, 'Consent should initiate exactly one document creation');
assert.equal(status.next.href, 'https://docs.google.com/document/d/synthetic-doc-id/edit');
assert.equal(status.next.hidden, false);
assert.equal(goodDialog.open, false);
let delayedGrant;
const delayedOAuth = {
  initTokenClient({ callback }) {
    delayedGrant = callback;
    return { requestAccessToken() {} };
  },
  hasGrantedAllScopes() { return true; },
};
globalThis.google = { accounts: { oauth2: delayedOAuth } };
await addGoogleDocsExport(args);
const cancelled = document.body.children.at(-1);
await copyButton.next.click();
const cancelledProceed = cancelled.children[2].children[0].click();
cancelled.children[2].children[1].click();
delayedGrant({ access_token: fakeToken });
await cancelledProceed;
assert.equal(uploadCount, 2, 'A late token must not send notes after the student cancels');
assert.equal(copyButton.next.disabled, false);
console.log(`Passed protected configuration, exact origin, installer idempotence, consent, cancellation, Drive upload and local copy fallback tests with ${numericLessons.length} numbered student routes.`);
