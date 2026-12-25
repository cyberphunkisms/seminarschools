'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {teachingBranches}=require('./revise-home.cjs');
function run(root=path.resolve(__dirname,'..')){
 root=path.resolve(root);const pub=path.join(root,'public'),home=fs.readFileSync(path.join(pub,'index.html'),'utf8');
 const data=JSON.parse(home.match(/<script type="application\/json" id="home-web-data">([\s\S]*?)<\/script>/)[1]);
 const {readCatalogue,getHomeData,renderHomeData}=require(path.join(root,'scripts/build-project-catalogue.js'));
 const base=getHomeData(readCatalogue().catalogue),current=teachingBranches(base),bootstrap=teachingBranches(base,{historicalLinks:true});
 const projected=structuredClone(bootstrap);
 for(const [nodeId,id] of [['film-scenes','film'],['short-fiction','fiction']]){
  const a=bootstrap.nodes.find(n=>n.id===nodeId),b=current.nodes.find(n=>n.id===nodeId);
  assert.equal(a.href,'/modules/#'+id,'Historical bootstrap link changed');
  assert.equal(b.href,'/modules/english/#'+id,'Final link reverted to obsolete route');
  projected.nodes.find(n=>n.id===nodeId).href=b.href;
 }
 assert.deepEqual(projected,current,'Bootstrap and final catalogue differ outside two reviewed link destinations');
 assert.deepEqual(data,JSON.parse(JSON.stringify(current)),'Final homepage/catalogue diverged');
 assert.equal(renderHomeData(home,data),home,'Final homepage and no-script directory diverged');
 const {createNavigator}=require(path.join(pub,'js/homepage-web.js')),nav=createNavigator(data);
 const rootChildren=nav.nodes.get(data.root).children;assert.equal(rootChildren.filter(x=>x!==data.about).length,6);
 let checked=0,fragments=0;
 for(const n of data.nodes){
  assert(nav.open(n.id));assert.equal(nav.activeId(),n.id);
  if(!n.href||n.access==='Class access')continue;
  const u=new URL(n.href,'https://seminarschools.com');assert.equal(u.origin,'https://seminarschools.com');
  const rel=decodeURIComponent(u.pathname).slice(1)+(u.pathname.endsWith('/')?'index.html':'');
  const f=path.join(pub,rel);assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Missing native catalogue destination '+n.href);
  if(u.hash){const text=fs.readFileSync(f,'utf8'),id=decodeURIComponent(u.hash.slice(1));assert(new RegExp('id=["\']'+id.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'["\']').test(text),'Missing catalogue fragment '+n.href);fragments++}
  checked++;
 }
 const trial=home.indexOf('href="/leizu/intake/?source=trial"'),intro=home.indexOf('<header class="home-intro"');assert(trial>=0&&trial<intro);
 const bb=fs.readFileSync(path.join(pub,'bb/index.html'),'utf8');
 assert(bb.includes('id="burrow-print-title"')&&bb.includes('href="/bbinvite/"')&&(bb.match(/href="\/bookwormcard\/pdf\/books\//g)||[]).length===3);
 for(const id of ['film','fiction'])assert(fs.readFileSync(path.join(pub,'modules/index.html'),'utf8').includes('id="'+id+'" href="/modules/english/#'+id+'"'));
 return {catalogue:data.catalogueEntries,nodes:data.nodes.length,destinations:checked,fragments};
}
module.exports={run};
if(require.main===module)console.log('Native homepage links passed:',JSON.stringify(run(process.argv[2])));
