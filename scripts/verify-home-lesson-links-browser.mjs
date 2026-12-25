/** Verify direct and older module fragments in the real published browser. */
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
const cases=[];
try{
 for(const width of [390,1440]){
  const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable,args:['--no-sandbox','--single-process']}:{})});
  try{
   const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   await ctx.route('**/*',r=>r.request().url().startsWith(host)||r.request().url().startsWith('data:')?r.continue():r.abort());
   const page=await ctx.newPage();
   for(const id of ['film','fiction']){
    await page.goto(host+'/modules/#'+id,{waitUntil:'domcontentloaded'});
    const alias=page.locator('a#'+id);assert.equal(await alias.getAttribute('href'),'/modules/english/#'+id);assert(await alias.isVisible());
    await alias.focus();await alias.press('Enter');
    await page.waitForURL(host+'/modules/english/#'+id);
    const folder=page.locator('details#'+id);await page.waitForFunction(i=>document.getElementById(i)?.open,id);
    assert(await folder.locator('summary').isVisible());assert(await folder.locator('ul li a').first().isVisible());
    await page.waitForFunction(i=>{const folder=document.getElementById(i);return document.activeElement===folder||document.activeElement===folder.querySelector('summary');},id,{timeout:5000});
    cases.push({width,id,oldFragmentPreserved:true,folderOpened:true});
   }
   await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Home lesson link browser checks passed:',JSON.stringify(cases));
}finally{server.close()}
