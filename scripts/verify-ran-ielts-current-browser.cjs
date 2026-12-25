'use strict';
// Native-only reader acceptance. Exact route bytes first, then actual use
// with and without JS, and no external media, account submission or student data.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),PUBLIC=path.resolve(process.argv.find(x=>!x.startsWith('--')&&x!==process.argv[0]&&x!==process.argv[1])||path.join(ROOT,'public'));
const ran=require('../release/ran-prediction/contract.json'),ranSection=require('../release/ran-prediction/structure.cjs'),ranPublisher=require('../release/ran-prediction/publish.cjs'),ielts=require('../release/ielts-rubric-successor/contract.json'),sourceList=require('../release/ielts-rubric-successor/source-index.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),base=process.argv.find(x=>x.startsWith('--base-url='))?.slice(11).replace(/\/+$/,'');
const route=rel=>'/'+rel.replace(/index\.html$/,'');
// The final structure publisher adds the missing closing section to both Ran
// routes. Verify the accepted final digest AND reverse to the original exact
// prediction revision; a pre-closure page is no longer accepted.
assert.deepEqual(Object.keys(ran.routes),ranSection.routes);
const paths=[...Object.keys(ran.routes).map(rel=>{
 const q=ranSection.contract.routes[rel];assert.equal(q.before,ran.routes[rel].after);
 return [route(rel),q.after,rel];
}),[route(ielts.route),ielts.native_after,null]];
function exactRouteBytes(rel,expected,data,originalRanRel){
 if(sha(data)!==expected)return false;
 if(originalRanRel){
  const previous=ranSection.reverse(originalRanRel,data);
  assert.equal(sha(previous),ran.routes[originalRanRel].after);
  ranPublisher.reverse(originalRanRel,previous);
 }
 return true;
}
if(process.argv.includes('--lineage-only')){
 for(const [rel,digest,original] of paths){
  const f=path.join(PUBLIC,rel,'index.html'),data=fs.readFileSync(f);assert(exactRouteBytes(rel,digest,data,original),rel);
  if(original){const prior=Buffer.from(ranSection.reverse(original,data));assert(!exactRouteBytes(rel,digest,prior,original),'old pre-closure bytes must fail');}
  const changed=Buffer.concat([data,Buffer.from(' ')]);assert(!exactRouteBytes(rel,digest,changed,original),'tampered route must fail');
 }
 console.log('PASS exact three final routes, two predecessor rejections and three tamper rejections');process.exit(0);
}
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.pdf':'application/pdf','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{let f;try{f=path.resolve(PUBLIC,'.'+decodeURIComponent(new URL(q.url,'http://localhost').pathname))}catch{r.writeHead(400);return r.end()}if(f!==PUBLIC&&!f.startsWith(PUBLIC+path.sep)){r.writeHead(403);return r.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r)});
let n=0;const check=(ok,label)=>{assert.ok(ok,label);n++;console.log('PASS',label)};
(async()=>{if(!base)await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin=base||'http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,...(process.env.SS_BROWSER_EXECUTABLE?{executablePath:process.env.SS_BROWSER_EXECUTABLE,args:['--no-sandbox','--mute-audio']}:{})});
try{
 for(const [rel,digest,original] of paths){
  const r=await fetch(origin+rel);check(r.ok&&exactRouteBytes(rel,digest,Buffer.from(await r.arrayBuffer()),original),'exact native HTML '+rel);
 }
 for(const [rel,q] of Object.entries(ran.pdfs)){
  const r=await fetch(origin+'/'+rel);check(r.ok&&sha(Buffer.from(await r.arrayBuffer()))===q.after,'exact Ran print '+rel);
 }
 for(const width of [390,1440])for(const js of [true,false]){
  async function fresh(){
   const context=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',javaScriptEnabled:js,acceptDownloads:true});
   let posts=0;const errors=[];
   await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(!['GET','HEAD'].includes(q.method())){posts++;return r.abort()}return u.origin===new URL(origin).origin?r.continue():r.abort()});
   const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
   return {context,p,errors,posts:()=>posts};
  }
  for(const rel of Object.keys(ran.routes)){
   const {context,p,errors,posts}=await fresh();
   const tag=route(rel)+' '+width+' JS='+js;await p.goto(origin+route(rel),{waitUntil:'domcontentloaded'});
   await p.locator('#more-practice > summary').click();
   const short=p.locator('#short-lesson details.classroom-reveal');check(!await short.evaluate(x=>x.open),tag+' short reveal starts closed');
   check(await p.locator('#short-first').count()===1,tag+' original response field');
   await short.locator(':scope > summary').click();check(await short.evaluate(x=>x.open),tag+' short result can open');
   check(await p.locator('#prediction').isVisible()&&!await p.locator('#reveal-title').isVisible(),tag+' prediction visible; result hidden');
   if(js){const note='Fixture prediction; no student record.';await p.locator('#prediction').fill(note);await p.locator('#watch button[data-show="reveal-title"]').click();check(await p.locator('#reveal-title').isVisible(),tag+' real reveal action');check(await p.locator('#prediction').inputValue()===note,tag+' first response retained')}
   else {const d=p.locator('#watch noscript details');check(!await d.evaluate(x=>x.open),tag+' paper fallback initially closed');await d.locator('summary').click();check((await d.innerText()).includes('bends it over his knee'),tag+' written result accessible');check(await d.locator('li').count()===3,tag+' all three follow-up questions')}
   check(await p.locator('#related-practice').count()===1,tag+' related lessons retained');
   check(posts()===0&&errors.length===0,tag+' no submission or page exception '+JSON.stringify(errors));await context.close();
  }
  const {context,p,errors,posts}=await fresh();
  const tag='IELTS '+width+' JS='+js;await p.goto(origin+route(ielts.route),{waitUntil:'domcontentloaded'});
  check(await p.getByRole('heading',{name:'IELTS Evidence Guide and Assessment Rubric',exact:false}).count()===1,tag+' guide heading');
  const go=p.getByRole('link',{name:'Open the online source list',exact:true});await go.focus();await go.press('Enter');await p.waitForFunction(()=>location.hash==='#official-sources');
  check(await p.locator('#official-sources').isVisible(),tag+' keyboard source index jump');
  const list=await p.locator('#official-sources a[href]').evaluateAll(els=>els.map(x=>x.getAttribute('href')));
  check(JSON.stringify(list)===JSON.stringify(sourceList.filter(x=>x.group==='official').concat(sourceList.filter(x=>x.group==='research')).map(x=>x.url)),tag+' exact 25 sources grouped 16/9');
  const jump=p.locator('a[href*="#page="]'),links=await jump.evaluateAll(els=>els.map(x=>x.getAttribute('href')));
  check(JSON.stringify(links)===JSON.stringify(ielts.sections.map(n=>'/'+ielts.pdf+'#page='+n)),tag+' all nine physical page links');
  check((await jump.evaluateAll(els=>els.map(e=>e.getBoundingClientRect().height))).every(h=>h>=44),tag+' touch-sized PDF links');
  check(await p.locator('main').evaluate(e=>e.scrollWidth<=e.clientWidth+2),tag+' guide fits viewport');
  await p.locator('#official-sources').scrollIntoViewIfNeeded();check(await p.locator('#official-sources a').first().isVisible()&&await p.locator('#official-sources a').last().isVisible(),tag+' source list rendered');
  const wait=p.waitForEvent('download');await p.getByRole('link',{name:'Download the PDF',exact:true}).click();const download=await wait;const file=await download.path();check(sha(fs.readFileSync(file))===ielts.pdf_after,tag+' actual current PDF download');
  check(posts()===0&&errors.length===0,tag+' no submission or page exception '+JSON.stringify(errors));await context.close();
 }
 console.log('TOTAL',n);
}finally{await browser.close();if(!base)server.close()}})().catch(e=>{console.error(e);process.exitCode=1;if(!base)server.close()});
