'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const arch=require('./lib/archipelagos-native-canonical.cjs');
const {native,dedupe}=require('../release/extensions/native-sitemap/publish.cjs');
const reviewed=require('../release/extensions/native-sitemap/reviewed.json');
const {inspect,controls}=require('./verify-native-public-sitemap.cjs');
const source=process.env.SS_ARCH_ACTUAL_DIR;assert(source,'Supply captured portal, sitemap, marker');
const portal=fs.readFileSync(path.join(source,'archipelagos.html'),'utf8'),xml=fs.readFileSync(path.join(source,'sitemap.xml'),'utf8'),marker=fs.readFileSync(path.join(source,'marker.json'),'utf8');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ss-arch-final-'));const cases=[];
const write=(name,data)=>{const p=path.join(root,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)};
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const m0=JSON.parse(marker);assert.equal(m0.asset_digests['sitemap.xml'],arch.sha(xml));
const locs=x=>[...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
function reset(){
 write('public/Archipelagos/index.html',portal);write('public/sitemap.xml',xml);write('public/site-release.json',marker);
 reviewed.forEach(r=>write('public/'+r.sourceFile,'<link rel="canonical" href="'+r.canonical+'">'));
}
function pos(n,f){f();cases.push(n)}
function neg(n,mut,re){reset();mut();const b=[read('public/Archipelagos/index.html'),read('public/sitemap.xml'),read('public/site-release.json')];assert.throws(()=>native(root),re);assert.deepEqual([read('public/Archipelagos/index.html'),read('public/sitemap.xml'),read('public/site-release.json')],b);cases.push(n)}
try{
 reset();const prior=dedupe(xml,reviewed,f=>reviewed.find(r=>r.sourceFile===f).canonical);
 pos('actual old marker, portal and sitemap verify; retain original 89 grammar alias removals',()=>assert.equal(native(root),89));
 const out=read('public/sitemap.xml'),after=read('public/Archipelagos/index.html'),m=JSON.parse(read('public/site-release.json'));
 pos('only one portal sitemap loc changes after original 89 removals; order and other dates untouched',()=>{assert.equal(out,prior.next.replace('<loc>'+arch.upper+'</loc>','<loc>'+arch.lower+'</loc>'));assert.equal(locs(out).length,locs(xml).length-89)});
 pos('only portal canonical and paired WebPage values change; all visible/download/resource bytes otherwise identical',()=>{assert.equal(after.replace('<link rel="canonical" href="'+arch.lower+'">','<link rel="canonical" href="'+arch.upper+'">').replace('"@id":"'+arch.lower+'#webpage","url":"'+arch.lower+'"','"@id":"'+arch.upper+'#webpage","url":"'+arch.upper+'"'),portal);assert.equal(m.asset_digests[arch.physical],arch.sha(after));assert.equal(m.asset_digests['sitemap.xml'],arch.sha(out));assert(arch.verify(root,m,out))});
 pos('publisher check and repeat no-op preserve full exact marker and page bytes',()=>{const b=read('public/site-release.json');assert.equal(native(root,true),0);assert.equal(native(root),0);assert.equal(read('public/site-release.json'),b);assert.equal(read('public/Archipelagos/index.html'),after)});
 const map=new Map();
 for(const u of locs(out)){const p=new URL(u).pathname;const rel=decodeURIComponent(p.slice(1)+(p.endsWith('/')?'index.html':''));const v=u===arch.lower?arch.physical:rel;map.set(v.toLowerCase(),v)}
 pos('specific approved alias maps lowercase sitemap to one uppercase physical path; all other URLs exact',()=>assert.equal(inspect(out,map,new Map(),{archipelagosCanonical:true}).urls,locs(out).length));
 pos('without explicit verified alias, exact-case sitemap validator refuses lowercase portal',()=>assert.throws(()=>inspect(out,map,new Map()),/exact public file/));
 pos('no other case mismatch is accepted',()=>{const bad=new Map(map);const k=[...map.keys()].find(k=>k!=='archipelagos/index.html'&&k!=='index.html');bad.set(k,map.get(k).toUpperCase());assert.throws(()=>inspect(out,bad,new Map(),{archipelagosCanonical:true}),/exact public file/)});
 pos('old nine sitemap regression controls remain',()=>assert.equal(controls(),9));
 pos('changed portal after publish fails persisted verification',()=>{write('public/Archipelagos/index.html',after+' ');assert.throws(()=>native(root,true),/Portal receipt mismatch/);write('public/Archipelagos/index.html',after)});
 pos('late sitemap mutation fails final receipt check',()=>{assert.throws(()=>arch.verify(root,m,out+' '),/Native sitemap final receipt mismatch/)});
 pos('final reader-facing gate runs the exact native receipt check without changing editable profile',()=>{const source=fs.readFileSync(path.join(__dirname,'verify-front-facing-boundary.js'),'utf8');assert(source.includes("if (!authoring) {\n  try { require('./lib/archipelagos-native-canonical.cjs').verify(ROOT, JSON.parse(read('public/site-release.json')), read('public/sitemap.xml'))"))});
 neg('wrong canonical rejected without any writes',()=>write('public/Archipelagos/index.html',portal.replace(arch.upper,'https://seminarschools.com/wrong/')),/Ambiguous Archipelagos portal canonical/);
 neg('missing/duplicated WebPage identity rejected before writes',()=>write('public/Archipelagos/index.html',portal.replace('"@id":"'+arch.upper+'#webpage","url":"'+arch.upper+'"','"@id":"x","url":"x"')),/Ambiguous Archipelagos WebPage identity/);
 neg('changed authoritative sitemap rejected before writes',()=>write('public/sitemap.xml',xml+' '),/Unbound sitemap predecessor/);
 neg('two portal locs refused, not silently collapsed',()=>{const x=xml.replace('<loc>'+arch.upper+'</loc>','<loc>'+arch.upper+'</loc></url><url><loc>'+arch.lower+'</loc>');const q=JSON.parse(marker);q.asset_digests['sitemap.xml']=arch.sha(x);write('public/sitemap.xml',x);write('public/site-release.json',JSON.stringify(q))},/Ambiguous Archipelagos sitemap route/);
 console.log(JSON.stringify({passed:cases.length,cases,urlsBefore:locs(xml).length,urlsAfter:locs(out).length,scope:'Actual live portal/sitemap/marker; synthetic canonical fixtures and simulated inventory. Not native full build or hosting.'},null,2))
}finally{fs.rmSync(root,{recursive:true,force:true})}
