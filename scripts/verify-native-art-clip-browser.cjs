'use strict';
// Exact public build only. Existing earlier fixture kits retain their predecessor
// counterexamples. This gate replays on the actual native output, never on HTML
// fulfilled from a replacement fixture. All media/player events are simulated.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..'),PUBLIC=path.resolve(process.argv[2]||path.join(ROOT,'public'));
const ap=require('../release/extensions/ap-gallery-continuity/contract.json'),bb=require('../release/extensions/bb-clip-completion/contract.json');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{if(!['GET','HEAD'].includes(q.method)){r.writeHead(405);return r.end()}let f;try{f=path.resolve(PUBLIC,'.'+decodeURIComponent(new URL(q.url,'http://localhost').pathname))}catch{r.writeHead(400);return r.end()}if(f!==PUBLIC&&!f.startsWith(PUBLIC+path.sep)){r.writeHead(403);return r.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end()}r.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');if(q.method==='HEAD')return r.end();fs.createReadStream(f).pipe(r)});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
async function run(script,env){return new Promise((resolve,reject)=>{const c=spawn(process.execPath,[path.join(__dirname,'native-art-clip',script)],{env,stdio:'inherit'});c.on('error',reject);c.on('exit',(code,signal)=>code===0?resolve():reject(new Error(`${script} failed: ${code??signal}`)))})}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const [name,v] of Object.entries({...ap,...bb})){const route='/'+name.replace(/index\.html$/,'');const r=await fetch(origin+route);assert(r.ok&&sha(Buffer.from(await r.arrayBuffer()))===v.after,'exact native route '+route);console.log('EXACT_HTTP',route)}
 const env={...process.env,NATIVE_ORIGIN:origin,DATA_DIR:path.join(PUBLIC,'modules/aparthistory/gallery')};if(process.env.SS_BROWSER_EXECUTABLE){env.CHROME_BIN=process.env.SS_BROWSER_EXECUTABLE;env.CHROMIUM_EXECUTABLE_PATH=process.env.SS_BROWSER_EXECUTABLE}
 for(const script of ['actual-ap-copy.cjs','actual-bb.cjs','actual-ap-views.cjs','actual-ap-dates.cjs']){console.log('RUN',script);await run(script,env)}console.log('NATIVE_ART_CLIP_GATE_PASS');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
