const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=fs.readFileSync('scripts/build-polymythcal-discovery-site.js','utf8');
const paths=['index.html','fr/index.html','research/index.html','fr/research/index.html','monitoring/index.html','fr/monitoring/index.html'];
const start=source.indexOf('function calendarDay('), end=source.indexOf('\nfunction results(',start);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const e=(id,date,end_date,lifecycle_status='active',kind='attend')=>({id,title:id,date,end_date,lifecycle_status,facets:{kind:[kind]}});
const fixture={freshness:{built_at:'2026-12-04T02:00:00Z'}, _generated_at:'2026-12-01', events:[
 e('ongoing','2026-11-30','2026-12-03'),e('late','2026-12-10'),e('today','2026-12-03T13:00-05:00'),
 e('closed','2026-12-04',undefined,'cancelled'),e('stale','2026-11-11'),
 e('application','2026-12-04',undefined,'active','apply'),e('invalid','2026-02-31'),
 e('reversed','2026-12-20','2026-12-07'),e('unknown',null)
]};
const context={fs:{readFileSync:()=>JSON.stringify(fixture)},path,ROOT:'.',esc,sourceTitleLanguage:()=>'',process:{env:{}},release:{polymythcal_repair_as_of:'2026-10-28'}};
vm.createContext(context);
vm.runInContext(source.slice(start,end),context);
assert.equal(context.staticSnapshotDay(fixture),'2026-12-03');
let f=context.fallbackListings('main','en');assert.match(f,/Upcoming[\s\S]+today[\s\S]+late[\s\S]+Already underway[\s\S]+ongoing/);
for (const id of ['closed','stale','application','invalid','reversed','unknown']) assert(!f.includes('/events/'+id));
assert(context.fallbackListings('research','fr').includes('/fr/events/application/'));
context.process.env.SITE_BUILD_DATE='2026-12-04';
assert(!context.fallbackListings('main','en').includes('/events/today/'));
context.process.env.SITE_BUILD_DATE='2026-12-99';
assert.throws(()=>context.fallbackListings('main','en'),/SITE_BUILD_DATE/);
delete context.process.env.SITE_BUILD_DATE;
const snapshotDay=(watch)=>context.staticSnapshotDay(JSON.parse(fs.readFileSync('polymythseminars/'+(watch?'watchlist':'browse')+'.json','utf8')));
const section=html=>html.match(/<section id="pmdFallback"[\s\S]*?<\/section>/)?.[0];
for (const [i,rel] of paths.entries()) {
 const html=fs.readFileSync('public/polymythseminars/'+rel,'utf8');const s=section(html);
 const day=snapshotDay(i>=4);assert(s && s.includes(day)); assert(s.match(/<li>/g).length<=24);
 for (const m of s.matchAll(/href="(\/polymythseminars\/[^"]+)"/g)) assert(fs.existsSync('public'+m[1]+'index.html'),m[1]);
 if(i<4){
  const next=s.match(/<h3>(Upcoming|À venir)<\/h3>([\s\S]*?)<\/ul>/)[2];
  const dates=[...next.matchAll(/<li>.*?<time datetime="(\d{4}-\d{2}-\d{2})"/g)].map(m=>m[1]);
  assert(dates.length>0&&dates.every(x=>x>=day));
  assert.deepEqual(dates,[...dates].sort());
  assert(!next.includes('Crawford Lake'));
 }
 console.log(rel,'static date scope and local event links passed');
}
