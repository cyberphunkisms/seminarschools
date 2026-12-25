'use strict';
// Exact late-stage repair of the two authored route surfaces without rewriting
// the previous frozen publisher or manifest lineage. Reject unexpected bytes.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const here=__dirname,root=path.resolve(here,'../../..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const rows=JSON.parse(fs.readFileSync(path.join(here,'rendered-surface-receipt.json'),'utf8'));
const graph=fs.readFileSync(path.join(here,'graph-viewport.html'),'utf8');
const paths=['polymyth/sitemap/graph/index.html','public/polymyth/sitemap/graph/index.html'];
assert.deepEqual(rows.map(x=>x.path),paths);
const check=process.argv.includes('--check'),plan=[];
for(const row of rows){
 const p=path.join(root,row.path),old=fs.readFileSync(p),h=sha(old);
 assert([row.before,row.after].includes(h),'Unknown source/public predecessor: '+row.path);
 if(h===row.after)continue;
 const s=old.toString('utf8');let n;
 assert.equal(s.split('</head>').length,2);assert(!s.includes('sitemap-viewport-ownership'));n=s.replace('</head>',graph+'</head>');
 const next=Buffer.from(n);assert.equal(sha(next),row.after);plan.push({p,old,next});
}
const mp=path.join(root,'public/site-release.json'),old=fs.readFileSync(mp),m=JSON.parse(old);
for(const row of rows.filter(r=>r.path.startsWith('public/'))){
 const k=row.path.slice(7);assert([undefined,row.before,row.after].includes(m.asset_digests[k]),'Unexpected marker '+k);m.asset_digests[k]=row.after;
}
const next=Buffer.from(JSON.stringify(m,null,2)+'\n');if(!next.equals(old))plan.push({p:mp,old,next});
if(check){assert.equal(plan.length,0,'Rendered surface preservation gate not satisfied');console.log('Rendered surface proof: two exact source/public pages');}
else{
 const done=[];function write(p,b){const tmp=p+'.rendered-'+process.pid;fs.writeFileSync(tmp,b,{flag:'wx'});fs.renameSync(tmp,p)}
 try{for(const x of plan){assert(fs.readFileSync(x.p).equals(x.old));write(x.p,x.next);done.push(x)}}catch(e){for(const x of done.reverse())write(x.p,x.old);throw e}
 console.log('Rendered surface publisher:',plan.length,'changed files');
}
