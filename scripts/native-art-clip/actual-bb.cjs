'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const names=['/bb/opening/'],results=[];const origin=process.env.NATIVE_ORIGIN;
const check=(c,l,checks)=>{assert(c,l);checks.push(l)};
async function run(browser,name,patched,mobile=false){
 const ctx=await browser.newContext(mobile?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}:{viewport:{width:1100,height:800},reducedMotion:'reduce'});
 await ctx.route('**/*',route=>['GET','HEAD'].includes(route.request().method())&&new URL(route.request().url()).origin===origin?route.continue():route.abort());
 await ctx.addInitScript(()=>{
  const mock={players:[],autoPlay:true};window.__bbFixture=mock;
  class Player{
   constructor(slot,opts){this.opts=opts;this.t=0;this.dead=false;this.throwClock=false;mock.players.push(this);const e=document.createElement('iframe');e.title='Mocked video player (no media)';slot.append(e);setTimeout(()=>opts.events.onReady({target:this}),0)}
   loadVideoById(v){this.start=v.startSeconds;this.end=v.endSeconds;this.t=this.start;if(mock.autoPlay)setTimeout(()=>this.emit(1),0)}
   getCurrentTime(){if(this.throwClock)throw Error('fixture clock unavailable');return this.t}
   seekTo(t){this.t=t}
   destroy(){this.dead=true}
   emit(data){this.opts.events.onStateChange({target:this,data})}
  }
  window.YT={Player};
  mock.latest=()=>mock.players.at(-1);
 });
 const p=await ctx.newPage(),checks=[];
 try{
  await p.clock.install();await p.goto(origin+name+'#gallery',{waitUntil:'domcontentloaded'});await p.clock.runFor(250);
  const b=p.locator('[data-queue]').first();await b.waitFor({state:'visible'});await b.click();await p.clock.runFor(150);
  const now=()=>p.locator('#pos').innerText(), notice=()=>p.locator('#notice').innerText(), title=()=>p.locator('#nowName').innerText();
  const player=()=>p.evaluate(()=>{let q=__bbFixture.latest();return {start:q.start,end:q.end,n:__bbFixture.players.length,live:!q.dead}});
  const emit=async(t,code)=>{await p.evaluate(({t,code})=>{const q=__bbFixture.latest();q.t=t;q.emit(code)},{t,code});await p.clock.runFor(100)};
  const initial=await player(),pos=await now(),name0=await title();
  check(initial.end>initial.start+0.6,'actual selected cut has meaningful duration',checks);
  check(await p.locator('#auto').isChecked(),'actual gallery queue starts with auto enabled',checks);
  await emit(initial.end-0.8,0);
  if(!patched){
   const immediate=(await now())!==pos||(await title())!==name0;
   const msg=await notice();
   await p.clock.runFor(9000);
   const changed=(await now())!==pos||(await title())!==name0;
   check(changed,'predecessor advances despite early ENDED',checks);
   return {name,passed:checks.length,checks,immediate,warning:msg,initial};
  }
  check(await now()===pos&&await title()===name0,'early ENDED keeps actual queue and title',checks);
  check((await notice()).includes('ended before the marked stop'),'clear early-stop warning',checks);
  check(!(await notice()).includes('eight seconds'),'no countdown on a shortened cut',checks);
  await p.clock.runFor(9000);
  check(await now()===pos&&await title()===name0,'auto queue does not advance after nine seconds',checks);
  check(!(await p.locator('#next').isDisabled()),'explicit Next is still available',checks);
  await p.locator('#again').click();await p.clock.runFor(110);let q=await player();
  check(q.n>initial.n&&await now()===pos,'Replay retries same cut',checks);
  await emit(q.end-.35,0);check(await now()===pos&&(await notice()).includes('marked stop'),'0.35 second short cut not treated as completed',checks);
  await p.locator('#again').click();await p.clock.runFor(110);q=await player();
  await p.evaluate(()=>{let x=__bbFixture.latest();x.t=NaN;x.throwClock=true;x.emit(0)});await p.clock.runFor(150);
  check(await now()===pos&&(await notice()).includes('marked stop'),'missing playback clock not treated as completion',checks);
  // A pre-play ENDED event must not advance or fabricate a completed clip.
  await p.evaluate(()=>{__bbFixture.autoPlay=false});await p.locator('#again').click();await p.clock.runFor(110);q=await player();
  await emit(q.end,0);check(await now()===pos&&!(await notice()).includes('marked stop'),'idle ENDED ignored',checks);
  await p.evaluate(()=>{__bbFixture.autoPlay=true});await p.locator('#again').click();await p.clock.runFor(110);q=await player();
  // Current time can reset at ENDED, but a finite prior sample near the actual
  // end counts within the explicitly bounded quarter-second tolerance.
  await p.evaluate(()=>{let x=__bbFixture.latest();x.t=x.end-.1});await p.clock.runFor(100);await emit(0,0);
  check((await now())!==pos||await title()!==name0||await player().then(x=>x.n)>q.n,'normal boundary with reset clock advances',checks);
  // R120 controller regressions: a current in-range short clock beats older
  // near-end evidence, and a stale event from a destroyed player cannot advance.
  const reset=async()=>{await p.locator('#jump').selectOption('0');await p.clock.runFor(150);await p.locator('#again').click();await p.clock.runFor(150);};
  await reset();let oldPos=await now(),oldTitle=await title();
  await p.evaluate(()=>{const x=__bbFixture.latest();x.t=x.end-.1});await p.clock.runFor(90);
  q=await player();await emit(q.start+.5,0);check(await now()===oldPos&&await title()===oldTitle&&(await notice()).includes('marked stop'),'readable early clock supersedes old near-end sample',checks);
  await reset();q=await player();await p.evaluate(()=>{const x=__bbFixture.latest();x.t=x.end-.1});await p.clock.runFor(90);await emit(q.start,0);check(await now()===oldPos&&(await notice()).includes('marked stop'),'early within-range clock at nonzero start does not count as reset',checks);
  // Clock loss during a playing interval must not throw or silently skip.
  await reset();const pageErrors=[];p.on('pageerror',e=>pageErrors.push(e.message));
  await p.evaluate(()=>{const x=__bbFixture.latest();x.throwClock=true});await p.clock.runFor(14500);
  check(await now()===oldPos&&(await notice()).includes('Playback stopped before the marked stop'),'playing clock loss yields explicit hold',checks);
  await p.clock.runFor(9000);check(await now()===oldPos&&pageErrors.length===0,'clock exception does not advance queue or escape monitor',checks);
  // Growing stall after playback starts is different from startup failure.
  await reset();await p.clock.runFor(24000);check(await now()===oldPos&&(await notice()).includes('Playback stopped before the marked stop'),'mid-play stall stays on selected scene',checks);
  await reset();await p.evaluate(()=>__bbFixture.latest().opts.events.onError({data:5,target:__bbFixture.latest()}));await p.clock.runFor(9000);
  check(await now()===oldPos&&(await notice()).includes('Playback stopped before the marked stop'),'player error after start holds the scene',checks);
  await reset();const beforeStale=await player();await p.locator('#again').click();await p.clock.runFor(100);
  await p.evaluate(()=>{const q=__bbFixture.players.at(-2);q.t=q.end;q.emit(0)});await p.clock.runFor(150);
  check(await now()===oldPos&&await player().then(x=>x.n)===beforeStale.n+1,'late completion from destroyed player ignored',checks);
  // Preserve explicit prior startup-error policy (visible countdown, cancel).
  await p.evaluate(()=>__bbFixture.autoPlay=false);await p.locator('#again').click();await p.clock.runFor(150);
  await p.evaluate(()=>__bbFixture.latest().opts.events.onError({data:5,target:__bbFixture.latest()}));await p.clock.runFor(50);
  check((await notice()).includes('eight seconds')&&await p.getByRole('button',{name:'Stay on this scene'}).isVisible(),'startup error retained visible cancellable countdown',checks);
  await p.getByRole('button',{name:'Stay on this scene'}).click();await p.clock.runFor(9000);check(await now()===oldPos&&!await p.locator('#auto').isChecked(),'teacher can cancel startup skip',checks);
  // Restore auto and test pre-play sample poisoning without starting a cut.
  await p.locator('#auto').check();await p.locator('#again').click();await p.clock.runFor(100);
  await p.evaluate(()=>{let q=__bbFixture.latest();q.t=q.end-.1});await p.clock.runFor(100);
  await p.evaluate(()=>{let q=__bbFixture.latest();q.t=q.start;q.emit(1);q.t=0;q.emit(0)});await p.clock.runFor(100);
  check(await now()===oldPos&&(await notice()).includes('marked stop'),'pre-play near-end sample cannot certify actual playback',checks);
  await p.evaluate(()=>{__bbFixture.autoPlay=true});await reset();await p.locator('#auto').check();
  // Choose the multi-segment cut by its visible queue data (not by changing
  // internal variables or actual source timestamps).
  const opts=await p.locator('#jump option').allTextContents();
  const splice=opts.findIndex(x=>x.includes(' + '));
  if(splice>=0){
   await p.locator('#jump').selectOption(String(splice));await p.clock.runFor(110);
   const sp0=await player(),part0=await p.locator('#spliceSelect button[aria-pressed=true]').innerText();
   await emit(sp0.end-.8,0);await p.clock.runFor(9000);
   check(await p.locator('#spliceSelect button[aria-pressed=true]').innerText()===part0,'early first splice does not advance',checks);
   await p.locator('#again').click();await p.clock.runFor(110);
   await p.evaluate(()=>{let x=__bbFixture.latest();x.t=x.end});await p.clock.runFor(110);
   check(await p.locator('#spliceSelect button[aria-pressed=true]').innerText()!==part0,'full first splice advances to its next segment',checks);
  }
  return {name,mobile,passed:checks.length,checks,initial,spliceTested:splice>=0};
 }finally{await ctx.close()}
}
(async()=>{const provider=process.env.BB_CHROMIUM_MODULE;const c=provider?(await import(provider)).default:null;
 const browser=await chromium.launch({...(c?{executablePath:await c.executablePath(),args:[...c.args.filter(x=>x!=='--single-process'),'--mute-audio']}:process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--mute-audio']}:{args:['--mute-audio']}),headless:true});
 try{for(const n of names){const r=await run(browser,n,true);results.push(r);console.log(JSON.stringify(r))}for(const n of names.filter(n=>true)){const r=await run(browser,n,true,true);results.push(r);console.log(JSON.stringify(r))}}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
