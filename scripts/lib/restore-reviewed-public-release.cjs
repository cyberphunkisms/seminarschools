'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {zstdDecompressSync} = require('node:zlib');

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestName = 'REVIEWED_PUBLIC_RELEASE.json';
const publicMetadata = new Set([
  'PUBLIC_FILES_SHA256.json',
  'SOURCE_RESTORE_MANIFEST.json',
  'PDF_QR_RELEASE_MANIFEST.json',
]);

function safePath(name) {
  return typeof name === 'string' && !/[\x00-\x1f\\:*?"<>|]/u.test(name)
    && name.split('/').every(part => part && !/^[.]$|^[.][.]$|^[.]git$|[ .]$/iu.test(part));
}

function allowedDestination(name) {
  if (!safePath(name)) return false;
  if (publicMetadata.has(name)) return true;
  if (name.startsWith('public/')) {
    return !/^public\/(?:private-modules|moduletimeline|EDITABLE_MASTERS|UPDATE_SOURCES)(?:\/|$)/iu.test(name);
  }
  return name.startsWith('modules/')
    && !/(?:^|\/)(?:teacher[^/]*|drafts?[^/]*|answer[-_]?keys?[^/]*|private[^/]*)(?:\/|$)/iu.test(name);
}

function readRegular(filename) {
  assert(fs.lstatSync(filename).isFile(), 'Expected a regular file: '+filename);
  return fs.readFileSync(filename);
}

function restoreReviewedPublicRelease(root, successorHashes = new Map()) {
  const location = path.join(root,manifestName);
  if (!fs.existsSync(location)) return 0;
  const manifest = JSON.parse(readRegular(location));
  assert.equal(manifest.version,1,'Unrecognised reviewed release format');
  assert(Array.isArray(manifest.parts) && manifest.parts.length > 0,'No reviewed release parts');
  assert(Number.isSafeInteger(manifest.bytes) && manifest.bytes > 4 && manifest.bytes <= 256*1024*1024,
    'Invalid reviewed release size');
  const compressed = Buffer.concat(manifest.parts.map((row,index) => {
    assert.equal(row.path,'release/r105-student/'+String(index).padStart(3,'0')+'.zst.part',
      'Unapproved reviewed release part');
    const bytes = readRegular(path.join(root,row.path));
    assert.equal(bytes.length,row.bytes,'Reviewed release part size differs: '+row.path);
    assert.equal(digest(bytes),row.sha256,'Reviewed release part checksum differs: '+row.path);
    return bytes;
  }));
  assert.equal(digest(compressed),manifest.sha256,'Reviewed release checksum differs');
  const expanded = zstdDecompressSync(compressed,{maxOutputLength:manifest.bytes});
  assert.equal(expanded.length,manifest.bytes,'Reviewed release length differs');
  const contentOffset = expanded.readUInt32LE(0)+4;
  assert(contentOffset > 4 && contentOffset < expanded.length,'Invalid reviewed release header');
  const rows = JSON.parse(expanded.subarray(4,contentOffset));
  assert(Array.isArray(rows) && rows.length===manifest.files,'Reviewed release inventory differs');
  const seen = new Set();
  const changed = [];
  for (const row of rows) {
    assert(allowedDestination(row.path),'Unapproved reviewed release destination: '+row.path);
    const key = row.path.toLowerCase();
    assert(!seen.has(key),'Duplicate reviewed release destination: '+row.path);
    seen.add(key);
    assert(Number.isSafeInteger(row.offset) && Number.isSafeInteger(row.bytes)
      && row.offset >= 0 && row.bytes >= 0 && row.offset+row.bytes <= expanded.length-contentOffset,
      'Invalid reviewed release range: '+row.path);
    const bytes = expanded.subarray(contentOffset+row.offset,contentOffset+row.offset+row.bytes);
    assert.equal(digest(bytes),row.sha256,'Reviewed release file checksum differs: '+row.path);
    const parts = row.path.split('/');
    let dir = root;
    for (const part of parts.slice(0,-1)) {
      dir = path.join(dir,part);
      const info = fs.lstatSync(dir,{throwIfNoEntry:false});
      assert(!info || info.isDirectory(),'Unexpected release directory: '+dir);
    }
    const filename = path.join(root,row.path);
    const current = fs.existsSync(filename)?digest(readRegular(filename)):null;
    if (current === row.sha256 || (current && successorHashes.get(row.path)?.has(current))) continue;
    assert.equal(current,row.previous,'Reviewed release base file differs: '+row.path);
    changed.push({filename,bytes});
  }
  for (const file of changed) {
    fs.mkdirSync(path.dirname(file.filename),{recursive:true});
    const temporary = file.filename+'.reviewed-release-'+process.pid;
    fs.writeFileSync(temporary,file.bytes,{flag:'wx'});
    fs.renameSync(temporary,file.filename);
  }
  return changed.length;
}

module.exports = restoreReviewedPublicRelease;
