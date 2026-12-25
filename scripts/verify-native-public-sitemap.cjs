'use strict';
// Native publishing has a private editable root and a separate public tree.
// Verify the final public sitemap, never the historical editable sitemap.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {loadWithdrawnPublicRoutes}=require('./lib/withdrawn-public-routes.cjs');
const SITE='https://seminarschools.com';
const arch=require('./lib/archipelagos-native-canonical.cjs');
function normalizedRoute(raw){
 assert(typeof raw==='string'&&raw.startsWith(SITE+'/')&&!/[?#\\\x00-\x20]/.test(raw),'Invalid sitemap URL: '+raw);
 const literal=raw.slice(SITE.length);
 const pieces=literal.split('/').slice(1);
 const directory=pieces.at(-1)==='';
 if(directory)pieces.pop();
 const parts=pieces.map(s=>{
  const d=decodeURIComponent(s);
  assert(d&&d!=='.'&&d!=='..'&&!/[\\/:*?"<>|\x00-\x1f]/.test(d)&&!/[ .]$/.test(d),'Unsafe sitemap path: '+raw);
  return d;
 });
 if(directory)parts.push('index.html');
 return parts.join('/');
}
function publicInventory(publicRoot){
 const files=new Map();
 function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,entry.name);const rel=path.relative(publicRoot,p).split(path.sep).join('/');
  assert(!entry.isSymbolicLink(),'Linked public route: '+rel);
  if(entry.isDirectory())walk(p);
  else if(entry.isFile()){
   const key=rel.toLowerCase();assert(!files.has(key),'Case-colliding public files: '+rel);files.set(key,rel);
  }
 }}
 walk(publicRoot);return files;
}
function inspect(xml,inventory,withdrawn,{archipelagosCanonical=false}={}){
 const locs=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert(locs.length>0&&(xml.match(/<loc\b/g)||[]).length===locs.length,'Malformed or empty sitemap');
 assert.equal(new Set(locs).size,locs.length,'Duplicate sitemap URL');
 for(const [key,row] of withdrawn)assert(!inventory.has(key),'Withdrawn public file: '+row.route);
 const checked=new Set();
 for(const raw of locs){
  const rel=normalizedRoute(raw),key=rel.toLowerCase();
  assert(!withdrawn.has(key),'Withdrawn sitemap URL: '+raw);
  const expected=archipelagosCanonical&&raw===arch.lower?arch.physical:rel;
  assert.equal(inventory.get(key),expected,'Sitemap URL lacks its exact public file: '+raw);
  assert(!checked.has(key),'Duplicate normalized sitemap destination: '+raw);checked.add(key);
 }
 return {urls:locs.length,withdrawals:withdrawn.size};
}
function controls(){
 const xml=(...links)=>'<urlset>'+links.map(x=>'<url><loc>'+x+'</loc></url>').join('')+'</urlset>';
 const inventory=new Map([['index.html','index.html'],['a/index.html','a/index.html'],['a/file.pdf','a/file.pdf']]);
 const withdrawn=new Map([['private/index.html',{route:'private/index.html'}]]);
 assert.deepEqual(inspect(xml(SITE+'/',SITE+'/a/',SITE+'/a/file.pdf'),inventory,withdrawn),{urls:3,withdrawals:1});
 assert.throws(()=>inspect(xml(SITE+'/private/'),inventory,withdrawn),/Withdrawn sitemap URL/);
 assert.throws(()=>inspect(xml(SITE+'/PRIVATE\/index.html'),inventory,withdrawn),/Withdrawn sitemap URL/);
 assert.throws(()=>inspect(xml(SITE+'/a/'),new Map([...inventory,['private/index.html','private/index.html']]),withdrawn),/Withdrawn public file/);
 assert.throws(()=>inspect(xml(SITE+'/a/missing'),inventory,withdrawn),/exact public file/);
 assert.throws(()=>inspect(xml(SITE+'/a/',SITE+'/a/index.html'),inventory,withdrawn),/Duplicate normalized/);
 assert.throws(()=>inspect(xml(SITE+'/a/%2e%2e/index.html'),inventory,withdrawn),/Unsafe sitemap path/);
 assert.throws(()=>inspect(xml(SITE+'/a%2findex.html'),inventory,withdrawn),/Unsafe sitemap path/);
 assert.throws(()=>inspect(xml('https://example.invalid/a/'),inventory,withdrawn),/Invalid sitemap URL/);
 return 9;
}
function run(root=path.resolve(__dirname,'..')){
 const publicRoot=path.resolve(root,'public');assert(fs.realpathSync(publicRoot)===publicRoot,'Unsafe native public root');
 const files=publicInventory(publicRoot);
 const xml=fs.readFileSync(path.join(publicRoot,'sitemap.xml'),'utf8'),m=JSON.parse(fs.readFileSync(path.join(publicRoot,'site-release.json'),'utf8'));
 arch.verify(root,m,xml);
 const report=inspect(xml,files,loadWithdrawnPublicRoutes(root),{archipelagosCanonical:true});
 return {...report,controls:controls(),publicFiles:files.size};
}
module.exports={inspect,run,controls};
if(require.main===module)console.log('Native public sitemap passed:',JSON.stringify(run(process.argv[2]?path.resolve(process.argv[2]):undefined)));
