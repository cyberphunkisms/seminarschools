'use strict';
// Run on the exact R120 editable-authoring projection after building it.
// Negative fixtures mutate only local Buffers; never the reader's source.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const {exactPreservedAuthoringPage,exactRouteTransition}=require('./lib/preserved-v84-page-sizes');
const receipt=require('../data/futureproofing/r120-exact-authoring-route-transition.json');
const flip=b=>{const x=Buffer.from(b);x[Math.floor(x.length/2)]^=1;return x;};
let count=0;
for(const p of receipt.pages){
 const s=fs.readFileSync(path.join(ROOT,p.path)),b=fs.readFileSync(path.join(ROOT,'public',p.path));
 const check=(S,B,C=p.original_ceiling_bytes,D=p.legacy_budget_entry,P=p.path)=>exactRouteTransition(P,S,B,C,D);
 assert(check(s,b));count++;
 assert.equal(check(flip(s),b),null);count++;
 assert.equal(check(s,flip(b)),null);count++;
 assert.equal(check(s,Buffer.concat([b,Buffer.from(' ')])),null);count++;
 assert.equal(check(s,b,p.original_ceiling_bytes+1),null);count++;
 assert.equal(check(s,b,p.original_ceiling_bytes,!p.legacy_budget_entry),null);count++;
 assert.equal(check(s,b,p.original_ceiling_bytes,p.legacy_budget_entry,'arbitrary/index.html'),null);count++;
 process.env.SS_RELEASE_ARTIFACT_PROFILE='native';
 assert.equal(exactPreservedAuthoringPage(p.path,b.length,p.original_ceiling_bytes,p.legacy_budget_entry),null);count++;
 process.env.SS_RELEASE_ARTIFACT_PROFILE='editable-authoring';
 assert(exactPreservedAuthoringPage(p.path,b.length,p.original_ceiling_bytes,p.legacy_budget_entry));count++;
}
console.log(`R120 route transition tests: ${count} passed. No native or unreviewed byte exceptions.`);
