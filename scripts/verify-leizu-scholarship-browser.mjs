/** Verify the actual scholarship letter path and localized Mulberry links; no application or payment is sent. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const ROOT=path.resolve(process.argv[2]||'public');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{
 let f=path.resolve(ROOT,'.'+decodeURIComponent(new URL(q.url,'http://x').pathname));
 if(!f.startsWith(ROOT+path.sep)&&f!==ROOT){r.writeHead(403);r.end();return;}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
 if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}
 r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port;
const executable=process.env.SS_BROWSER_EXECUTABLE;
const locales=['','fr/','zh-hant/','zh-hans/','fa/'];
const results=[];
try{
 for(const javaScriptEnabled of [false,true]){
  const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable,args:['--no-sandbox','--single-process']}:{})});
  try{
   const ctx=await browser.newContext({viewport:{width:390,height:850},javaScriptEnabled,reducedMotion:'reduce'});
   let submissions=0;
   await ctx.route('**/*',r=>{const q=r.request();if(!['GET','HEAD'].includes(q.method())){submissions++;return r.abort()}return q.url().startsWith(host)||q.url().startsWith('data:')?r.continue():r.abort()});
   const page=await ctx.newPage();
   for(const locale of locales){
    const route='/leizu/'+locale;
    await page.goto(host+route+'scholarship/',{waitUntil:'domcontentloaded'});
    const body=await page.locator('main').innerText();
    assert(body.includes('full or partial waiver')&&body.includes('never a debt')&&body.includes('There is no fee'));
    assert(!body.includes('Application form will appear here')&&!body.includes('The form below is the application'));
    assert.equal(await page.getByRole('link',{name:'Email your application letter'}).getAttribute('href'),'mailto:saulnassau@protonmail.com');
    const enquiry=page.getByRole('link',{name:'Mulberry Fund enquiry form'});
    const href=await enquiry.getAttribute('href');assert.equal(new URL(href,host).pathname,route+'intake/');assert.equal(new URL(href,host).searchParams.get('source'),'mulberry');
    await page.goto(host+route,{waitUntil:'domcontentloaded'});
    if(javaScriptEnabled&&locale)await page.waitForFunction(()=>document.querySelectorAll('[data-intake-source="mulberry"]').length>=2);
    const links=await page.locator('a[data-intake-source="mulberry"]').evaluateAll(x=>x.map(a=>a.getAttribute('href')));
    assert(links.length>=2);
    for(const link of links){const url=new URL(link,host);assert.equal(url.pathname,route+'intake/');assert.equal(url.searchParams.get('source'),'mulberry')}
    // The form control is verified without submitting it or opening the email app.
    if(javaScriptEnabled){
     await page.goto(host+route+'intake/?source=mulberry',{waitUntil:'domcontentloaded'});
     assert.equal(await page.locator('select[name="purpose"]').inputValue(),'mulberry');
     assert(await page.locator('#enrol-bubble').evaluate(x=>x.hidden));
    }
    results.push({locale:locale||'en',javaScriptEnabled,links:links.length});
   }
   assert.equal(submissions,0,'Unexpected submission');await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Leizu scholarship: '+results.length+' real localized browser cases including static links; no submission.',JSON.stringify(results));
}finally{server.close()}
