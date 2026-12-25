const {chromium}=require('playwright'),assert=require('assert/strict'),path=require('path');
const c=process.env.NATIVE_ORIGIN+'/modules/aparthistory/gallery/';
const data=process.env.DATA_DIR||path.resolve('baseline/modules/aparthistory/gallery');
require(path.join(data,'works.js'));require(path.join(data,'additional-works.js'));
const works=[...AP_ART_HISTORY.works,...AP_ART_HISTORY_EXPANSION.works], byID=new Map(works.map(w=>[w.id,w]));
let n=0;const ck=(x,l)=>{assert.ok(x,l);n++;console.log('PASS',l)};
const params=p=>new URL(p.url()).searchParams;
async function setup(browser,width,height){const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});const errors=[];await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(!['GET','HEAD'].includes(r.request().method())||u.origin!==new URL(process.env.NATIVE_ORIGIN).origin||['image','media','font'].includes(r.request().resourceType())||u.pathname.startsWith('/.netlify/'))return r.abort();return r.continue()});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return {p,ctx,errors};}
async function go(p,url){await p.goto(url,{waitUntil:'domcontentloaded'});await p.locator('#art-title-text').filter({hasNotText:'Loading'}).waitFor();}
async function selected(p,id,view,l){const w=byID.get(id);ck((await p.locator('#art-title-text').textContent())===w.title,l+' correct title');ck((await p.locator('#open-image').getAttribute('href'))===w.views[view-1].url,l+' exact source image');ck(params(p).get('work')===String(id),l+' work URL');ck((params(p).get('view')??'1')===String(view),l+' view URL');if(w.views.length>1)ck(await p.locator('#views button[aria-pressed=true]').getAttribute('aria-label')==='View '+view+' · '+w.views[view-1].label,l+' exact selected control');}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:['--no-sandbox']});try{
  for(const [name,w,h] of [['desktop',1365,900],['mobile',390,844],['narrow',320,640]]){const {p,ctx,errors}=await setup(browser,w,h);
    await go(p,c+'?work=13&order=ap#study-lesson');await selected(p,13,1,name+' legacy default');
    await p.locator('#views button').nth(1).focus();await p.keyboard.press('Enter');await selected(p,13,2,name+' keyboard selects back');ck(params(p).get('order')==='ap'&&new URL(p.url()).hash==='#study-lesson',name+' preserves AP scope and study anchor');
    const link=p.url();await p.reload({waitUntil:'domcontentloaded'});await selected(p,13,2,name+' refresh');const q=await ctx.newPage();await go(q,link);await selected(q,13,2,name+' pasted link in fresh tab');await q.close();
    await p.locator('#next').click();ck(!params(p).has('view')&&params(p).get('work')==='14',name+' next clears old view');await p.locator('#previous').click();await selected(p,13,1,name+' previous new selection defaults');
    await go(p,c+'?work=20&order=ap&view=3');await selected(p,20,3,name+' third view direct');await p.locator('#views button').nth(0).click();await selected(p,20,1,name+' selecting first normalizes URL');
    for(const v of ['0','-1','02','2.5','NaN','9999','9007199254740993','%3Cscript%3E']){await go(p,c+'?work=13&view='+v);ck(!params(p).has('view')&&(await p.locator('#open-image').getAttribute('href'))===byID.get(13).views[0].url,name+' invalid '+v+' normalizes safely');}
    await go(p,c+'?work=99999&view=2');ck(!params(p).has('view'),name+' unknown artwork cannot lend view to another artwork');
    await go(p,c+'?work=1&view=2');ck(!params(p).has('view'),name+' one-view work rejects second view');
    await go(p,c+'?work=13&order=ap&view=2');await p.locator('#reading-order').selectOption('chronology');await selected(p,13,2,name+' order change retains work and view');ck(!params(p).has('order'),name+' whole timeline scope');
    ck(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' no horizontal overflow');ck(errors.length===0,name+' no page exceptions '+JSON.stringify(errors));
    await ctx.close();
  }
  const {p,ctx}=await setup(browser,1280,800);
  const multiple=works.filter(w=>w.views.length>1);ck(multiple.length===84&&works.length===1050,'all existing catalogue records unchanged');
  for(const w of multiple){await go(p,c+'?work='+w.id+'&view='+w.views.length);ck((await p.locator('#open-image').getAttribute('href'))===w.views.at(-1).url && params(p).get('view')===String(w.views.length) && params(p).get('work')===String(w.id),'all multi-view works: '+w.id+' last view');}
  await ctx.close();console.log('TOTAL',n)
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)})
