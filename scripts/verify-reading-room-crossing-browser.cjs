const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
// Mandatory native browser gate. Public artifact is rendered by the actual host command.
const repo=path.resolve(__dirname,'..'),root=path.resolve(process.argv[2]||path.join(repo,'public'));
const source=fs.readFileSync(path.join(repo,'release/reading-room/student/modules/shared/crossing.js'));
assert.deepEqual(fs.readFileSync(path.join(root,'modules/shared/crossing.js')),source,'Native output must contain the exact reading-room source runtime');
const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)});
let n=0;const ck=(v,m)=>{assert.ok(v,m);console.log('PASS',m);n++};
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||chromium.executablePath(),args:['--no-sandbox','--mute-audio']});
try{for(const [route,id] of [['20','ss-020-practice'],['51','ss-051-practice']])for(const width of [1365,390]){
const ctx=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});let posts=0;const errors=[];
await ctx.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async()=>{throw Error('fixture clipboard unavailable')},writeText:async()=>{throw Error('fixture clipboard unavailable')}}})});
await ctx.route('**/*',r=>{let q=r.request(),u=new URL(q.url());if(!['GET','HEAD'].includes(q.method())){posts++;return r.abort()}if(u.origin!==origin||['image','media','font'].includes(q.resourceType())||u.pathname.startsWith('/.netlify/'))return r.abort();return r.continue()});
const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));const tag=route+' '+width;
await p.goto(origin+'/modules/'+route+'/',{waitUntil:'domcontentloaded'});await p.locator('#more-practice > summary').click();const f=p.locator('main textarea[data-note]').first(), exportBox=p.locator('#copy-text');const sample='Fixture note for '+route+'. No student work.';
await f.fill(sample);await p.locator('[data-export=copy]').click();await exportBox.waitFor({state:'visible'});await p.waitForTimeout(500);
ck(await exportBox.evaluate(x=>x.readOnly)&&((await exportBox.inputValue()).includes(sample)),tag+' actual clipboard-denial fallback retains notes');
const label=p.getByRole('button',{name:'Related questions for Copy your notes',exact:true});

ck(await label.count()===0&&!await exportBox.evaluate(x=>x.dataset.ssMargin),tag+' no companion control on copy export');
ck(await f.evaluate(x=>x.dataset.ssMargin==='1'),tag+' actual answer retains companion control');
await f.locator('xpath=following-sibling::button[contains(@class,"ss-margin-link")][1]').click();
const comp=p.locator('ss-crossing');await comp.locator('section textarea').first().waitFor();
ck((await comp.locator('section textarea').first().inputValue())===sample,tag+' companion opens for actual answer');
await f.evaluate(x=>x.readOnly=true);await p.waitForFunction(()=>!document.querySelector('main textarea[data-note]').dataset.ssMargin);
ck(await f.inputValue()===sample,tag+' readonly change preserves original answer');
await p.goto(origin+'/modules/'+route+'/?cross='+id+'&at=copy-text',{waitUntil:'domcontentloaded'});
await comp.getByText('The selected field is not an editable response here. Choose a question or work with the whole activity.',{exact:true}).waitFor();
ck(await comp.locator('select').first().inputValue()==='',tag+' stale export link selects whole activity');
ck(await comp.locator('section textarea').first().inputValue()==='',tag+' stale export link does not seed another answer');
ck(posts===0&&errors.length===0,tag+' no account requests or page exceptions '+JSON.stringify(errors));
await ctx.close()
}console.log('TOTAL',n)}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
