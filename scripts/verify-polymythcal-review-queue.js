'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),policy=require('../js/polymythcal-policy');
const path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const records=[...read('polymythseminars/browse.json').events,...read('polymythseminars/watchlist.json').items];
const byId=new Map(records.map(e=>[e.id,e]));
const queue=read('data/polymythcal-source-review-queue.json');
for(const row of queue.items){
 if(!row.issues)continue;
 const event=byId.get(row.event_id), review=policy.review(event);
 assert.equal(row.due_on,review.due_on,`${row.event_id}: review target drift`);
 assert.equal(row.cadence_days,review.cadence_days,`${row.event_id}: cadence drift`);
 assert.equal(row.issues.includes('review-overdue'),!review.due_on||review.due_on<queue.as_of,`${row.event_id}: false overdue state`);
 if(event.temporal.type==='undated')assert.notEqual(row.priority,0,`${row.event_id}: projected watch treated as imminent fixed deadline`);
}
assert.equal(queue.count,queue.items.length);
console.log(`REVIEW QUEUE PASSED — ${queue.count} observations; source-age targets agree with public policy`);
