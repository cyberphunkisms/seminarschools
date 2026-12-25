const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert/strict');
const base=process.env.NATIVE_ORIGIN+'/modules/aparthistory/gallery/';
let n=0;const ck=(b,m)=>{assert.ok(b,m);console.log('PASS',m);n++};
async function ctx(browser,width,javaScriptEnabled=true,block=''){
 const c=await browser.newContext({viewport:{width,height:850},javaScriptEnabled,reducedMotion:'reduce',acceptDownloads:true});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(!['GET','HEAD'].includes(r.request().method())||u.origin!==new URL(process.env.NATIVE_ORIGIN).origin||['image','media','font'].includes(r.request().resourceType())||u.pathname.startsWith('/.netlify/')||(block&&u.pathname.endsWith(block)))return r.abort();return r.continue()});return c;
}
async function visit(p,u){await p.goto(u,{waitUntil:'domcontentloaded'});await p.locator('#inquiry-pair').waitFor({state:'visible',timeout:10000});}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});try{
 for(const w of [1365,390]){
  let c=await ctx(b,w,false),p=await c.newPage();await p.goto(base+'?work=13&view=2',{waitUntil:'domcontentloaded'});
  ck(await p.locator('#gallery-paper-study').isVisible(),w+' scriptless paper study visible');
  ck(await p.locator('#gallery-paper-study a').getAttribute('href')==='https://www.metmuseum.org/art/collection/search/39799',w+' exact source for paper study');
  ck((await p.locator('#gallery-paper-study').innerText()).includes('notebook'),w+' physical notebook prompt');
  ck(!await p.locator('main.gallery').isVisible()&&!await p.locator('#browse-button').isVisible()&&!await p.locator('#memorize').isVisible(),w+' no inert viewer controls');
  ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),w+' paper study no overflow');await c.close();
  for(const miss of ['gallery.js','works.js','additional-works.js']){
   c=await ctx(b,w,true,'/'+miss);p=await c.newPage();await p.goto(base+'?work=314&view=2',{waitUntil:'domcontentloaded'});
   ck(await p.locator('#gallery-paper-study').isVisible()&&!await p.locator('main.gallery').isVisible(),w+' missing '+miss+' shows useful fallback');
   ck(new URL(p.url()).searchParams.get('work')==='314'&&new URL(p.url()).searchParams.get('view')==='2',w+' missing '+miss+' preserves original link');
   await c.close();
  }
  c=await ctx(b,w);p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await visit(p,base+'?work=13&order=ap&view=2#study-lesson');
  ck(!await p.locator('#gallery-paper-study').isVisible()&&await p.locator('main.gallery').isVisible(),w+' working catalogue reveals viewer');
  const pair=p.locator('#inquiry-pair'),a=pair.locator('.inquiry-work').first(),select=a.locator('select');
  ck(await select.count()===1,w+' selected comparison work has choices');
  await p.locator('#inquiry-answer').fill('Fixture observation, no real student record.');await p.getByText('View or copy this study as text',{exact:true}).click();const text=p.getByLabel('Text of this study');
  const t0=await text.inputValue();await select.selectOption('1');
  const t1=await text.inputValue();const img=await a.getByText('Full image',{exact:true}).getAttribute('href');
  ck(t1!==t0&&t1.includes(img)&&t1.includes('Selected view at export:')&&t1.includes('Fixture observation'),w+' live copy updates to actual chosen image and note');
  ck(new URL(p.url()).searchParams.get('view')==='2',w+' comparison choices do not rewrite main share state');
  const download=p.waitForEvent('download');await p.getByRole('button',{name:'Download this study'}).click();const dl=await download;ck(fs.readFileSync(await dl.path(),'utf8')===t1,w+' download exact copy text');
  await p.locator('#next').click();await p.waitForFunction(()=>document.querySelector('#inquiry-pair')?.dataset.work==='14');ck((await p.locator('#inquiry-answer').inputValue())==='',w+' unrelated comparison starts blank');
  await p.locator('#previous').click();await p.waitForFunction(()=>document.querySelector('#inquiry-pair')?.dataset.work==='13');ck((await p.locator('#inquiry-answer').inputValue()).includes('Fixture observation')&&await pair.locator('.inquiry-work').first().locator('select').inputValue()==='1',w+' returning restores answer and chosen comparison view');
  await p.evaluate(()=>document.getElementById('study-lesson').hidden=true);await pair.waitFor({state:'hidden'});
  await p.evaluate(()=>document.getElementById('study-lesson').hidden=false);await pair.waitFor({state:'visible'});ck(await p.locator('#inquiry-answer').inputValue()==='Fixture observation, no real student record.',w+' hide/reveal without work change retains comparison');
  await p.evaluate(()=>URL.createObjectURL=()=>{throw new Error('fixture download failure')});await p.getByRole('button',{name:'Download this study'}).click();ck(await p.getByLabel('Text of this study').evaluate(e=>document.activeElement===e&&e.selectionEnd===e.value.length),w+' failed download focuses exact copy');
  ck(errors.length===0,w+' no page errors '+JSON.stringify(errors));await c.close();
 }
 console.log('TOTAL',n)
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)})
