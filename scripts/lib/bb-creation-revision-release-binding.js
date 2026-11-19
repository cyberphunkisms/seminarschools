'use strict';
const {currentSessionArtifactHash}=require('./bb-session-release-binding');
const KEY='bb_creation_revision_2026_10_26';
const BASE='05814bf6d8f45ed1ffa5fcd121bdcde833c28bd51406a05465f06ca20701c491';
function currentRevisionArtifactHash(manifest,relative,expected){
 const u=manifest[KEY];if(!u)return expected;
 if(u.schema!=='bb-creation-revision-v1'||u.input_version!==24||u.predecessor_sha256!==BASE)throw Error('BB revision predecessor mismatch');
 if(u.predecessor_artifact_sha256?.[relative]!==expected)return expected;
 const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing BB revision artifact '+relative);
 return next;
}
module.exports={KEY,BASE,currentRevisionArtifactHash:(m,r,e)=>currentSessionArtifactHash(m,r,currentRevisionArtifactHash(m,r,e))};
