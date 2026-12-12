#!/usr/bin/env node
// Rebuild using node scripts/verify-ap-gallery-order.cjs --write after cataloguing a work.
// Sort positions are editorial aids, never substitutes for the museum's date or uncertainty.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const gallery = path.resolve(__dirname, '../modules/aparthistory/gallery');
for (const file of ['works','additional-works','media-catalog']) require(path.join(gallery,file+'.js'));
const {works: core} = globalThis.AP_ART_HISTORY;
const more = globalThis.AP_ART_HISTORY_EXPANSION;
const works = [...core,...more.works];
const lookup = new Map(works.map(w => [w.id,w]));
assert.deepEqual(core.map(w=>w.id), Array.from({length:250}, (_,i)=>i+1));
assert.equal(works.length,1050);
assert.equal(lookup.size,works.length);

// A specific phase, issue, version or object takes precedence over a dynasty,
// artist lifespan, date of remounting or period of an earlier building.
const anchors = new Map(Object.entries({
  43:1, 50:501, 53:534, 54:501, 58:1050, 129:1916, 144:1950, 168:1906,
  183:601, 184:641, 207:1401, 224:1979,
  261:-2540, 264:-1875, 267:-1650, 270:-1956, 271:-1870, 276:-1570,
  279:-1427, 287:-1240, 290:-1069, 300:-924, 309:-664, 310:-650, 312:-575,
  317:-534, 326:-467, 342:-399, 344:-380, 357:-269, 358:-269, 359:-221, 374:-34,
  384:34, 391:101, 409:267, 460:751, 515:1167, 520:1301, 521:1191,
  532:1260, 557:1326, 574:1467, 580:1494, 584:1433, 629:1501, 630:1500,
  651:1535, 667:1576, 671:1590, 710:1652, 732:1751, 745:1723, 781:1776,
  824:1801, 825:1801, 837:1809, 869:1841,
  // Only a dynasty and an artist are known. The two catalogued intervals intersect from 1855.
  896:1855, 917:1867, 954:1976
}).map(([id,year])=>[Number(id),year]));
function sortYear({id,date}) {
  if (anchors.has(id)) return anchors.get(id);
  const label = date.toLowerCase().replace(/(\d),(?=\d{3})/g,'$1');
  const sign = label.includes('bce') ? -1 : 1;
  // Use the first third, second third or final third for broad early/mid/late periods.
  const century = label.match(/(\d+)(st|nd|rd|th)\b(?=.*century)/);
  const value = label.match(/(\d+)(s?)/);
  assert(value, 'Unrecognised date for '+id);
  const prefix = label.slice(0, (century || value).index);
  const shift = /early/.test(prefix) ? 0 : /mid/.test(prefix) ? 33 : /late/.test(prefix) ? 66 : 0;
  if (century) return (sign<0 ? -100*century[1] : (century[1]-1)*100+1) + shift;
  // A bound such as 'before 1916' sorts at that limit, without inventing a creation year.
  const n = Number(value[1]);
  return sign*n + (value[2] && n%100===0 ? shift : 0);
}
for (const {id,date} of works) {
  assert(!/\d{5,}/.test(date), 'Unexpected year in '+id);
  for (const [,from,to] of date.matchAll(/(\d+)–(\d+)(?![a-z0-9])/gi)) {
    assert(date.includes('BCE') ? +from >= +to : +from <= +to, 'Reversed range '+id+' '+date);
  }
}
const years = Object.fromEntries(works.map(w=>[w.id,sortYear(w)]));
const sequence = works.map(w=>w.id).sort((a,b)=>years[a]-years[b] || a-b);
for (const id of sequence) assert(Number.isInteger(years[id]) && years[id]!==0 && years[id]<=2011, 'Review date '+id);
for (const [id,year] of [[1,-25500],[299,960],[382,1801],[412,401],[428,600],[498,1167],[580,1494],[709,1750],[851,1830],[954,1976]]) {
  assert.equal(years[id],year,lookup.get(id).title);
}
if (process.argv.includes('--write')) {
  const mediaFile=path.join(gallery,'media-catalog.js');
  const updated=fs.readFileSync(mediaFile,'utf8').replace(/^  (\[".*?\])[,]$/gm, (_,row)=>{
    const type=JSON.parse(row);
    type[3].sort((a,b)=>years[a]-years[b] || a-b);
    return '  '+JSON.stringify(type)+',';
  });
  fs.writeFileSync(mediaFile,updated);
  for (const type of globalThis.AP_ART_HISTORY_MEDIA) type[3].sort((a,b)=>years[a]-years[b] || a-b);
  more.chronology=sequence;
  more.sortYears=years;
  fs.writeFileSync(path.join(gallery,'additional-works.js'),'globalThis.AP_ART_HISTORY_EXPANSION = '+JSON.stringify(more)+';\n');
}
assert.deepEqual(more.chronology,sequence,'Gallery order has drifted from the printed date labels');
assert.deepEqual(more.sortYears,years,'Period navigation uses stale years');
const slugs = new Set(), labels = new Set(), covered = new Set();
for (const [slug, family, label, ids] of globalThis.AP_ART_HISTORY_MEDIA) {
  assert(family && label && !slugs.has(slug) && !labels.has(label) && /^[a-z0-9-]+$/.test(slug),slug);
  slugs.add(slug);
  labels.add(label);
  assert(ids.length && ids.length===new Set(ids).size,slug);
  assert.deepEqual(ids, sequence.filter(id=>ids.includes(id)), 'Medium is out of order '+slug);
  for (const id of ids) {
    assert(lookup.has(id),slug+' unknown artwork '+id);
    covered.add(id);
  }
}
assert.equal(covered.size,works.length);
const index = globalThis.AP_GALLERY_INDEX;
if (!process.argv.includes('--write')) {
  assert(index && !index.bySlug.has('all-undefined'));
  for (const entry of index.bySlug.values()) {
    assert.deepEqual(entry.apIds,entry.ids.filter(id=>lookup.get(id).unit));
    if (entry.children) {
      const members = new Set(entry.children.flatMap(child=>child.ids));
      assert.deepEqual(entry.ids,sequence.filter(id=>members.has(id)),entry.label);
    }
  }
  for (const {id,medium} of works) {
    const slugs=index.byWork.get(id).map(type=>type.slug);
    for (const material of ['fritware','porcelain','stoneware','fresco']) {
      if (new RegExp('\\b'+material+'\\b','i').test(medium)) assert(slugs.includes(material),id+' lacks '+material);
    }
  }
  for (const [id,yes,no] of [[599,'marble-relief','terracotta-sculpture'],[933,'wax-sculpture','terracotta-sculpture'],
      [318,'black-figure','terracotta-sculpture'],[166,'blackware','black-glaze-ceramics'],[968,'barometers','timepieces']]) {
    assert(index.bySlug.get(yes).ids.includes(id) && !index.bySlug.get(no).ids.includes(id),lookup.get(id).title);
  }
}
console.log('Validated '+works.length+' dates, '+core.length+' AP numbers and '+slugs.size+' medium types.');
