'use strict';
// Prevent the editable generator from replacing already reviewed localized
// intake scripts with a generic English script. Use exact recovered native
// controller bytes, not newly authored payment or receipt translations.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const data=require('./reviewed.json'),ROOT=path.resolve(__dirname,'../../..');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function safe(root,rel){const f=path.join(root,rel);assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Unsafe Leizu path '+rel);return f}
function transformScript(html,row){
 const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].filter(m=>m[1].includes('function showThanks(product)'));
 assert.equal(scripts.length,1,'Unexpected intake controller count');
 const script=scripts[0][1],hash=sha(script);
 if(hash===row.script_after)return html;
 const predecessor=hash===row.script_before?row:row.rebuilt_english;
 assert(predecessor&&hash===predecessor.script_before,'Unknown intake controller predecessor');
 const lines=script.match(/[^\n]*\n|[^\n]+$/g);
 for(const patch of [...predecessor.patches].reverse()){
  assert.equal(lines.slice(patch.start,patch.start+patch.lines).join(''),patch.before);
  lines.splice(patch.start,patch.lines,patch.after);
 }
 const next=lines.join('');assert.equal(sha(next),row.script_after,'Reviewed localized controller differs');
 return html.replace(script,()=>next);
}
function langScript(s){
 const row=data.language,h=sha(s);
 if(h===row.after)return s;
 assert.equal(h,row.before,'Unknown language controller predecessor');
 assert.equal(s.split(row.old).length,2);
 const next=s.replace(row.old,row.new);assert.equal(sha(next),row.after);return next;
}
function plan(root,rel,next){const f=safe(root,rel),old=fs.readFileSync(f,'utf8');return {f,old,next:next(old)}}
function apply(rows,check=false){
 const changes=rows.filter(r=>r.old!==r.next);
 if(check){assert.equal(changes.length,0,'Leizu continuity not finalized');return 0}
 for(const r of changes)assert.equal(fs.readFileSync(r.f,'utf8'),r.old,'Concurrent Leizu mutation');
 const done=[];try{for(const r of changes){fs.writeFileSync(r.f,r.next);done.push(r)}}catch(e){for(const r of done.reverse())fs.writeFileSync(r.f,r.old);throw e}
 return changes.length;
}
function source(root=ROOT,check=false){
 root=fs.realpathSync(root);
 const rows=Object.entries(data.routes).map(([rel,row])=>plan(root,rel,s=>transformScript(s,row)));
 const en=rows[0],oldHash=sha(en.old),newHash=sha(en.next);
 const g=safe(root,'data/audit45-translation-governance.json'),old=fs.readFileSync(g,'utf8'),gov=JSON.parse(old);
 const records=gov.routes.filter(r=>r.source==='leizu/intake/index.html');assert.equal(records.length,4);
 for(const record of records){
  assert.equal(record.source_sha256,oldHash,'English source predecessor differs from governance');
  record.source_sha256=newHash;
  const r=rows.find(x=>x.f===path.join(root,record.route.slice(1)+'index.html'));assert(r);
  const anchor='name="translation-source-sha256" content="'+oldHash+'"';assert.equal(r.next.split(anchor).length,2);
  r.next=r.next.replace(anchor,'name="translation-source-sha256" content="'+newHash+'"');
 }
 rows.push({f:g,old,next:JSON.stringify(gov,null,2)+'\n'});
 rows.push(plan(root,'leizu/language-state.js',langScript));
 return apply(rows,check);
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);
 const publicRoot=path.join(root,'public');
 // Native already carries the reviewed localized controllers, verify exact
 // inline bytes before the single shared navigation repair.
 for(const [rel,row] of Object.entries(data.routes)){
  const f=safe(publicRoot,rel),s=fs.readFileSync(f,'utf8');
  assert.equal(transformScript(s,row),s,'Native lost reviewed localized controller '+rel);
 }
 return apply([plan(publicRoot,'leizu/language-state.js',langScript)],check);
}
module.exports={source,native,transformScript,langScript};
if(require.main===module){
 const check=process.argv.includes('--check');console.log('Leizu continuity:',(process.argv.includes('--source')?source:native)(ROOT,check),'exact files changed');
}
