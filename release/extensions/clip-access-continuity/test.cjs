'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),p=require('./publish.cjs'),root=path.resolve(__dirname,'../../../public'),get=rel=>fs.readFileSync(path.join(root,rel),'utf8'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const js=get(p.contract.pilot_script),version=sha(js).slice(0,12);assert(js.includes("['on', 'prefer'].includes(clip.dataset.captionPolicy)"));let reads=0,image=0;
for(const [code,row]of Object.entries(p.contract.codes)){
 const primary=get(row.primary),alias=get(row.alternate),prev=p.reverse(row.primary,primary),d=p.desc({...row,code},prev);
 assert(primary.includes('data-pilot-video="'+row.video+'" data-caption-policy="prefer"'));
 assert(primary.includes('data-ss-clip-caption-note=""'));assert(primary.includes('when available'));
 assert(alias.includes('data-ss-clip-reading-copy=""'));assert.equal(primary.split('data-ss-media-reading-link=""').length,2);assert.equal(alias.split('data-ss-media-reading-link=""').length,2);
 for(const part of d)assert(alias.includes(part),code+' original description not preserved');
 assert(!alias.includes('data-pilot-video='));
 if(row.kind==='scene'){assert(primary.includes('id="scene-access"'));assert(alias.includes('not a transcript or a new subtitle track'));reads++}
 else{assert(primary.includes('href="#short-lesson"'));assert(alias.includes('Choose only one of these layouts'));image++}
}
for(const [rel,old]of Object.entries(p.contract.script_routes)){const s=get(rel);assert(s.includes('src="'+old.split('?')[0]+'?v='+version+'" data-ss-caption-script-before="'+old+'"'),rel)}
for(const n of ['2','38']){const s=get('modules/'+n+'/index.html');assert(s.includes('data-caption-policy="on"'));assert(s.includes('id="scene-access"'))}
assert.equal(reads,36);assert.equal(image,1);assert.equal(p.routes.length,168);
console.log('Clip access check PASS: 37 newly requested caption tracks (availability unverified), 36 same-source text alternatives, one existing image comparison, 130 cache references, two previous caption routes preserved');
