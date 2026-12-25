'use strict';
// Reviewed geometry-only late native publisher. Other canonical writer outputs
// and protected content must verify first. Existing unrelated pages are untouched.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const HERE=__dirname,ROOT=path.resolve(HERE,'../../..'),geom=require(path.join(ROOT,'scripts/apply-visible-geometry.js')), {classify}=require('./classify.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function safe(root,rel){assert(typeof rel==='string'&&!rel.startsWith('/')&&!rel.includes('\\')&&!rel.split('/').some(x=>!x||x==='.'||x==='..'),rel);const p=path.resolve(root,rel);assert(p.startsWith(root+path.sep),rel);let q=p;while(q!==root){if(fs.existsSync(q))assert(!fs.lstatSync(q).isSymbolicLink(),'linked target '+rel);q=path.dirname(q);}return p;}
function normalizeImplicit(r,s){
 if(/<body\b[^>]*>/i.test(s))return s;
 if(!['bb/play/START.html','bb/progress/index.html','bb/books/shelley/workbook/earlier.html'].includes(r))throw Error('Unknown implicit document '+r);
 const nav='<!--bb-crossings:nav-->';assert.equal(s.split(nav).length,2,r);
 if(!/<html\b/i.test(s))s=s.replace(/<!doctype html>/i,'<!doctype html><html lang="en-CA">');
 assert(/<html\b[^>]*>/i.test(s),r);
 if(!/<head\b/i.test(s))s=s.replace(/<html\b[^>]*>/i,m=>m+'<head>');
 if(!/<\/head>/i.test(s))s=s.replace(nav,'</head><body>'+nav);
 else s=s.replace(nav,'<body>'+nav);
 if(!/<\/body>/i.test(s)){if(/<\/html>/i.test(s))s=s.replace(/<\/html>/i,'</body></html>');else s+='</body></html>';}
 return s;
}
function flock(before,rel){let s=before;
 for(const [tag,asset,pin] of [['style','/css/alive.css','315ec3180618'],['script','/js/mandala.js','385644d98014'],['script','/js/indra.js','0877b12c3b1d']]){
  const re=new RegExp('<'+tag+' data-source="'+asset.replace(/[.*+?^$`{}()|[\]\\]/g,'\\$&')+'">([\\s\\S]*?)<\\/'+tag+'>','g');const m=[...s.matchAll(re)];assert.equal(m.length,1,asset);assert.equal(sha(m[0][1]).slice(0,12),pin,asset);s=s.replace(re,'');
 }
 const hidden='body:has(>#studio[open],>#bb-worlds[open])>#indraLayer{display:none!important}';assert.equal(s.split(hidden).length,2);s=s.replace(hidden,'');
 const body=s.match(/<body\b[^>]*>/i)[0];assert(body.includes('data-geometry-key="/bb/"')&&body.includes('data-indra-intensity="0.200"'));s=s.replace(body,body.replace(' data-indra-intensity="0.200"',''));
 s=geom.applyGeometryToHtml(s,rel);
 const insert=fs.readFileSync(path.join(HERE,'flock-modal.html'),'utf8');
 assert.equal(s.split('</body>').length,2);
 assert(!s.includes('ss-geometry-modal-ownership'));
 return s.replace('</body>',insert+'</body>');
}
function rewrite(root,rel,s,row,css){
 if(row.flock)return flock(s,rel);
 if(row.geometry){
  s=normalizeImplicit(rel,s);
  if(!/<body\b[^>]*\bdata-route-type\s*=\s*["']/i.test(s)){
   const t=classify(rel,s,root);s=s.replace(/<body\b([^>]*)>/i,(_,a)=>'<body data-route-type="'+t+'"'+a+'>');
  }
  s=geom.applyGeometryToHtml(s,rel);
 }
 if(s.includes('/'+css.old))s=s.replaceAll('/'+css.old,'/'+css.new);
 return s;
}
function atomic(p,data){
 fs.mkdirSync(path.dirname(p),{recursive:true});const temp=p+'.geometry-stage-'+process.pid;
 assert(!fs.existsSync(temp),'unexpected temporary file');try{fs.writeFileSync(temp,data,{flag:'wx',mode:fs.existsSync(p)?fs.statSync(p).mode&0o777:0o644});fs.renameSync(temp,p);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
}
function run(root,check=false){
 root=path.resolve(root);const receipt=JSON.parse(fs.readFileSync(path.join(HERE,'public-receipt.json'),'utf8'));
 const rows=receipt.rows,css=receipt.css;assert.equal(rows.length,2902);assert.equal(new Set(rows.map(x=>x.path)).size,rows.length);
 const plan=[];const marker=safe(root,'site-release.json'),original=fs.readFileSync(marker),m=JSON.parse(original);assert(m.asset_digests&&m.commit,'missing prior marker');
 const oldCSS=safe(root,css.old),newCSS=safe(root,css.new),cssBytes=fs.readFileSync(oldCSS);assert.equal(sha(cssBytes),css.oldSha);
 const rules='.study-page #indraLayer { opacity: .026 !important; }\n.study-page.study-reading #indraLayer { opacity: 0 !important; }\n';const s=cssBytes.toString();assert.equal(s.split(rules).length,2);const nextCSS=Buffer.from(s.replace(rules,'/* Shared Indra fade is owned by the canonical page contract. */\n'));assert.equal(sha(nextCSS),css.newSha);
 if(fs.existsSync(newCSS))assert.equal(sha(fs.readFileSync(newCSS)),css.newSha);else plan.push({p:newCSS,old:null,next:nextCSS});
 m.asset_digests[css.new]=css.newSha;
 for(const row of rows){const p=safe(root,row.path),old=fs.readFileSync(p),h=sha(old);assert(h===row.before||h===row.after,'unknown geometry predecessor '+row.path);
  assert([undefined,row.before,row.after].includes(m.asset_digests[row.path]),'unexpected marker '+row.path);
  if(h===row.before){const next=Buffer.from(rewrite(root,row.path,old.toString('utf8'),row,css));assert.equal(sha(next),row.after,'geometry output differs '+row.path);plan.push({p,old,next});}
  m.asset_digests[row.path]=row.after;
 }
 m.canonical_geometry_continuity={scope:'targeted geometry-only output normalization',paths:rows.length,css_successor:css.new,source_review_base:receipt.sourceCommit};
 const next=Buffer.from(JSON.stringify(m,null,2)+'\n');if(!next.equals(original))plan.push({p:marker,old:original,next});
 if(check){assert.equal(plan.length,0,'geometry final output not bound');return 0;}
 const done=[];try{for(const x of plan){const current=fs.existsSync(x.p)?fs.readFileSync(x.p):null;assert(x.old===null?current===null:current&&current.equals(x.old),'concurrent change '+x.p);atomic(x.p,x.next);done.push(x);}}catch(e){for(const x of done.reverse()){if(x.old===null)fs.unlinkSync(x.p);else atomic(x.p,x.old);}throw e;}
 console.log('Canonical geometry late publisher:',rows.length,'verified HTML paths,',plan.length,'changed files including marker');return plan.length;
}
module.exports={run,rewrite,normalizeImplicit};
if(require.main===module){const args=process.argv.slice(2);assert(args.length===1||args.length===2&&args[1]==='--check');run(args[0],args.includes('--check'));}
