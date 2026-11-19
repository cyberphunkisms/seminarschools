#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),crypto=require('crypto'),vm=require('vm');
const {parseDeclaredArray,parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {projectCdpNotePredecessor}=require('./lib/bb-input-flow-release-binding');
const {KEY,CONTRACT,projectCreationBB}=require('./lib/bb-character-creation-release-binding');
const root=process.cwd(),read=p=>fs.readFileSync(path.join(root,p),'utf8'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),c=JSON.parse(read(CONTRACT));
const bb=parseDeclaredArray(read('polymyth/bookwormburrows/index.html'),'const SEED');
const ml=parseSeedWithAddenda(read('polymyth/methodologylist/index.html'));
assert.equal(bb.length,246);assert.equal(ml.length,1271);
const prior=projectCreationBB(bb,root,manifest);assert.equal(prior.length,246);
const oldML=new Map(c.ml.records.map(e=>[e.section+'\0'+e.title,e]));
for(const e of projectCdpNotePredecessor(ml,root,manifest)){const old=oldML.get(e.s+'\0'+e.t);assert(old);assert.equal(sha(JSON.stringify(e)),old.sha256,'ML owner changed '+e.t);}
assert.deepEqual(c.bb.changes.map(e=>e.id).sort(),['char-001','char-002','char-003','char-004','char-007','ses-001','dm-115'].sort());
for(const id of ['bw-012','mlx-954','dm-117','dm-118','dm-119'])assert.deepEqual(bb.find(e=>e.id===id),prior.find(e=>e.id===id));
let rejected=0;
for(const mutate of [x=>{x[0].b+=' unauthorized';},x=>{x.pop();},x=>{x.find(e=>e.id==='char-002').b+=' unauthorized';}]){
 const bad=structuredClone(bb);mutate(bad);assert.throws(()=>projectCreationBB(bad,root,manifest));rejected++;
}
for(const rel of ['bookwormcard/creation.js','bookwormcard/display.js','bookwormcard/depth-engine.js','bookwormcard/gemini-bridge.js'])new vm.Script(read(rel));
for(const rel of ['bookwormcard/index.html','bookwormcard/print/index.html','bookwormcard/guide/index.html','bookwormcard/about/index.html','bookwormcard/pdf/index.html','bookwormcard/workshop/index.html','bookwormcard/workshop/print/index.html']){
 const html=read(rel);for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(/\bsrc=/.test(m[1]))continue;if(/application\/(?:ld\+)?json/.test(m[1]))JSON.parse(m[2]);else new vm.Script(m[2]);}
 assert.equal(html,read('public/'+rel),'Public page differs '+rel);
}
const current=read('bookwormcard/index.html');assert(!/data-netlify|name="email"|name="birth-/.test(current));assert(current.includes('You can use more than one'));
const record={schema:'bb-character-creation-verification-v1',canonical_counts:{bb:246,ml:1271},bb_append_only_owners:c.bb.changes.map(e=>e.id),ML_owners_matching_prior_after_inherited_note_projection:1271,existing_monster_glasses_resolution_and_continuity_owners_unchanged:true,tamper_rejections:rejected,inline_scripts_compiled:true,public_page_parity:true,pdf_checks:'scripts/reports/bb-creation-pdf-report.json',save_roundtrip_checks:'scripts/reports/bb-creation-roundtrip-report.json',browser_status:'scripts/reports/bb-creation-browser-status.json',full_site_certification:false,child_comprehension:'not yet retested'};
fs.writeFileSync(path.join(root,'scripts/reports/bb-character-creation-2026-10-26.json'),JSON.stringify(record,null,2)+'\n');
console.log('PASS BB character creation: seven append-only owners, 1271 ML owners after inherited-note projection, preserved lore and resolution, three tamper rejections, scripts and public page parity.');
