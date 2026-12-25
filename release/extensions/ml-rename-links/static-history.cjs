'use strict';
// Derived from exact public Git snapshots, never from private source records.
// Once published, a title's anchor survives source reordering and additions.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const raw=fs.readFileSync(path.join(__dirname,'anchor-history.json'));
assert.equal(sha(raw),'b39bbcb0bc0a6b1b950d6ef500e626573c8782ceb83b0674e93ff376204f37f3');
const data=JSON.parse(raw),titleKey=(s,t)=>sha(s+'\0'+t);
assert.equal(data.schema,'methodology-static-anchor-history-v1');
const current=data.current,aliases=data.aliases,bySection=new Map(),notices=new Map();
function ensure(sec){assert(/^[\w-]+$/.test(sec));if(!bySection.has(sec))bySection.set(sec,new Map());if(!notices.has(sec))notices.set(sec,[])}
for(const [sec,alias,dest,k,blobs,revs,destSection=sec] of aliases){
 assert.deepEqual(current[k],[destSection,dest]);assert(/^[\w-]+$/.test(alias)&&/^[\w-]+$/.test(dest));
 assert(blobs.length&&blobs.length===revs.length&&[...blobs,...revs].every(x=>/^[a-f0-9]{40}$/.test(x)));
 ensure(sec);
 if(destSection!==sec){
  assert(/^[\w-]+$/.test(destSection));
  notices.get(sec).push('<p id="'+alias+'" class="archive-route-note route-note ml-historical-link">This historical record moved to a different section. <a href="/polymyth/methodologylist/'+destSection+'/#'+dest+'">Open the preserved record</a>.</p>');
  continue;
 }
 const group=bySection.get(sec);if(!group.has(dest))group.set(dest,[]);group.get(dest).push(alias);
}
for(const row of data.archived_only){
 const {section,alias,historical_blob,revision,line}=row;ensure(section);
 assert(/^[\w-]+$/.test(alias)&&/^[a-f0-9]{40}$/.test(historical_blob)&&/^[a-f0-9]{40}$/.test(revision)&&Number.isInteger(line)&&line>0);
 notices.get(section).push('<p id="'+alias+'" class="archive-route-note route-note ml-historical-link">This earlier record is preserved in the historical edition. No current equivalent has been verified. <a href="https://github.com/cyberphunkisms/seminarschools/blob/'+revision+'/polymyth/methodologylist/'+section+'/index.html#L'+line+'">View the archived source</a>.</p>');
}
assert.equal(new Set(aliases.map(([sec,a])=>sec+'\0'+a)).size,aliases.length);
function verifyHistoricalSection(section,html){
 const counts=new Map();
 for(const m of html.matchAll(/\bid="([^"]+)"/g))counts.set(m[1],(counts.get(m[1])||0)+1);
 for(const id of data.historical_ids[section]||[])assert.equal(counts.get(id),1,'Published historical ML address lost or duplicated: '+section+'/#'+id);
}
assert.equal(data.history_sources.length,302);
assert.equal(new Set(data.history_sources.map(([sec,blob])=>sec+'\0'+blob)).size,302);
assert(data.historical_anchor_occurrences>25000);
function knownAnchor(section,title){return current[titleKey(section,title)]?.[1]}
function verifyInventory(entries){
 const keys=new Set(),declaredAliases=new Set();
 for(const e of entries){keys.add(titleKey(e.s,e.t));for(const a of [e.legacy_anchor,...(e.legacy_anchors||[])].filter(Boolean))declaredAliases.add(a)}
 for(const [key,[,anchor]] of Object.entries(current))assert(keys.has(key)||declaredAliases.has(anchor),'Previously published ML record missing without a successor alias: '+anchor);
}
function apply(section,s,reverse=false){
 const group=bySection.get(section);if(!group)return s;
 const before='<div class="resource-list">',messages=notices.get(section).join(''),after=messages+before;
 if(messages){
  if(reverse){assert.equal(s.split(after).length,2,'Historical route notice absent or duplicate');s=s.replace(after,before)}
  else if(!s.includes(after)){assert.equal(s.split(before).length,2,'Historical section layout unknown');s=s.replace(before,after)}
 }
 for(const [dest,list] of group){
  const article='<article class="resource-row" id="'+dest+'">';
  const spans=list.map(a=>'<span id="'+a+'" class="legacy-anchor-alias" aria-hidden="true"></span>').join('');
  const after=article+spans;
  if(reverse){assert.equal(s.split(after).length,2,'Historic alias inverse differs '+dest);s=s.replace(after,article);continue}
  if(s.includes(after)){assert.equal(s.split(after).length,2);continue}
  assert.equal(s.split(article).length,2,'Current ML anchor absent or duplicate '+dest);
  for(const a of list)assert(!s.includes('id="'+a+'"'),'Historic ML link collision '+a);
  s=s.replace(article,after);
 }
 return s;
}
module.exports={knownAnchor,verifyInventory,verifyHistoricalSection,historicalIds:data.historical_ids,occurrences:data.historical_anchor_occurrences,apply,bySection,current,aliases,notices,archivedOnly:data.archived_only};
