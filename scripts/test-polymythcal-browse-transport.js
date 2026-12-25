'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const core=require('../js/polymythcal-discovery-core');
const clone=x=>JSON.parse(JSON.stringify(x)), bytes=x=>Buffer.from(JSON.stringify(x)+'\n');
const BROWSE=path.join(__dirname,'../polymythseminars/browse.json');
const p=JSON.parse(fs.readFileSync(BROWSE));let tests=0;
function test(x){const old=JSON.stringify(x),q=core.encodeBrowseTransport(x);assert.equal(JSON.stringify(x),old);assert.equal(JSON.stringify(core.decodeBrowseTransport(clone(q))),old);assert.equal(JSON.stringify(core.encodeBrowseTransport(x)),JSON.stringify(q));tests++;return q}
function reject(fn){assert.throws(fn);tests++}
const compact=test(p);const b=bytes(compact);assert(b.length<=3200000);assert(zlib.gzipSync(b,{level:9}).length<=350000);
const legacy={...p,events:p.events.map(e=>({...e,actions:e.actions.slice(1)})),_transport:'polymythcal-listing-action-elision-v1'};assert.equal(JSON.stringify(core.decodeBrowseTransport(legacy)),JSON.stringify(p));tests++;
const sample={...p,events:p.events.slice(0,2).map((e,i)=>({...e,title:'~s'+i,search:{...e.search,aliases:['~s0','~s!hello','重复テスト✓','重复テスト✓']}})),count:2};
test(sample);
for (const mutate of [
 q=>{q._transport='unsupported'},
 q=>{delete q._dictionary},
 q=>{q._dictionary.push(q._dictionary[0])},
 q=>{q._dictionary.push('not-used-long-string')},
 q=>{q._dictionary[0]=2},
 q=>{q.events[0].title='~szzzzzzzzzzzzzzzzzzzzzz'},
 q=>{q.events[0].title='~s00'},
 q=>{q.events[0].title='~s!not-reserved'},
 q=>{q.events[0].route='..'},
 q=>{q.events[0].route='http://example.test/'},
 q=>{q.events[0].actions.push({kind:'details',url:'/other/',scope:'listing'})},
 q=>{q.events[0].actions=null}
]){const q=clone(compact);mutate(q);reject(()=>core.decodeBrowseTransport(q))}
for(const mutate of [
 q=>{q.events[0].actions[0].url='/wrong/'},
 q=>{q.events[0].route='/polymythseminars/events/../'},
 q=>{q.events[0].actions.push(q.events[0].actions[0])},
 q=>{q._transport='another-format'},
 q=>{q._dictionary=[]}
]){const q=clone(p);mutate(q);reject(()=>core.encodeBrowseTransport(q))}
// Ordinary search/route parity is exact via complete equality. Also check literal bilingual queries before and after decode.
const restored=core.decodeBrowseTransport(compact);
for(const term of ['Toronto','Montréal','éclipse','workshop','astronomy','atelier','"public intellectual"','grade 4']){
 const hits=xs=>xs.filter(e=>core.searchMatch(e,term).matched).map(e=>e.id);assert.deepEqual(hits(restored.events),hits(p.events));tests++;
}
console.log(`POLYMYTHCAL BROWSE TRANSPORT — ${tests} exact roundtrip, rejection and bilingual search checks; ${p.events.length} dated records; ${b.length} raw / ${zlib.gzipSync(b,{level:9}).length} gzip bytes.`);
