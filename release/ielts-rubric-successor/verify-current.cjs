'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),sha=b=>require('crypto').createHash('sha256').update(b).digest('hex');
const {native,contract:C}=require('./publish.cjs'),ROOT=path.resolve(__dirname,'../..');
const listBytes=fs.readFileSync(path.join(__dirname,'source-index.json'));assert.equal(sha(listBytes),C.source_index_sha);const list=JSON.parse(listBytes);
const PAGE='https://seminarschools.com/teacherresources/ieltsrubric/',prefix='/'+C.pdf+'#page=';
function markup(html){
 for(const token of ['rel="canonical" href="'+PAGE+'"','data-route-type="teacher-manual"','data-front-facing="general-audience"','data-geometry="indra-web"','/js/mandala.js','/js/indra.js','/js/footer.js','35</strong><span>Pages','303</strong><span>Cited points','100</strong><span>Band-to-action rows','25</strong><span>Source records','id="official-sources"','The other references keep their original destinations'])assert(html.includes(token),'IELTS current text or route marker missing '+token);
 const ids=[...html.matchAll(/\bid="official-sources"/g)];assert.equal(ids.length,1);
 const links=[...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)].map(m=>m[1].replaceAll('&amp;','&'));
 assert.deepEqual(links.filter(x=>x.startsWith(prefix)),C.sections.map(n=>prefix+n));
 assert.equal(list.length,25);assert.equal(list.filter(r=>r.group==='official').length,16);
 for(const row of list)assert(links.includes(row.url),'IELTS source link missing '+row.code);
 assert(!html.includes('25 fully printed source URLs')&&!html.includes('complete source URLs'),'Historical printed-URL claim retained');
}
function verify(root=ROOT,mode='native'){
 assert(['native','authoring'].includes(mode));const publicRoot=path.join(root,'public');
 if(mode==='native')native(root,true);
 const bases=mode==='authoring'?[root,publicRoot]:[publicRoot];
 for(const base of bases){markup(fs.readFileSync(path.join(base,C.route),'utf8'));assert.equal(sha(fs.readFileSync(path.join(base,C.pdf))),C.pdf_after)}
 return bases.length;
}
module.exports={verify,markup};
if(require.main===module)console.log('IELTS current '+process.argv[2]+' public guide:',verify(ROOT,process.argv[2]),'verified projection(s); private September bundle not relabelled');
