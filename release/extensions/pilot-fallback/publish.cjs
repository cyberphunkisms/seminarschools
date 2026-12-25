'use strict';
// Only the static fallback is touched. The interactive application replaces
// #app on mount; scores, profiles, fixtures and creator logic are unchanged.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const ROOT=path.resolve(__dirname,'../../..'),REL='polymythpersonalitytest/pilot/index.html';
const OLD='    <noscript><p>Enable JavaScript to take the interactive pilot.</p></noscript>\n    <div id="app"></div>';
const NEW='    <div id="app"><section class="panel"><h1>Polymyth<wbr>personalitytest</h1><p>Explore personality through choices, preferences and archetypes. <a href="../#trio">Read the original film case</a> while the interactive pilot is unavailable.</p><noscript><p>JavaScript is required to take the interactive pilot.</p></noscript></section></div>';
const pairs=[
 ['66899da11e5a4e9e47b6513f0e339158fadb594660a4ea1f0a195849a1f6df2c','550acbab866d6e2972b1807a99c3521d85186501df2a8b0c5d599db83a5dacbf'],
 ['97c5da53eb5c97b3ef7b44216b6c6f676d7a8435b3ae25d8a4c33675cfe88d05','a6826a9b7b037e63e6ac6558e9b11832b4704b4c9b9cfffcdd9c430c6fc9c115'],
 ['2d175b694fd8fcd80f84e434f0020e62d4b622b4b43a1af6edad22bd5fa4c136','ea40dee4d8894057846a772a399185506324b867c1817f664c71c9a323fa5c32']
];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function safe(root,rel){const f=path.join(root,rel);assert(fs.lstatSync(f).isFile()&&fs.realpathSync(f)===f,'Unsafe fallback path '+rel);return f}
function planFile(root,rel,allowed){
 const f=safe(root,rel),old=fs.readFileSync(f),hash=sha(old);
 const row=allowed.find(([a,b])=>hash===a||hash===b);
 assert(row,'Unknown reviewed pilot predecessor '+rel);
 if(hash===row[1]){assert.equal(old.toString().split(NEW).length,2);return {f,old,next:old,before:row[0],after:row[1]}}
 assert.equal(old.toString().split(OLD).length,2,'Expected exactly one static fallback anchor');
 const next=Buffer.from(old.toString().replace(OLD,NEW));
 assert.equal(sha(next),row[1],'Pilot fallback successor differs');
 assert.equal(next.toString().replace(NEW,OLD),old.toString(),'Fallback inverse is not exact');
 return {f,old,next,before:row[0],after:row[1]}
}
function atomic(f,b){const tmp=f+'.pilot-fallback-'+process.pid;try{fs.writeFileSync(tmp,b,{flag:'wx',mode:fs.statSync(f).mode&0o777});fs.renameSync(tmp,f)}finally{fs.rmSync(tmp,{force:true})}}
function applyPlan(plan,check=false){const changes=plan.filter(r=>!r.old.equals(r.next));if(check){assert.equal(changes.length,0,'Pilot fallback not finalized');return 0}
 const done=[];try{for(const r of changes){assert(fs.readFileSync(r.f).equals(r.old),'Fallback concurrent mutation');atomic(r.f,r.next);done.push(r)}}catch(e){for(const r of done.reverse())atomic(r.f,r.old);throw e}return done.length}
// The editable authoring pipeline adds the already-reviewed keyboard
// enhancement before this source-only fallback. Accept exactly that one
// successor pair, not an arbitrary valid-looking pilot HTML file.
const keyboard='<script defer src="/js/site-keyboard-enhancements.js?v=20260725-audit45"></script>\n';
const authoringPair=['787a748c2baba5e6a2094c2dc1e957e679482a974220b63a860be0d0c74659f7','35cca8f01a5c2e8f23e0da9f8972f5c15e1af61b5cd4e9ca3aa084bd0f8786a2'];
function source(root=ROOT){
 root=fs.realpathSync(root);const f=safe(root,REL),bytes=fs.readFileSync(f),h=sha(bytes);
 const index=authoringPair.indexOf(h);
 if(index!==-1){
  const text=bytes.toString();
  assert.equal(text.split(keyboard).length,2,'Unexpected authoring keyboard owner count');
  assert.equal(sha(text.replace(keyboard,'')),pairs[1][index],'Authoring pilot does not reproduce exact reviewed native basis');
  const plan=planFile(root,REL,[authoringPair]);
  assert.equal(sha(plan.next.toString().replace(keyboard,'')),pairs[1][1],'Authoring fallback changed the reviewed native successor');
  return applyPlan([plan]);
 }
 return applyPlan([planFile(root,REL,pairs.slice(0,2))]);
}
function native(root=ROOT,check=false){
 root=fs.realpathSync(root);const src=planFile(root,REL,[pairs[1]]),pub=planFile(root,'public/'+REL,[pairs[2]]);
 const f=safe(root,'public/site-release.json'),old=fs.readFileSync(f),marker=JSON.parse(old);
 assert(marker.release_id==='seminar-schools-illustrated-notebooks-2026-12-22'&&marker.layout_continuity,'Wrong native fallback scope');
 const record={source_before:src.before,source_after:src.after,public_before:pub.before,public_after:pub.after,scope:'Static accessible fallback only; interactive behavior unchanged'};
 if(marker.pilot_accessible_fallback){
  assert.deepEqual(marker.pilot_accessible_fallback,record);
  assert.equal(marker.asset_digests[REL],pub.after);
  assert.equal(sha(src.old),src.after);assert.equal(sha(pub.old),pub.after);
  return 0;
 }
 assert.equal(sha(src.old),src.before);assert.equal(sha(pub.old),pub.before);
 assert.equal(marker.asset_digests[REL],pub.before,'Pilot marker predecessor differs');
 marker.asset_digests[REL]=pub.after;marker.pilot_accessible_fallback=record;
 return applyPlan([src,pub,{f,old,next:Buffer.from(JSON.stringify(marker,null,2)+'\n')}],check);
}
module.exports={source,native};
if(require.main===module){const count=process.argv.includes('--source')?source():native(ROOT,process.argv.includes('--check'));console.log('Pilot accessible fallback:',count,'exact files changed');}
