/** Test the actual public pilot, with and without JavaScript, without playing
 * or changing any profile. The public fallback must disappear on JS mount. */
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
const host='http://127.0.0.1:'+server.address().port,url=host+'/polymythpersonalitytest/pilot/';
const executable=process.env.SS_BROWSER_EXECUTABLE;
const results=[];
try{
 for(const width of [390,1440])for(const javaScriptEnabled of [false,true]){
  const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable,args:['--no-sandbox','--single-process']}:{})});
  try{
   const ctx=await browser.newContext({viewport:{width,height:850},javaScriptEnabled});
   await ctx.route('**/*',r=>r.request().url().startsWith(host)||r.request().url().startsWith('data:')?r.continue():r.abort());
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url,{waitUntil:'domcontentloaded'});
   if(!javaScriptEnabled){
    assert.equal(await page.locator('h1').count(),1);assert.equal(await page.locator('h1').innerText(),'Polymythpersonalitytest');
    const link=page.getByRole('link',{name:'Read the original film case'});
    assert(await link.isVisible());assert.equal(await link.getAttribute('href'),'../#trio');await link.focus();
    assert(await link.evaluate(e=>document.activeElement===e));
    assert(await page.locator('main').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1),'Fallback creates horizontal overflow');
   }else{
    await page.waitForFunction(()=>document.querySelector('#app h1')?.textContent.includes('Know, discover'));
    for(const [label,heading] of [['Film compass','The film compass'],['Method','How it works']]){
      await page.getByRole('button',{name:label,exact:true}).click();
      await page.waitForFunction(h=>document.querySelector('#app h1')?.textContent.includes(h),heading);
      assert.equal(await page.locator('h1').count(),1);
      assert.equal(await page.getByRole('link',{name:'Read the original film case',exact:true}).count(),0);
    }
    assert.equal(errors.length,0,errors.join('\n'));
   }
   results.push({width,javaScriptEnabled,heading:await page.locator('h1').innerText(),errors});
   await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Pilot accessibility: four desktop/mobile and JS/no-JS cases passed; scoring and profile untouched.',JSON.stringify(results));
}finally{server.close()}
