#!/usr/bin/env node
'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),vm=require('vm');
const {parseDeclaredArray,parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const {KEY,CONTRACT,currentGlassesArtifactHash,bridgeHistoricalArtifact,projectGlassesPredecessor}=require('./lib/bb-rainbow-glasses-release-binding');
const {projectContinuingPredecessor,projectScenarioPredecessor}=require('./lib/bb-continuing-story-release-binding');
const {projectCorePredecessor}=require('./lib/ml-core-reconciliation-release-binding');
const {currentCreationArtifactHash,CONTRACT:CREATION_CONTRACT}=require('./lib/bb-character-creation-release-binding');
const {projectCdpNotePredecessor,NOTE_SOURCE}=require('./lib/bb-input-flow-release-binding');
const root=process.cwd(),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function must(value,message){if(!value)throw Error(message);}
const manifest=JSON.parse(read('RELEASE_MANIFEST.json')),u=manifest[KEY],c=JSON.parse(read(CONTRACT));
const bbHtml=read('polymyth/bookwormburrows/index.html');
const bb=parseDeclaredArray(bbHtml,'const SEED'),ml=parseSeedWithAddenda(read('polymyth/methodologylist/index.html'));
must(bb.length===246&&ml.length===1271,'Canonical population changed');
must(c.bb.changed_records.length===2&&c.ml.changed_records.length===0,'Canonical scope changed');
must(c.bb.changed_records.every(r=>['bw-012','mlx-954'].includes(r.id)),'Unexpected BB owner');
for(const r of c.bb.changed_records){
 const current=bb.find(e=>e.id===r.id),plain=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='b'));
 must(current.b.startsWith(r.before.b+'\n\n'),'Prior owner body was lost');
 must(JSON.stringify(plain(current))===JSON.stringify(plain(r.before)),'Prior owner fields changed');
}
const monster=bb.find(e=>e.id==='mlx-954'),continuity=bb.find(e=>e.id==='bw-012');
must(monster.b.includes('clues beforehand and full forms when the masks come off'),'Selected option missing');
must(monster.b.includes("while the concealed monster's full form remains hidden"),'Pre-revelation full form became visible');
must(monster.b.includes('Only wearers of rainbow glasses see those revealed forms'),'Glasses-only rule missing');
must(monster.b.includes('full revealed forms of the creature and the whole party'),'Whole-party form scope changed');
must(monster.b.includes('GORGONIFICATION IN ITS FULL DEFINITION AND ALL ITS DEFINED MODES'),'Full Marshmellowmonster scope lost');
must(continuity.b.includes('everything is matrixy')&&continuity.b.includes('optional line of investigation'),'Background lore or optional investigation lost');
must(monster.b.includes('supported campaign facts rather than newly imposed universal laws'),'Optional mechanics promoted');
must(JSON.stringify(c.prior_optional_counts)===JSON.stringify({powers:9,victories:10,growth:10}),'Prior brainstorm inventory changed');
must(c.accepted_new_encounters===0&&c.unresolved_authorial_questions_for_this_update.length===0,'Update status changed');
const beforeML=projectGlassesPredecessor(ml,root);
must(JSON.stringify(beforeML)===JSON.stringify(projectCdpNotePredecessor(ml,root,manifest)),'Unchanged ML was rewritten');
must(projectScenarioPredecessor(ml,root).length===1271,'Version-19 projection failed');
must(projectContinuingPredecessor(ml,root).length===1271,'Version-18 projection failed');
must(projectCorePredecessor(ml,root).length>0,'Historical authorized-note projection failed');
for(const [rel,old] of Object.entries(u.predecessor_artifact_sha256)){
 must(currentGlassesArtifactHash(manifest,rel,old)===currentCreationArtifactHash(manifest,rel,u.artifact_sha256[rel]),'Artifact hash continuation failed '+rel);
}
function specialBlock(text,id){
 const start=text.indexOf("if(entry.id === '"+id+"') return ["),end=text.indexOf('\n  ];',start);
 must(start>=0&&end>start,'Missing student summary '+id);
 return text.slice(start,end+5);
}
const generator=read('scripts/regen-bookwormburrows-txt.js');
for(const id of ['bw-012','mlx-954']){
 const block=specialBlock(bbHtml,id);
 must(block===specialBlock(generator,id),'Student summary source mismatch '+id);
 must(!/\b(?:matrixy|Gorgonification|Leviathan|Mearsheimer|substrate|CORE\+)\b/.test(block),'Backend lexicon leaked into student summary');
}
must(read('polymyth/bookwormburrows.txt').includes('you need rainbow glasses to see the revealed forms'),'Student TXT is stale');
let inline=0;
for(const match of bbHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(/\bsrc\s*=/.test(match[1]))continue;
 if(/type\s*=\s*["']application\/(?:ld\+)?json/.test(match[1])){JSON.parse(match[2]);continue;}
 new vm.Script(match[2]);inline++;
}
must(inline>0,'No BB script compiled');
for(const [rel] of Object.entries(c.protected_artifact_sha256))must(fs.existsSync(path.join(root,rel)),'Protected source missing '+rel);
const report={schema:'bb-rainbow-glasses-verification-v1',canonical_counts:{bb:bb.length,ml:ml.length},changed_canonical_owners:{bb:['bw-012','mlx-954'],ml:[]},projection_versions:[20,19,18,'pre-CORE-reconciliation'],student_summary_parity:true,inline_scripts_compiled:inline,protected_artifacts:Object.keys(c.protected_artifact_sha256).length,tamper_rejections:[]};
report.anticipatory_scope='Bounded rules-consistency review; no live encounter or Full Polymyth Coherence certification';
report.full_site_certification=false;
report.unresolved_authorial_questions_for_this_update=[];
report.encounter_topics=[
 ['location','establish per encounter'],['boundary','establish per encounter'],['body location','establish per encounter'],['time','establish per encounter'],['mid-fight crossing','establish actual openings'],['split party','preserve accepted locations and any actual transport'],['ordinary NPC identity','source identity and accepted capabilities govern'],['perception','selected glasses rule adopted'],['intervention','actual reach and capabilities govern'],['recognition','record each observer knowledge'],['wrong accusation','full existing evidence conditions preserved'],['report spread','record attributable knowledge and transmission'],['fight ending','establish actual sustaining and ending conditions'],['escape','preserve position and continuing effects'],['injury','appearance alone does not reset accepted injury'],['NPC death','establish bodies and harm without granting player recovery automatically'],['captives and corpses','actual body and disguise conditions govern'],['hosts','full existing scope and viable separation conditions preserved'],['voluntary revelation','requires established capability'],['masked powers','requires established capability'],['rewards','no automatic reward rule installed'],['item appearance and crossing','existing item owners preserved'],['tracking through items','requires established mechanism'],['NPC future travel','source identity, decision and viable crossing govern']
].map(([topic,disposition],index)=>({index:index+1,topic,disposition}));
report.additional_glasses_topics=['access, borrowing, loss and recovery are campaign facts','range, reflections, recordings and shared views need consistent established optics','seeing a form supplies no automatic verdict about motives, hosts or the ultimate mystery'];
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'bb-rainbow-glasses-'));
try{
 const put=(rel,bytes)=>{const target=path.join(fixture,rel);fs.mkdirSync(path.dirname(target),{recursive:true});if(fs.existsSync(target))fs.unlinkSync(target);fs.writeFileSync(target,bytes);};
 for(const rel of Object.keys(c.protected_artifact_sha256)){
  const target=path.join(fixture,rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.symlinkSync(path.join(root,rel),target);
 }
 for(const rel of [CONTRACT,'RELEASE_MANIFEST.json','polymyth/bookwormburrows/index.html'])put(rel,fs.readFileSync(path.join(root,rel)));
 if(manifest.bb_character_creation_2026_10_26){put(CREATION_CONTRACT,read(CREATION_CONTRACT));const cc=JSON.parse(read(CREATION_CONTRACT));put(cc.source,read(cc.source));}
 if(manifest.ml_star_cdp_solidarity_note_2026_10_25)put(NOTE_SOURCE,read(NOTE_SOURCE));
 const reject=(name,fn)=>{let rejected=false;try{fn();}catch(e){rejected=true;}must(rejected,'Tamper accepted: '+name);report.tamper_rejections.push(name);};
 const changed=structuredClone(ml);changed[0].b+='\nUnauthorized change';
 reject('unlisted ML content change',()=>projectGlassesPredecessor(changed,fixture));
 reject('missing ML owner',()=>projectGlassesPredecessor(ml.slice(1),fixture));
 const replacement={...monster,b:monster.b+'\nUnauthorized change'};
 put('polymyth/bookwormburrows/index.html',bbHtml.replace(JSON.stringify(monster),JSON.stringify(replacement)));
 reject('unauthorized append to an authorized BB owner',()=>projectGlassesPredecessor(ml,fixture));
 put('polymyth/bookwormburrows/index.html',bbHtml);
 const cp=structuredClone(c);cp.bb.changed_records[0].before.b+=' changed history';
 put(CONTRACT,JSON.stringify(cp));
 reject('changed preservation contract',()=>projectGlassesPredecessor(ml,fixture));
 put(CONTRACT,read(CONTRACT));
 const source='UPDATE_SOURCES/ML_STAR_OPERATION_FIRST_RETRIEVAL_2026-10-17.json';
 put(source,read(source)+' ');
 reject('changed historical source',()=>projectCorePredecessor(ml,fixture));
 const [relative,bridge]=Object.entries(u.historical_artifact_continuations.before_bloom)[0];
 must(relative&&bridge,'Historical continuation missing');
 const changedHistory=structuredClone(manifest);changedHistory.ml_star_bloom_bb_update_2026_10_23.input_version=15;
 reject('changed inherited release metadata',()=>bridgeHistoricalArtifact(changedHistory,relative,bridge.from,'before_bloom'));
 const changedBridge=structuredClone(manifest);changedBridge[KEY].historical_artifact_continuations.before_bloom[relative].to='0'.repeat(64);
 reject('forged historical artifact continuation',()=>bridgeHistoricalArtifact(changedBridge,relative,bridge.from,'before_bloom'));
}finally{fs.rmSync(fixture,{recursive:true,force:true});}
const out='scripts/reports/bb-rainbow-glasses-2026-10-26.json';
fs.writeFileSync(path.join(root,out),JSON.stringify(report,null,2)+'\n');
console.log('PASS BB rainbow glasses: 2 appended BB owners, 1271 ML owners after inherited-note projection, historical projections, child summaries, and '+report.tamper_rejections.length+' tamper rejections.');

