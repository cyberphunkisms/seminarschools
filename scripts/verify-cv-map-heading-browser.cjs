'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),crypto=require('crypto'),{chromium}=require('playwright');const root=path.resolve(process.argv[2]||path.join(__dirname,'../public')),prior=require('../release/saul-map-heading/contract.json'),owner=require('../release/saul-map-archive-fallback/publish.cjs'),c=owner.contract,sha=b=>crypto.createHash('sha256').update(b).digest('hex');const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{if(!['GET','HEAD'].includes(q.method)){r.writeHead(405);return r.end()}let u=new URL(q.url,'http://localhost'),rel=decodeURIComponent(u.pathname).replace(/^\//,'');if(rel.endsWith('/'))rel+='index.html';if(rel.includes('..')){r.writeHead(403);return r.end()}let f=path.join(root,rel);if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r)});let n=0,check=(x,label)=>{assert(x,label);n++;console.log('PASS',label)};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,b=await chromium.launch({headless:true,executablePath:process.env.SS_BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--mute-audio']});try{
 for(const [p,v] of Object.entries(c.kinds.native_public)){const route='/'+p.replace('index.html','');const resp=await fetch(origin+route);const bytes=Buffer.from(await resp.arrayBuffer());check(resp.ok&&sha(bytes)===v.after,'exact route '+route);check(sha(owner.reverse(p,bytes.toString('utf8')))===prior.native[p].after,'earlier map owner exact inverse '+route);for(const width of [390,1440])for(const js of [true,false]){const ctx=await b.newContext({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce'});let posts=0;await ctx.route('**/*',r=>{const q=r.request();if(!['GET','HEAD'].includes(q.method())){posts++;return r.abort()}return new URL(q.url()).origin===origin&&!['media','image','font'].includes(q.resourceType())?r.continue():r.abort()});const page=await ctx.newPage();await page.goto(origin+route+'#places',{waitUntil:'domcontentloaded'});const label=route+' '+width+' JS '+js;const h=page.locator('#cvMapTitle');await h.waitFor();check((await h.innerText()).trim()==='Work, study and travel',label+' plain heading');check((await page.locator('#places [data-profile="mapEyebrow"]').textContent()).trim()==='Map',label+' plain map label');check(await h.count()===1,label+' one heading');check(await page.locator('#places iframe[data-cv-map-frame]').count()===1,label+' original map iframe retained');check(await page.locator('#places a[href*="google.com/maps"]').count()>=1,label+' original map link retained');check(await page.locator('#places .cv-map-threads a').count()===5,label+' five original archive links retained');check(await h.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+' heading fits actual viewport');check(posts===0,label+' no submission');await ctx.close()}}
 const got=await fetch(origin+'/'+c.archive_pdf.path);
 check(got.ok&&sha(Buffer.from(await got.arrayBuffer()))===c.archive_pdf.sha256,'existing full career PDF preserved');
 const counts={'teaching,education':9,'community,volunteer':8,kitchen:6,performance:5,portfolio:1};
 const cases=[...Object.keys(counts).map(q=>['/saul/',q]),...['fr','zh-hant','zh-hans','fa'].map(l=>['/saul/'+l+'/','teaching,education'])];
 for(const width of [390,1440])for(const js of [true,false]){
  const ctx=await b.newContext({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce'});let posts=0;
  await ctx.route('**/*',r=>{const q=r.request();if(!['GET','HEAD'].includes(q.method())){posts++;return r.abort()}return new URL(q.url()).origin===origin&&!['media','image','font'].includes(q.resourceType())?r.continue():r.abort()});
  for(const [route,q] of cases){const page=await ctx.newPage(); const navigations=[]; page.on("framenavigated",f=>{if(f===page.mainFrame())navigations.push(f.url())});const label=route+' '+q+' '+width+' JS '+js;// Fragment navigation on a reused page may complete after DOMContentLoaded.
   // Check focus only after the document and its requested fragment have settled;
   // never refocus on a failed assertion or accept a different focused element.
   await page.goto(origin+route+'?archive='+q+'#careerArchive',{waitUntil:'load'});
   await page.waitForFunction(()=>document.readyState==='complete'&&location.hash==='#careerArchive',null,{timeout:5000});
   const link=page.locator('#careerArchive a[href="/'+c.archive_pdf.path+'"]');
   check(await link.count()===1&&await link.isVisible(),label+' complete archive link visible at destination');
   check((await link.innerText()).includes('PDF, English'),label+' accurate unfiltered PDF language');
   await link.focus();
   // Verify exact focused anchor without an unrelated animation-frame wait.
   const focus=await link.evaluate(e=>({correct:e===document.activeElement,active:document.activeElement?.tagName,activeId:document.activeElement?.id,href:document.activeElement?.getAttribute('href')}));
   check(focus.correct,label+' keyboard focus '+JSON.stringify(focus));
   const destination=new URL(page.url());
   check(destination.origin===origin&&destination.pathname===route&&destination.hash==='#careerArchive'&&destination.searchParams.get('archive').split(',').sort().join(',')===q.split(',').sort().join(','),label+' same requested destination '+JSON.stringify(navigations));
   check(await page.locator('.cv-map-threads a').count()===5,label+' original five map links');
   if(js){await page.waitForFunction(()=>document.getElementById('entries').children.length>0);check(await page.locator('#entries > *').count()===counts[q],label+' exact original filtered entry group count');const cats=await page.locator('#filterNav button.on').evaluateAll(ns=>ns.map(n=>n.dataset.cat).sort());check(JSON.stringify(cats)===JSON.stringify(q.split(',').map(x=>x==='portfolio'?'seminarschools':x).sort()),label+' exact filter identities')}
   else{check((await page.locator('#archiveCount').innerText()).includes('unfiltered record'),label+' honest no-script fallback');check(await page.locator('#entries > *').count()===0,label+' no invented static filtered data')}
   check(posts===0,label+' no submission'); await page.close();
  }await ctx.close();
 }
 console.log('TOTAL',n)
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
