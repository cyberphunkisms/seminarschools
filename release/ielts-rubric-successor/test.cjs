'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),sha=b=>require('crypto').createHash('sha256').update(b).digest('hex');
const {authoring,native,reverse,rebuiltAuthoringHtml,contract:C}=require('./publish.cjs'),{verify,markup}=require('./verify-current.cjs');
const ROOT=path.resolve(__dirname,'../..'),scratch=fs.mkdtempSync(path.join(os.tmpdir(),'ielts-current-')),oldPDF=fs.readFileSync(path.join(ROOT,'public',C.pdf)),oldSource=fs.readFileSync(path.join(ROOT,C.route)),oldNative=fs.readFileSync(path.join(__dirname,'native-old.html'));
assert.equal(sha(oldPDF),C.pdf_before);assert.equal(sha(oldSource),C.source_before);
let n=0;const ck=(v,label)=>{assert(v,label);console.log('PASS',label);n++};
function put(r,name,b){const f=path.join(r,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,b)}
function fixture(label,withPins=true){
 const r=path.join(scratch,label);put(r,C.route,oldSource);put(r,C.pdf,oldPDF);put(r,'public/'+C.route,oldNative);put(r,'public/'+C.pdf,oldPDF);
 const marker={release_id:'seminar-schools-illustrated-notebooks-2026-12-22',asset_digests:withPins?{[C.route]:C.native_before,[C.pdf]:C.pdf_before}:{},unrelated:'preserve'};
 put(r,'public/site-release.json',JSON.stringify(marker));return r;
}
const at=(r,p)=>fs.readFileSync(path.join(r,p));
try{
 const a=fixture('authoring');ck(authoring(a)===2,'authoring applies exactly two source files');ck(authoring(a,true)===0&&authoring(a)===0,'source replay idempotent');
 put(a,'public/'+C.route,at(a,C.route));put(a,'public/'+C.pdf,at(a,C.pdf));ck(verify(a,'authoring')===2,'public-only authoring check with source mirror');
 const hydrated=fixture('rebuilt-authoring');authoring(hydrated);const approved=at(hydrated,C.route),normalized=rebuiltAuthoringHtml(approved);ck(sha(normalized)===C.source_after_rebuilt,'exact known rebuilt stylesheet order');put(hydrated,C.route,normalized);const pdf=at(hydrated,C.pdf);ck(authoring(hydrated,true)===0&&authoring(hydrated)===0,'second authoring build accepts exact rebuilt successor');ck(at(hydrated,C.route).equals(normalized)&&at(hydrated,C.pdf).equals(pdf),'rebuilt source and PDF byte-stable');
 put(hydrated,'public/'+C.route,normalized);put(hydrated,'public/'+C.pdf,pdf);ck(verify(hydrated,'authoring')===2,'rebuilt public/source markup and PDF still verified');
 const staleOrder=fixture('rebuilt-wrong-order');authoring(staleOrder);const wrong=Buffer.from(normalized.toString().replace('audit43-approved.css?v=20260725-audit43','audit43-approved.css?v=unknown'));put(staleOrder,C.route,wrong);assert.throws(()=>authoring(staleOrder));ck(at(staleOrder,C.route).equals(wrong),'unreviewed rebuilt source refused without writing');
 const partialRebuild=fixture('rebuilt-mixed-pdf');put(partialRebuild,C.route,normalized);assert.throws(()=>authoring(partialRebuild));ck(at(partialRebuild,C.pdf).equals(oldPDF),'rebuilt HTML with old PDF refused');
 const b=fixture('native');ck(native(b)===3,'native applies exact two artifacts and marker');ck(native(b,true)===0&&native(b)===0,'native recheck and replay idempotent');
 const m=JSON.parse(at(b,'public/site-release.json'));ck(m.unrelated==='preserve','unrelated marker intact');
 ck(sha(reverse(C.route,at(b,'public/'+C.route).toString()))===C.native_before,'exact native HTML inverse');
 ck(verify(b,'native')===1,'native public-only validator passes without private editable master');
 const c=fixture('unbound-marker',false);ck(native(c)===3&&native(c,true)===0,'new exact marker entries allowed after verified preimage');
 for(const rel of ['public/'+C.route,'public/'+C.pdf]){
  const x=fixture('mutated-'+path.basename(rel));const orig=at(x,rel),bad=Buffer.from(orig);bad[0]^=1;put(x,rel,bad);const m=at(x,'public/site-release.json');
  assert.throws(()=>native(x));ck(at(x,'public/site-release.json').equals(m)&&at(x,rel).equals(bad),'refuse wrong predecessor '+rel+' without writes');
 }
 const badm=fixture('wrong-marker');let z=JSON.parse(at(badm,'public/site-release.json'));z.asset_digests[C.pdf]='0'.repeat(64);put(badm,'public/site-release.json',JSON.stringify(z));assert.throws(()=>native(badm));ck(at(badm,'public/'+C.pdf).equals(oldPDF),'refuse wrong marker, retain PDF');
 const mixed=fixture('source-mixed');put(mixed,C.route,fs.readFileSync(path.join(__dirname,'source-new.html')));assert.throws(()=>authoring(mixed));ck(at(mixed,C.pdf).equals(oldPDF),'refuse partial source successor');
 const absent=fixture('missing-pdf');fs.unlinkSync(path.join(absent,'public',C.pdf));assert.throws(()=>native(absent));ck(!fs.existsSync(path.join(absent,'public',C.pdf)),'refuse absent PDF');
 const current=at(b,'public/'+C.route).toString();for(const [label,change] of [['absent source',current.replace('id="official-sources"','id="wrong"')],['wrong PDF page',current.replace('#page=4','#page=9')],['old printed source claim',current.replace('25 named sources.','25 fully printed source URLs.')]]){
  assert.notEqual(change,current);assert.throws(()=>markup(change));ck(true,'current validation rejects '+label);
 }
 console.log('TOTAL',n);
}finally{fs.rmSync(scratch,{recursive:true,force:true})}
