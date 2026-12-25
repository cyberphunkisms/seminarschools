/** Verify the real gallery image and local-only PDF source link, without outside connections. */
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
const results=[];
try{
 for(const javaScriptEnabled of [false,true]){
  const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable,args:['--no-sandbox','--single-process']}:{})});
  try{
   const ctx=await browser.newContext({viewport:{width:390,height:850},javaScriptEnabled,reducedMotion:'reduce'});
   let posts=0;await ctx.route('**/*',r=>{const q=r.request();if(!['GET','HEAD'].includes(q.method())){posts++;return r.abort()}return q.url().startsWith(host)||q.url().startsWith('data:')||q.url().startsWith('blob:')?r.continue():r.abort()});
   const page=await ctx.newPage();
   await page.goto(host+'/bookwormcard/return/',{waitUntil:'domcontentloaded'});
   const pdfLink=page.locator('#view-source');assert(!(await pdfLink.isVisible()));assert.equal(await pdfLink.getAttribute('href'),null);
   if(javaScriptEnabled){
    const blank=path.join(ROOT,'bookwormcard/pdf/bookwormcard.pdf');
    await page.locator('#source-file').setInputFiles(blank);
    await page.waitForFunction(()=>document.querySelector('#view-source')?.href.startsWith('blob:')&&!document.querySelector('#view-source').hidden);
    assert(await pdfLink.isVisible());
   }
   await page.goto(host+'/modules/aparthistory/gallery/',{waitUntil:'domcontentloaded'});
   const image=page.locator('#open-image');
   if(!javaScriptEnabled){assert(!(await image.isVisible()));assert.equal(await image.getAttribute('href'),null)}
   else{
    await page.waitForFunction(()=>{const a=document.querySelector('#open-image');return a&&!a.hidden&&Boolean(a.getAttribute('href'))&&a.getAttribute('href')!=='#'});
    assert(await image.isVisible());const href=new URL(await image.getAttribute('href'),host);assert(['http:','https:'].includes(href.protocol));
   }
   assert.equal(posts,0);results.push({javaScriptEnabled,pdf:'pass',gallery:'pass'});await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Dynamic hidden link browser checks passed:',JSON.stringify(results));
}finally{server.close()}
