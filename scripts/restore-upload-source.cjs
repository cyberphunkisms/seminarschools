'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
// The editable builder and the prebuilt Netlify package produce different
// public trees. A second editable build must validate its predecessor as
// editable output. Standalone restoration always checks the release archive.
if (process.env.npm_lifecycle_event === 'build'
    && fs.existsSync(path.join(root, 'modules/1/index.html'))
    && fs.existsSync(path.join(root, 'public/site-release.json'))
    && fs.existsSync(path.join(root, 'public/modules/aparthistory/gallery/index.html'))
    && !fs.existsSync(path.join(root, 'public/modules/1/index.html'))) {
  const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'));
  const inputs = read('SOURCE_RESTORE_MANIFEST.json');
  const names = [
    ...inputs.packed, ...inputs.aliases,
    ...(inputs.additional_payloads || []).flatMap(payload => payload.packed),
  ].map(row => row.path).filter(name => !name.startsWith('public/'));
  names.push(...Object.keys(read('data/public-student-modules.json').files)
    .map(name => 'modules/' + name));
  for (const name of names) {
    const info = fs.lstatSync(path.join(root, name), {throwIfNoEntry: false});
    if (!info?.isFile()) throw new Error('Missing editable source: ' + name);
  }
  const {execFileSync} = require('node:child_process');
  execFileSync(process.execPath, [path.join(__dirname, 'verify-public-deploy-parity.js')],
    {cwd:root,stdio:'inherit'});
  console.log('Existing editable build verified before regeneration.');
  return;
}

const revisions = [
  ['r105-course-revision', 'scripts/apply-r105-course-revision.py'],
  ['r105-subject-library', 'scripts/apply-r105-subject-library.py'],
].filter(([name]) => fs.existsSync(path.join(root, 'release', name, 'manifest.json')));
const successorHashes = new Map();
const reviewedReleases = [...revisions.map(([name]) => name), 'r105-site-synthesis', 'r105-project-branches', 'r105-ap-study-activities', 'r105-ap-complete-modules', 'r105-ap-gallery-audit', 'r105-ap-gallery-media','r105-ap-gallery-order'];
for (const name of reviewedReleases) {
  const location = path.join(root, 'release', name, 'manifest.json');
  if (!fs.existsSync(location)) continue;
  const manifest = JSON.parse(fs.readFileSync(location, 'utf8'));
  for (const file of manifest.files) {
    if (!successorHashes.has(file.path)) successorHashes.set(file.path, new Set());
    successorHashes.get(file.path).add(file.sha256);
  }
}
const restoredPublic = require('./lib/restore-reviewed-public-release.cjs')(root, successorHashes);
if (restoredPublic) console.log('Restored '+restoredPublic+' reviewed public release files.');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'SOURCE_RESTORE_MANIFEST.json'), 'utf8'));
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function target(name) {
  if (typeof name !== 'string' || name.includes('\\') || name.includes(':') || name.startsWith('/') ||
      name.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Unsafe source path');
  }
  return path.join(root, name);
}

function install(row, bytes) {
  if (bytes.length !== row.bytes || digest(bytes) !== row.sha256) {
    throw new Error(`Source bytes differ ${row.path}`);
  }
  const destination = target(row.path);
  if (fs.existsSync(destination)) return false;
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, bytes, { flag: 'wx' });
  return true;
}

function restorePackedSource({ payload, payload_bytes, payload_sha256, packed, codec = 'brotli' }) {
  if (packed.every(row => fs.existsSync(target(row.path)))) return 0;
  const compressed = fs.readFileSync(target(payload));
  if (compressed.length !== payload_bytes || digest(compressed) !== payload_sha256) {
    throw new Error(`Source payload checksum differs: ${payload}`);
  }
  const decompress = { brotli: zlib.brotliDecompressSync, zstd: zlib.zstdDecompressSync }[codec];
  if (typeof decompress !== 'function') throw new Error(`Unsupported source payload codec: ${codec}`);
  const records = decompress(compressed);
  if (records.subarray(0, 10).toString() !== 'SSSOURCE1\n') throw new Error('Source payload header differs');

  let offset = 10;
  let restored = 0;
  for (const row of packed) {
    if (offset + 12 > records.length) throw new Error('Truncated source record');
    const nameLength = records.readUInt32BE(offset);
    const length = Number(records.readBigUInt64BE(offset + 4));
    offset += 12;
    if (offset + nameLength + length > records.length) throw new Error('Truncated source bytes');
    const name = records.subarray(offset, offset + nameLength).toString();
    offset += nameLength;
    if (name !== row.path || length !== row.bytes) throw new Error(`Source record differs: ${row.path}`);
    if (install(row, records.subarray(offset, offset + length))) restored++;
    offset += length;
  }
  if (offset !== records.length) throw new Error('Unexpected source payload tail');
  return restored;
}

let restored = restorePackedSource(manifest);
for (const payload of manifest.additional_payloads ?? []) restored += restorePackedSource(payload);
let pending = manifest.aliases.filter(row => !fs.existsSync(target(row.path)));
while (pending.length) {
  const unresolved = [];
  for (const row of pending) {
    const source = target(row.from);
    if (fs.existsSync(source)) {
      if (install(row, fs.readFileSync(source))) restored++;
    } else {
      unresolved.push(row);
    }
  }
  if (unresolved.length === pending.length) throw new Error('Unresolved source copies');
  pending = unresolved;
}
console.log(`Restored ${restored} source files; existing local edits were retained.`);

for (const [name, runner] of revisions) {
  const { spawnSync } = require('node:child_process');
  const run = spawnSync(process.execPath, [path.join(__dirname, 'run-python.js'), runner], {
    cwd: root, stdio: 'inherit',
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error('Could not restore the reviewed ' + name + ' release');
}

require('./apply-r105-site-synthesis.cjs')(root, successorHashes);
require('./apply-r105-project-branches.cjs').applyProjectBranches(root);
