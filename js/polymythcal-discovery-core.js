(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PolymythcalDiscoveryCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SEARCH_FIELDS = Object.freeze([
    'title', 'aliases', 'description', 'people', 'organizer', 'place', 'topics', 'format',
    'prompt', 'eligibility', 'fee', 'limits', 'genres', 'themes'
  ]);

  const FIELD_ALIASES = Object.freeze({
    titre: 'title', person: 'people', people: 'people', personne: 'people', personnes: 'people',
    organizer: 'organizer', organisateur: 'organizer', organisme: 'organizer', org: 'organizer',
    lieu: 'place', topic: 'topics', topics: 'topics', sujet: 'topics', sujets: 'topics', forme: 'format',
    brief: 'prompt', consigne: 'prompt', admissibilite: 'eligibility', frais: 'fee',
    limites: 'limits', genre: 'genres', theme: 'themes', themes: 'themes'
  });

  function asArray(value) {
    if (Array.isArray(value)) return value.filter(item => item !== null && item !== undefined && String(item).trim());
    if (value === null || value === undefined || value === '') return [];
    return [value];
  }

  function flattenStrings(value, output = []) {
    if (typeof value === 'string' || typeof value === 'number') {
      const text = String(value).trim();
      if (text) output.push(text);
    } else if (Array.isArray(value)) {
      for (const item of value) flattenStrings(item, output);
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) flattenStrings(item, output);
    }
    return output;
  }

  function normalizeText(value) {
    return String(value ?? '')
      .normalize('NFKD')
      .toLocaleLowerCase('und')
      .replace(/\p{M}+/gu, '')
      .replace(/[’'`]/gu, ' ')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .replace(/\s+/gu, ' ');
  }

  function normalizedArray(value) {
    return [...new Set(flattenStrings(value).map(normalizeText).filter(Boolean))];
  }

  function uniqueStrings(...values) {
    return [...new Set(values.flatMap(value => flattenStrings(value)).filter(Boolean))];
  }

  function submissionPrompt(record) {
    const submission = record?.submission || record?.display?.submission;
    return ['themed', 'open-topic'].includes(submission?.prompt_status) && typeof submission?.prompt === 'string'
      ? submission.prompt.trim()
      : '';
  }

  function expandTaxonomyAliases(record, taxonomy) {
    if (!record?.aliases_from_taxonomy) return record;
    const labels = ['kind', 'places', 'audiences', 'statuses'].flatMap(key =>
      (record.facets?.[key] || []).flatMap(value => {
        const option = taxonomy?.axes?.[key]?.values?.[value];
        return option ? [option.en, option.fr] : [];
      })
    );
    return {...record, search: {...record.search,
      aliases: normalizedArray([...labels, ...(record.search?.aliases || [])]),
    }};
  }

  function buildSearchFields(record) {
    const display = record && record.display && typeof record.display === 'object' ? record.display : (record || {});
    const persisted = record && record.search && typeof record.search === 'object' ? record.search : {};
    const facets = record && record.facets && typeof record.facets === 'object' ? record.facets : {};
    const submission = record?.submission || display.submission || {};
    const source = {
      title: [display.title || record?.title, persisted.title],
      aliases: [persisted.aliases],
      description: [display.description || record?.description, persisted.description],
      people: [display.speaker_or_director || record?.speaker_or_director, persisted.people],
      organizer: [display.organizer || record?.organizer, persisted.organizer],
      place: [display.venue || record?.venue, display.city || record?.city, display.country || record?.country, persisted.place],
      topics: [persisted.topics, facets.topics, facets.what, facets.celestialKinds],
      format: [persisted.format, facets.formats, facets.academicForms, facets.artsFormats, facets.participationFormats, facets.civicFormats, facets.communityFormats, facets.digitalFormats, facets.programFormats],
      // A topic, title, eligibility rule, or excluded genre is not a brief.
      // Rebuild this group from the validated public submission projection.
      prompt: [submissionPrompt(record)],
      eligibility: [submission.eligibility],
      fee: [submission.fee],
      limits: [submission.limits],
      genres: [submission.genres],
      themes: [submission.themes]
    };
    const normalized = {};
    const visible = {};
    for (const field of SEARCH_FIELDS) {
      visible[field] = [...new Set(flattenStrings(source[field]).filter(Boolean))];
      normalized[field] = [...new Set([
        ...normalizedArray(source[field]),
        ...normalizedArray(['prompt', 'eligibility', 'fee', 'limits', 'genres', 'themes'].includes(field) ? [] : persisted[field])
      ])];
    }
    return { search: normalized, display: visible };
  }

  function queryTerms(query) {
    const terms = [];
    const expression = /(?:(title|titre|description|people?|person|personnes?|organizer|organisateur|organisme|org|place|lieu|topics?|sujets?|format|forme|prompt|brief|consigne|eligibility|admissibilit[eé]|fee|frais|limits|limites|genres?|th[eè]mes?):)?(?:"([^"\n]+)"|(\S+))/giu;
    let match;
    while ((match = expression.exec(String(query || '')))) {
      const value = normalizeText(match[2] || match[3]);
      const rawField = normalizeText(match[1]);
      const field = FIELD_ALIASES[rawField] || rawField || '';
      // Normalization turns internal punctuation into word boundaries. Apply
      // the existing unquoted AND semantics to each word, preserving field
      // scope; quoted text remains one adjacent phrase.
      if (value) {
        const phrase = Boolean(match[2]);
        for (const part of phrase ? [value] : value.split(' ')) {
          terms.push({ value: part, phrase, field });
        }
      }
    }
    return terms;
  }

  function queryIsInvalid(query, terms = queryTerms(query)) {
    return Boolean(String(query || '').trim()) && terms.length === 0;
  }

  function pluralForm(word) {
    // Compare ordinary singular/plural forms only. This is deliberately not
    // stemming or fuzzy search: short words and proper-name fragments keep
    // their exact boundary, and quoted phrases never enter this branch.
    if (!/^[a-z]{4,}$/.test(word)) return '';
    if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
    if (/(?:s|x|z|ch|sh)$/.test(word)) return `${word}es`;
    return `${word}s`;
  }

  function termMatchNormalized(normalized, term, labels) {
    if (!normalized || !term?.value) return null;
    if (term.phrase) {
      return ` ${normalized} `.includes(` ${term.value} `)
        ? { kind: labels?.phrase || 'phrase', value: term.value, score: 9 }
        : null;
    }
    const words = normalized.split(' ');
    if (words.includes(term.value)) return { kind: labels?.exact || 'exact wording', value: term.value, score: 8 };
    const plural = pluralForm(term.value);
    if (words.some(word => word === plural || pluralForm(word) === term.value)) {
      return { kind: labels?.form || 'word form', value: term.value, score: 6 };
    }
    // Short forward prefixes were the source of Mars→Marshall collisions.
    // Four characters and fewer therefore require an exact word.
    if ([...term.value].length >= 5 && words.some(word => word.startsWith(term.value))) {
      return { kind: labels?.prefix || 'word prefix', value: term.value, score: 4 };
    }
    return null;
  }

  function termMatch(text, term, labels) {
    return termMatchNormalized(normalizeText(text), term, labels);
  }

  // Whole, unquoted grade queries need a grade label, not a free number
  // fetched from another field (for example, a clock time in a deadline).
  function standaloneGradeNumber(terms) {
    if (terms.length !== 2 || terms.some(term => term.field || term.phrase)) return 0;
    if (/^grades?$/.test(terms[0].value) && /^(?:1[0-2]|[1-9])$/.test(terms[1].value)) return Number(terms[1].value);
    if (!/^annees?$/.test(terms[1].value)) return 0;
    const ordinal = terms[0].value.match(/^(1[0-2]|[1-9])(?:re|ere|e|eme)$/);
    return ordinal ? Number(ordinal[1]) : 0;
  }

  function labelledGradeMatch(record, fields, grade, options) {
    if (asArray(record?.facets?.grades).includes('g' + grade)) {
      return {matched: true, score: 12,
        reason: {field: options.fieldLabels?.eligibility || 'eligibility', source: 'Grade ' + grade,
          kind: options.matchLabels?.exact || 'exact wording'}};
    }
    for (const field of ['title', 'aliases', 'eligibility', 'description', 'place']) {
      for (const source of asArray(fields.display[field])) {
        // Preserve range punctuation and keep each source span independent.
        const normalized = source.normalize('NFKD').toLocaleLowerCase('und').replace(/\p{M}+/gu, '');
        const english = /\bgrades?\s+((?:1[0-2]|[1-9])\b(?:\s*(?:to|through|[-–—])\s*(?:grades?\s+)?(?:1[0-2]|[1-9])\b)?(?:\s*(?:and|or)\s+(?:grades?\s+)?(?:1[0-2]|[1-9])\b(?:\s*(?:to|through|[-–—])\s*(?:grades?\s+)?(?:1[0-2]|[1-9])\b)?)*)/gu;
        const french = /\b(1[0-2]|[1-9])(?:re|ere|e|eme)(?:\s*(?:a|[-–—])\s*(?:la\s+)?(1[0-2]|[1-9])(?:re|ere|e|eme))?\s+annees?\b/gu;
        const gradeIn = (first, last = first) => grade >= first && grade <= last;
        const englishMatch = [...normalized.matchAll(english)].some(match => {
          const parts = match[1].split(/\s+(?:and|or)\s+/gu);
          const plural = /^grades\b/u.test(match[0]);
          const after = normalized.slice(match.index + match[0].length);
          const clock = /^\s*(?:[:.]\d{2}\s*)?(?:[ap]\.?m\.?\b|h\b)/u.test(after);
          return parts.some((part, index) => {
            if (index > 0 && !plural && !/^grades?\b/u.test(part)) return false;
            if (clock && index === parts.length - 1) return false;
            const [first, last] = (part.match(/\d+/g) || []).map(Number);
            return gradeIn(first, last);
          });
        });
        const frenchMatch = [...normalized.matchAll(french)].some(match => gradeIn(Number(match[1]), match[2] ? Number(match[2]) : undefined));
        const kindergartenMatch = [...normalized.matchAll(/\b(?:jk|sk|kindergarten)\s*(?:to|through|[-–—])\s*grades?\s+(1[0-2]|[1-9])\b/gu)].some(match => gradeIn(0, Number(match[1])));
        const found = englishMatch || frenchMatch || kindergartenMatch;
        if (found) {
          return {matched: true, score: field === 'title' ? 13 : field === 'aliases' ? 12 : 9,
            reason: {field: options.fieldLabels?.[field] || field,
              source: source.length > 120 ? source.slice(0, 117).trim() + '…' : source,
              kind: options.matchLabels?.phrase || 'phrase'}};
        }
      }
    }
    return {matched: false, score: 0, reason: null};
  }

  function searchMatch(eventOrSearch, queryOrTerms, options = {}) {
    const terms = Array.isArray(queryOrTerms) ? queryOrTerms : queryTerms(queryOrTerms);
    const scope = ['prompt', 'brief', 'consigne'].includes(options.scope) ? 'prompt' : '';
    if (scope && !submissionPrompt(eventOrSearch)) return { matched: false, score: 0, reason: null };
    if (!terms.length) {
      return String(Array.isArray(queryOrTerms) ? '' : (queryOrTerms || '')).trim()
        ? { matched: false, score: 0, reason: null }
        : { matched: true, score: 0, reason: null };
    }
    const built = eventOrSearch?.search && eventOrSearch?._searchDisplay
      ? { search: eventOrSearch.search, display: eventOrSearch._searchDisplay }
      : buildSearchFields(eventOrSearch);
    const requestedGrade = scope ? 0 : standaloneGradeNumber(terms);
    if (requestedGrade) return labelledGradeMatch(eventOrSearch, built, requestedGrade, options);
    const termMatches = [];
    // Reviewed grade findability aliases are full phrases, not freestanding
    // grade or number tokens. Keep normal eligibility and full-text search.
    const gradeAliasAt = (label) => {
      const parts = label.split(' ');
      return terms.some((term, index) => !term.field && (
        (term.phrase && term.value === label) ||
        (!term.phrase && term.value === parts[0] && terms[index + 1]?.value === parts[1]
          && !terms[index + 1].field && !terms[index + 1].phrase)
      ));
    };
    const grade4English = gradeAliasAt('grade 4');
    const grade4French = gradeAliasAt('4e annee');
    for (const term of terms) {
      let best = null;
      for (const field of SEARCH_FIELDS) {
        if (scope && field !== scope) continue;
        if (term.field && term.field !== field) continue;
        if (field === 'prompt' && !submissionPrompt(eventOrSearch)) continue;
        const values = asArray(built.search[field]);
        for (let index = 0; index < values.length; index += 1) {
          // `buildSearchFields()` guarantees that every value in `search` is
          // normalized. Avoid repeating Unicode normalization for every
          // record, field, and keystroke in the production query loop.
          if (field === 'aliases' && ((values[index] === 'grade 4' && !grade4English)
            || (values[index] === '4e annee' && !grade4French))) continue;
          const found = termMatchNormalized(values[index], term, options.matchLabels);
          if (!found) continue;
          const fieldBoost = field === 'title' ? 4 : field === 'aliases' ? 3 : (field === 'people' || field === 'organizer' ? 2 : 0);
          const publicValue = asArray(built.display[field])[index] || asArray(built.display[field])[0] || values[index];
          const candidate = {
            ...found,
            field,
            source: publicValue.length > 120 ? `${publicValue.slice(0, 117).trim()}…` : publicValue,
            score: found.score + fieldBoost
          };
          if (!best || candidate.score > best.score) best = candidate;
        }
      }
      if (!best) return { matched: false, score: 0, reason: null };
      termMatches.push(best);
    }
    termMatches.sort((left, right) => right.score - left.score);
    const winner = termMatches[0];
    return {
      matched: true,
      score: termMatches.reduce((sum, item) => sum + item.score, 0),
      reason: {
        field: options.fieldLabels?.[winner.field] || winner.field,
        source: winner.source,
        kind: winner.kind
      }
    };
  }

  function editDistance(left, right) {
    const a = normalizeText(left);
    const b = normalizeText(right);
    if (!a || !b) return Math.max(a.length, b.length);
    const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      let diagonal = previous[0];
      previous[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const old = previous[j];
        previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
        diagonal = old;
      }
    }
    return previous[b.length];
  }

  function facetValues(record, axis) {
    const value = record?.facets?.[axis];
    return asArray(value).map(String);
  }

  function selectedValues(value) {
    return value instanceof Set ? [...value] : asArray(value).map(String);
  }

  function matchesFacets(record, selections, omittedAxis = '') {
    for (const [axis, selectedRaw] of Object.entries(selections || {})) {
      if (axis === omittedAxis) continue;
      const selected = selectedValues(selectedRaw);
      if (!selected.length) continue;
      const actual = facetValues(record, axis);
      if (!selected.some(value => actual.includes(value))) return false;
    }
    return true;
  }

  function facetCounts(records, selections, axis) {
    const counts = new Map();
    for (const record of records || []) {
      if (!matchesFacets(record, selections, axis)) continue;
      for (const value of new Set(facetValues(record, axis))) counts.set(value, (counts.get(value) || 0) + 1);
    }
    return counts;
  }

  function dateNumber(record) {
    const raw = record?._start || record?.temporal?.start || record?.date;
    const value = raw instanceof Date ? raw.getTime() : Date.parse(raw || '');
    return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
  }

  function compareRecords(left, right, sort = 'soonest', locale = 'en-CA') {
    if (sort === 'title') return String(left.title || '').localeCompare(String(right.title || ''), locale, { sensitivity: 'base' });
    if (sort === 'relevance') return Number(right._matchScore || 0) - Number(left._matchScore || 0) || dateNumber(left) - dateNumber(right) || String(left.title || '').localeCompare(String(right.title || ''), locale);
    if (sort === 'latest') return dateNumber(right) - dateNumber(left) || String(left.title || '').localeCompare(String(right.title || ''), locale);
    if (sort === 'checked') return String(right.checked_on || right.last_checked_at || right.freshness?.checked_at || '').localeCompare(String(left.checked_on || left.last_checked_at || left.freshness?.checked_at || '')) || String(left.title || '').localeCompare(String(right.title || ''), locale);
    return dateNumber(left) - dateNumber(right) || String(left.title || '').localeCompare(String(right.title || ''), locale);
  }

  function sortRecords(records, sort = 'soonest', locale = 'en-CA') {
    return [...(records || [])].sort((left, right) => compareRecords(left, right, sort, locale));
  }

  function normalizedRelation(record) {
    const relation = record?.relations || record?.series || {};
    const id = relation.series_id || relation.id || record?.series_id || record?.parent_id || '';
    const role = relation.role === 'occurrence' || relation.role === 'parent'
      ? relation.role
      : (record?.parent_id ? 'occurrence' : '');
    return { id: String(id || ''), role, title: String(relation.title || record?.series_title || ''), occurrence_count: Number(relation.occurrence_count || 0) };
  }

  function groupSeries(records, sort = 'soonest', locale = 'en-CA', catalogue = records) {
    const groups = [];
    const bySeries = new Map();
    for (const record of records || []) {
      const relation = normalizedRelation(record);
      if (!relation.id) {
        groups.push({ type: 'event', key: `event:${record.id}`, event: record, events: [record] });
        continue;
      }
      if (!bySeries.has(relation.id)) {
        const group = { type: 'series', key: `series:${relation.id}`, seriesId: relation.id, parent: null, occurrences: [], events: [] };
        bySeries.set(relation.id, group);
        groups.push(group);
      }
      const group = bySeries.get(relation.id);
      const item = record.series ? record : { ...record, series: relation };
      group.events.push(item);
      if (relation.role === 'parent') group.parent = item;
      else group.occurrences.push(item);
    }
    // Parent context is independent of matching occurrences. Never add a
    // filtered-out parent to the result count or the matching event collection.
    for (const record of catalogue || []) {
      const relation = normalizedRelation(record);
      const group = bySeries.get(relation.id);
      if (group && !group.parent && relation.role === 'parent') {
        group.parent = record.series ? record : { ...record, series: relation };
      }
    }
    for (const group of bySeries.values()) group.occurrences = sortRecords(group.occurrences, 'soonest', locale);
    return groups.sort((left, right) => compareRecords(
      left.event || left.occurrences[0] || left.parent,
      right.event || right.occurrences[0] || right.parent,
      sort,
      locale
    ));
  }

  function paginate(records, page = 1, pageSize = 24) {
    const total = (records || []).length;
    const size = Math.max(1, Number(pageSize) || 24);
    const pages = Math.max(1, Math.ceil(total / size));
    const current = Math.min(pages, Math.max(1, Number(page) || 1));
    const start = (current - 1) * size;
    return { items: (records || []).slice(start, start + size), page: current, pages, total, start, end: Math.min(total, start + size) };
  }

  function mergeFieldMaps(primary, supplement) {
    const merged = {};
    for (const key of new Set([
      ...Object.keys(primary && typeof primary === 'object' ? primary : {}),
      ...Object.keys(supplement && typeof supplement === 'object' ? supplement : {})
    ])) {
      merged[key] = uniqueStrings(primary?.[key], supplement?.[key]);
    }
    return merged;
  }

  /**
   * Join the on-demand specialist projection to the chronology projection.
   * Only explicitly public Research fields are merged; title/route copies are
   * identity checks, not an alternate record source.
   */
  function mergeResearchProjection(discovery, research) {
    const additions = new Map((research?.records || []).map(record => [String(record?.id || ''), record]));
    const events = (discovery?.events || []).map(event => {
      const addition = additions.get(String(event?.id || ''));
      if (!addition) return event;
      return {
        ...event,
        facets: mergeFieldMaps(event.facets, addition.facets),
        search: mergeFieldMaps(event.search, addition.search),
        sources: [
          ...(Array.isArray(event.sources) ? event.sources : []),
          ...(Array.isArray(addition.sources) ? addition.sources : [])
        ]
      };
    });
    return {
      ...discovery,
      taxonomy: {
        ...(discovery?.taxonomy || {}),
        axes: {
          ...(discovery?.taxonomy?.axes || {}),
          ...(research?.taxonomy?.axes || {})
        }
      },
      events
    };
  }

  const zoneValidity = new Map();
  const dateFormatters = new Map();
  function dateFormatter(locale, options) {
    const key = locale + JSON.stringify(options);
    if (!dateFormatters.has(key)) {
      if (dateFormatters.size >= 128) dateFormatters.delete(dateFormatters.keys().next().value);
      dateFormatters.set(key, new Intl.DateTimeFormat(locale, options));
    }
    return dateFormatters.get(key);
  }
  function validTimeZone(value) {
    const zone = String(value || '').trim();
    if (!zone) return false;
    if (zoneValidity.has(zone)) return zoneValidity.get(zone);
    if (zoneValidity.size >= 128) zoneValidity.delete(zoneValidity.keys().next().value);
    try {
      dateFormatter('en-CA', { timeZone: zone }).format(new Date(0));
      zoneValidity.set(zone, true);
      return true;
    } catch (_error) {
      zoneValidity.set(zone, false);
      return false;
    }
  }

  function zonedCalendarDay(value, temporal = {}) {
    const raw = String(value || '').trim();
    const rawDay = /^(\d{4})-(\d{2})-(\d{2})(?=$|T)/.exec(raw);
    if (!rawDay) return '';
    const type = String(temporal?.type || '');
    const zone = String(temporal?.timezone || '').trim();
    const zonedType = ['global-instant', 'local-date-time', 'deadline'].includes(type);
    if (!raw.includes('T') || !zonedType || !validTimeZone(zone)) return `${rawDay[1]}-${rawDay[2]}-${rawDay[3]}`;
    const instant = new Date(raw);
    if (Number.isNaN(instant.getTime())) return '';
    const parts = dateFormatter('en-CA', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(instant);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function temporalClock(value, temporal = {}, locale = 'en-CA') {
    const raw = String(value || '').trim();
    if (!raw.includes('T')) return null;
    const instant = new Date(raw);
    if (Number.isNaN(instant.getTime())) return null;
    const zone = String(temporal?.timezone || '').trim();
    const exactSeconds = instant.getUTCSeconds();
    const precision = exactSeconds ? { second: '2-digit' } : {};
    if (validTimeZone(zone)) {
      return {
        text: dateFormatter(locale, {
          hour: 'numeric', minute: '2-digit', ...precision, timeZone: zone, timeZoneName: 'short'
        }).format(instant),
        timeZone: zone
      };
    }
    const match = /T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(raw);
    if (!match) return null;
    const clock = new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2]), exactSeconds));
    const time = dateFormatter(locale, { hour: 'numeric', minute: '2-digit', ...precision, timeZone: 'UTC' }).format(clock);
    const offset = match[3].toUpperCase();
    return {
      text: `${time} ${offset === 'Z' || offset === '+00:00' ? 'UTC' : `UTC${offset.replace('-', '−')}`}`,
      timeZone: offset
    };
  }

  function safeHttpUrl(value, base = 'https://seminarschools.com') {
    if (typeof value !== 'string' || !value.trim()) return '';
    const raw = value.trim();
    // URL() would otherwise turn arbitrary prose into a local page, and
    // silently repair malformed protocols or embedded control characters.
    if (/[\u0000-\u0020\u007f\\]/u.test(raw)) return '';
    if (!/^https?:\/\/[^/?#]/iu.test(raw) && !/^\/(?!\/)/u.test(raw)) return '';
    try {
      const url = new URL(raw, base);
      return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname && !url.username && !url.password ? url.href : '';
    } catch (_error) {
      return '';
    }
  }

function browseTransport(p,encode){
 const k='_transport', t='polymythcal-listing-action-elision-v1';
 if(p?._schema!=='polymythcal-discovery-v2'||!Array.isArray(p.events))throw Error('browse schema');

 if(encode?Object.hasOwn(p,k):p[k]!==t)throw Error('transport marker');
 const out={...p,events:p.events.map(e=>{
 if(!/^\/polymythseminars\/events\/[A-Za-z0-9._~-]+\/$/.test(e.route)||!Array.isArray(e.actions))throw Error('listing route/actions');
 const a={kind:'details',url:e.route,scope:'listing'};
 if(encode){
  if(JSON.stringify(e.actions[0])!==JSON.stringify(a)||e.actions.slice(1).some(a=>a?.kind==='details'))throw Error('cannot elide listing action');
  return {...e,actions:e.actions.slice(1)};
 }
 if(e.actions.some(a=>a?.kind==='details'))throw Error('unexpected listing action');
 return {...e,actions:[a,...e.actions]};
 })};
 if(encode)out[k]=t; else delete out[k]; return out;
}
  return Object.freeze({
    encodeBrowseTransport: v => browseTransport(v, true),
    decodeBrowseTransport: v => browseTransport(v, false),
    SEARCH_FIELDS,
    normalizeText,
    expandTaxonomyAliases,
    buildSearchFields,
    queryTerms,
    queryIsInvalid,
    termMatch,
    searchMatch,
    editDistance,
    facetValues,
    matchesFacets,
    facetCounts,
    compareRecords,
    sortRecords,
    normalizedRelation,
    groupSeries,
    paginate,
    mergeResearchProjection,
    validTimeZone,
    zonedCalendarDay,
    temporalClock,
    safeHttpUrl
  });
});
