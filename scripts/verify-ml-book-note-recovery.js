#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
const {parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {KEY,BASE_ARCHIVE,CONTRACT,projectBookNotePredecessor,currentBookNoteArtifactHash}=require('./lib/ml-book-note-recovery-release-binding');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const read=r=>fs.readFileSync(path.join(root,r));
const copy=v=>JSON.parse(JSON.stringify(v));
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),u=manifest[KEY];
assert.equal(u.predecessor_archive_sha256,BASE_ARCHIVE);
assert.equal(u.canonical_archive_library_file_id,'libfile_08b0551ef0b0819190a92a05888c2118');
assert.equal(u.input_version,4);
const entries=parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString());
assert.equal(entries.length,1234);
const c=JSON.parse(read(CONTRACT));
assert.equal(c.changed_records.length,8);
assert.equal(c.canonical_records.filter(e=>e.before_sha256===e.after_sha256).length,1226);
const projected=projectBookNotePredecessor(entries,root);
assert.equal(projected.length,1234);
for(let i=0;i<projected.length;i++)assert.equal(sha(JSON.stringify(projected[i])),c.canonical_records[i].before_sha256);
const ledgerPath='data/author-sources/retention-recovery-2026-10-15.json';
const ledger=JSON.parse(read(ledgerPath));
assert.equal(ledger.entries.length,86);
assert.equal(new Set(ledger.entries.map(e=>e.utc)).size,86);
assert.equal(ledger.entries.filter(e=>e.group==='book').length,47);
assert.equal(ledger.entries.filter(e=>e.group==='other').length,39);
for(const e of ledger.entries){
 assert(e.retrieved_evidence.length>0);
 assert.equal(e.original_chat_title,null);assert.equal(e.original_chat_url,null);
 assert.match(e.evidence_status,/retrieval-summary locator/);
 for(const s of e.retrieved_evidence)for(const bad of ledger.excluded_evidence.patterns)assert(!s.toLowerCase().includes(bad.toLowerCase()));
}
const notetaker=entries.find(e=>e.t==='Mephistodata as notetaker (devil-clerk substrate, contract-bearer)');
for(const e of ledger.entries.filter(e=>e.group==='book'))assert(notetaker.b.includes(e.recovery_id+' | '+e.local_date+' | '+e.topic));
assert.match(notetaker.b,/not 86 verified unique chats/);
assert.match(notetaker.b,/does not establish that an external chat host will automatically load/);
const caseOwner=entries.find(e=>e.t==='Platformstrawmanculture');
assert(entries.find(e=>e.id==='ml-2026-07-09-raw-note-preservation-five-books').b.includes('The existing notetaker index supports semantic retrieval when writing later.'));
for(const phrase of ['BOOK / CHAPTER NOTE — STEINER, LEAD AND ARSENIC','PROPOSED CHAPTER USE / INTERPRETATION.','not a finished chapter or a documented platform attack','Do not replace Steiner','Further claims about prevalence, formulation, exposure or outcomes require further primary evidence.'])assert(caseOwner.b.includes(phrase));
for(const rel of [ledgerPath,'data/author-sources/retention-recovery-2026-10-15.md',CONTRACT,'UPDATE_SOURCES/ML_STAR_UPDATE_SOURCE_BOOK_NOTE_RECOVERY_2026-10-15.md'])assert(!fs.existsSync(path.join(root,'public',rel)));
const {search}=require('./query-meaninglib');
const queries=[
 ['Steiner lead arsenic platformstrawmanculture','Platformstrawmanculture'],
 ['Curative Education GA 317','Platformstrawmanculture'],
 ['recovered book note index Mephistodata notetaker','Mephistodata as notetaker (devil-clerk substrate, contract-bearer)'],
 ['chapter note later writing retrieval','Raw note preservation gate for five-book substrate']
];
const queryResults=[];
for(const[q,title]of queries){const rs=search(q,10);assert(rs.some(r=>r.doc.title===title),'Expected owner absent from query: '+q);queryResults.push({query:q,expected_owner:title,rank:rs.findIndex(r=>r.doc.title===title)+1});}
for(const[rel,digest]of Object.entries(u.artifact_sha256))assert.equal(sha(read(rel)),digest,'Stale recovery binding '+rel);
for(const[rel,digest]of Object.entries(u.predecessor_artifact_sha256))assert.equal(currentBookNoteArtifactHash(manifest,rel,digest),u.artifact_sha256[rel]);
let rejected=0;
for(const mutate of [es=>es.pop(),es=>es.push(copy(es[0])),es=>{es.find(e=>e.t==='Platformstrawmanculture').b+=' FORGED';},es=>{es.find(e=>e.t==='Gorgonification').b='FORGED';},es=>{es.find(e=>e.id==='coreplus-legacy-slot-24').id='FORGED';}]){
 const es=copy(entries);mutate(es);assert.throws(()=>projectBookNotePredecessor(es,root));rejected++;
}
const first=Object.keys(u.predecessor_artifact_sha256)[0];
assert.throws(()=>currentBookNoteArtifactHash(manifest,first,'0'.repeat(64)));rejected++;
for(const[rel,digest]of Object.entries(u.artifact_sha256))if(rel.startsWith('polymyth/')&&fs.existsSync(path.join(root,'public',rel)))assert.equal(sha(read('public/'+rel)),digest,'Public mirror drift '+rel);
console.log(JSON.stringify({result:'PASS',canonical_owners:entries.length,extended_owners:8,unchanged_owners:1226,recovered_turns:86,book_research_turns:47,other_turns:39,retrieval_queries:queryResults,hostile_integrity_cases_rejected:rejected,scope:'Saved-data preservation, current owner integrity and local retrieval. No semantic-classifier, exhaustive-chat, future-host-recall, deployment or clinical certification.'},null,2));
