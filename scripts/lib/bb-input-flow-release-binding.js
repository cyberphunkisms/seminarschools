'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentRevisionArtifactHash}=require('./bb-creation-revision-release-binding');
const KEY='bb_input_flow_2026_10_26';
const BASE='9da04bc1a7b697bab1bdea9884c0a2443af610ec26388e68586e0a7bc6616408';
const NOTE='ml_star_cdp_solidarity_note_2026_10_25';
const NOTE_SOURCE='UPDATE_SOURCES/ML_STAR_CDP_SOLIDARITY_NOTE_2026-10-25.json';
const NOTE_SHA='af119432d5aa461bfa2924af0e3d999fa6e44b8c1d1d7167d62869b62c7bca7c';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function amendment(manifest){const u=manifest[KEY];if(!u)return null;if(u.schema!=='bb-input-flow-update-v1'||u.input_version!==23||u.predecessor_sha256!==BASE)throw Error('Input-flow predecessor mismatch');return u;}
function currentInputArtifactHash(manifest,relative,expected){
 const u=amendment(manifest);if(!u)return expected;
 const note=u.inherited_note_artifact_bridge?.[relative];
 if(note&&note.from===expected){if(manifest[NOTE]?.artifact_sha256?.[relative]!==note.to)throw Error('Inherited note artifact mismatch '+relative);expected=note.to;}
 if(u.predecessor_artifact_sha256?.[relative]!==expected)return expected;
 const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing input-flow artifact '+relative);return next;
}
function projectCdpNotePredecessor(entries,root,manifest){
 const update=manifest[NOTE];if(!update)return entries;
 if(update.input_version!==22||update.source!==NOTE_SOURCE||update.source_sha256!==NOTE_SHA)throw Error('Inherited note identity mismatch');
 const raw=fs.readFileSync(path.join(root,NOTE_SOURCE));if(sha(raw)!==NOTE_SHA)throw Error('Inherited note source changed');
 const source=JSON.parse(raw),beforeHash='c3da860065b29769dff6c7b68170d1827c5a32508d70ae24243b2a46c9cd4b0f',afterHash='2e0b5726357324a760b1629f75743605c8d94affeeb912a847859fe71f66344a';
 if(source.before_owner_sha256!==beforeHash||source.after_owner_sha256!==afterHash||typeof source.appended_note!=='string'||!source.appended_note.startsWith('\n\n'))throw Error('Inherited note declaration changed');
 let found=0;
 const out=entries.map(e=>{if(e.s!=='gorgonification'||e.t!=='Collective Devaluation Paradox')return e;found++;const {semantic_sha256,...record}=e;if(sha(JSON.stringify(record))!==afterHash||!record.b.endsWith(source.appended_note))throw Error('Inherited note owner changed');const prior={...record,b:record.b.slice(0,-source.appended_note.length)};if(sha(JSON.stringify(prior))!==beforeHash)throw Error('Inherited note prior owner changed');return prior;});
 if(found!==1||out.length!==1271)throw Error('Inherited note owner population changed');return out;
}
module.exports={KEY,BASE,NOTE_SOURCE,currentInputArtifactHash:(m,r,e)=>currentRevisionArtifactHash(m,r,currentInputArtifactHash(m,r,e)),projectCdpNotePredecessor};
