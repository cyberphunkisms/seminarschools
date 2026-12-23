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

  // A small, reviewed vocabulary translates search concepts, never the listing's
  // text. Exact words, quoted phrases and explicit textual fields retain their
  // original literal semantics. No translation of names, places or prompt text.
  const CONCEPT_FIELDS = new Set(['title', 'description', 'topics', 'format', 'genres', 'themes']);
  const SCOPED_CONCEPT_FIELDS = new Set(['topics', 'format', 'genres', 'themes']);
  const BILINGUAL_WORDS = new Map();
  for (const group of [
    ['poetry', 'poésie'], ['poem', 'poème'], ['poems', 'poèmes'],
    ['photography', 'photographie'], ['astronomy', 'astronomie'],
    ['astrology', 'astrologie'], ['eclipse', 'éclipse'],
    ['philosophy', 'philosophie'], ['literature', 'littérature'],
    ['translation', 'traduction'], ['theatre', 'theater', 'théâtre'],
    ['archaeology', 'archeology', 'archéologie'], ['mythology', 'mythologie'],
    ['music', 'musique']
  ]) {
    const forms = [...new Set(group.map(normalizeText))];
    for (const form of forms) BILINGUAL_WORDS.set(form, forms.filter(other => other !== form));
  }

  function translatedWordMatch(normalized, alternatives, labels) {
    if (!normalized || !alternatives?.length) return null;
    const words = normalized.split(' ');
    const found = alternatives.find(word => words.includes(word) || words.some(candidate => pluralForm(word) === candidate || pluralForm(candidate) === word));
    return found ? { kind: labels?.translated || 'translated term', value: found, score: 2, translated: true } : null;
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
      const alternatives = options.bilingual && !scope && !term.phrase
        && (!term.field || SCOPED_CONCEPT_FIELDS.has(term.field)) ? BILINGUAL_WORDS.get(term.value) : null;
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
          const found = termMatchNormalized(values[index], term, options.matchLabels)
            || (CONCEPT_FIELDS.has(field) ? translatedWordMatch(values[index], alternatives, options.matchLabels) : null);
          if (!found) continue;
          const fieldBoost = field === 'title' ? 4 : field === 'aliases' ? 3 : (field === 'people' || field === 'organizer' ? 2 : 0);
          const displayed = asArray(built.display[field]);
          const indexed = displayed[index];
          // Display text and normalized text can deduplicate differently (for
          // example 'Poetry' and 'poetry'). Attribute only the actual matching
          // source value, not a different string occupying the same index.
          const publicValue = indexed && normalizeText(indexed) === values[index] ? indexed
            : displayed.find(value => normalizeText(value) === values[index]) || values[index];
          const candidate = {
            ...found,
            field,
            source: publicValue.length > 120 ? `${publicValue.slice(0, 117).trim()}…` : publicValue,
            score: found.score + (found.translated ? fieldBoost / 4 : fieldBoost)
          };
          if (!best || (best.translated && !candidate.translated)
              || Boolean(best.translated) === Boolean(candidate.translated) && candidate.score > best.score) best = candidate;
        }
      }
      if (!best) return { matched: false, score: 0, reason: null };
      termMatches.push(best);
    }
    termMatches.sort((left, right) => right.score - left.score);
    // If a translation was necessary for any AND term, expose the actual source
    // containing the translated equivalent rather than imply a literal match.
    const winner = termMatches.find(item => item.translated) || termMatches[0];
    return {
      matched: true,
      score: termMatches.reduce((sum, item) => sum + item.score, 0),
      reason: {
        field: options.fieldLabels?.[winner.field] || winner.field,
        source: winner.source,
        kind: winner.kind,
        ...(winner.translated ? { translated: true } : {})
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

  const TRANSPORT_V1 = 'polymythcal-listing-action-elision-v1';
  const TRANSPORT_V2 = 'polymythcal-browse-dictionary-v2';
  const REF_PREFIX = '~s';
  const FULL_ROUTE = /^\/polymythseminars\/events\/([A-Za-z0-9._~-]+)\/$/;
  const SHORT_ROUTE = /^[A-Za-z0-9._~-]+$/;
  function browseSchema(p) {
    if (p?._schema !== 'polymythcal-discovery-v2' || !Array.isArray(p.events)) throw Error('browse schema');
  }
  function shortenEvent(e) {
    const route = FULL_ROUTE.exec(e?.route);
    if (!route || typeof e.route !== 'string' || ['.','..'].includes(route[1]) || !Array.isArray(e.actions)) throw Error('listing route/actions');
    const action = {kind:'details',url:e.route,scope:'listing'};
    if (JSON.stringify(e.actions[0]) !== JSON.stringify(action) || e.actions.slice(1).some(a=>a?.kind === 'details')) throw Error('cannot elide listing action');
    return {...e,route:route[1],actions:e.actions.slice(1)};
  }
  function restoreEvent(e, legacy = false) {
    if (!(legacy ? FULL_ROUTE : SHORT_ROUTE).test(e?.route) || typeof e.route !== 'string' || !Array.isArray(e.actions) || e.actions.some(a=>a?.kind === 'details')) throw Error('invalid compact listing route/actions');
    const slug=legacy ? FULL_ROUTE.exec(e.route)[1] : e.route;
    if (['.','..'].includes(slug)) throw Error('invalid compact listing slug');
    const route = legacy ? e.route : '/polymythseminars/events/'+slug+'/';
    return {...e,route,actions:[{kind:'details',url:route,scope:'listing'},...e.actions]};
  }
  function mapValues(x, f) {
    if (typeof x === 'string') return f(x);
    if (Array.isArray(x)) return x.map(v=>mapValues(v,f));
    if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,mapValues(v,f)]));
    return x;
  }
  function encodeBrowseTransport(p) {
    browseSchema(p);
    if (Object.hasOwn(p,'_transport') || Object.hasOwn(p,'_dictionary')) throw Error('transport marker');
    const events = p.events.map(shortenEvent);
    const counts = new Map();
    events.forEach(e=>mapValues(e,s=>{counts.set(s,(counts.get(s)||0)+1);return s;}));
    // Stable traversal order, no source mutation. Reserve prefix and escape literal occurrences.
    const dictionary = [...counts].filter(([s,n])=>s.length>=6 && n>=2 && !s.startsWith(REF_PREFIX)).map(([s])=>s);
    const indices = new Map(dictionary.map((s,i)=>[s,i]));
    const encode = s=>indices.has(s) ? REF_PREFIX+indices.get(s).toString(36) : s.startsWith(REF_PREFIX) ? REF_PREFIX+'!'+s : s;
    return {...p,events:events.map(e=>mapValues(e,encode)),_transport:TRANSPORT_V2,_dictionary:dictionary};
  }
  function decodeBrowseTransport(p) {
    browseSchema(p);
    if (p._transport === TRANSPORT_V1 && !Object.hasOwn(p,'_dictionary')) {
      const out = {...p,events:p.events.map(e=>restoreEvent(e,true))};delete out._transport;return out;
    }
    if (p._transport !== TRANSPORT_V2 || !Array.isArray(p._dictionary)) throw Error('transport marker/dictionary');
    const dict=p._dictionary;
    if (dict.some(s=>typeof s!=='string'||s.length<6||s.startsWith(REF_PREFIX)) || new Set(dict).size!==dict.length) throw Error('invalid dictionary');
    const usages = Array(dict.length).fill(0);
    const decode = s=>{
      if (!s.startsWith(REF_PREFIX)) return s;
      const token=s.slice(REF_PREFIX.length);
      if (token.startsWith('!') && token.slice(1).startsWith(REF_PREFIX)) return token.slice(1);
      if (!/^(?:0|[1-9a-z][0-9a-z]*)$/.test(token)) throw Error('invalid dictionary reference');
      const i=parseInt(token,36);
      if (!Number.isSafeInteger(i)||i<0||i>=dict.length||i.toString(36)!==token) throw Error('dictionary reference out of range');
      usages[i]++;return dict[i];
    };
    const events=p.events.map(e=>restoreEvent(mapValues(e,decode)));
    if (usages.some(n=>n<2)) throw Error('unused or singly-used dictionary entry');
    const out={...p,events};delete out._transport;delete out._dictionary;return out;
  }
  const WATCH_TRANSPORT = 'polymythcal-watchlist-key-dictionary-v3';
  const KEY_PREFIX = '~';
  const BLOCKED_KEYS = new Set(['__proto__','prototype','constructor']);
  const WATCH_FIELDS = ['_schema','_generated_at','freshness','_canonical_count','count','taxonomy','items'];
  function ownFields(o, names) {
    return o && typeof o==='object' && !Array.isArray(o) && Object.keys(o).length===names.length && names.every(k=>Object.hasOwn(o,k));
  }
  function keyTree(value, fn, depth=0) {
    if(depth>32)throw Error('monitoring tree depth');
    if(Array.isArray(value))return value.map(x=>keyTree(x,fn,depth+1));
    if(value && typeof value==='object'){
      const out=[];
      const seen=new Set();
      for(const [key,child] of Object.entries(value)){
        if(BLOCKED_KEYS.has(key))throw Error('unsafe monitoring key');
        const result=fn(key);
        if(typeof result!=='string'||BLOCKED_KEYS.has(result)||seen.has(result))throw Error('invalid or colliding monitoring key');
        seen.add(result);out.push([result,keyTree(child,fn,depth+1)]);
      }
      return Object.fromEntries(out);
    }
    return value;
  }
  function watchSchema(p) {
    if(!ownFields(p,WATCH_FIELDS)||p._schema!=='polymythcal-watchlist-v2'||!Array.isArray(p.items)||
       !Number.isSafeInteger(p.count)||p.count!==p.items.length||!Number.isSafeInteger(p._canonical_count)||p._canonical_count<p.count)throw Error('monitoring schema/count');
    const ids=new Set();
    for(const row of p.items){
      if(!row||typeof row.id!=='string'||!row.id.trim()||ids.has(row.id)||Object.hasOwn(row,'date')||Object.hasOwn(row,'end_date')||row.temporal?.type!=='undated'||row.temporal?.start||row.temporal?.end)throw Error('invalid monitoring listing');
      ids.add(row.id);
    }
  }
  function encodeWatchlistTransport(p) {
    watchSchema(p);keyTree(p,k=>k);
    const {_schema,items,...rest}=p;
    const compact=encodeBrowseTransport({_schema:'polymythcal-discovery-v2',...rest,events:items});
    const counts=new Map();
    compact.events.forEach(e=>keyTree(e,k=>{counts.set(k,(counts.get(k)||0)+1);return k;}));
    const keys=[...counts].filter(([k,n])=>k.length>=5&&n>=3&&!k.startsWith(KEY_PREFIX)).map(([k])=>k);
    const indexes=new Map(keys.map((k,i)=>[k,i]));
    const encode=k=>indexes.has(k)?KEY_PREFIX+indexes.get(k).toString(36):k.startsWith(KEY_PREFIX)?KEY_PREFIX+'!'+k:k;
    return {...compact,_schema:'polymythcal-watchlist-v2',_transport:WATCH_TRANSPORT,events:compact.events.map(e=>keyTree(e,encode)),_keys:keys};
  }
  function decodeWatchlistTransport(p) {
    const fields=WATCH_FIELDS.filter(x=>x!=='items').concat(['events','_transport','_dictionary','_keys']);
    if(!ownFields(p,fields)||p._schema!=='polymythcal-watchlist-v2'||p._transport!==WATCH_TRANSPORT||!Array.isArray(p.events)||!Array.isArray(p._keys))throw Error('monitoring transport marker/schema');
    const keys=p._keys;
    if(keys.length>2048||keys.some(k=>typeof k!=='string'||k.length<5||k.startsWith(KEY_PREFIX)||BLOCKED_KEYS.has(k))||new Set(keys).size!==keys.length)throw Error('invalid monitoring key dictionary');
    // Check nonencoded metadata before using it; keys are only packed inside event objects.
    for(const k of WATCH_FIELDS.filter(x=>x!=='items'))keyTree(p[k],x=>x);
    const used=Array(keys.length).fill(0);
    const decode=k=>{
      if(!k.startsWith(KEY_PREFIX))return k;
      const token=k.slice(KEY_PREFIX.length);
      if(token.startsWith('!')&&token.slice(1).startsWith(KEY_PREFIX))return token.slice(1);
      if(!/^(?:0|[1-9a-z][0-9a-z]*)$/.test(token))throw Error('malformed monitoring key reference');
      const i=parseInt(token,36);
      if(!Number.isSafeInteger(i)||i<0||i>=keys.length||i.toString(36)!==token)throw Error('monitoring key reference out of range');
      used[i]++;return keys[i];
    };
    const transformed={...p,_schema:'polymythcal-discovery-v2',_transport:TRANSPORT_V2,events:p.events.map(e=>keyTree(e,decode))};
    delete transformed._keys;
    if(used.some(n=>n<3))throw Error('unused monitoring key');
    const restored=decodeBrowseTransport(transformed);
    const {_schema,events,...rest}=restored;
    const out={_schema:'polymythcal-watchlist-v2',...rest,items:events};
    watchSchema(out);
    return out;
  }
  return Object.freeze({
    encodeWatchlistTransport,
    decodeWatchlistTransport,
    encodeBrowseTransport,
    decodeBrowseTransport,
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
