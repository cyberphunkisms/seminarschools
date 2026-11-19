'use strict';

const fs = require('node:fs');
const path = require('node:path');
const POLICY = require('../../js/polymythcal-policy');

const EVIDENCE_PATH = path.join(__dirname, '../../data/polymythcal-submission-prompts.json');
const SCHEMA = 'polymythcal-submission-prompts-v1';
const KNOWN_PROMPT_STATUSES = new Set(['themed', 'open-topic']);

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function strings(value) {
  return [...new Set((Array.isArray(value) ? value : [value]).map(text).filter(Boolean))];
}

function sourceUrl(value) {
  const raw = text(value);
  if (!/^https?:\/\/[^/?#]/iu.test(raw) || /[\u0000-\u0020\u007f\\]/u.test(raw)) return '';
  try {
    const url = new URL(raw);
    return url.hostname && !url.username && !url.password ? url.href : '';
  } catch (_error) {
    return '';
  }
}

function isoDay(value) {
  const day = text(value);
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(day)) return '';
  const instant = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(instant.getTime()) || instant.toISOString().slice(0, 10) !== day ? '' : day;
}

function loadEvidence() {
  let document;
  try {
    document = JSON.parse(fs.readFileSync(EVIDENCE_PATH, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
  if (document.schema !== SCHEMA || !document.records || Array.isArray(document.records) || typeof document.records !== 'object') {
    throw new Error(`Invalid submission evidence schema: ${EVIDENCE_PATH}`);
  }
  return document.records;
}

const evidenceRecords = loadEvidence();

function publicEvidence(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const evidence = {};
  for (const key of ['source_title', 'edition_scope', 'source_excerpt', 'applicability', 'notes']) {
    if (text(value[key])) evidence[key] = text(value[key]);
  }
  const source_urls = strings(value.source_urls).map(sourceUrl).filter(Boolean);
  if (source_urls.length) evidence.source_urls = [...new Set(source_urls)];
  if (typeof value.paraphrase === 'boolean') evidence.paraphrase = value.paraphrase;
  return evidence;
}

/**
 * Project verified briefs without guessing a prompt from calendar prose.
 * Missing evidence is deliberately distinct from an explicitly open topic.
 * Genres and practical requirements may fall back to explicit editorial
 * fields; no title, description, or broad topic is used to infer them.
 */
function projectSubmission(event, override) {
  if (!event || !POLICY.isOpportunity(event)) return undefined;
  const source = override === undefined ? (evidenceRecords[event.id] || event.submission || {}) : (override || {});
  const evidence = publicEvidence(source.evidence);
  const source_url = sourceUrl(source.source_url);
  const checked_on = isoDay(source.checked_on);
  const applicable = !evidence.applicability || [
    'current-edition-verified', 'current-call-verified', 'rolling-call-verified'
  ].includes(evidence.applicability);
  const verified = KNOWN_PROMPT_STATUSES.has(source.prompt_status) && Boolean(
    text(source.prompt) && source_url && checked_on && evidence.edition_scope && applicable
  );
  const prompt_status = verified ? source.prompt_status : 'unknown';
  const genres = strings(source.genres);
  return {
    prompt: verified ? text(source.prompt) : '',
    prompt_status,
    // Themes are editorial positive selections. Neither negated words in a
    // brief nor incidental subject labels become requested themes.
    themes: prompt_status === 'themed' ? strings(source.themes) : [],
    genres: genres.length ? genres : strings(event.genres),
    eligibility: text(source.eligibility) || text(event.decision_fields?.eligibility) || strings([
      event.eligibility_audience, event.eligibility_region
    ]).join(' '),
    fee: text(source.fee) || text(event.decision_fields?.cost) || text(event.cost_details),
    limits: text(source.limits) || text(event.submission_limits),
    exclusions: text(source.exclusions),
    excluded_themes: strings(source.excluded_themes),
    source_url,
    checked_on,
    evidence
  };
}

module.exports = { SCHEMA, projectSubmission, sourceUrl };
