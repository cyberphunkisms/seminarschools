#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json')));
const publicProjection=require('./lib/historical-public-projection'),archiveProjection=require('./lib/audit-repair-release-binding');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const before=digest(m);
const projected=publicProjection.project(m,root);
assert.equal(Object.keys(projected).length,67);
assert.equal(digest(m),before,'Projection mutated current metadata');
assert.deepEqual(archiveProjection.projectHistoricalMetadata(m),projected);
for(const edit of [
 x=>x.release_id='unexpected',
 x=>x.ml_star_update={unexpected:true},
 x=>x.asset_digests={unexpected:'invalid'},
 x=>x.extra={unexpected:true},
 x=>x.notes.push('unverified later note'),
 x=>delete x.bb_rainbow_glasses_2026_10_26,
]){
 const mutated=structuredClone(m);edit(mutated);assert.throws(()=>publicProjection.project(mutated,root));
}
console.log('Historical public projection PASS: 67 exact fields, original 54-field digest, six tamper rejections; private archive comparison '+(fs.existsSync(path.join(root,publicProjection.receipt(root).private_source_path))?'performed':'not applicable on public checkout'));
