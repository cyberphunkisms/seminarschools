'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{verify}=require('./lib/bb-opening-route-contract.cjs');
const real=path.resolve(__dirname,'..'),fixture=fs.mkdtempSync(path.join(os.tmpdir(),'bb-legacy-alias-'));
const write=(rel,bytes)=>{const f=path.join(fixture,rel);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,bytes)};
const read=rel=>fs.readFileSync(path.join(real,rel),'utf8');
const rm=rel=>fs.rmSync(path.join(fixture,rel),{recursive:true,force:true});
const rootRedirects=read('_redirects'),rootToml=read('netlify.toml');
const BB=process.env.BB_ACTUAL_HOME?fs.readFileSync(process.env.BB_ACTUAL_HOME):'<link rel="canonical" href="https://seminarschools.com/bb/"><h1>Bookworm Burrows</h1>';
const opening=process.env.BB_ACTUAL_OPENING?fs.readFileSync(process.env.BB_ACTUAL_OPENING):'<h1>Opening</h1>';
const frozen=process.env.BB_FROZEN_REDIRECTS?fs.readFileSync(process.env.BB_FROZEN_REDIRECTS,'utf8'):rootRedirects.replace('/opening /bb/ 301\n/opening/ /bb/ 301\n','');
const sitemap=process.env.BB_ACTUAL_SITEMAP?fs.readFileSync(process.env.BB_ACTUAL_SITEMAP):'<urlset><url><loc>https://seminarschools.com/bb/</loc></url></urlset>';
const cases=[];
function reset(authoring=false){write('_redirects',rootRedirects);write('netlify.toml',rootToml);write('public/_redirects',authoring?rootRedirects:frozen);write('public/bb/index.html',BB);write('public/bb/opening/index.html',opening);write('public/sitemap.xml',sitemap);rm('public/opening');rm('public/opening.html')}
function positive(name,fn){fn();cases.push({name,passed:true})}
function negative(name,mutation,expect,authoring=false){reset(authoring);mutation();assert.throws(()=>verify(fixture,{publicTree:true,authoring}),expect);cases.push({name,passed:true})}
try{
 positive('exact current source policy surfaces',()=>verify(real,{publicTree:false}));
 reset();positive('native frozen public redirect does not shadow named host aliases and nested opening survives',()=>verify(fixture,{publicTree:true,authoring:false}));
 reset(true);positive('editable source mirror contains exact aliases',()=>verify(fixture,{publicTree:true,authoring:true}));
 negative('root alias omitted',()=>write('_redirects',rootRedirects.replace('/opening /bb/ 301\n','')),/missing \/opening/);
 negative('TOML alias omitted',()=>write('netlify.toml',rootToml.replace(/\[\[redirects\]\]\s*from = "\/opening\/"\s*to = "\/bb\/"\s*status = 301/,'') ),/missing \/opening\//);
 negative('conflicting short target rejected',()=>write('_redirects',rootRedirects.replace('/opening /bb/ 301','/opening /bb/opening/ 301')),/wrong canonical/);
 negative('duplicate alias rejected',()=>write('_redirects',rootRedirects+'\n/opening /bb/ 301\n'),/duplicates/);
 negative('earlier wildcard shadows old path',()=>write('_redirects','/* /404.html 404!\n'+rootRedirects),/conflicting matcher/);
 negative('native frozen public rule conflict rejected',()=>write('public/_redirects',frozen+'\n/opening /elsewhere/ 301\n'),/wrong canonical/);
 negative('editable missing public alias rejected',()=>write('public/_redirects',frozen),/missing \/opening/,true);
 negative('static legacy page shadows unforced host redirect',()=>write('public/opening/index.html','<h1>Old entrance</h1>'),/shadow/);
 negative('canonical landing target changed',()=>write('public/bb/index.html','<link rel="canonical" href="https://seminarschools.com/elsewhere/">'),/canonical \/bb\//);
 negative('native nested opening lost',()=>rm('public/bb/opening'),/native nested/);
 negative('alias improperly indexed',()=>write('public/sitemap.xml','<loc>https://seminarschools.com/opening/</loc>'),/indexed/);
 console.log(JSON.stringify({passed:cases.length,cases,scope:'exact current source policy plus isolated actual public surface fixture; not Netlify hosted response or full build'},null,2))
}finally{fs.rmSync(fixture,{recursive:true,force:true})}
