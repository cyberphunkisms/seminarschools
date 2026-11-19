'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..'),PUBLIC=path.join(ROOT,'public');
const checks=[],errors=[];
const mime={'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.txt':'text/plain','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 let relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,''),file=path.resolve(PUBLIC,relative);
 if(!file.startsWith(PUBLIC+path.sep)&&file!==PUBLIC){res.writeHead(403);res.end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.setHeader('content-type',(mime[path.extname(file)]||'application/octet-stream')+'; charset=utf-8');
 fs.createReadStream(file).pipe(res);
});
const targets=[
 {section:'degorgonification',query:'UNIVERSAL FULL CHARITY',needles:['Apply full charity to everyone','Heidegger','Arendt','this is how we deal with everyone, we seperate the ironman they contribute from the strawman they were pontificating about.']},
 {section:'sabachtan',query:'FULL CHARITY FOR EVERYONE',needles:['Eliade, Heidegger, Arendt and everyone else']},
 {section:'methodology',query:'FORM AND CONTENT, direct user correction',needles:['An expanding synthesis through participants and their works enacts the form the argument describes.']},
 {section:'coreplus',query:'UNIVERSAL CHARITY AND CONTRIBUTION RETRIEVAL',needles:['separates the ironman they contribute from the strawman they were pontificating about']},
 {section:'analysis',query:'Philosopher’s Stone reading and synthesis notes',needles:['T12.','M08.','bolstering the CONTENT','THOMPSON APPLICATIONS']},
 {section:'citation',query:'Comprehensive citation synthesis reading list supplied 2026-10-27',needles:['580.','177','placement uncertain']},
 {section:'learnings',query:'Stone form and content correction and universal charity conversation',needles:['Stone form and content correction and universal charity conversation','form','content','charity']},
];
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   const context=await browser.newContext({viewport});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
   for(const target of targets){
    await page.goto(base+'/polymyth/methodologylist/?section='+target.section,{waitUntil:'domcontentloaded'});
    await page.locator('.entry').first().waitFor({state:'visible',timeout:30000});
    await page.locator('#tabs .tab[data-s="'+target.section+'"]').click();
    await page.locator('#search').fill(target.query);
    await page.waitForFunction(needle=>document.querySelector('#entries')?.innerText.includes(needle),target.needles[0]);
    const visible=await page.locator('#entries').innerText();
    for(const needle of target.needles)assert(visible.includes(needle),'Missing interactive '+target.section+' '+needle);
    const width=await page.evaluate(()=>({inner:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert(width.scroll<=width.inner+2,'Interactive horizontal overflow '+target.section+' '+JSON.stringify(width));
    checks.push({surface:'interactive',section:target.section,width:viewport.width,status:'pass'});
    if(target.section==='degorgonification'){
     await page.reload({waitUntil:'domcontentloaded'});await page.locator('.entry').first().waitFor({state:'visible',timeout:30000});
     await page.locator('#tabs .tab[data-s="'+target.section+'"]').click();await page.locator('#search').fill(target.query);
     await page.waitForFunction(()=>document.body.innerText.includes('Apply full charity to everyone'));
     checks.push({surface:'returning-storage',section:target.section,width:viewport.width,status:'pass'});
    }
    await page.goto(base+'/polymyth/methodologylist/'+target.section+'/',{waitUntil:'domcontentloaded'});
    const article=page.locator('article.resource-row:visible').filter({hasText:target.needles[0]}).first();
    await article.scrollIntoViewIfNeeded();
    await page.waitForFunction(({section,needle})=>[...document.querySelectorAll('article.resource-row')].some(el=>el.textContent.includes(needle)&&el.innerText.replace(/\s+/g,' ').includes(needle)),{section:target.section,needle:target.needles[0]});
    await article.scrollIntoViewIfNeeded();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const text=(await article.innerText()).replace(/\s+/g,' ');
    for(const needle of target.needles)assert(text.includes(needle),'Missing static '+target.section+' '+needle+' in '+JSON.stringify(text.slice(-2200)));
    const staticWidth=await page.evaluate(()=>({inner:innerWidth,scroll:document.documentElement.scrollWidth}));
    assert(staticWidth.scroll<=staticWidth.inner+2,'Static horizontal overflow '+target.section+' '+JSON.stringify(staticWidth));
    checks.push({surface:'static-section',section:target.section,width:viewport.width,status:'pass'});
   }
   await page.screenshot({path:path.join(ROOT,'..','ml-charity-'+viewport.width+'.png'),fullPage:false});
   await context.close();
  }
  assert.equal(errors.length,0,'Runtime errors '+errors.join('\n'));
 }finally{await browser.close();server.close();}
 const report={schema:'ml-charity-stone-browser-verification-v1',scope:'Changed ML interactive and static section reading surfaces at desktop and phone, fresh and returning local storage, text presence and horizontal reflow',checks,runtime_errors:errors};
 fs.writeFileSync(path.join(ROOT,'scripts/reports/ml-charity-stone-browser-2026-10-27.json'),JSON.stringify(report,null,2)+'\n');
 console.log('PASS '+checks.length+' scoped ML browser checks with no runtime errors.');
}
main().catch(e=>{console.error(e.stack);server.close();process.exit(1)});
