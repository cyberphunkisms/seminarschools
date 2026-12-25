/** Test real compact calendar UI in both languages and layouts, without contacting organizers. */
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
   for(const locale of ['en','fr']){
    const errors=[];const onError=e=>errors.push(e.message);page.on('pageerror',onError);
    const route=locale==='fr'?'/polymythseminars/fr/':'/polymythseminars/';
    await page.goto(host+route,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelectorAll('#pmdList article[data-event-id]').length>0);
    const more=page.locator('details.pmd-more');
    assert(!(await more.evaluate(x=>x.open)));
    await more.locator(':scope > summary').focus();await more.locator(':scope > summary').press('Enter');
    assert(await more.evaluate(x=>x.open));
    const tips=page.locator('details.pmd-search-tips');
    await tips.locator(':scope > summary').focus();await tips.locator(':scope > summary').press('Enter');
    assert(await tips.evaluate(x=>x.open));
    const help=await page.locator('#pmdSearchHelp').innerText();
    for(const token of locale==='fr'?['au moins cinq caractères','titre:','personne:','organisme:','lieu:','sujet:','forme:']:['at least five characters','title:','person:','organizer:','place:','topic:','format:'])assert(help.includes(token),locale+' missing '+token);
    await more.locator(':scope > summary').press('Enter');
    const search=page.locator('#pmdSearch');
    assert((await search.boundingBox()).height>=44);
    // Use a real stored public row, not a fabricated organizer or event.
    const first=page.locator('#pmdList article[data-event-id]').first();
    const eventId=await first.getAttribute('data-event-id');
    const preview=first.locator('button[data-preview]');
    assert.equal(await preview.getAttribute('data-preview'),eventId);
    await preview.focus();await preview.press('Enter');
    const dialog=page.locator('#pmdPreview');await dialog.waitFor({state:'visible'});
    assert(await dialog.evaluate(d=>d.open&&d.getAttribute('aria-labelledby')==='pmdPreviewTitle'));
    assert((await dialog.locator('#pmdPreviewTitle').innerText()).trim());
    assert((await dialog.locator('.pmd-card-trust').innerText()).trim());
    const detail=dialog.locator('a.pm-action').filter({hasText:locale==='fr'?'Fiche complète':'Full calendar record'});
    assert.equal(await detail.count(),1);
    const href=await detail.getAttribute('href');assert.equal(new URL(href,host).pathname,route+'events/'+encodeURIComponent(eventId)+'/');
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
    assert(await preview.evaluate(b=>b===document.activeElement));
    assert.equal(errors.length,0,errors.join('\n'));page.off('pageerror',onError);
    cases.push({width,locale,eventId,stableDetail:true,focusRestored:true});
   }
   await ctx.close();
  }finally{await browser.close()}
 }
 console.log('Compact Polymythcal: '+cases.length+' real rendered help/preview/keyboard cases passed.',JSON.stringify(cases));
}finally{server.close()}
