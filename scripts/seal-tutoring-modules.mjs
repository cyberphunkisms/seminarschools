import { createCipheriv, randomBytes } from 'node:crypto';
import { readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';

const [inputDirectory, outputFile, extra] = process.argv.slice(2);
const encodedKey = process.env.MODULES_KEY ?? '';
const key = Buffer.from(encodedKey, 'base64url');

if (!inputDirectory || !outputFile || extra || basename(outputFile) !== 'tutoring-modules.enc') {
  throw new Error('Use: node scripts/seal-tutoring-modules.mjs <private-module-directory> <path-to-tutoring-modules.enc>');
}
if (key.length !== 32 || key.toString('base64url') !== encodedKey) {
  throw new Error('MODULES_KEY must contain 32 random bytes encoded as base64url.');
}

const source = await realpath(inputDirectory);
const destination = resolve(await realpath(dirname(outputFile)), basename(outputFile));
const relativeOutput = relative(source, destination);
if (!relativeOutput.startsWith('..' + (process.platform === 'win32' ? '\\' : '/'))) {
  throw new Error('Write the sealed file outside the private module directory.');
}

const files = Object.create(null);
const segmentPattern = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

async function collect(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((first, second) => first.name.localeCompare(second.name))) {
    if (!segmentPattern.test(entry.name)) throw new Error(`Unsupported module path: ${entry.name}`);
    const file = join(directory, entry.name);
    const name = prefix + entry.name;
    if (entry.isDirectory()) {
      await collect(file, name + '/');
    } else if (entry.isFile()) {
      files[name] = (await readFile(file)).toString('base64');
    } else {
      throw new Error(`Expected a regular file or directory at ${name}`);
    }
  }
}

await collect(source);
if (!files['index.html']) throw new Error('The private module directory needs an index.html.');

const nonce = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm', key, nonce);
const ciphertext = Buffer.concat([cipher.update(JSON.stringify({ files }), 'utf8'), cipher.final()]);
await writeFile(destination, Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]), { mode: 0o600 });
