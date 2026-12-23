'use strict';const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const C=path.resolve(__dirname,'..');const CORE=require(C+'/js/polymythcal-discovery-core'),POLICY=require(C+'/js/polymythcal-policy');
const raw=fs.readFileSync(C+'/js/polymythcal-discovery.min.js','utf8'),marker='bindEvents();', i=raw.lastIndexOf(marker);assert(i>0);
const inject=raw.slice(0,i)+`
 renderAll=()=>{};scheduleClockRefresh=()=>{};
 globalThis.__load={run:loadData,state:()=>({dataReady,loadFailed,payload,count:events.length}),renderOption,eventDescription,promptMarkup,displayTime};
})();`;
const root='/polymythseminars/',compact=root+'browse-compact-v2.json',legacy=root+'browse.json',watch=root+'watchlist.json',watchCompact=root+'watchlist-compact-v3.json',research=root+'research.json';const JSONS=Object.fromEntries([compact,legacy,watch,watchCompact,research].map(u=>[u,JSON.parse(fs.readFileSync(C+u))]));
async function runtime(surface,language,useCompact=true,search=''){
 const calls=[],requests=[],errors=[];let responseOverride={};
 const window={__polymythcalDiscoveryMounted:false,PolymythcalDiscoveryCore:CORE,PolymythcalPolicy:POLICY,location:{origin:'https://example.test',pathname:root,search,hash:''},history:{pushState(){},replaceState(){}},setTimeout,clearTimeout,scrollY:0,addEventListener(){}};
 const document={documentElement:{lang:language},body:{dataset:{pmdSurface:surface,pmdSource:surface==='monitoring'?watch:legacy,...(useCompact&&surface!=='monitoring'?{pmdBrowseTransport:compact}:{}),...(useCompact&&surface==='monitoring'?{pmdWatchTransport:watchCompact}:{}),...(surface==='research'?{pmdResearchSource:research}:{})}},activeElement:null,querySelector(){return null},querySelectorAll(){return []},getElementById(){return null},hidden:false};
 const context={window,document,URL,URLSearchParams,Intl,Date,console:{error(...a){errors.push(a)}},HTMLElement:class{},CSS:{escape:String},AbortController,DOMException,fetch:async (u,o)=>{calls.push(u);requests.push([u,o.cache]);const val=responseOverride[u];const obj=typeof val==="function"?val(o):val??JSONS[u];assert(obj,'unexpected URL '+u);return {ok:true,json:async()=>structuredClone(obj)}}};
 vm.runInNewContext(inject,context,{timeout:2000});return {run:async()=>{await context.__load.run();return context.__load.state()},calls,requests,errors,api:context.__load,override:u=>responseOverride=u};
}
(async()=>{
 let n=0;
 for (const lang of ['en-CA','fr-CA']) {
  for(const [surface,useCompact,expect] of [['main',true,[compact]],['main',false,[legacy]],['research',true,[compact,research]],['monitoring',true,[watchCompact]],['monitoring',false,[watch]]]){
   const r=await runtime(surface,lang,useCompact);const state=await r.run();assert(state.dataReady&&!state.loadFailed,JSON.stringify(r.errors));assert.deepEqual(r.calls,expect);assert.equal(state.count,surface==='monitoring'?JSONS[watch].count:JSONS[legacy].count);n++;
  }
  const mon=await runtime('monitoring',lang,true);const broken=structuredClone(JSONS[watchCompact]);broken.events[0]['~zzzzzzzz']='bad';mon.override({[watchCompact]:broken});let m=await mon.run();assert(!m.dataReady&&m.loadFailed&&m.count===0&&m.payload===null);n++;mon.override({});m=await mon.run();assert(m.dataReady&&m.count===JSONS[watch].count);n++;
  const r=await runtime('main',lang,true,'?purpose=sky&sky=moon');let state=await r.run();assert(state.dataReady);assert.deepEqual(r.calls,[compact,research]);n++;
  const bad=structuredClone(JSONS[compact]);bad.events[0].title='~szzzzzzzzzzzzzzzzzz';r.override({[compact]:bad});state=await r.run();assert(!state.dataReady&&state.loadFailed&&state.count===0&&state.payload===null);n++;
  r.override({});state=await r.run();assert(state.dataReady&&state.count===JSONS[legacy].count);n++;
  const stale=structuredClone(JSONS[research]);stale.base_content_hash='0'.repeat(64);
  const auto=await runtime('research',lang,true);
  auto.override({[research]:o=>o.cache==='reload'?JSONS[research]:stale});state=await auto.run();
  assert(state.dataReady&&!state.loadFailed&&state.count===JSONS[legacy].count);
  assert.deepEqual(auto.requests,[[compact,'default'],[research,'default'],[compact,'reload'],[research,'reload']]);n++;
  const persistent=await runtime('research',lang,true);persistent.override({[research]:stale});state=await persistent.run();
  assert(!state.dataReady&&state.loadFailed&&state.count===0&&state.payload===null);
  assert.deepEqual(persistent.requests,[[compact,'default'],[research,'default'],[compact,'reload'],[research,'reload']]);n++;
  const typed={description:'Original description',description_fr:'Description française',description_language:'en'};
  assert.deepEqual(Array.from(auto.api.eventDescription(typed)),lang==='fr-CA'?['Description française','fr-CA']:['Original description','en']);n++;
  const prompt=auto.api.promptMarkup({prompt_language:'en'},'Write an original poem');
  assert(prompt.includes('lang="en"')&&prompt.includes('Write an original poem'));
  assert.equal(prompt.includes('Consigne en anglais; traduction française non validée.'),lang==='fr-CA');n++;
  assert(auto.api.displayTime({time_precision:'exact',date:'2027-01-02T10:11:12-05:00',temporal:{timezone:'America/Toronto'}}).includes('12'));n++;
 }
 console.log('Actual extracted loadData and browser source, simulated DOM:',n,'EN/FR main, legacy, research, monitoring, malformed, stale and retry cases passed');
})().catch(e=>{console.error(e);process.exit(1)})
