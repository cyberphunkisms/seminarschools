#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),vm=require('vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const api=require('../bookwormcard/creation.js');
const questions=JSON.parse(read('bookwormcard/creation-content.json'));
assert.equal(questions.core.length,7);assert.equal(questions.routes.length,4);
for(const key of ['motivation','fear','carriedObject','ideal'])assert(questions.core.some(f=>f.id===key));
const original={version:1,data:{handle:'Older player',animal:'mole',motivation:'Find my sister.',email:'private@example.invalid',quirks:{LOW_CONTENT:2}}};
const round=api.normalize(api.decodeMarker(api.encodeMarker(original)));assert.deepEqual(JSON.parse(JSON.stringify(round)),original.data);
const selected=api.selectData(round,new Set(['motivation']));assert.deepEqual(JSON.parse(JSON.stringify(selected)),{motivation:'Find my sister.'});
assert.throws(()=>api.normalize({foo:'bar'}));
assert.throws(()=>api.normalize({version:3,type:'bb_wormcard_save',data:[]}));
const hostile=JSON.parse('{"data":{"motivation":"<script>unsafe text</script>","__proto__":{"polluted":true},"constructor":"unsafe"}}');
const safe=api.normalize(hostile);assert(!Object.prototype.hasOwnProperty.call(safe,'__proto__'));assert(!Object.prototype.hasOwnProperty.call(safe,'constructor'));assert.equal(safe.motivation,'<script>unsafe text</script>');assert.equal({}.polluted,undefined);
const ctx={};vm.runInNewContext(read('bookwormcard/depth-engine.js'),ctx);
for(const answer of ['Find my sister.',"I don't know.",'Why are you asking?','A long answer because I have always enjoyed maps.']){
 const score=ctx.DepthEngine.scoreAnswer('motivation',answer,{hp:100,ageRange:'9-11'});assert.equal(score.hpDelta,0);assert.equal(score.xpDelta,0);assert.equal(score.quirksHit.length,0);assert.equal(score.statsHit.length,0);
}
for(const p of ['bookwormcard/index.html','bookwormcard/print/index.html','bookwormcard/pdf/index.html','bookwormcard/guide/index.html']){
 const html=read(p);assert(html.includes('lang="en"'));assert(html.includes('Skip to main content'));assert(html.includes('/bookwormcard/creation.css'));assert(html.includes('/bookwormcard/pdf/'));
}
const html=read('bookwormcard/index.html');assert(html.includes('Choose a way to begin'));assert(html.includes('form id="character-form"'));assert(!/name="email"|name="birth-/.test(html));assert(html.includes('older-details'));assert(html.includes('Remove saved cards'));
// The owner-approved current route is Story Workshop. Prove its placement,
// independent entry, optional prompts and feedback rather than a stale title.
const workshopRoute=/<a\b[^>]*class="creator-route"[^>]*href="\/bookwormcard\/workshop\/"[^>]*>[\s\S]*?<h3>Story Workshop<\/h3>[\s\S]*?<\/a>/g;
assert.equal([...html.matchAll(workshopRoute)].length,1,'Story Workshop must be a single separate creator choice');
const workshop=read('bookwormcard/workshop/index.html');
assert(workshop.includes('<h1 id="student-start-title">Story Workshop</h1>'));
assert(workshop.includes('answer the story prompts you like')&&workshop.includes('You can review your card as soon as you have something to keep'),'Story Workshop prompts remain voluntary');
assert(workshop.includes('id="start-wormcard"')&&workshop.includes('id="resume-from-file"')&&workshop.includes('Choose another creator'),'Story Workshop remains independently usable');
assert(workshop.includes('id="enable-ai-comments" aria-pressed="false"')&&workshop.includes('Comments are off by default.'),'Optional feedback must be off on entry');
assert(workshop.includes('/bookwormcard/workshop/print/?blank=1'),'Paper route remains accessible');
assert(read('bookwormcard/workshop/print/index.html').includes('PLAYER NICKNAME'));
console.log('PASS Bookwormcard: seven prompts, combinable routes, four anchors, older data round trip, selective disclosure, hostile-key rejection and neutral scoring. Browser and PDF checks run separately.');
