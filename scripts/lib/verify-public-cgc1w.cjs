'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function assertReviewedCgc1w(site) {
  const publicRoot = path.join(site,'public');
  const modules = path.join(publicRoot,'modules');
  const listing = JSON.parse(fs.readFileSync(path.join(site,'data','public-cgc1w.json'),'utf8'));
  assert.equal(listing.course, 'modules/cgc1w');
  assert.equal(listing.version, 1);
  const studentPhotoCount = listing.student_photo_count;
  if (studentPhotoCount === undefined) {
    assert.equal(listing.files.length, 164);
  } else {
    assert(Number.isSafeInteger(studentPhotoCount) && studentPhotoCount > 0);
    assert.equal(listing.files.filter(row => /^public\/modules\/cgc1w\/photos\/[a-z0-9-]+\.jpg$/.test(row.path)).length, studentPhotoCount);
    assert(listing.files.some(row => row.path === 'public/modules/cgc1w/CGC1W_Explore_Canada_Workbook.pdf'));
    assert.equal(listing.files.length, 165 + studentPhotoCount);
  }
  for (const name of fs.readdirSync(publicRoot)) {
    assert(!['private-modules','moduletimeline'].includes(name.toLowerCase()),
      'Private learning files must remain outside the public directory.');
  }
  if (!fs.existsSync(path.join(site,'data','public-student-modules.json'))) {
    assert.deepEqual(fs.readdirSync(modules),['cgc1w']);
  }
  assert(fs.lstatSync(modules).isDirectory(), 'The public modules directory must be a real directory.');
  const expected = new Map();
  for (const row of listing.files) {
    assert(/^public\/modules\/cgc1w\/(?:course\.(?:css|js)|CGC1W_Explore_Canada_Workbook\.pdf|photos\/[a-z0-9-]+\.jpg|cgc1w-printable-worksheets\.zip|0(?:0[1-9]|[1-6][0-9]|7[0-8])\/index\.html|index\.html|sitemap\.xml|sources\/index\.html|(?:lessons|sustainability-lens)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?index\.html)$/.test(row.path),
      'A reviewed course path must stay within CGC1W.');
    assert(!expected.has(row.path), 'Duplicate reviewed course path.');
    expected.set(row.path,row);
  }
  function verify(dir) {
    assert(fs.lstatSync(dir).isDirectory(), 'Course directories must be real directories.');
    for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
      const name=path.join(dir,entry.name);
      if (entry.isDirectory()) {
        verify(name);
        continue;
      }
      const relative = path.relative(site,name).split(path.sep).join('/');
      const row = expected.get(relative);
      assert(entry.isFile() && row, 'Unreviewed file in the public course.');
      const bytes = fs.readFileSync(name);
      assert.equal(bytes.length,row.bytes,relative);
      assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256,relative);
      expected.delete(relative);
    }
  }
  verify(path.join(modules,'cgc1w'));
  assert.equal(expected.size,0,'A reviewed course file is missing.');
  return listing;
};
