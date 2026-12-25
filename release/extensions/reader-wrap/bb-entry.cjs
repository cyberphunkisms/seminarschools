'use strict';
// Carry precisely the reviewed source print path and plain-language guide card
// into the real native public page while retaining its newer account/quest links.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const here=__dirname,root=path.resolve(here,'../../..'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const r=require('./bb-entry-receipt.json'),src=path.join(root,'bb/index.html'),file=path.join(root,'public/bb/index.html'),marker=path.join(root,'public/site-release.json');
assert.equal(sha(fs.readFileSync(src)),r.source_sha256,'BB source guide changed; reconcile before modifying public');
const source=fs.readFileSync(src,'utf8');
const links=[...source.matchAll(/href="(\/bookwormcard\/pdf\/books\/[^"]+\.pdf)"/g)].map(m=>m[1]);assert.equal(links.length,3);for(const l of links)assert(fs.existsSync(path.join(root,'public',l)));
function apply(s,pairs){for(const [a,b] of pairs){assert.equal(s.split(a).length,2,a);s=s.replace(a,b);}return s;}
const old=fs.readFileSync(file),h=sha(old);assert([r.before,r.after].includes(h),'BB public entry changed since prior');
const next=h===r.after?old:Buffer.from(apply(old.toString(),r.pairs));assert.equal(sha(next),r.after);assert.equal(sha(apply(next.toString(),r.pairs.slice().reverse().map(([a,b])=>[b,a]))),r.before);
const m0=fs.readFileSync(marker),m=JSON.parse(m0);assert([undefined,r.before,r.after].includes(m.asset_digests['bb/index.html']));m.asset_digests['bb/index.html']=r.after;
const m1=Buffer.from(JSON.stringify(m,null,2)+'\n');
if(process.argv.includes('--check')){assert(next.equals(old)&&m1.equals(m0));console.log('BB native source/public entry continuity passed');}
else{
 function put(p,v){const t=p+'.bb-entry-'+process.pid;fs.writeFileSync(t,v,{flag:'wx',mode:fs.statSync(p).mode&0o777});fs.renameSync(t,p)}
 let changed=false;try{if(!next.equals(old)){put(file,next);changed=true;}if(!m1.equals(m0))put(marker,m1)}catch(e){if(changed)put(file,old);throw e}
 console.log('BB native entry continuity applied');
}
