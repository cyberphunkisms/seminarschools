'use strict';
// The September private editable bundle remains historical; the current
// public guide is a separate, exact reviewed successor. Its editable master
// is retained privately in Library, never copied into this public source tree.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../..'),C=require('./contract.json'),routes=[C.route],sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function payload(name,digest){const p=path.join(__dirname,name),b=fs.readFileSync(p);assert.equal(sha(b),digest,'IELTS payload differs '+name);return b}
function safe(root,rel){const p=path.join(root,rel);assert(fs.realpathSync(p)===p&&fs.lstatSync(p).isFile(),'Unsafe IELTS file '+rel);return p}
function oldNative(){return payload('native-old.html',C.native_before)}
function reverse(rel,s){assert.equal(rel,C.route);assert.equal(sha(s),C.native_after);return oldNative().toString('utf8')}
function write(rows){
 for(const [p,b] of rows)assert(fs.readFileSync(p).equals(b),'Concurrent IELTS modification '+p);
 const put=(p,data)=>{const temp=p+'.ielts-'+process.pid;try{fs.writeFileSync(temp,data,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(temp,p)}finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}};
 const done=[];try{for(const [p,b,n] of rows){if(b.equals(n))continue;put(p,n);done.push([p,b])}}catch(e){for(const [p,b]of done.reverse())put(p,b);throw e}return done.length;
}
// The editable writer reorders the same four stylesheet links. Bind the
// already-reviewed guide through that one exact whole-file permutation only.
function rebuiltAuthoringHtml(hn){
 const text=hn.toString('utf8');assert.equal(sha(hn),C.source_after);
 const trio='<link rel="stylesheet" href="/css/audit45-localization.css?v=20260725-audit45" data-audit45-localization="true">\n<link rel="stylesheet" href="/css/audit43-approved.css?v=20260725-audit43">\n<link rel="stylesheet" href="/css/calm-ux.css?v=20260723-steady">\n';
 const qr='<link rel="stylesheet" href="/css/seminar-schools-print-qr.css">\n';
 assert.equal(text.split(trio+qr).length,2,'IELTS reviewed stylesheet run changed');
 const result=Buffer.from(text.replace(trio+qr,qr+trio));
 assert.equal(sha(result),C.source_after_rebuilt,'IELTS rebuilt source receipt differs');
 assert.equal(result.toString().split(qr+trio).length,2);assert.equal(result.toString().replace(qr+trio,trio+qr),text);
 return result;
}
function authoring(root=ROOT,check=false){
 const base=fs.realpathSync(root),h=safe(base,C.route),p=safe(base,C.pdf),hb=fs.readFileSync(h),pb=fs.readFileSync(p),hn=payload('source-new.html',C.source_after),pn=payload('guide.pdf',C.pdf_after);
 const rebuilt=rebuiltAuthoringHtml(hn),current=hb.equals(hn)||hb.equals(rebuilt);
 assert(sha(hb)===C.source_before||current,'Unreviewed IELTS authoring HTML');
 assert([C.pdf_before,C.pdf_after].includes(sha(pb)),'Unreviewed IELTS authoring PDF');
 assert.equal(current,sha(pb)===C.pdf_after,'Mixed predecessor IELTS source');
 if(check){assert(current&&pb.equals(pn),'IELTS authoring successor missing');return 0}
 return write([[h,hb,current?hb:hn],[p,pb,pn]]);
}
function native(root=ROOT,check=false){
 const base=path.join(fs.realpathSync(root),'public'),h=safe(base,C.route),p=safe(base,C.pdf),mp=safe(base,'site-release.json');
 const hb=fs.readFileSync(h),pb=fs.readFileSync(p),mb=fs.readFileSync(mp),m=JSON.parse(mb);
 const hn=payload('native-new.html',C.native_after),pn=payload('guide.pdf',C.pdf_after);oldNative();
 assert.equal(m.release_id,'seminar-schools-illustrated-notebooks-2026-12-22');
 const receipt={[C.route]:{before:C.native_before,after:C.native_after}},pdfReceipt={before:C.pdf_before,after:C.pdf_after};
 if(m.ielts_rubric_successor){
  assert.deepEqual(m.ielts_rubric_successor,receipt);assert.deepEqual(m.ielts_rubric_pdf_successor,pdfReceipt);
  assert(hb.equals(hn)&&pb.equals(pn),'IELTS native current bytes differ');
  assert.equal(m.asset_digests[C.route],C.native_after);assert.equal(m.asset_digests[C.pdf],C.pdf_after);return 0;
 }
 assert(!check,'IELTS native successor receipt missing');
 assert.equal(sha(hb),C.native_before,'Unreviewed IELTS native HTML');assert.equal(sha(pb),C.pdf_before,'Unreviewed IELTS native PDF');
 assert([undefined,C.native_before].includes(m.asset_digests[C.route]));assert([undefined,C.pdf_before].includes(m.asset_digests[C.pdf]));
 m.ielts_rubric_successor=receipt;m.ielts_rubric_pdf_successor=pdfReceipt;m.asset_digests[C.route]=C.native_after;m.asset_digests[C.pdf]=C.pdf_after;
 return write([[h,hb,hn],[p,pb,pn],[mp,mb,Buffer.from(JSON.stringify(m,null,2)+'\n')]]);
}
module.exports={routes,reverse,authoring,native,rebuiltAuthoringHtml,contract:C};
if(require.main===module){const mode=process.argv[2];assert(['authoring','native','native-check'].includes(mode));console.log('IELTS current guide successor:',mode,mode==='authoring'?authoring():native(ROOT,mode==='native-check'),'changes');}
