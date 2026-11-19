'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const products = new Set(['term', 'forest_year_monthly']);
const window={LEIZU_PAYMENT_CONFIG:{getProduct:key=>products.has(key)?{key}:null},location:{origin:'https://example.invalid'},addEventListener(){},setTimeout:callback=>callback()};
const handlers = new Map();
const selected = new Set();
const book = {dataset:{action:'book'}, href:'/leizu/intake/', addEventListener:(name, handler)=>handlers.set(name, handler)};
const notice = {hidden:true};
const document={
  readyState:'loading', documentElement:{getAttribute:()=>null},
  addEventListener:(name, handler)=>handlers.set(name, handler), querySelectorAll:()=>[book],
  querySelector:selector=>selector==='[data-action="book"]'?book:null,
  getElementById:id=>id==='selection-notice'?notice:null,
};
vm.runInNewContext(fs.readFileSync(path.join(root,'leizu/booking-button.js'),'utf8'),{window,document,URLSearchParams,URL,Set,selected});
const build=window.LEIZU_BUILD_INTAKE_URL;
let u=new URL(build({tier:'term',courseIds:['e6','h1'],eslCourseIds:['h1'],inPersonCourseIds:['h1','unknown'],paperCourseIds:['h1','e6'],eslGoals:['ielts','univ','injected'],path:'ib',lang:'fa'}),'https://example.invalid');
assert.equal(u.pathname,'/leizu/fa/intake/');
for(const [key,value] of Object.entries({tier:'term',courses:'e6,h1',esl_courses:'h1',in_person:'h1',paper:'h1',esl_goals:'ielts,univ',path:'ib',lang:'fa'}))assert.equal(u.searchParams.get(key),value,key);
u=new URL(build({courseIds:['e6'],deepMastery:true,eslGoals:['ielts']}),'https://example.invalid');assert.equal(u.searchParams.get('deep_mastery'),'1');assert.equal(u.searchParams.has('esl_goals'),false);
u=new URL(build({courseIds:['h1'],deepMastery:true,eslGoals:['ielts'],inPersonCourseIds:['evil<script>'],paperCourseIds:['h1'],tier:'invalid'}),'https://example.invalid');for(const key of ['tier','esl_goals','deep_mastery','in_person','paper'])assert.equal(u.searchParams.has(key),false,key);
console.log('PASS selection handoff preserves plan, courses, ESL, venue, paper, goals, pathway and language, with invalid combinations excluded.');
handlers.get('DOMContentLoaded')();
assert.equal(book.href, '/leizu/intake/');
let prevented = false;
const click = {preventDefault(){prevented = true;}};
handlers.get('click')(click);
assert.equal(prevented, true);
assert.equal(notice.hidden, false);
selected.add('h1');
window.LEIZU_CURRENT_ROUTE = 'forest';
handlers.get('leizu:pickerchange')();
assert.equal(book.href, '/leizu/intake/?tier=forest_year_monthly&courses=h1&path=forest');
window.LEIZU_CURRENT_ROUTE = 'ib';
handlers.get('leizu:pickerchange')();
assert.equal(book.href, '/leizu/intake/?courses=h1&path=ib');
prevented = false;
handlers.get('click')(click);
assert.equal(prevented, false);
assert.equal(notice.hidden, true);
console.log('PASS intake remains a native link and refreshes its tier and courses without leaving a stale Forest tier.');
