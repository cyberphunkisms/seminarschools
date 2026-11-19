'use strict';

// Apply the source-separated October 27 amendment to existing canonical owners.
// The historical SEED population stays intact. New notes enter the registered
// rule-hardening addendum, which is already loaded by every derived renderer.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {parseDeclaredArray, parseSeedWithAddenda} = require('./lib/parse-seed-with-addenda');
const ROOT = path.resolve(__dirname, '..');
const PAYLOAD = 'UPDATE_SOURCES/ML_STAR_FULL_CHARITY_STONE_PAYLOAD_2026-10-27.json';
const CONTRACT = 'data/futureproofing/ml-charity-stone-preservation-2026-10-27.json';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const clone = value => JSON.parse(JSON.stringify(value));
const sources = [
  ['polymyth/methodologylist/index.html', 'const SEED'],
  ['polymyth/methodologylist/mythology-integration-addendum.js', 'const MYTHOLOGY_INTEGRATION_ADDENDUM'],
  ['polymyth/methodologylist/rhetoric-taxonomy-addendum.js', 'const RHETORIC_TAXONOMY_ADDENDUM'],
  ['polymyth/methodologylist/polymyth-coherence-routing-addendum.js', 'const POLYMYTH_COHERENCE_ROUTING_ADDENDUM'],
  ['polymyth/methodologylist/mephistodata-rule-hardening-addendum.js', 'const MEPHISTODATA_RULE_HARDENING_ADDENDUM'],
  ['polymyth/methodologylist/assistant-twisting-alwaysalready-addendum.js', 'const ASSISTANT_TWISTING_ALWAYSALREADY_ADDENDUM'],
];
function assert(value, message) { if (!value) throw Error(message); }
function arrayRange(text, declaration) {
  const declarationIndex = text.indexOf(declaration);
  assert(declarationIndex >= 0, 'Missing canonical declaration ' + declaration);
  const start = text.indexOf('[', declarationIndex);
  let depth = 0, quote = null, escape = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (escape) { escape = false; continue; }
    if (quote) { if (c === '\\') escape = true; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '[') depth++;
    if (c === ']' && --depth === 0) return {start, end: i};
  }
  throw Error('Unclosed canonical array ' + declaration);
}
function objectRanges(text, declaration) {
  const range = arrayRange(text, declaration);
  const found = [];
  let quote = null, escape = false, braces = 0, start = null, comment = null;
  for (let i = range.start + 1; i < range.end; i++) {
    const c = text[i];
    if (comment === 'line') { if (c === '\n') comment = null; continue; }
    if (comment === 'block') { if (c === '*' && text[i + 1] === '/') { comment = null; i++; } continue; }
    if (escape) { escape = false; continue; }
    if (quote) { if (c === '\\') escape = true; else if (c === quote) quote = null; continue; }
    if (c === '/' && text[i + 1] === '/') { comment = 'line'; i++; continue; }
    if (c === '/' && text[i + 1] === '*') { comment = 'block'; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') { if (braces++ === 0) start = i; }
    if (c === '}' && --braces === 0) {
      const literal = text.slice(start, i + 1);
      // Repository-owned data literals, using the established canonical parser.
      const record = Function('return (' + literal + ')')();
      found.push({start, end: i + 1, record});
    }
  }
  return found;
}
function sameOwner(entry, update) {
  return update.id ? entry.id === update.id : entry.s === update.section && entry.t === update.title;
}
function main() {
  const payload = JSON.parse(fs.readFileSync(path.join(ROOT, PAYLOAD), 'utf8'));
  const index = path.join(ROOT, sources[0][0]);
  const before = parseSeedWithAddenda(fs.readFileSync(index, 'utf8'));
  const changed = [];
  for (const update of payload.appends) {
    const owners = before.filter(e => sameOwner(e, update));
    assert(owners.length === 1, 'Missing or duplicate existing owner ' + JSON.stringify(update));
  }
  const found = new Set();
  for (const [relative, declaration] of sources) {
    const file = path.join(ROOT, relative);
    let text = fs.readFileSync(file, 'utf8');
    const replacements = [];
    const ranges = objectRanges(text, declaration);
    const parsed = parseDeclaredArray(text, declaration);
    assert(ranges.length === parsed.length, 'Literal parser population mismatch in ' + relative);
    for (const item of ranges) {
      const matches = payload.appends.filter(update => sameOwner(item.record, update));
      assert(matches.length <= 1, 'Duplicate amendment target');
      if (!matches.length) continue;
      const update = matches[0], old = clone(item.record);
      const key = old.s + '\0' + old.t;
      assert(!found.has(key), 'Owner found in two source locations ' + old.t);
      found.add(key);
      if (old.b.endsWith('\n\n' + update.append)) continue;
      const next = {...old, b: old.b + '\n\n' + update.append};
      replacements.push({start: item.start, end: item.end, text: JSON.stringify(next, null, 2)});
      changed.push({section: old.s, title: old.t, id: old.id || null, source: relative,
                    before: old, before_sha256: sha(JSON.stringify(old)),
                    after_sha256: sha(JSON.stringify(next))});
    }
    for (const edit of replacements.sort((a,b) => b.start - a.start)) {
      text = text.slice(0, edit.start) + edit.text + text.slice(edit.end);
    }
    if (replacements.length) fs.writeFileSync(file, text);
  }
  assert(found.size === payload.appends.length, 'Not all canonical owners were located');
  const addendumPath = path.join(ROOT, sources[4][0]);
  let addendum = fs.readFileSync(addendumPath, 'utf8');
  const existing = parseSeedWithAddenda(fs.readFileSync(index, 'utf8'));
  const additions = [];
  for (const entry of payload.new_entries) {
    const old = existing.filter(x => x.id === entry.id || (x.s === entry.s && x.t === entry.t));
    assert(old.length <= 1, 'Duplicated new canonical identity');
    if (old.length) { assert(JSON.stringify(old[0]) === JSON.stringify(entry), 'Conflicting existing amendment owner'); continue; }
    additions.push(entry);
  }
  if (additions.length) {
    const range = arrayRange(addendum, sources[4][1]);
    const beforeClose = addendum.slice(0, range.end).trimEnd();
    const comma = beforeClose.endsWith(',') || beforeClose.endsWith('[') ? '' : ',';
    const insert = comma + '\n  ' + additions.map(e => 'Object.freeze(' + JSON.stringify(e,null,2) + ')').join(',\n  ') + ',\n';
    addendum = beforeClose + insert + addendum.slice(range.end);
    fs.writeFileSync(addendumPath, addendum);
  }
  const after = parseSeedWithAddenda(fs.readFileSync(index, 'utf8'));
  if (!changed.length && !additions.length) {
    assert(fs.existsSync(path.join(ROOT, CONTRACT)), 'Already applied without its preservation contract');
    console.log('October 27 canonical amendment already present'); return;
  }
  assert(changed.length === payload.appends.length, 'Partial amendment replay requires a fresh predecessor');
  assert(additions.length === payload.new_entries.length, 'Partial additions are not a clean first application');
  const contract = {
    schema: 'ml-charity-stone-preservation-v1',
    predecessor_archive_sha256: '10b081522270af362009e12336dd392be1ab2bcf0d11ccb76bee0be741348953',
    input_library_version: 25,
    before_count: before.length, after_count: after.length,
    source: payload.source,
    canonical_records: before.map(e => ({section:e.s,title:e.t,id:e.id||null,semantic_sha256:sha(JSON.stringify(e))})),
    changed_records: changed,
    added_records: additions.map(e => ({section:e.s,title:e.t,id:e.id,after_sha256:sha(JSON.stringify(e))})),
    source_record_sha256: sha(fs.readFileSync(path.join(ROOT,payload.source))),
    reading_list_positions: payload.ranking_count,
    supplied_uncertain_positions: payload.uncertain_count,
    protected_CORE_sha256: sha(fs.readFileSync(path.join(ROOT,'CHARTER.txt'))),
    semantic_note: 'Only direct user corrections become new semantic controls. Assistant source applications retain proposed status. All predecessor body text and fields are retained.',
  };
  fs.writeFileSync(path.join(ROOT,CONTRACT),JSON.stringify(contract,null,2)+'\n');
  console.log(JSON.stringify({before:before.length,after:after.length,changed:changed.length,added:additions.length,reading_positions:payload.ranking_count}));
}
main();
