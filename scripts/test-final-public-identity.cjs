'use strict';
// Targeted regression verification using original live public HTML, a known
// corrected overlay and exact current candidate redirect policy.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{createHash}=require('node:crypto');
const {verifyBookTitle}=require('./verify-book-title.cjs'),{verify:verifyAliases}=require('./lib/bb-opening-route-contract.cjs');
const root=path.resolve(__dirname,'..'),actual=process.env.SS_TITLE_FIXTURE&&path.resolve(process.env.SS_TITLE_FIXTURE),bb=process.env.SS_ALIAS_FIXTURE&&path.resolve(process.env.SS_ALIAS_FIXTURE);
assert(actual&&bb,'Supply exact current public title and BB fixture paths');
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'ss-final-identity-'));
const files=['index.html','projects/index.html','projects/books/index.html','js/teaching-index.json','search/index.html'];
const read=(f)=>fs.readFileSync(path.join(fixture,f),'utf8');
function write(f,s){let t=path.join(fixture,f);fs.mkdirSync(path.dirname(t),{recursive:true});fs.writeFileSync(t,s)}
const digest=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
function reset({fixed=true,authoring=false}={}){
 for(const f of files)write('public/'+f,fs.readFileSync(path.join(actual,f)));
 for(const f of ['_redirects','netlify.toml'])write(f,fs.readFileSync(path.join(root,f)));
 write('public/_redirects',read('_redirects'));
 for(const [a,b] of [['bb.html','bb/index.html'],['nested.html','bb/opening/index.html'],['sitemap.xml','sitemap.xml']])write('public/'+b,fs.readFileSync(path.join(bb,a)));
 if(fixed){
  const typo='polymophousmythology',title='polymorphousmythology';
  for(const f of ['index.html','js/teaching-index.json']){
   const src=read('public/'+f);assert(src.includes(typo));write('public/'+f,src.replaceAll(typo,title))
  }
  const s=read('public/search/index.html').replace(/\/js\/teaching-index\.json\?v=[a-f0-9]+/,'/js/teaching-index.json?v='+digest(read('public/js/teaching-index.json')));
  write('public/search/index.html',s)
 }
 if(authoring){fs.rmSync(path.join(fixture,'public/search'),{recursive:true,force:true});fs.rmSync(path.join(fixture,'public/js/teaching-index.json'),{force:true})}
}
const final=({authoring=false}={})=>{verifyAliases(fixture,{publicTree:true,authoring});return verifyBookTitle(path.join(fixture,'public'),{authoring})};
const cases=[];
function pos(n,fn){fn();cases.push(n)}
function neg(n,options,mut,error){reset(options);mut();assert.throws(()=>final(options),error);cases.push(n)}
try{
 pos('native corrected public fixture retains all 14 title checks',()=>{reset();assert.equal(final().length,14)});
 pos('explicit editable projection retains ten title/canonical checks without pretending to include native search',()=>{reset({authoring:true});assert.equal(final({authoring:true}).length,10)});
 pos('editable projection verifies search too when actually present',()=>{reset();assert.equal(final({authoring:true}).length,14)});
 const unwrapped='<h3 class="catalogue-item-title">polymorphousmythology</h3>',wrapped='<h3 class="catalogue-item-title">polymorphous<wbr>mythology</h3>';
 pos('exact reviewed soft break preserves the complete title',()=>{reset();write('public/projects/index.html',read('public/projects/index.html').replace(unwrapped,wrapped));assert.equal(final().length,14)});
 neg('soft break cannot hide a missing letter',{},()=>write('public/projects/index.html',read('public/projects/index.html').replace(unwrapped,'<h3 class="catalogue-item-title">polymophous<wbr>mythology</h3>')),/projects\/index.html preserves title/);
 neg('arbitrary inserted markup is not accepted',{},()=>write('public/projects/index.html',read('public/projects/index.html').replace(unwrapped,'<h3 class="catalogue-item-title">polymorphous<span hidden>other</span>mythology</h3>')),/projects\/index.html preserves title/);
 neg('cold actual live title drift', {fixed:false},()=>{},/Forthcoming book identity failed/);
 neg('late home publisher reintroduces misspelling',{},()=>write('public/index.html',read('public/index.html').replace('polymorphousmythology','polymophousmythology')),/retired misspelling/);
 neg('late search overwrite still fails with matching cache digest',{},()=>{const rows=JSON.parse(read('public/js/teaching-index.json'));const row=rows.find(x=>x.url==='/projects/books/#books-in-development');assert(row&&row.title==='polymorphousmythology');row.title='polymophousmythology';const s=JSON.stringify(rows);write('public/js/teaching-index.json',s);write('public/search/index.html',read('public/search/index.html').replace(/\/js\/teaching-index\.json\?v=[a-f0-9]+/,'/js/teaching-index.json?v='+digest(s)))},/search book title/);
 neg('late book catalogue row title corrupt',{},()=>write('public/projects/books/index.html',read('public/projects/books/index.html').replace('<h3 class="catalogue-item-title">polymorphousmythology</h3>','<h3 class="catalogue-item-title">polymophousmythology</h3>')),/projects\/books\/index.html preserves title/);
 neg('late index cache token stale',{},()=>write('public/search/index.html',read('public/search/index.html').replace(/\/js\/teaching-index\.json\?v=[a-f0-9]+/,'/js/teaching-index.json?v=deadbeef')),/search page requests exact current index/);
 neg('native never accepts missing search route',{},()=>fs.rmSync(path.join(fixture,'public/search'),{recursive:true}),/ENOENT/);
 neg('editable still fails bad home title',{authoring:true},()=>write('public/index.html',read('public/index.html').replace('polymorphousmythology','polymophousmythology')),/retired misspelling/);
 neg('both contracts share final boundary: wrong old URL',{},()=>write('public/_redirects',read('public/_redirects').replace('/opening /bb/ 301','/opening /bb/opening/ 301')),/wrong canonical/);
 const boundary=fs.readFileSync(path.join(root,'scripts/verify-front-facing-boundary.js'),'utf8');
 assert(boundary.includes("require('./verify-book-title.cjs').verifyBookTitle(path.join(ROOT, 'public'), {authoring})"));
 assert(boundary.includes("require('./lib/bb-opening-route-contract.cjs').verify(ROOT, {publicTree:true,authoring})"));
 cases.push('both exact contracts invoked by final boundary gate');
 const cmd=fs.readFileSync(path.join(root,'netlify.toml'),'utf8').match(/^\s*command\s*=\s*"([^\r\n]+)"$/m)[1].split(' && ');
 assert.equal(cmd.length,97);assert(cmd.lastIndexOf('node scripts/verify-book-title.cjs public')<cmd.indexOf('node release/extensions/home-lesson-links/publish.cjs'));
 assert(cmd.indexOf('node release/extensions/clip-access-continuity/publish.cjs')<cmd.indexOf('node scripts/verify-front-facing-boundary.js'));
 assert.equal(cmd.at(-1),'node scripts/verify-front-facing-overlap-browser.js --inventory-only');cases.push('97-stage order, final gate after late publishers');
 console.log(JSON.stringify({passed:cases.length,cases,scope:'targeted fixture and exact source-stage order; not full site build or hosted acceptance'},null,2))
}finally{fs.rmSync(fixture,{recursive:true,force:true})}
