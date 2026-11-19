'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {currentContinuingArtifactHash, projectContinuingPredecessor} = require('./bb-continuing-story-release-binding');
const {bridgeHistoricalArtifact} = require('./bb-rainbow-glasses-release-binding');
const KEY = 'ml_star_bloom_bb_update_2026_10_23';
const BASE_ARCHIVE = '5f9b9e9ee7cfeee6422c904548a046849f4be108837106f23fe4a3bc2b91fe2e';
const CONTRACT = 'data/futureproofing/ml-bloom-bb-preservation-2026-10-23.json';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
function update(manifest) {
  const item = manifest[KEY];
  if (!item) return null;
  if (item.schema !== 'ml-star-bloom-bb-update-v1' || item.predecessor_archive_sha256 !== BASE_ARCHIVE || item.input_version !== 16) {
    throw new Error('Bloom/BB predecessor identity mismatch');
  }
  return item;
}
function currentBloomArtifactHash(manifest, relative, expected) {
  expected = bridgeHistoricalArtifact(manifest, relative, expected, 'before_bloom');
  const item = update(manifest);
  if (!item || !Object.prototype.hasOwnProperty.call(item.predecessor_artifact_sha256, relative)) return currentContinuingArtifactHash(manifest, relative, expected);
  if (item.predecessor_artifact_sha256[relative] !== expected) throw new Error('Bloom/BB predecessor artifact mismatch: ' + relative);
  const next = item.artifact_sha256[relative];
  if (!/^[0-9a-f]{64}$/.test(next || '')) throw new Error('Missing Bloom/BB successor artifact: ' + relative);
  return currentContinuingArtifactHash(manifest, relative, next);
}
function projectBloomPredecessor(entries, root) {
  entries = projectContinuingPredecessor(entries, root);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'RELEASE_MANIFEST.json'), 'utf8'));
  const item = update(manifest);
  if (!item) return entries;
  const raw = fs.readFileSync(path.join(root, CONTRACT));
  if (sha(raw) !== item.artifact_sha256[CONTRACT]) throw new Error('Bloom/BB preservation contract mismatch');
  const contract = JSON.parse(raw);
  if (contract.predecessor_archive_sha256 !== BASE_ARCHIVE || entries.length !== contract.after_count) throw new Error('Bloom/BB inventory mismatch');
  const expected = new Map(contract.canonical_records.map(record => [record.section + '\0' + record.title, record]));
  const changed = new Map(contract.changed_records.map(record => [record.section + '\0' + record.title, record]));
  const seen = new Set();
  const result = [];
  for (const entry of entries) {
    const {semantic_sha256, ...record} = entry;
    const key = record.s + '\0' + record.t;
    if (seen.has(key)) throw new Error('Duplicate Bloom/BB canonical owner');
    seen.add(key);
    const old = expected.get(key), change = changed.get(key);
    if (!old || (record.id || null) !== old.id) throw new Error('Unknown Bloom/BB canonical owner: ' + record.t);
    if (sha(JSON.stringify(record)) !== (change ? change.after_sha256 : old.semantic_sha256)) throw new Error('Bloom/BB canonical owner changed outside its bound amendment: ' + record.t);
    if (change && sha(JSON.stringify(change.before)) !== old.semantic_sha256) throw new Error('Bloom/BB predecessor record mismatch: ' + record.t);
    result.push(change ? change.before : entry);
  }
  if (result.length !== contract.before_count || seen.size !== expected.size || changed.size !== item.changed_canonical_owners) throw new Error('Missing Bloom/BB canonical owner');
  return result;
}
module.exports = {KEY, BASE_ARCHIVE, CONTRACT, currentBloomArtifactHash, projectBloomPredecessor};
