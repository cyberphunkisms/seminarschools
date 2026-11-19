'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {currentInputArtifactHash}=require('./bb-input-flow-release-binding');
const KEY='bb_character_creation_2026_10_26',CONTRACT='data/futureproofing/bb-character-creation-preservation-2026-10-26.json';
const BASE='a174b915dc017406dfb7978dd0e558cbc696adbd7208707d42fd19e76f6a79a1';
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function amendment(manifest){const u=manifest[KEY];if(!u)return null;if(u.schema!=='bb-character-creation-update-v1'||u.input_version!==21||u.predecessor_sha256!==BASE)throw Error('Character-creation predecessor mismatch');return u;}
function currentCreationArtifactHash(manifest,relative,expected){const u=amendment(manifest);if(!u)return expected;if(u.predecessor_artifact_sha256?.[relative]!==expected)return expected;const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing character-creation artifact binding '+relative);return next;}
function projectCreationBB(bb,root,manifest){
 const u=amendment(manifest);if(!u)return bb;
 const raw=fs.readFileSync(path.join(root,CONTRACT));if(sha(raw)!==u.artifact_sha256?.[CONTRACT])throw Error('Character-creation preservation contract mismatch');const c=JSON.parse(raw);
 if(c.schema!=='bb-character-creation-preservation-v1'||c.input_library_version!==21||c.predecessor_archive_sha256!==BASE)throw Error('Character-creation contract identity mismatch');
 if(sha(fs.readFileSync(path.join(root,c.source)))!==c.source_sha256)throw Error('Character-creation authorization source changed');
 const old=new Map(c.bb.records.map(x=>[x.section+'\0'+x.title,x])),changes=new Map(c.bb.changes.map(x=>[x.id,x]));
 if(bb.length!==246||old.size!==246||changes.size!==7)throw Error('Character-creation inventory changed');const seen=new Set();
 return bb.map(e=>{
  const {semantic_sha256,...entry}=e,key=entry.s+'\0'+entry.t,prior=old.get(key),ch=changes.get(entry.id);if(!prior||seen.has(key)||(entry.id||null)!==(prior.id||null))throw Error('Missing or duplicate character-creation owner');seen.add(key);
  if(sha(JSON.stringify(entry))!==(ch?ch.after_sha256:prior.sha256))throw Error('Unlisted character-creation owner change '+entry.id);
  if(ch){const noBody=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!=='b'));if(sha(JSON.stringify(ch.before))!==ch.before_sha256||ch.before_sha256!==prior.sha256||!entry.b.startsWith(ch.before.b+'\n\n')||JSON.stringify(noBody(entry))!==JSON.stringify(noBody(ch.before)))throw Error('Invalid character-creation append '+entry.id);return ch.before;}
  return e;
 });
}
module.exports={KEY,CONTRACT,BASE,currentCreationArtifactHash:(m,r,e)=>currentInputArtifactHash(m,r,currentCreationArtifactHash(m,r,e)),projectCreationBB};
