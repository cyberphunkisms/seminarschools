'use strict';

// Preserve the earlier amendment checks across this additive author note.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {currentArticleRecoveryArtifactHash, projectArticleRecoveryPredecessor} = require('./ml-article-recovery-release-binding');
const KEY = 'ml_star_essay_topic_2026_10_15';
const BASE_ARCHIVE = 'dd042321dfe1d829c6033a4d4cac1410196076b1a36b5e54f1d408c8fabd6bd3';
const CONTRACT = 'data/futureproofing/ml-essay-topic-preservation-2026-10-15.json';
const sha = value => crypto.createHash('sha256').update(value).digest('hex');

function update(manifest) {
  const item = manifest[KEY];
  if (!item) return null;
  if (item.schema !== 'ml-star-essay-topic-v1' || item.predecessor_archive_sha256 !== BASE_ARCHIVE) {
    throw new Error('Essay-topic predecessor mismatch');
  }
  return item;
}

function essayTopicArtifactHash(manifest, relative, expected) {
  const item = update(manifest);
  if (!item || !Object.prototype.hasOwnProperty.call(item.predecessor_artifact_sha256, relative)) return expected;
  if (item.predecessor_artifact_sha256[relative] !== expected) {
    throw new Error('Essay-topic predecessor artifact mismatch: ' + relative);
  }
  const next = item.artifact_sha256[relative];
  if (!/^[0-9a-f]{64}$/.test(next || '')) throw new Error('Missing essay-topic artifact binding: ' + relative);
  return next;
}

function projectEssayTopicPredecessor(entries, root) {
  entries = projectArticleRecoveryPredecessor(entries, root);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'RELEASE_MANIFEST.json'), 'utf8'));
  const item = update(manifest);
  if (!item) return entries;
  const raw = fs.readFileSync(path.join(root, CONTRACT));
  if (sha(raw) !== item.artifact_sha256[CONTRACT]) throw new Error('Essay-topic preservation contract mismatch');
  const contract = JSON.parse(raw);
  if (contract.predecessor_archive_sha256 !== BASE_ARCHIVE || entries.length !== contract.after_count) {
    throw new Error('Essay-topic population mismatch');
  }
  const previous = new Map(contract.canonical_records.map(record => [record.section + '\0' + record.title, record]));
  const seen = new Set();
  const result = [];
  let additions = 0;
  for (const entry of entries) {
    const {semantic_sha256, ...record} = entry;
    const key = record.s + '\0' + record.t;
    if (seen.has(key)) throw new Error('Duplicate essay-topic owner');
    seen.add(key);
    const digest = sha(JSON.stringify(record));
    if (record.id === contract.added_record.id) {
      if (digest !== contract.added_record.semantic_sha256) throw new Error('Essay-topic content or status changed');
      additions++;
    } else {
      const expected = previous.get(key);
      if (!expected || (record.id || null) !== expected.id || digest !== expected.semantic_sha256) {
        throw new Error('Pre-existing canonical owner changed: ' + record.t);
      }
      result.push(entry);
    }
  }
  if (additions !== 1 || result.length !== contract.before_count || result.length !== previous.size) {
    throw new Error('Missing essay-topic or predecessor owner');
  }
  return result;
}

const currentEssayTopicArtifactHash = (m, r, e) => currentArticleRecoveryArtifactHash(m, r, essayTopicArtifactHash(m, r, e));
module.exports = {KEY, BASE_ARCHIVE, CONTRACT, currentEssayTopicArtifactHash, projectEssayTopicPredecessor};
