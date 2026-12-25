const {chromium}=require('playwright'), fs=require('fs'), path=require('path'), assert=require('assert/strict');
const root=process.env.NATIVE_ORIGIN+'/modules/aparthistory/gallery/';
let checks=0;const ck=(ok,label)=>{assert.ok(ok,label);checks++;console.log('PASS',label)};
const examples=[['25,300 BCE',1],['150 CE',26],['79 CE',39],['80 CE',44],['113 CE',45],['537 CE',52],['1541 CE',75],['1305 CE',63],['1391 CE',65],['1907 CE',168],['1180 CE',154],['1550 CE',159],['1650 CE',159]];
async function setup(browser,viewport,candidate){
 const context=await browser.newContext({viewport, reducedMotion:'reduce'});
 let errors=[];
 await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(!['GET','HEAD'].includes(r.request().method())||u.origin!==new URL(process.env.NATIVE_ORIGIN).origin||r.request().resourceType()==='image'||r.request().resourceType()==='media'||u.pathname.startsWith('/.netlify/'))return r.abort();
   return r.continue();
 });
 const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));return {context,p,errors};
}
async function results(p,q){await p.locator('#browse-query').fill(q);return (await p.locator('#browse-results .browse-id').allTextContents()).map(s=>Number(s.match(/\d+/)[0]));}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});
try{
 for(const [name,viewport] of [['desktop',{width:1365,height:900}],['mobile',{width:390,height:844}]]){
  const {p,context,errors}=await setup(browser,viewport,true);
  await p.goto(root,{waitUntil:'domcontentloaded'});await p.locator('#browse-button').click();await p.locator('#browse-query').waitFor();
  // Read candidate date output and exact documented named IDs.
  for(const [q,id] of examples){const r=await results(p,q);ck(r.includes(id),name+' '+q+' finds '+id+' ('+r.join(',')+')');}
  for(const [q,id] of [['80 BCE',44],['81 CE',44],['25,301 BCE',1],['1908 CE',168],['1907 BCE',168],['1181 CE',154],['1551 CE',159]]) ck(!(await results(p,q)).includes(id),name+' negative '+q+' '+id);
  await results(p,'1907 CE');await p.locator('#browse-results .browse-item').filter({hasText:'Great Mosque of Djenné'}).first().click();
  ck((await p.locator('#art-title-text').textContent()).includes('Great Mosque'),name+' chooses correct work from date result');
  ck(new URL(p.url()).searchParams.get('work')==='168',name+' selected exact work in URL');
  await p.goto(root+'media/?type=oil-copper&ap=1',{waitUntil:'domcontentloaded'});await p.locator('#medium-count').waitFor();
  ck((await p.locator('#medium-count').textContent()).includes('No works in this medium are in the AP 250'),name+' truthful AP-empty result');ck(await p.locator('#medium-ap').isVisible(),name+' Show all visible');ck((await p.locator('#medium-ap').textContent()).includes('Show all (1)'),name+' Show all correct count');ck(await p.locator('#all-media').isVisible(),name+' AP directory exit stays visible');ck((await p.locator('#all-media').getAttribute('href')).includes('ap=1'),name+' directory exit retains AP-only');ck((await p.locator('#medium-artworks a.medium-artwork').count())===0,name+' no supplemental card leaks');ck(!(await p.locator('#date-guide').isVisible()),name+' no irrelevant dates guide for empty list');
  ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' empty medium has no horizontal overflow');await p.locator('#medium-ap').focus();ck(await p.locator('#medium-ap').evaluate(el=>el===document.activeElement),name+' keyboard reaches Show all');await p.keyboard.press('Enter');await p.locator('#work-681').waitFor();ck((await p.locator('#medium-artworks a.medium-artwork').count())===1,name+' deliberate Show all opens correct supplemental artwork');ck(!new URL(p.url()).searchParams.has('ap'),name+' explicit exit changes requested scope');
  await p.goto(root+'media/?type=oil-panel&ap=1',{waitUntil:'domcontentloaded'});await p.locator('#medium-artworks').waitFor();const ids=(await p.locator('#medium-artworks a.medium-artwork').all()).length;ck(ids>0,name+' mixed medium has AP works');ck(await p.locator('#medium-artworks .medium-ap-number').count()===ids,name+' mixed medium AP-only cards all marked');
  ck(errors.length===0,name+' no page errors '+JSON.stringify(errors));await context.close();
 }
 console.log('TOTAL',checks);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
