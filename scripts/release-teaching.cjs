'use strict';
// The prebuilt site is checked before this step. Pin the output of the public
// transforms separately and verify all other bytes are unchanged.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
process.chdir(root);
const digest=b=>createHash('sha256').update(b).digest('hex');
function inventory() {
  const out=new Map();
  function walk(dir) {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
      const f=dir+'/'+entry.name;
      if(entry.isDirectory())walk(f);
      else {
        assert(entry.isFile() && !entry.isSymbolicLink(),f);
        out.set(f,digest(fs.readFileSync(f)));
      }
    }
  }
  walk('public');
  return out;
}
const before=inventory();
const run=(app,args)=>execFileSync(app,args,{cwd:root,stdio:'inherit'});
run(process.execPath,['scripts/revise-home.cjs','--r105']);
run(process.execPath,['scripts/run-python.js','scripts/publish-teaching.py']);
run(process.execPath,['scripts/verify-home-map.js','--projects-only','--r105']);
run(process.execPath,['scripts/verify-ap-gallery-order.cjs']);
const after=inventory();
for(const name of before.keys()) assert(after.has(name),'Lost release member '+name);
const changed=Array.from(after.keys()).filter(f=>before.get(f)!==after.get(f)).sort();
const updates=changed.map(f=>{
  const source=f.slice(7);
  assert(!source.includes('..') && !/^modules\/aparthistory\//.test(source) &&
    /^(?:(?:404|index)\.html|(?:bb|teaching|search|teacherresources|projects|modules|js|css)\/|sitemap\.xml$)/.test(source),f);
  assert(/\.(?:json|xml|html|css|js)$/.test(source),'Unexpected output '+f);
  // The existing home and game sources receive their approved quotation at publish time.
  if(source==='index.html'||source==='bb/index.html'){
    const published=fs.readFileSync(f,'utf8');
    assert.equal(published.split('<!-- page-epigraph:start -->').length,2);
    assert.equal(digest(published.replace(/<link rel="stylesheet" href="\/css\/page-epigraph.css" data-page-epigraph-style>\n/,'')
       .replace(/<!-- page-epigraph:start -->[\s\S]*?<!-- page-epigraph:end -->\n/,'')),digest(fs.readFileSync(source)),source);
  } else assert.equal(digest(fs.readFileSync(source)),after.get(f),'Source and published copy disagree '+source);
  return [f,before.get(f)||null,after.get(f)];
});
const inventoryProof={changed:updates.length,added:after.size-before.size,sha256:digest(JSON.stringify(updates))};
const proof='scripts/teaching-release.json';
if(process.argv.includes('--record')&&!process.env.CI) fs.writeFileSync(proof,JSON.stringify(inventoryProof,null,2)+'\n');
assert.deepEqual(inventoryProof,JSON.parse(fs.readFileSync(proof,'utf8')),'Teaching release does not match reviewed bytes');
const catalog=JSON.parse(fs.readFileSync('public/js/teaching-index.json','utf8'));
assert.equal(new Set(catalog.map(t=>t.url)).size,catalog.length);
assert.equal(catalog.filter(t=>t.kind==='Lesson').length,303);
for (const e of catalog) {
  assert(/^\/(?!\/)/.test(e.url)&&!e.url.includes('..')&&!e.url.startsWith('/atlas'));
  const name=new URL(e.url,'https://seminarschools.com/').pathname;
  assert(after.has('public'+name+(name.endsWith('/')?'index.html':'')),name);
}
for(let i=1;i<=225;i++){
  const page=fs.readFileSync('public/modules/'+i+'/index.html','utf8');
  for(const tag of ['class="lesson-visual"','id="ss-draft"','id="ss-question"','id="more-practice"','data-geometry="indra-web"','/js/indra.js','/js/mandala.js'])assert(page.includes(tag),i+' missing '+tag);
  if(i!==51)assert(!/tell.tale heart/i.test(page),'Unrelated reading on lesson '+i);
}
for(const [id,marker,name] of [
  [1,'fa-prediction','film-art'],[43,'fa-near','film-art'],[53,'fa-front','film-art'],
  [136,'data-ml-stage="listen"','music-language'],[215,'data-ml-reading="semi"','music-language'],
  ['cgc1w/001','data-geo-pad="after"','geography-revision']
]){
  const lib=JSON.parse(fs.readFileSync('data/student-library.json','utf8'));
  const alias=typeof id==='number'?'/modules/'+lib.numbered[id-1].alias+'/':lib.geography[0].canonical;
  for(const route of ['/modules/'+id+'/',alias]){
    const html=fs.readFileSync('public'+route+'index.html','utf8');
    for(const token of [marker,'/js/'+name+'.js?v=','/css/'+name+'.css?v='])assert(html.includes(token),route+' missing '+token);
  }
}
console.log('Teaching release verified',inventoryProof,after.size,'public files');
