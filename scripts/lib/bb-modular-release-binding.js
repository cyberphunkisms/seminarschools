'use strict';
const KEY='bb_modular_creation_2026_10_27';
const BASE='10b081522270af362009e12336dd392be1ab2bcf0d11ccb76bee0be741348953';
function legacycurrentModularArtifactHash(manifest,relative,expected){const u=manifest[KEY];if(!u)return expected;if(u.schema!=='bb-modular-creation-v1'||u.input_version!==25||u.predecessor_sha256!==BASE)throw Error('BB modular predecessor mismatch');if(u.predecessor_artifact_sha256?.[relative]!==expected)return expected;const next=u.artifact_sha256?.[relative];if(!/^[0-9a-f]{64}$/.test(next||''))throw Error('Missing BB modular artifact '+relative);return next;}
function currentModularArtifactHash(manifest,relative,expected){return require('./conversation-synthesis-release-binding').currentSynthesisArtifactHash(manifest,relative,legacycurrentModularArtifactHash(manifest,relative,expected));}
module.exports={KEY,BASE,currentModularArtifactHash};
