import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, lstat, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../', import.meta.url));
const functionPath = ['netlify', 'functions', 'tutoring-modules.mjs'];
const sealedName = 'tutoring-modules.enc';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const preTimelineHandler = '12dded56692fc631aa7cf2193ff1ab60e4ad480959ccb7b987bd9ff7ace87705';

async function checkPrivateFiles(root, expected, directory = root) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await checkPrivateFiles(root, expected, path);
      continue;
    }
    const name = relative(root, path).split(sep).join('/');
    assert(entry.isFile() && expected.has(name), `Unlisted private module file: ${name}`);
    assert.equal(digest(await readFile(path)), expected.get(name), `Private module hash changed: ${name}`);
    expected.delete(name);
  }
}

async function prepare() {
  if (process.argv.length !== 3) {
    throw new Error('Use: node scripts/prepare-tutoring-site.mjs <unpacked-website-directory>');
  }
  const site = await realpath(process.argv[2]);
  const moduleDirectory = await realpath(join(source, 'private-modules'));
  const publishDirectory = await realpath(join(site, 'public'));
  assert(moduleDirectory !== publishDirectory && !moduleDirectory.startsWith(publishDirectory + sep),
    'Private module source must stay outside public');
  const publicNames = await readdir(publishDirectory);
  assert(!publicNames.some((name) => ['private-modules', 'modules', 'moduletimeline'].includes(name.toLowerCase())),
    'The public directory contains a module route outside the protected function');

  const key = process.env.MODULES_KEY ?? '';
  const decodedKey = Buffer.from(key, 'base64url');
  assert(decodedKey.length === 32 && decodedKey.toString('base64url') === key,
    'Load the existing MODULES_KEY in the local environment');
  const prefix = process.env.MODULES_PASSWORD_PREFIX ?? '';
  const teacherPassword = process.env.MODULES_TEACHER_PASSWORD ?? '';
  assert(prefix.trim() && teacherPassword.trim(), 'Load the existing class and teacher settings in the local environment');
  assert(!(teacherPassword.startsWith(prefix) && /^[0-9]+$/.test(teacherPassword.slice(prefix.length))),
    'The teacher password must stay outside the class password pattern');

  const handler = join(site, ...functionPath);
  assert.equal(await realpath(dirname(handler)), dirname(handler), 'The function directory must be inside the website folder');
  assert((await lstat(handler)).isFile(), 'The current website function must be a regular file');
  const currentHandler = await readFile(handler);
  const intendedHandler = await readFile(join(source, ...functionPath));
  const replaceHandler = !currentHandler.equals(intendedHandler);
  assert(!replaceHandler || digest(currentHandler) === preTimelineHandler,
    'Reconcile this website function with the private package before sealing');
  const target = join(dirname(handler), sealedName);
  assert((await lstat(target)).isFile(), 'The existing encrypted bundle must be a regular file');

  const config = await readFile(join(site, 'netlify.toml'), 'utf8');
  const tutoring = config.split(/^\[/m).find((section) => section.startsWith('functions.tutoring-modules]')) ?? '';
  assert(/included_files\s*=\s*\[\s*"netlify\/functions\/tutoring-modules\.enc"\s*\]/.test(tutoring),
    'The website function must include its encrypted data in the bundle');

  const manifest = JSON.parse(await readFile(join(source, 'CONTENT_SHA256.json'), 'utf8'));
  assert.equal(digest(intendedHandler), manifest[functionPath.join('/')], 'The packaged runtime hash changed');
  const expected = new Map(Object.entries(manifest)
    .filter(([path]) => path.startsWith('private-modules/'))
    .map(([path, hash]) => [path.slice('private-modules/'.length), hash]));
  assert(expected.has('index.html'), 'The private package is missing its catalogue');
  const count = expected.size;
  await checkPrivateFiles(moduleDirectory, expected);
  assert.equal(expected.size, 0, 'Private module files are missing');

  const staging = await mkdtemp(join(dirname(handler), '.tutoring-seal-'));
  try {
    const prepared = join(staging, sealedName);
    const backup = join(staging, 'tutoring-modules.previous.enc');
    const replacement = join(staging, 'tutoring-modules.mjs');
    execFileSync(process.execPath, [join(source, 'scripts', 'seal-tutoring-modules.mjs'), moduleDirectory, prepared], {
      env: { MODULES_KEY: key },
    });
    const ciphertext = await readFile(prepared);
    if (replaceHandler) {
      await copyFile(target, backup);
      await writeFile(replacement, intendedHandler);
    }
    await rename(prepared, target);
    if (replaceHandler) {
      try {
        await rename(replacement, handler);
      } catch (error) {
        await rename(backup, target);
        throw error;
      }
    }
    console.log(`Sealed ${count} private files (${ciphertext.length} encrypted bytes).`);
    console.log(`Encrypted bundle SHA-256 ${digest(ciphertext)}.`);
  } finally {
    await rm(staging, { force: true, recursive: true });
  }
}

try {
  await prepare();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
