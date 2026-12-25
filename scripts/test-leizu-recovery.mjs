import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const diagnostics=[];console.error=(...args)=>diagnostics.push(String(args[0]));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../netlify/functions');
let records=new Map(),serial=0,sessionWrites=0,failSession=false,sendFails=false,sends=0,failDelete=false,failQueue=false,falseCommitKey=null;
const store={
 async get(k){return records.get(k)?.value || null;},
 async getWithMetadata(k,{type='text'}={}){const r=records.get(k);return r?{data:type==='json'?JSON.parse(r.value):r.value,etag:String(r.version)}:null;},
 async set(k,value,opt={}){const prior=records.get(k);if(falseCommitKey&&k.startsWith(falseCommitKey))return {modified:true,etag:''};if(failQueue&&k.startsWith('receipt-pending/')){failQueue=false;throw Error('fixture queue outage');}if(opt.onlyIfNew&&prior)return {modified:false};if(opt.onlyIfMatch&&String(prior?.version)!==opt.onlyIfMatch)return {modified:false};if(failSession&&k.startsWith('session/')){failSession=false;throw Error('fixture outage');}records.set(k,{value,version:++serial});if(k.startsWith('session/'))sessionWrites++;return {modified:true,etag:String(serial)};},
 async delete(k){if(failDelete&&k.startsWith('receipt-pending/')){failDelete=false;throw Error('fixture cleanup outage');}records.delete(k);},
 async *list({prefix}){yield {blobs:[...records.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))};}
};
globalThis.__leizuFixtureStore=store;
globalThis.fetch=async()=>{sends++;if(sendFails)throw Error('fixture provider outage');return new Response('{}',{status:200});};
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const urls=new Map();
function load(name){
 if(urls.has(name))return urls.get(name);
 let code=fs.readFileSync(path.join(root,name),'utf8');
 code=code.replace("import { getStore } from '@netlify/blobs';","const getStore=()=>globalThis.__leizuFixtureStore;");
 code=code.replace(/from '(\.\/[^']+)'/g,(all,p)=>'from '+JSON.stringify(load(path.posix.join(path.posix.dirname(name),p))));
 const u=url(code);urls.set(name,u);return u;
}
const webhook=(await import(load('stripe-payment-webhook.mjs'))).default;
const booking=(await import(load('cal-booking-webhook.mjs'))).default;
const formEvents=(await import(load('leizu-form-events.mjs'))).default;
const {queueReceipt}=await import(load('lib/_leizu-receipts.mjs'));
const retry=(await import(load('leizu-retry-receipts.mjs'))).default;
const {reserveAiRequest}=await import(load('lib/_ai-budget.mjs'));
process.env.STRIPE_WEBHOOK_SECRET='fixture-secret';process.env.STRIPE_PAYMENT_LINK_ID_STARTER_BLOCK='plink_fixture';process.env.CAL_BOOKING_URL_STARTER_BLOCK='https://cal.com/fixture/session';process.env.RESEND_API_KEY='fixture-only';process.env.RESEND_FROM='fixture@example.invalid';
const session={id:'cs_test_fixture',status:'complete',payment_status:'paid',payment_link:'plink_fixture',client_reference_id:'leizu_fixture_123456789',customer_details:{email:'fixture@example.invalid'}};
function req(id,valid=true,object=session){const raw=JSON.stringify({id,type:'checkout.session.completed',data:{object}}),t=Math.floor(Date.now()/1000),sig=createHmac('sha256',process.env.STRIPE_WEBHOOK_SECRET).update(t+'.'+raw).digest('hex');return new Request('https://example.invalid/webhook',{method:'POST',headers:{'stripe-signature':valid?'t='+t+',v1='+sig:'invalid'},body:raw});}
const reset=()=>{records.clear();sessionWrites=0;sends=0;falseCommitKey=null;};let groups=0;
process.env.CAL_WEBHOOK_SECRET='fixture-cal-secret';
function bookingReq(uid='booking_fixture',email=session.customer_details.email,valid=true){const raw=JSON.stringify({triggerEvent:'BOOKING_CREATED',payload:{uid,attendees:[{email}],notes:'Leizu booking reference: '+session.client_reference_id,startTime:'2026-11-10T12:00:00Z'}});return new Request('https://example.invalid/booking',{method:'POST',headers:{'x-cal-signature-256':valid?createHmac('sha256',process.env.CAL_WEBHOOK_SECRET).update(raw).digest('hex'):'invalid'},body:raw});}
reset();assert.equal((await webhook(req('evt_bad',false))).status,401);assert.equal(records.size,0);groups++;
reset();assert.equal((await webhook(req('evt_ok'))).status,200);assert.equal((await webhook(req('evt_ok'))).status,200);assert.equal(sessionWrites,1);groups++;
reset();await store.set('stripe-event/evt_stale',JSON.stringify({state:'processing',createdAt:'2020-01-01T00:00:00Z'}));assert.equal((await webhook(req('evt_stale'))).status,200);assert.equal(sessionWrites,1);groups++;
reset();await store.set('stripe-event/evt_busy',JSON.stringify({state:'processing',createdAt:new Date().toISOString()}));assert.equal((await webhook(req('evt_busy'))).status,503);assert.equal(sessionWrites,0);groups++;
reset();failSession=true;assert.equal((await webhook(req('evt_retry'))).status,500);assert.equal((await webhook(req('evt_retry'))).status,200);assert.equal(sessionWrites,1);groups++;
reset();const concurrent=await Promise.all([webhook(req('evt_race')),webhook(req('evt_race'))]);assert(concurrent.some(r=>r.status===200));assert.equal(sessionWrites,1);groups++;
reset();assert.equal((await webhook(req('evt_unpaid',true,{...session,payment_status:'unpaid'}))).status,200);assert.equal(sessionWrites,0);groups++;
reset();sendFails=true;const payload={to:'fixture@example.invalid',subject:'Receipt fixture',text:'Fictitious test'};await assert.rejects(queueReceipt(payload,'fixture-intake'));assert([...records.keys()].some(k=>k.startsWith('receipt-pending/')));sendFails=false;for(const [key,r] of records)if(key.startsWith('receipt-pending/')){const v=JSON.parse(r.value);v.nextAttemptAt=0;await store.set(key,JSON.stringify(v));}await retry();assert(![...records.keys()].some(k=>k.startsWith('receipt-pending/')));assert.equal(sends,2);await queueReceipt(payload,'fixture-intake');assert.equal(sends,2);groups++;
reset();process.env.AI_DAILY_REQUEST_LIMIT='2';assert(await reserveAiRequest('ip1'));assert(await reserveAiRequest('ip2'));assert.equal(await reserveAiRequest('ip3'),false);groups++;
reset();process.env.AI_DAILY_REQUEST_LIMIT='1000';for(let n=0;n<60;n++)assert(await reserveAiRequest('ip1'));assert.equal(await reserveAiRequest('ip1'),false);assert(await reserveAiRequest('ip1',Date.now()+3600000));groups++;
reset();await formEvents.formSubmitted({id:'fixture-paid-form',data:{'form-name':'leizu-intake',email:'fixture@example.invalid','selected-tier':'term'}});assert.equal(sends,0);await formEvents.formSubmitted({id:'fixture-wrong-form',data:{'form-name':'unrelated',email:'fixture@example.invalid'}});assert.equal(sends,0);groups++;
reset();const form={id:'fixture-inquiry',data:{'form-name':'leizu-intake',email:'fixture@example.invalid','intake-id':'fixture-inquiry'}};await formEvents.formSubmitted(form);await formEvents.formSubmitted(form);assert.equal(sends,1);groups++;
reset();failQueue=true;await assert.rejects(formEvents.formSubmitted(form));assert.equal(sends,0);await formEvents.formSubmitted(form);assert.equal(sends,1);groups++;
assert(diagnostics.some(x=>x.includes('invalid or missing signature')));
reset();failDelete=true;await assert.rejects(queueReceipt(payload,'fixture-cleanup'));assert.equal(sends,1);await queueReceipt(payload,'fixture-cleanup');assert.equal(sends,1);assert(![...records.keys()].some(k=>k.startsWith('receipt-pending/')));groups++;
reset();const oldKey='receipt-pending/fixture-expired';await store.set(oldKey,JSON.stringify({...payload,state:'pending',createdAt:'2020-01-01T00:00:00Z'}));await retry();assert.equal(sends,0);assert([...records.keys()].some(k=>k.startsWith('receipt-review/')));groups++;
reset();assert.equal((await booking(bookingReq('booking_fixture',undefined,false))).status,401);assert.equal((await booking(bookingReq())).status,403);assert.equal(sends,0);groups++;
reset();await webhook(req('evt_booked'));assert.equal((await booking(bookingReq('booking_fixture','other@example.invalid'))).status,403);assert.equal((await booking(bookingReq())).status,200);assert.equal((await booking(bookingReq())).status,200);assert.equal(sends,1);assert.equal((await booking(bookingReq('second_booking'))).status,409);assert.equal(sends,1);groups++;
reset();await webhook(req('evt_booking_retry'));sendFails=true;assert.equal((await booking(bookingReq())).status,500);sendFails=false;assert.equal((await booking(bookingReq())).status,200);assert.equal(JSON.parse(await store.get('reference/'+session.client_reference_id)).state,'booked');assert.equal(sends,2);groups++;
// Persistent false-success fixtures model the exact pinned SDK response to a 503.
reset();falseCommitKey='ip/';await assert.rejects(reserveAiRequest('fixture-ip'));assert.equal(records.size,0);groups++;
reset();falseCommitKey='global/daily';await assert.rejects(reserveAiRequest('fixture-ip'));assert(!records.has('global/daily'));groups++;
reset();falseCommitKey='stripe-event/';await assert.rejects(webhook(req('evt_no_claim')));assert.equal(sessionWrites,0);assert.equal(sends,0);groups++;
reset();falseCommitKey='reference/';assert.equal((await webhook(req('evt_no_reference'))).status,500);assert.equal(sessionWrites,0);assert.equal(sends,0);groups++;
reset();await webhook(req('evt_no_booking_claim'));falseCommitKey='booking-claim/';await assert.rejects(booking(bookingReq()));assert.equal(sends,0);assert(!records.has('booking-claim/'+session.client_reference_id));groups++;
reset();falseCommitKey='receipt-pending/';await assert.rejects(queueReceipt(payload,'fixture-false-queue'));assert.equal(sends,0);assert.equal(records.size,0);groups++;
reset();const {claimWork,finishWork}=await import(load('lib/_leizu-work-claims.mjs'));const claim=await claimWork(store,'fixture/finish');assert.equal(claim.state,'claimed');falseCommitKey='fixture/finish';await assert.rejects(finishWork(store,'fixture/finish',claim.owner,'processed'));assert.equal(JSON.parse(await store.get('fixture/finish')).state,'processing');groups++;
console.log(`PASS ${groups} recovery, race, signature, durable receipt and shared budget groups. No external requests or transactions performed.`);
