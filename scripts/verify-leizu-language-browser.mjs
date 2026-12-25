/** Real rendered browser navigation, locale and intake preference. No submissions or Stripe calls. */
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
const locales=[['fr','fr'],['zh-hant','zh'],['zh-hans','zhs'],['fa','fa']];
const cases=[];
try{
 for(const width of [390,1440]){
  const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable,args:['--no-sandbox','--single-process']}:{})});
  try{
   const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   let submitted=0;
   await ctx.route('**/*',r=>{
    const q=r.request();
    if(q.method()!=='GET'&&q.method()!=='HEAD'){submitted++;return r.abort()}
    return q.url().startsWith(host)||q.url().startsWith('data:')?r.continue():r.abort();
   });
   const page=await ctx.newPage();
   for(const [segment,lang] of locales){
    const errors=[];const onError=e=>errors.push(e.message);page.on('pageerror',onError);
    await page.goto(host+'/leizu/'+segment+'/intake/?source=portfolio&lang=en',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(l=>document.documentElement.dataset.leizuLanguagePreference===l,lang);
    assert.equal(await page.locator('#language').inputValue(),lang);
    const explicit=page.locator('.audit45-review a[hreflang="en"]');
    assert.equal(await explicit.count(),1);assert(await explicit.isVisible());
    assert.equal(await explicit.getAttribute('href'),'/leizu/intake/?lang=en');
    // The English detail link must really navigate, including with a prior stored localized preference.
    await explicit.focus();assert(await explicit.evaluate(el=>el===document.activeElement));await explicit.press('Enter');
    await page.waitForURL(host+'/leizu/intake/?lang=en');
    await page.waitForFunction(()=>document.documentElement.dataset.leizuLanguagePreference==='en');
    assert.equal(await page.locator('#language').inputValue(),'en');
    assert.equal(await page.evaluate(()=>localStorage.getItem('leizu-lang')),'en');
    assert.equal(errors.length,0,errors.join('\n'));page.off('pageerror',onError);
    cases.push({width,locale:lang,explicitEnglish:true});
   }
   assert.equal(submitted,0,'A browser test tried to submit information');
   await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Leizu explicit language navigation:',cases.length,'rendered cases, zero submissions or payments.',JSON.stringify(cases));
}finally{server.close()}
