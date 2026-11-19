(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PolymythcalPolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const CLOSED = new Set(['cancelled', 'paused', 'postponed', 'superseded', 'archived', 'missing-on-source']);
  const ZONE = 'America/Toronto';
  const formatters = new Map();
  function validDay(value) {
    const s = String(value || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    const date = new Date(s + 'T12:00:00Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === s ? s : '';
  }
  function zonedDay(now, zone = ZONE) {
    try {
      if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat('en-CA', {timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit'}));
      const p = Object.fromEntries(formatters.get(zone).formatToParts(new Date(now)).map(p => [p.type, p.value]));
      return `${p.year}-${p.month}-${p.day}`;
    } catch (_) { return zonedDay(now, ZONE); }
  }
  function addDays(day, amount) {
    if (!validDay(day)) return '';
    return new Date(Date.parse(day + 'T12:00:00Z') + amount * 86400000).toISOString().slice(0, 10);
  }
  function exactInstant(value, precision) {
    if (precision !== 'exact' || !/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(String(value || ''))) return null;
    const n = Date.parse(value);
    return Number.isFinite(n) ? n : null;
  }
  function isOpportunity(e) { return e.record_kind === 'opportunity' || e.facets?.kind?.includes('apply'); }
  function availability(e, now = Date.now()) {
    const temporal = e.temporal || {};
    const zone = temporal.timezone || e.timezone || ZONE;
    const start = temporal.start || e.date || '';
    const end = temporal.end || e.end_date || start;
    const startDay = validDay(start), endDay = validDay(end);
    const opportunity = isOpportunity(e);
    const closed = CLOSED.has(e.lifecycle_status) || (opportunity && ['registration-closed', 'sold-out'].includes(e.lifecycle_status));
    if (closed) return {available:false, reason:e.lifecycle_status, zone};
    if (temporal.availability === 'rolling' || e.availability_model === 'rolling') return {available:true, reason:'rolling', zone};
    if (temporal.type === 'undated' || !startDay) return {available:false, reason:'date-pending', zone};
    if (temporal.type === 'estimated' || ['estimated','approximate','month','unknown'].includes(e.date_precision)) return {available:false, reason:'date-unconfirmed', zone};
    const clock = exactInstant(end, e.time_precision || temporal.time_precision);
    if (clock !== null && clock <= Number(now)) return {available:false, reason:'ended', zone};
    // A date without a published clock remains date-precision information.
    // This comparison never fabricates an organizer closing instant.
    if (endDay < zonedDay(now, zone)) return {available:false, reason:'ended', zone};
    return {available:true, reason:temporal.availability === 'rolling' ? 'rolling' : 'available', zone,
      closing_time_known:clock !== null, start_day:startDay, end_day:endDay};
  }
  function nextRefreshDelay(records, now = Date.now()) {
    let next = Number(now) + 36 * 3600000;
    const zones = new Set([ZONE]);
    for (const e of records || []) {
      const zone = e.temporal?.timezone || e.timezone;
      if (zone) zones.add(zone);
      if (e.temporal?.availability === 'rolling' || e.availability_model === 'rolling') continue;
      const instant = exactInstant(e.temporal?.end || e.end_date || e.temporal?.start || e.date, e.time_precision);
      if (instant !== null && instant > now) next = Math.min(next, instant);
    }
    // Find each organizer's next day boundary without guessing its UTC offset.
    for (const zone of zones) {
      const today = zonedDay(now, zone);
      let low = Number(now), high = Number(now) + 36 * 3600000;
      while (high - low > 250) {
        const middle = Math.floor((low + high) / 2);
        if (zonedDay(middle, zone) === today) low = middle; else high = middle;
      }
      next = Math.min(next, high);
    }
    return Math.max(50, next - Number(now));
  }
  function nextOccurrences(records, now = Date.now()) {
    const next = new Map();
    for (const e of records || []) {
      const relation = e.series || {};
      if (!relation.id || relation.role === 'parent' || !availability(e, now).available) continue;
      const previous = next.get(relation.id);
      const date = e.temporal?.start || e.date || '';
      if (!previous || date < (previous.temporal?.start || previous.date || '')) next.set(relation.id, e);
    }
    return next;
  }
  function review(e) {
    const day = validDay(e.checked_on || e.last_checked_at);
    const cadence = e.review?.cadence_days || (e.temporal?.type === 'undated' ? 14 : isOpportunity(e) ? 7 : 30);
    return {checked_on:day, cadence_days:cadence, due_on:day ? addDays(day,cadence) : '',
      field_support:Array.isArray(e.field_evidence) && e.field_evidence.some(x => x?.source_url && x?.checked_at && x?.fields?.length) ? 'documented' : (e.review?.field_support || 'legacy')};
  }
  function reviewOverdue(e, now = Date.now()) { const due = review(e).due_on; return !due || due < zonedDay(now); }
  function evidenceLabel(e, locale = 'en') {
    if (e.review?.field_support === 'documented' || review(e).field_support === 'documented') return locale === 'fr' ? 'Champs documentés dans la fiche' : 'Field evidence in details';
    return locale === 'fr' ? 'Preuves par champ à vérifier' : 'Field evidence needs review';
  }
  function researchCompatible(base, extra) {
    return Boolean(base && extra && base.freshness?.content_hash && extra.base_content_hash === base.freshness.content_hash);
  }
  return Object.freeze({ZONE, validDay, zonedDay, addDays, exactInstant, isOpportunity, availability, nextRefreshDelay, nextOccurrences, review, reviewOverdue, evidenceLabel, researchCompatible});
});
