'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {currentCoreArtifactHash,projectCorePredecessor}=require('./ml-core-reconciliation-release-binding');
const KEY = 'ml_star_article_recovery_2026_10_15';
const BASE_ARCHIVE = 'fd73a8aff9a4c503aa880c9227ab5f4c3ccf15dc7a0c5eebbac9ef6c02116304';
const CONTRACT = 'data/futureproofing/ml-article-recovery-preservation-2026-10-15.json';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

function update(manifest) {
  const item = manifest[KEY];
  if (!item) return null;
  if (item.schema !== 'ml-star-article-recovery-v1' || item.predecessor_archive_sha256 !== BASE_ARCHIVE) {
    throw new Error('Article-recovery predecessor mismatch');
  }
  return item;
}

function articleRecoveryArtifactHash(manifest, relative, expected) {
  const item = update(manifest);
  if (!item || !Object.prototype.hasOwnProperty.call(item.predecessor_artifact_sha256, relative)) return expected;
  if (item.predecessor_artifact_sha256[relative] !== expected) {
    throw new Error('Article-recovery predecessor artifact mismatch: ' + relative);
  }
  const next = item.artifact_sha256[relative];
  if (!/^[0-9a-f]{64}$/.test(next || '')) throw new Error('Missing article-recovery artifact binding: ' + relative);
  return next;
}

function projectArticleRecoveryPredecessor(entries, root) {
  entries=projectCorePredecessor(entries,root);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'RELEASE_MANIFEST.json'), 'utf8'));
  const item = update(manifest);
  if (!item) return entries;
  const raw = fs.readFileSync(path.join(root, CONTRACT));
  if (sha(raw) !== item.artifact_sha256[CONTRACT]) throw new Error('Article-recovery contract mismatch');
  const contract = JSON.parse(raw);
  if (contract.predecessor_archive_sha256 !== BASE_ARCHIVE || entries.length !== contract.after_count) {
    throw new Error('Article-recovery population mismatch');
  }
  const previous = new Map(contract.canonical_records.map(record => [record.section + '\0' + record.title, record]));
  const seen = new Set();
  const result = [];
  let additions = 0;
  let changes = 0;
  for (const entry of entries) {
    const {semantic_sha256, ...record} = entry;
    const key = record.s + '\0' + record.t;
    if (seen.has(key)) throw new Error('Duplicate article-recovery owner');
    seen.add(key);
    const digest = sha(JSON.stringify(record));
    const added = contract.added_records.find(row => row.section === record.s && row.title === record.t);
    if (added) {
      if (record.id !== added.id || digest !== added.after_sha256) throw new Error('Article-recovery note changed');
      additions++;
      continue;
    }
    const change = contract.changed_records.find(row => row.section === record.s && row.title === record.t);
    const priorRecord = change ? change.before : record;
    if (change) {
      if (digest !== change.after_sha256) throw new Error('Article-recovery routing owner changed');
      changes++;
    }
    const expected = previous.get(key);
    if (!expected || (priorRecord.id || null) !== expected.id || sha(JSON.stringify(priorRecord)) !== expected.semantic_sha256) {
      throw new Error('Pre-existing canonical owner changed: ' + record.t);
    }
    result.push(change ? change.before : entry);
  }
  if (additions !== contract.added_records.length || changes !== contract.changed_records.length || result.length !== contract.before_count || result.length !== previous.size) {
    throw new Error('Missing article-recovery or predecessor owner');
  }
  return result;
}

const currentArticleRecoveryArtifactHash=(m,r,e)=>currentCoreArtifactHash(m,r,articleRecoveryArtifactHash(m,r,e));
module.exports = {KEY, BASE_ARCHIVE, CONTRACT, currentArticleRecoveryArtifactHash, projectArticleRecoveryPredecessor};
