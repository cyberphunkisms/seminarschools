'use strict';

// Reconcile the two changed QR downloads before the existing static generator.
// The approved release, not the local binaries, determines the expected bytes.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const page = path.join(root, 'saul/index.html');

// Python uses platform-native newlines when it writes this generated page.
// Keep the release byte format stable for the archive parser and its hashes.
if (process.argv.includes('--finish')) {
  const rendered = fs.readFileSync(page, 'utf8');
  const lf = rendered.replace(/\r\n/g, '\n');
  if (rendered !== lf) fs.writeFileSync(page, lf);
  return;
}

const read = name => fs.readFileSync(path.join(root, name));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ledgerFile = 'data/saul-cv-pdf-manifest.json';
const original = read(ledgerFile);
const legacy = 'c8ee5eb865d91c925988f1330ff53fdab90a4e18643760c003e929c583a81971';
const approved = '2b7e3c36e9eb6e6e609045acf88922be53ba3760287d8dcbe2a5d2101562bb97';
const revision = digest(original);
if (revision === legacy || revision === approved) {
  const ledger = JSON.parse(original);
  const files = JSON.parse(read('PUBLIC_FILES_SHA256.json')).files;
  const proofs = JSON.parse(read('PDF_QR_RELEASE_MANIFEST.json'));
  const pdf = ledger.everything_output;
  const record = proofs.direct_pdfs.find(row => row.output === 'public/' + pdf.path);
  assert.equal(record.output_pages, pdf.pages, 'Unexpected QR page count');
  for (const item of [pdf, ledger.bundle]) {
    const row = files.find(entry => entry.path === 'public/' + item.path);
    const payload = read(item.path);
    assert.equal(payload.length, row.bytes, 'Unexpected QR download length');
    assert.equal(digest(payload), row.sha256, 'Unexpected QR download hash');
    item.bytes = row.bytes;
    item.sha256 = row.sha256;
  }
  assert.equal(pdf.sha256, record.output_sha256, 'QR release differs');
  const updated = JSON.stringify(ledger, null, 2) + '\n';
  assert.equal(digest(updated), approved, 'Unexpected change to download metadata');
  if (revision === legacy) fs.writeFileSync(path.join(root, ledgerFile), updated);
}

// The profile generator owns the last script before </head>. Geometry and
// accessibility passes can append multiple stylesheets after the QR link.
// Move the complete trailing stylesheet run together to retain cascade order.
const html = fs.readFileSync(page, 'utf8');
const next = html.replace(
  /(<script type="application\/ld\+json">[^<]*<\/script>)(\s*)((?:<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>\s*)+)(?=<\/head>)/i,
  (_, profile, gap, styles) => styles + profile + gap,
);
if (next !== html) fs.writeFileSync(page, next);
