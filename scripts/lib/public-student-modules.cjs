'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {withPageEpigraph,epigraphPageKind} = require('./page-epigraphs.mjs');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const safeName = name => /^(?:[a-z0-9][a-z0-9._-]*\/)*[a-z0-9][a-z0-9._-]*$/i.test(name);
const privateName = /(?:^|\/)(?:teacher[^/]*|drafts?[^/]*|answer[-_]?keys?[^/]*|private[^/]*)($|\/)/i;
const approvedGalleryName = /^aparthistory\/gallery\/(?:index\.html|gallery\.(?:css|js)|works\.js|additional-works\.js|learning\.js|study-guides\.js|media-catalog\.js|media\/(?:index\.html|browse-media\.js))$/;
const approvedSharedNames = new Set([
  'index.html','hub.css','hub-search.js','pilot.css','pilot-notes.js','video-lessons/index.html',
  'assets/video-lessons.css','assets/video-lessons.js','assets/export-brand.js','assets/note-files.js','assets/google-docs.js',
  'assets/pilot-exports.js','assets/question-support.css','assets/classroom.css',
  'assets/classroom.js','assets/self-review.js','assets/scene-lessons.css',
  '43/study-image.jpg','43/art-notes.js','46/portrait.jpg',
  ...['index.html','rome.html','zulu.html','compare.html','worksheets.html','zulu-caption-lab.html','lesson.css','notes.js','print.js'].map(name=>'rome-zulu/'+name),
]);
const approvedRanNames = new Set([
  '1/styles.css','1/lesson.js','1/lesson-notes.js','1/images/ran-at-028.png',
  '1/export-pdf.js','1/export-word.js','1/vendor/pdf-lib.esm.min.js',
  '1/vendor/docx-9.6.1.mjs','1/vendor/pdf-lib-LICENSE.md','1/vendor/docx-LICENSE.txt',
  'english/ran/index.html','english/ran/lesson.pdf','english/ran/worksheet.pdf',
]);
function approvedRole(name, modules, aliases) {
  if (approvedGalleryName.test(name)) return true;
  if (/^(?:english|esl|media|geography|history|art|economics|law|philosophy|politics|science|sociology)\/index\.html$/.test(name)) return true;
  if (/^assets\/(?:learning-library-[0-9a-f]{12}\.(?:css|js)|study-layout-[0-9a-f]{12}\.css)$/.test(name)) return true;
  if (name==='225/index.html' || name==='geography/physical-geography/index.html') return true;
  if (approvedSharedNames.has(name) || name==='cgc1w/sitemap.xml' || name==='cgc1w/sources/index.html') return true;
  if (/^cgc1w\/(?:course\.(?:css|js)|cgc1w-printable-worksheets\.zip|CGC1W_Explore_Canada_Workbook\.pdf|photos\/[a-z0-9-]+\.jpg|0(?:0[1-9]|[1-6][0-9]|7[0-8])\/index\.html|index\.html|(?:lessons|sustainability-lens)\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)?index\.html)$/.test(name)) return true;
  if (modules.includes(1) && approvedRanNames.has(name)) return true;
  if (name.endsWith('/index.html') && Object.hasOwn(aliases,name.slice(0,-'/index.html'.length))) return true;
  const match = /^(\d+)\/(?:index\.html|lesson\.pdf|worksheet\.pdf)$/.exec(name)
    ?? /^assets\/qr\/module-(\d+)\.png$/.exec(name);
  return Boolean(match && String(Number(match[1]))===match[1] && modules.includes(Number(match[1])));
}
const listing = (root) => JSON.parse(fs.readFileSync(path.join(root,'data/public-student-modules.json'),'utf8'));
function verifyTree(moduleRoot, expected, bytesForPath) {
  const seen = new Set();
  assert(fs.lstatSync(moduleRoot).isDirectory(), 'Student modules root is not a real directory');
  function visit(where, base, ancestors) {
    const entries = fs.readdirSync(where,{withFileTypes:true});
    assert(entries.length,'Unreviewed empty module directory: '+base);
    for (const entry of entries) {
      const name = base + entry.name;
      assert(safeName(name) && !privateName.test(name),'Unapproved student module path: '+name);
      const file = path.join(where,entry.name);
      if (entry.isDirectory()) {
        assert(ancestors.has(name),'Unreviewed module directory: '+name);
        visit(file,name+'/',ancestors);
      } else {
        assert(entry.isFile() && seen.has(name)===false && Object.hasOwn(expected,name),'Unreviewed student module file: '+name);
        seen.add(name);
        assert.equal(digest(fs.readFileSync(file)),bytesForPath(name),'Reviewed module bytes changed: '+name);
      }
    }
  }
  const parents = new Set();
  for (const key of Object.keys(expected)) {
    const parts = key.split('/');
    while (parts.length>1) { parts.pop(); parents.add(parts.join('/')); }
  }
  visit(moduleRoot,'',parents);
  assert.equal(seen.size,Object.keys(expected).length,'A reviewed student module file is missing');
}
function verifyPublicStudentModules(root,publicRoot=null,galleryUpdates=[]) {
  const {version,modules,files,aliases,public_files: publicFiles} = listing(root);
  for (const row of galleryUpdates) {
    const match = /^(public\/)?modules\/(.+)$/.exec(row.path);
    assert(match && approvedGalleryName.test(match[2]), 'Unapproved gallery update: '+row.path);
    const inventory = match[1] ? publicFiles : files;
    const name = match[2];
    assert(inventory, 'Missing student inventory for '+row.path);
    const previous = Object.hasOwn(inventory,name) ? inventory[name] : null;
    assert.equal(previous,row.before,'Student gallery predecessor differs: '+row.path);
    inventory[name] = row.sha256;
  }
  assert(version===1 && Array.isArray(modules) && modules.length===new Set(modules).size
    && modules.every(id=>Number.isInteger(id)&&id>0&&id<=224),'Invalid student module review inventory');
  const routeMap = JSON.parse(fs.readFileSync(path.join(root,'UPDATE_SOURCES/MODULE_TIMELINE_R30/private-modules/timeline/route-map.json'),'utf8'));
  assert(aliases && typeof aliases==='object' && !Array.isArray(aliases),'Missing reviewed lesson aliases');
  assert.equal(Object.keys(aliases).length,modules.length,'One reviewed semantic alias is required per numbered lesson');
  for(const [alias,id] of Object.entries(aliases)) {
    assert(safeName(alias) && !privateName.test(alias) && modules.includes(id)
      && (!Object.hasOwn(routeMap,alias) || routeMap[alias]===String(id))
      && Object.hasOwn(files,alias+'/index.html'),'Unreviewed alias: '+alias);
    const aliasPage = fs.readFileSync(path.join(root,'modules',alias,'index.html'),'utf8');
    assert(aliasPage.includes('/modules/'+id+'/'),'Lesson alias does not reference its reviewed lesson: '+alias);
  }
  assert(files && typeof files==='object' && !Array.isArray(files)
    && Object.hasOwn(files,'index.html') && modules.every(id=>['index.html','lesson.pdf','worksheet.pdf'].every(name=>Object.hasOwn(files,id+'/'+name))),'Incomplete student module review inventory');
  for (const [name,hash] of Object.entries(files)) {
    assert(safeName(name) && !privateName.test(name) && /^[a-f0-9]{64}$/.test(hash),'Invalid public module inventory path or hash: '+name);
    assert(approvedRole(name,modules,aliases),'Not a reviewed student resource role: '+name);
  }
  const sourceRoot=path.join(root,'modules');
  verifyTree(sourceRoot,files,name=>files[name]);
  if (publicRoot) {
    for(const blocked of ['private-modules','moduletimeline']) {
      assert(!fs.lstatSync(path.join(publicRoot,blocked),{throwIfNoEntry:false}), 'Unexpected public private-module alias: '+blocked);
    }
    if (publicFiles) {
      assert.deepEqual(Object.keys(publicFiles).sort(),Object.keys(files).sort(),'Public student inventory differs');
      assert(Object.values(publicFiles).every(hash=>/^[a-f0-9]{64}$/.test(hash)),'Invalid public student hash');
      verifyTree(path.join(publicRoot,'modules'),publicFiles,name=>publicFiles[name]);
      return Object.keys(files);
    }
    verifyTree(path.join(publicRoot,'modules'),files,name=>{
      if (!name.endsWith('.html')) return files[name];
      const content=fs.readFileSync(path.join(sourceRoot,name),'utf8');
      const route='modules/'+name;
      return epigraphPageKind(route,content)==='page'?digest(withPageEpigraph(content,route)):files[name];
    });
  }
  return Object.keys(files);
}
module.exports = {verifyPublicStudentModules};
