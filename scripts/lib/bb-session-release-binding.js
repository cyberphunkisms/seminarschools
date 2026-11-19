'use strict';
const KEY='bb_session_context_2026_10_27';
const BASE='10b081522270af362009e12336dd392be1ab2bcf0d11ccb76bee0be741348953';
function legacycurrentSessionArtifactHash(manifest,relative,expected) {
  const update=manifest[KEY];
  if(!update) return expected;
  if(update.schema!=='bb-session-context-update-v1' || update.input_version!==25 || update.predecessor_sha256!==BASE
      || update.canonical_archive_library_file_id!=='libfile_08b0551ef0b0819190a92a05888c2118') throw Error('BB session-context predecessor mismatch');
  if(update.predecessor_artifact_sha256?.[relative]!==expected) return expected;
  const next=update.artifact_sha256?.[relative];
  if(!/^[0-9a-f]{64}$/.test(next || '')) throw Error('Missing BB session-context artifact binding '+relative);
  return next;
}
function currentSessionArtifactHash(manifest,relative,expected){return require('./conversation-synthesis-release-binding').currentSynthesisArtifactHash(manifest,relative,legacycurrentSessionArtifactHash(manifest,relative,expected));}
module.exports={KEY,BASE,currentSessionArtifactHash};
