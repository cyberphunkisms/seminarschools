(() => {
  'use strict';

  if (window.__polymythcalDiscoveryMounted) return;
  window.__polymythcalDiscoveryMounted = true;
  const CORE = window.PolymythcalDiscoveryCore;
  const POLICY = window.PolymythcalPolicy;
  if (!POLICY) throw new Error('Calendar availability policy did not load');
  if (!CORE) throw new Error('Polymythcal discovery core did not load');

  const PAGE_SIZE = 24;
  const FETCH_TIMEOUT_MS = 12000;
  const FETCH_ATTEMPTS = 2;
  const CALENDAR_TIME_ZONE = 'America/Toronto';
  const locale = document.documentElement.lang.toLocaleLowerCase().startsWith('fr') ? 'fr' : 'en';
  const UI_LOCALE = locale === 'fr' ? 'fr-CA' : 'en-CA';
  const surface = document.body.dataset.pmdSurface || 'main';
  const focusedRoute = document.body.dataset.pmRoute || '';
  const defaultContent = document.body.dataset.pmDefaultContent || '';
  const localAgenda = document.body.dataset.pmdLanding === 'local-agenda';
  const FOCUSED_ROUTES = Object.freeze(['writingclub', 'writingkids', 'writingjuniors', 'writingteens', 'writinggrads', 'university', 'philosophy', 'humanities', 'cfps', 'lectures', 'fellowships']);
  const ROUTE_LABELS = Object.freeze(locale === 'fr' ? {
    writingclub: 'Club d’écriture', writingkids: 'Écriture : enfants', writingjuniors: 'Écriture : juniors', writingteens: 'Écriture : adolescents', writinggrads: 'Écriture : cycles supérieurs', university: 'Université', philosophy: 'Philosophie', humanities: 'Sciences humaines', cfps: 'Appels à contributions', lectures: 'Conférences', fellowships: 'Bourses',
  } : {
    writingclub: 'Writing Club', writingkids: 'Writing Kids', writingjuniors: 'Writing Juniors', writingteens: 'Writing Teens', writinggrads: 'Writing Grads', university: 'University', philosophy: 'Philosophy', humanities: 'Humanities', cfps: 'Calls for papers', lectures: 'Lectures', fellowships: 'Fellowships',
  });
  const CONFIRMATION_LABELS = Object.freeze(locale === 'fr'
    ? { confirmed: 'Confirmé', unconfirmed: 'Non confirmé' }
    : { confirmed: 'Confirmed', unconfirmed: 'Unconfirmed' });
  const LIFECYCLE_LABELS = Object.freeze(locale === 'fr' ? {
    'missing-on-source': 'Absent de la source', postponed: 'Reporté', rescheduled: 'Reprogrammé',
    paused: 'Programme en pause', cancelled: 'Annulé', 'sold-out': 'Complet', 'registration-closed': 'Inscriptions fermées',
    superseded: 'Remplacé', archived: 'Archivé',
  } : {
    'missing-on-source': 'Missing on source', postponed: 'Postponed', rescheduled: 'Rescheduled',
    paused: 'Programme paused', cancelled: 'Cancelled', 'sold-out': 'Sold out', 'registration-closed': 'Registration closed',
    superseded: 'Superseded', archived: 'Archived',
  });
  const DESTINATION_LABELS = Object.freeze(locale === 'fr' ? {
    'official-event-page': 'page officielle de l’événement', 'official-series-page': 'page officielle de la série', 'source-event-page': 'page source de l’événement', 'unavailable-specific-page': 'page précise indisponible',
  } : {
    'official-event-page': 'official event page', 'official-series-page': 'official series page', 'source-event-page': 'source event page', 'unavailable-specific-page': 'specific page unavailable',
  });
  const ACTION_LABELS = Object.freeze(locale === 'fr' ? {
    details: 'Détails', detail: 'Page officielle', event: 'Page officielle de l’événement', registration: 'S’inscrire', application: 'Postuler', apply: 'Postuler', submission: 'Soumettre', rules: 'Règlement', schedule: 'Horaire', review: 'Examiner', results: 'Résultats', source: 'Fiche source', organizer: 'Organisme', series: 'Page officielle de la série', tickets: 'Billets', stream: 'Regarder',
  } : {
    details: 'Details', detail: 'Official page', event: 'Official event page', registration: 'Register', application: 'Apply', apply: 'Apply', submission: 'Submit', rules: 'Rules', schedule: 'Schedule', review: 'Review', results: 'Results', source: 'Source record', organizer: 'Organizer', series: 'Official series page', tickets: 'Tickets', stream: 'Watch',
  });
  let routeScope = focusedRoute;
  const browseTransportUrl = surface === 'monitoring' ? '' : document.body.dataset.pmdBrowseTransport;
  const monitoringTransportUrl = surface === 'monitoring' ? document.body.dataset.pmdWatchTransport : '';
  const dataUrl = monitoringTransportUrl || browseTransportUrl || document.body.dataset.pmdSource || (surface === 'monitoring'
    ? '/polymythseminars/watchlist.json'
    : '/polymythseminars/browse.json');
  const researchDataUrl = document.body.dataset.pmdResearchSource || '/polymythseminars/research.json';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const PATHS = Object.freeze({
    main: { en: '/polymythseminars/', fr: '/polymythseminars/fr/' },
    research: { en: '/polymythseminars/research/', fr: '/polymythseminars/fr/research/' },
    monitoring: { en: '/polymythseminars/monitoring/', fr: '/polymythseminars/fr/monitoring/' },
  });

  const COPY = Object.freeze(locale === 'fr' ? {
    loading: 'Chargement des fiches', unavailable: 'Les fiches sont temporairement indisponibles', unavailableHelp: 'Actualisez la page ou utilisez les fils du calendrier pendant l’indisponibilité des données.', retry: 'Réessayer',
    noResults: 'Aucune fiche ne correspond à cette vue', noResultsHelp: 'Retirez un filtre ou effacez la recherche pour élargir les résultats.', noFilters: 'Aucun filtre sélectionné', filtersSelected: count => `${count} sélectionné${count === 1 ? '' : 's'}`,
    results: count => `${count.toLocaleString(UI_LOCALE)} ${count === 1 ? 'fiche' : 'fiches'}`, groups: (eventCount, groupCount) => `${eventCount.toLocaleString(UI_LOCALE)} fiches dans ${groupCount.toLocaleString(UI_LOCALE)} groupes de résultats`, showing: (first, last, total) => `Affichage de ${first.toLocaleString(UI_LOCALE)} à ${last.toLocaleString(UI_LOCALE)} sur ${total.toLocaleString(UI_LOCALE)}`, calendarShowing: (monthCount, total, month) => `${monthCount.toLocaleString(UI_LOCALE)} datées en ${month} · ${total.toLocaleString(UI_LOCALE)} fiches datées au total`,
    matched: (field, value) => `Correspondance — ${field} : ${value}`, translatedMatched: (field, value) => `Terme traduit — ${field} : ${value}`, remove: label => `Retirer ${label}`, clearAll: 'Tout effacer', reviewMore: count => `Voir ${count} autre${count === 1 ? '' : 's'} dans les filtres de recherche`, scope: label => `Calendrier ciblé : ${label}`, details: 'Détails', source: 'Fiche source', official: 'Page officielle', officialSeries: 'Page officielle de la série', officialEvent: 'Page officielle de l’événement', sourceEvent: 'Page source de l’événement', noVerifiedLink: 'Aucun lien public vérifié n’est disponible.', datePending: 'Date confirmée à venir', timePending: 'Heure non publiée', timeNotApplicable: 'Heure sans objet', allDay: 'Toute la journée', estimatedDate: value => `Date estimée : ${value}`, approximateTime: value => `Environ ${value}`, estimatedTime: value => `Heure estimée : ${value}`, placePending: 'Lieu non publié', checked: 'Dernière vérification', filters: 'Filtres', viewResults: count => `Voir ${count.toLocaleString(UI_LOCALE)} résultats`, compactResults: count => `${count.toLocaleString(UI_LOCALE)} résultat${count === 1 ? '' : 's'}`, page: number => `Page ${number}`, previous: 'Précédent', next: 'Suivant', today: 'Aujourd’hui', previousMonth: 'Mois précédent', nextMonth: 'Mois suivant', showMoreDay: count => `Afficher ${count} de plus`, showFewerDay: 'Afficher moins', seriesOccurrences: count => `${count.toLocaleString(UI_LOCALE)} occurrence${count === 1 ? '' : 's'}`, matchingOccurrences: (matching, total) => `${matching.toLocaleString(UI_LOCALE)} occurrence${matching === 1 ? '' : 's'} correspondante${matching === 1 ? '' : 's'} sur ${total.toLocaleString(UI_LOCALE)}`, openOccurrences: 'Afficher les occurrences', exact: 'mot exact', phrase: 'expression', prefix: 'préfixe de mot', form: 'forme du mot',
  } : {
    loading: 'Loading listings', unavailable: 'Listings are temporarily unavailable', unavailableHelp: 'Refresh the page or use the calendar feeds while the data is unavailable.', retry: 'Try again', noResults: 'No listings match this view', noResultsHelp: 'Remove one filter or clear the search to widen the results.', noFilters: 'No filters selected', filtersSelected: count => `${count} selected`, results: count => `${count.toLocaleString(UI_LOCALE)} ${count === 1 ? 'listing' : 'listings'}`, groups: (eventCount, groupCount) => `${eventCount.toLocaleString(UI_LOCALE)} listings in ${groupCount.toLocaleString(UI_LOCALE)} result groups`, showing: (first, last, total) => `Showing ${first.toLocaleString(UI_LOCALE)}–${last.toLocaleString(UI_LOCALE)} of ${total.toLocaleString(UI_LOCALE)}`, calendarShowing: (monthCount, total, month) => `${monthCount.toLocaleString(UI_LOCALE)} dated in ${month} · ${total.toLocaleString(UI_LOCALE)} dated overall`, matched: (field, value) => `Matched ${field}: ${value}`, translatedMatched: (field, value) => `Translated term — ${field}: ${value}`, remove: label => `Remove ${label}`, clearAll: 'Clear all', reviewMore: count => `Review ${count} more in Research filters`, scope: label => `Focused calendar: ${label}`, details: 'Details', source: 'Source record', official: 'Official page', officialSeries: 'Official series page', officialEvent: 'Official event page', sourceEvent: 'Source event page', noVerifiedLink: 'No verified public link is available.', datePending: 'Awaiting confirmed date', timePending: 'Time unpublished', timeNotApplicable: 'Time not applicable', allDay: 'All day', estimatedDate: value => `Estimated date: ${value}`, approximateTime: value => `Approx. ${value}`, estimatedTime: value => `Estimated time: ${value}`, placePending: 'Location unpublished', checked: 'Last checked', filters: 'Filters', viewResults: count => `View ${count.toLocaleString(UI_LOCALE)} results`, compactResults: count => `${count.toLocaleString(UI_LOCALE)} ${count === 1 ? 'result' : 'results'}`, page: number => `Page ${number}`, previous: 'Previous', next: 'Next', today: 'Today', previousMonth: 'Previous month', nextMonth: 'Next month', showMoreDay: count => `Show ${count} more`, showFewerDay: 'Show fewer', seriesOccurrences: count => `${count.toLocaleString(UI_LOCALE)} ${count === 1 ? 'occurrence' : 'occurrences'}`, matchingOccurrences: (matching, total) => `${matching.toLocaleString(UI_LOCALE)} matching of ${total.toLocaleString(UI_LOCALE)} occurrences`, openOccurrences: 'Show occurrences', exact: 'exact wording', phrase: 'phrase', prefix: 'word prefix', form: 'word form',
  });

  const TEXT = Object.freeze(locale === 'fr' ? {
    allListings: 'Toutes les fiches', chooseOne: 'Choisissez une option', chooseAny: 'Choisissez toutes les options pertinentes', chooseTypes: 'Choisissez des types d’événements ou de possibilités', eventsAttend: 'Événements auxquels assister', opportunitiesApply: 'Possibilités auxquelles postuler', selected: 'Sélection', selectedSuffix: count => `${count} sélectionné${count === 1 ? '' : 's'}`, optionSuffix: count => `${count.toLocaleString(UI_LOCALE)} option${count === 1 ? '' : 's'}`, filterMatches: count => `${count.toLocaleString(UI_LOCALE)} option${count === 1 ? '' : 's'} de filtre correspondante${count === 1 ? '' : 's'}`, genericAxisHelp: label => `Choisissez un nombre quelconque d’options pour ${label.toLocaleLowerCase(UI_LOCALE)}.`,
    celestialTitle: 'Précisez le sens de « céleste »', occurrenceTitle: 'Phénomènes célestes', occurrenceText: 'Éclipses, pluies de météores, phases de la Lune, solstices, équinoxes et phénomènes planétaires.', occurrenceAction: 'Afficher les phénomènes', astronomyTitle: 'Astronomie et astrologie', astronomyText: 'Causeries, ateliers et autres fiches sur l’astronomie ou l’astrologie.', astronomyAction: 'Afficher les résultats du sujet', observanceTitle: 'Observances', observanceText: 'Les observances saisonnières et rituelles restent distinctes afin de ne pas confondre leurs sens.', seasonal: 'Observances saisonnières', ritual: 'Observances rituelles', facetMatch: 'Filtre correspondant', useFacet: (axis, label, count) => `${axis} : ${label} — ${count.toLocaleString(UI_LOCALE)} fiches`, spelling: 'Vérifiez l’orthographe', suggestionHelp: 'Les suggestions ne changent ni n’ajoutent de résultats tant que vous n’en choisissez pas une.', searchFor: label => `Rechercher « ${label} »`, searchStatus: query => `Recherche de « ${query} » par mots exacts, expressions et préfixes d’au moins cinq caractères.`,
    apply: 'Postuler', attend: 'Assister', series: 'Série', dateConfirm: 'Date à confirmer', link: 'lien', forTitle: ' pour ', calendarCaption: title => `Calendrier de ${title}; à fort grossissement ou sur petit écran, utilisez l’ordre du jour ci-dessous.`, emptyMonth: title => `Aucune fiche en ${title}`, changeMonth: 'Utilisez Précédent ou Suivant pour changer de mois.', calendarResults: 'Résultats du calendrier', listings: 'Fiches', monitored: 'Annonces surveillées', shareOpened: 'Feuille de partage ouverte.', copied: 'Lien de la vue copié.', copyFailed: 'Impossible de copier le lien. Copiez-le depuis la barre d’adresse.', onDate: 'le', countLabel: count => `${count} fiches`,
  } : {
    allListings: 'All listings', chooseOne: 'Choose one', chooseAny: 'Choose any that apply', chooseTypes: 'Choose event or opportunity types', eventsAttend: 'Events to attend', opportunitiesApply: 'Opportunities to apply for', selected: 'Selected', selectedSuffix: count => `${count} selected`, optionSuffix: count => `${count.toLocaleString(UI_LOCALE)} ${count === 1 ? 'option' : 'options'}`, filterMatches: count => `${count.toLocaleString(UI_LOCALE)} matching filter ${count === 1 ? 'option' : 'options'}`, genericAxisHelp: label => `Choose any number of ${label.toLocaleLowerCase(UI_LOCALE)} options.`,
    celestialTitle: 'Choose what “celestial” means here', occurrenceTitle: 'Celestial occurrences', occurrenceText: 'Eclipses, meteor showers, moon phases, solstices, equinoxes, and planetary events.', occurrenceAction: 'Show occurrences', astronomyTitle: 'Astronomy and astrology', astronomyText: 'Talks, workshops, and other listings about astronomy or astrology.', astronomyAction: 'Show topic results', observanceTitle: 'Observances', observanceText: 'Seasonal and ritual observances stay distinct so their meanings are not collapsed.', seasonal: 'Seasonal observances', ritual: 'Ritual observances', facetMatch: 'Matching filter', useFacet: (axis, label, count) => `${axis}: ${label} — ${count.toLocaleString(UI_LOCALE)} listings`, spelling: 'Check the spelling', suggestionHelp: 'Suggestions never change or add results until you choose one.', searchFor: label => `Search for “${label}”`, searchStatus: query => `Searching for “${query}” using exact words, phrases, and forward prefixes of at least five characters.`,
    apply: 'Apply', attend: 'Attend', series: 'Series', dateConfirm: 'Date to be confirmed', link: 'link', forTitle: ' for ', calendarCaption: title => `${title} calendar; use the agenda below at high zoom or on a small screen.`, emptyMonth: title => `No listings in ${title}`, changeMonth: 'Use Previous or Next to change month.', calendarResults: 'Calendar results', listings: 'Listings', monitored: 'Monitored announcements', shareOpened: 'Share sheet opened.', copied: 'View link copied.', copyFailed: 'The view link could not be copied. Copy it from the address bar.', onDate: 'on', countLabel: count => `${count} listings`,
  });

  const FIELD_LABELS = Object.freeze(locale === 'fr'
    ? { title: 'titre', aliases: 'terme associé', description: 'description', people: 'personne', organizer: 'organisme', place: 'lieu', topics: 'sujet', format: 'forme', prompt: 'consigne', eligibility: 'admissibilité', fee: 'frais', limits: 'format demandé', genres: 'forme', themes: 'thème' }
    : { title: 'title', aliases: 'known term', description: 'description', people: 'person', organizer: 'organizer', place: 'place', topics: 'topic', format: 'format', prompt: 'brief', eligibility: 'eligibility', fee: 'fee', limits: 'length / format', genres: 'form', themes: 'theme' });

  const AXIS_LABELS = Object.freeze(locale === 'fr' ? {
    kind: 'Assister ou postuler', date: 'Quand', what: 'Quoi', places: 'Où', topics: 'Sujets', formats: 'En ligne ou en personne', audiences: 'Public', statuses: 'État de la fiche', presence: 'Qui est présent', academicForms: 'Forme universitaire', artsFormats: 'Forme artistique', participationFormats: 'Forme de participation', civicFormats: 'Forme civique, juridique et syndicale', communityFormats: 'Forme communautaire, caritative, patrimoniale et locale', digitalFormats: 'Média en direct et forme numérique', programFormats: 'Forme de cours et de programme', grades: 'Niveau', celestialKinds: 'Type de phénomène céleste',
  } : {
    kind: 'Attend or apply', date: 'When', what: 'What', places: 'Where', topics: 'Topics', formats: 'Online or in person', audiences: 'Audience', statuses: 'Listing status', presence: 'Who is present', academicForms: 'Academic format', artsFormats: 'Arts format', participationFormats: 'Participation format', civicFormats: 'Civic, legal, and labour format', communityFormats: 'Community, charity, heritage, and place format', digitalFormats: 'Live media and digital format', programFormats: 'Course and programme format', grades: 'Grade or level', celestialKinds: 'Celestial occurrence kind',
  });

  const AXIS_HELP = Object.freeze(locale === 'fr' ? {
    kind: 'Choisissez toutes les fiches, les événements auxquels assister ou les possibilités auxquelles postuler.', date: 'Choisissez une période.', places: 'Choisissez un nombre quelconque de régions.', topics: 'Choisissez un nombre quelconque de grands sujets.', formats: 'Choisissez le mode de participation.', audiences: 'Choisissez un nombre quelconque de publics.', what: 'Les événements et les possibilités partagent une seule hiérarchie; un choix ne peut donc pas se glisser dans l’autre branche.',
  } : {
    kind: 'Choose all listings, events to attend, or opportunities to apply for.', date: 'Choose one date range.', places: 'Choose any number of regions.', topics: 'Choose any number of broad subjects.', formats: 'Choose how participation happens.', audiences: 'Choose any number of audiences.', what: 'Event and opportunity leaves share one hierarchy, so a choice cannot leak into the other branch.',
  });

  const DATE_OPTIONS = Object.freeze(locale === 'fr' ? [
    { value: 'upcoming', label: 'Toutes les dates à venir' }, { value: 'today', label: 'Aujourd’hui' },
    { value: '7d', label: '7 prochains jours' }, { value: '30d', label: '30 prochains jours' }, { value: 'all', label: 'Toutes les dates' },
  ] : [
    { value: 'upcoming', label: 'All upcoming' }, { value: 'today', label: 'Today' },
    { value: '7d', label: 'Next 7 days' }, { value: '30d', label: 'Next 30 days' }, { value: 'all', label: 'All dates' },
  ]);

  const COMMON_AXES = Object.freeze(['topics', 'audiences', 'formats']);
  const REQUIRED_PUBLIC_FACETS = Object.freeze(['kind', 'what', 'places', 'topics', 'formats', 'audiences', 'statuses']);
  const MONITORING_AXES = Object.freeze(['topics', 'audiences', 'formats']);
  const RESEARCH_SPECIALIST_ORDER = Object.freeze([
    'what', 'celestialKinds', 'presence', 'academicForms', 'artsFormats', 'participationFormats',
    'civicFormats', 'communityFormats', 'digitalFormats', 'programFormats', 'grades', 'statuses',
  ]);
  const RESEARCH_ORDER = Object.freeze(['kind','date','places',...COMMON_AXES, ...RESEARCH_SPECIALIST_ORDER]);
  const RESEARCH_ONLY_AXES = Object.freeze([
    'celestialKinds', 'presence', 'academicForms', 'artsFormats', 'participationFormats',
    'civicFormats', 'communityFormats', 'digitalFormats', 'programFormats', 'grades',
  ]);

  const LEGACY_EVENT_TYPES = Object.freeze({
    talks: 'event:talks', workshops: 'event:workshops', conferences: 'event:conferences',
    performances: 'event:performances', exhibitions: 'event:exhibitions', screenings: 'event:screenings',
    festivals: 'event:festivals', community: 'event:community-civic', celestial: 'event:celestial-occurrence',
    rituals: 'event:ritual-observance', 'other-events': 'event:other',
  });
  const LEGACY_OPPORTUNITY_TYPES = Object.freeze({
    cfp: 'opportunity:cfp', competitions: 'opportunity:competitions', funding: 'opportunity:funding',
    applications: 'opportunity:applications', 'other-opportunities': 'opportunity:other',
  });

  const state = {
    q: '', date: 'upcoming', facets: Object.create(null), sort: surface === 'monitoring' ? 'checked' : 'soonest',
    sortExplicit: false, kindExplicitAll: false, view: 'list', month: '', page: 1,
    purpose: '', sky: 'occurrences', scope: 'all', promptStatus: '', genre: '', theme: '',
  };

  let payload = null;
  let events = [];
  let filteredEvents = [];
  let resultGroups = [];
  let nextSeriesOccurrences = new Map();
  let axes = new Map();
  let searchTimer = null;
  const activeFetchControllers = new Set();
  let activeFetchController = null;
  let loadGeneration = 0;
  let pageIsHiding = false;
  let facetSearchUpdating = false;
  let dataReady = false;
  let activeQueryTerms = [];
  let activeQueryInvalid = false;
  let activeQueryMatchCount = 0;
  let activeToday = null;
  let activeNow = Date.now();
  let loadFailed = false;
  const expandedDays = new Set();

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
  }

  function normalizeText(value) {
    return CORE.normalizeText(value);
  }

  function asArray(value) {
    if (Array.isArray(value)) return value.filter(item => item !== null && item !== undefined && String(item).trim());
    if (value === null || value === undefined || value === '') return [];
    return [value];
  }

  function localLabel(value, fallback = '') {
    if (value && typeof value === 'object' && !Array.isArray(value)) return String(locale === 'fr' ? (value.fr || value['fr-CA'] || value.en || fallback || '') : (value.en || value['en-CA'] || value.fr || fallback || ''));
    return String(value || fallback || '');
  }

  function titleCase(value) {
    return String(value || '')
      .replace(/^event:|^opportunity:/, '')
      .replaceAll('-', ' ')
      .replace(/\b\w/g, character => character.toUpperCase());
  }

  function parseDate(value) {
    const text = String(value || '').trim();
    if (!text) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      const [year, month, day] = text.split('-').map(Number);
      const result = new Date(Date.UTC(year, month - 1, day, 12));
      return Number.isNaN(result.getTime()) ? null : result;
    }
    const result = new Date(text);
    return Number.isNaN(result.getTime()) ? null : result;
  }

  function validCalendarDay(value) {
    const text = String(value || '').trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})(?=$|T)/.exec(text);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
    return text.length === 10 || !Number.isNaN(Date.parse(text));
  }

  function calendarToday() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: CALENDAR_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), 12));
  }

  function dayValue(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?=$|T)/.exec(String(value || '').trim());
    if (!match) return null;
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  }

  function isoDay(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
  }

  function monthValue(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  function addDays(date, amount) {
    const copy = new Date(date);
    copy.setUTCDate(copy.getUTCDate() + amount);
    return copy;
  }

  function addMonths(date, amount) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1, 12));
  }

  function eventLanguage(event) {
    const raw = String(event.content_language || 'und').trim();
    return /^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(raw) ? raw : 'und';
  }

  function normalizeEvent(raw, monitoring = false) {
    const display = raw && typeof raw.display === 'object' ? raw.display : raw;
    const temporal = raw && raw.temporal && typeof raw.temporal === 'object' ? raw.temporal : {};
    const explicitFacets = raw && raw.facets && typeof raw.facets === 'object' ? raw.facets : {};
    const kind = asArray(explicitFacets.kind)[0] || '';
    const facets = {};
    for (const [key, value] of Object.entries(explicitFacets)) facets[key] = [...new Set(asArray(value).map(String))];
    const searchFields = CORE.buildSearchFields({ ...raw, display, facets });
    const startValue = monitoring ? '' : String(temporal.start || temporal.date || display.date || raw.date || '');
    const endValue = monitoring ? '' : String(temporal.end || temporal.end_date || display.end_date || raw.end_date || '');
    const startDay = monitoring ? '' : CORE.zonedCalendarDay(startValue, temporal);
    const endDay = monitoring ? '' : CORE.zonedCalendarDay(endValue || startValue, temporal);
    const relation = CORE.normalizedRelation(raw);
    return {
      ...raw,
      id: String(raw.id || ''),
      title: String(display.title || raw.title || 'Untitled listing'),
      description: String(display.description || raw.description || ''),
      speaker_or_director: String(display.speaker_or_director || raw.speaker_or_director || ''),
      organizer: String(display.organizer || raw.organizer || ''),
      venue: String(display.venue || raw.venue || ''),
      city: String(display.city || raw.city || ''),
      country: String(display.country || raw.country || ''),
      date: startValue,
      end_date: endValue,
      date_precision: temporal.date_precision || temporal.precision || raw.date_precision || '',
      time_precision: temporal.time_precision || raw.time_precision || '',
      timezone: temporal.timezone || raw.timezone || '',
      facets,
      search: searchFields.search,
      _searchDisplay: searchFields.display,
      series: relation.id ? relation : null,
      _start: monitoring ? null : parseDate(startValue),
      _startDay: monitoring ? null : dayValue(startDay),
      _endDay: monitoring ? null : dayValue(endDay || startDay),
      _match: null,
      _matchScore: 0,
      _queryMatched: true,
    };
  }

  function taxonomyFromPayload(documentPayload) {
    const result = new Map();
    const source = documentPayload?.taxonomy?.axes || {};
    for (const [key, rawAxis] of Object.entries(source)) {
      const options = [];
      for (const [value, rawOption] of Object.entries(rawAxis?.values || {})) {
        options.push({
          value,
          label: localLabel(rawOption, titleCase(value)),
          group: localLabel(rawOption?.group, rawOption?.group || ''),
          aliases: [...new Set([value, rawOption?.en, rawOption?.fr, rawOption?.['en-CA'], rawOption?.['fr-CA'], ...asArray(rawOption?.aliases)].filter(Boolean).map(String))],
        });
      }
      result.set(key, { key, label: localLabel(rawAxis?.label, AXIS_LABELS[key] || titleCase(key)), options });
    }
    const allFacetKeys = new Set();
    for (const event of events) for (const key of Object.keys(event.facets)) allFacetKeys.add(key);
    for (const key of allFacetKeys) {
      if (result.has(key)) continue;
      const values = [...new Set(events.flatMap(event => event.facets[key] || []))].sort();
      result.set(key, { key, label: AXIS_LABELS[key] || titleCase(key), options: values.map(value => ({ value, label: titleCase(value), group: '', aliases: [value, titleCase(value)] })) });
    }
    result.set('date', { key: 'date', label: AXIS_LABELS.date, options: DATE_OPTIONS.map(option => ({ ...option, group: '', aliases: [option.value, option.label] })) });
    return result;
  }

  function searchFieldForAxis(key) {
    if (key === 'places') return 'place';
    if (key === 'topics') return 'topics';
    if (key === 'presence') return 'people';
    return 'format';
  }

  function registerFacetSearchAliases() {
    for (const event of events) {
      const publicSearch = {};
      for (const field of CORE.SEARCH_FIELDS) publicSearch[field] = [...asArray(event._searchDisplay?.[field])];
      for (const [key, values] of Object.entries(event.facets)) {
        const field = searchFieldForAxis(key);
        for (const value of values) {
          const option = axes.get(key)?.options.find(candidate => candidate.value === value);
          publicSearch[field].push(...(option?.aliases || [value]));
        }
      }
      const rebuilt = CORE.buildSearchFields({ ...event, search: publicSearch });
      event.search = rebuilt.search;
      event._searchDisplay = rebuilt.display;
    }
  }

  function selectedFor(key) {
    if (!state.facets[key]) state.facets[key] = new Set();
    return state.facets[key];
  }

  function safeUrl(rawUrl) {
    return CORE.safeHttpUrl(rawUrl, window.location.origin);
  }

  function tr(en, fr) { return locale === 'fr' ? fr : en; }

  function submissionLabel(key) {
    return ({ promptStatus: tr('Brief', 'Consigne'), genre: tr('Medium', 'Forme'), theme: tr('Theme', 'Thème') })[key] || key;
  }

  function submissionValueLabel(key, value) {
    return key === 'promptStatus' ? ({ verified: tr('Brief available', 'Consigne disponible'), themed: tr('Themed call', 'Appel thématique'), 'open-topic': tr('Open topic', 'Sujet libre'), unknown: tr('Brief not recorded', 'Consigne non enregistrée') })[value] || value : locale === 'fr' ? (SUBMISSION_TRANSLATIONS[normalizeText(value)] || titleCase(value)) : titleCase(value);
  }

  function hasPrompt(event) {
    return ['themed', 'open-topic'].includes(event.submission?.prompt_status) && Boolean(event.submission?.prompt);
  }

  function submissionPasses(event) {
    if (state.scope === 'prompt' && !hasPrompt(event)) return false;
    if (state.promptStatus === 'verified' && !hasPrompt(event)) return false;
    if (state.promptStatus && state.promptStatus !== 'verified' && (event.submission?.prompt_status || 'unknown') !== state.promptStatus) return false;
    if (state.genre && !asArray(event.submission?.genres).some(value => normalizeText(value) === normalizeText(state.genre))) return false;
    if (state.theme && !asArray(event.submission?.themes).some(value => normalizeText(value) === normalizeText(state.theme))) return false;
    return true;
  }

  function officialUrl(event) {
    const priority = { application: 0, submission: 0, registration: 1, tickets: 1, detail: 2, source: 3 };
    const actions = asArray(event.actions).filter(action => action?.kind !== 'details').sort((a, b) => (priority[a.kind] ?? 4) - (priority[b.kind] ?? 4));
    for (const action of actions) {
      const url = safeUrl(action.url);
      if (url && new URL(url).origin !== window.location.origin) return url;
    }
    const briefSource = hasPrompt(event) ? safeUrl(event.submission.source_url) : '';
    return briefSource && new URL(briefSource).origin !== window.location.origin ? briefSource : '';
  }

  function sourceTitleWithUtc(event) {
    const title = String(event.title || '');
    const raw = String(event.temporal?.start || event.date || '');
    const match = /^(?:Full Moon|New Moon) — (\d{4}-\d{2}-\d{2})$/.exec(title);
    if (!match || event.temporal?.type !== 'global-instant' || event.time_precision !== 'exact' || !/(?:Z|\+00:00)$/.test(raw)) return title;
    const instant = new Date(raw);
    return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0,10) === match[1] ? title + ' (UTC)' : title;
  }

  function displayTitle(event) {
    // The source record remains intact; Quick look labels its UTC title date. The
    // chronology already supplies the local date; do not repeat a UTC date here.
    return event.facets.what?.includes('event:celestial-occurrence')
      ? event.title.replace(/\s*[—–-]\s*\d{4}-\d{2}-\d{2}\s*$/, '') : event.title;
  }

  function titleMarkup(event, label = displayTitle(event)) {
    const url = officialUrl(event);
    return url
      ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" lang="${escapeHtml(eventLanguage(event))}">${escapeHtml(label)} <span aria-hidden="true">↗</span><span class="visually-hidden">${tr(' (official site, opens in a new tab)', ' (site officiel, nouvel onglet)')}</span></a>`
      : `<span lang="${escapeHtml(eventLanguage(event))}">${escapeHtml(label)}</span>`;
  }

  function submissionMarkup(event, full = false) {
    if (!POLICY.isOpportunity(event)) return '';
    const item = event.submission || {};
    const recorded = hasPrompt(event);
    const prompt = recorded ? (full || item.prompt.length < 280 ? item.prompt : item.prompt.slice(0, 277).trim() + '…') : '';
    const facts = [['eligibility', tr('Who', 'Pour qui')], ['fee', tr('Fee', 'Frais')], ['limits', tr('Length / format', 'Longueur / format')], ['genres',tr('Forms and categories','Formes et catégories')], ['themes',tr('Themes','Thèmes')], ['exclusions',tr('Exclusions','Exclusions')]];
    return `${recorded ? `<div class="pmd-prompt-excerpt"><strong>${escapeHtml(submissionValueLabel('promptStatus', item.prompt_status))}</strong> <small>${tr('Brief checked', 'Consigne vérifiée le')} ${escapeHtml(item.checked_on)}</small>${promptMarkup(item,prompt,true)}</div>` : `<p class="pmd-prompt-unknown">${tr('Brief not yet recorded. Check the official call.', 'Consigne non enregistrée. Consultez l’appel officiel.')}</p>`}<div class="pmd-submission-facts">${facts.filter(([key]) => item[key]).map(([key, label]) => `<span><strong>${label}</strong> ${escapeHtml(item[key])}</span>`).join('')}</div>`;
  }

  function domainMarkup(event) {
    const url = officialUrl(event);
    return url ? `<span class="pmd-result-domain">${escapeHtml(new URL(url).hostname.replace(/^www\./, ''))} · ${tr('opens in a new tab', 'nouvel onglet')}</span>` : '';
  }

  function selectMarkup(id, label, options, chosen, attribute) {
    return `<label class="pmd-quick-field" for="${id}"><span>${escapeHtml(label)}</span><select id="${id}" ${attribute}>${options.map(option => `<option value="${escapeHtml(option.value)}"${option.value === chosen ? ' selected' : ''}>${escapeHtml(option.label)}</option>`).join('')}</select></label>`;
  }

  function currentPurpose() {
    return state.purpose === 'sky' ? 'sky' : selectedFor('kind').has('apply') ? 'apply' : selectedFor('kind').has('attend') ? 'attend' : 'all';
  }

  function skyFacets() {
    // The Sky selector owns these restrictions. Ordinary facet choices remain
    // independent so changing purpose/category cannot erase a visitor's filters.
    const facets = { kind: new Set(['attend']) };
    if (state.sky === 'astrology' || state.sky === 'astronomy') {
      const values = taxonomyValuesMatching('topics', state.sky === 'astrology' ? /astrolog/ : /astronom/);
      facets.topics = new Set(values);
    } else if (state.sky === 'observances') {
      facets.what = new Set(['event:seasonal-observance', 'event:ritual-observance']);
    } else {
      facets.what = new Set(['event:celestial-occurrence']);
      const kind = { moon: 'moon-phase', eclipse: 'eclipse', meteor: 'meteor-shower' }[state.sky];
      if (kind) facets.celestialKinds = new Set([kind]);
    }
    return facets;
  }

  function skyPasses(event) {
    if (state.purpose !== 'sky') return true;
    const facets = skyFacets();
    if (facets.topics && !facets.topics.size) return false;
    return CORE.matchesFacets(event, facets);
  }

  const FORM_VALUES = new Set(['poetry','poem','poems','fiction','short fiction','short story','short stories','flash fiction','nonfiction','non-fiction','creative nonfiction','essay','essays','writing','art','visual art','photography','film','video','music','drama','play','plays','screenplay','screenwriting','prose','hybrid','mixed media','translation','comics','asl','art criticism','critical essay','panel proposal','research paper proposal','roundtable proposal','short film','workshop proposal','academic essay','audio storytelling','comic','creative representation','creative writing','criticism','haiku','heritage interpretation','historical fiction','historical research','literary writing','long-form fiction','mythology-inspired fiction','novel','oratory','persuasive speech','playwriting','podcast','tanka','travel writing']);
  const SUBMISSION_TRANSLATIONS = {"asl":"Langue des signes américaine","art criticism":"Critique d’art","critical essay":"Essai critique","panel proposal":"Proposition de table ronde","research paper proposal":"Proposition de communication","roundtable proposal":"Proposition de table ronde","short film":"Court métrage","workshop proposal":"Proposition d’atelier","academic essay":"Dissertation","audio storytelling":"Récit audio","comic":"Bande dessinée","comics":"Bandes dessinées","creative representation":"Représentation créative","creative writing":"Écriture créative","criticism":"Critique","haiku":"Haïku","heritage interpretation":"Interprétation du patrimoine","historical fiction":"Fiction historique","historical research":"Recherche historique","literary writing":"Écriture littéraire","long-form fiction":"Fiction longue","mythology-inspired fiction":"Fiction mythologique","novel":"Roman","oratory":"Art oratoire","persuasive speech":"Discours persuasif","playwriting":"Écriture dramatique","podcast":"Balado","tanka":"Tanka","travel writing":"Récit de voyage","video":"Vidéo","animals":"Animaux","architecture":"Architecture","belonging":"Appartenance","collective action":"Action collective","community change":"Transformation communautaire","conflict":"Conflit","displacement":"Déplacement","environment":"Environnement","failure":"Échec","history":"Histoire","housing":"Logement","inequality":"Inégalité","labour":"Travail","landscape":"Paysage","migration":"Migration","movement":"Mouvement","nostalgia":"Nostalgie","people":"Personnes","personal perspective":"Point de vue personnel","personal transitions":"Transitions personnelles","portraits":"Portraits","repeating history":"Répétition de l’histoire","sport":"Sport","street life":"Vie dans la rue","success":"Réussite","travel":"Voyage","war":"Guerre","work":"Travail", poetry:'Poésie', fiction:'Fiction', 'short fiction':'Fiction courte', 'short story':'Nouvelle', 'short stories':'Nouvelles', 'flash fiction':'Fiction très courte', nonfiction:'Non-fiction', 'non-fiction':'Non-fiction', 'creative nonfiction':'Non-fiction créative', essay:'Essai', essays:'Essais', writing:'Écriture', art:'Art', 'visual art':'Arts visuels', photography:'Photographie', film:'Cinéma', music:'Musique', drama:'Théâtre', prose:'Prose', hybrid:'Hybride', 'mixed media':'Techniques mixtes', translation:'Traduction', memory:'Mémoire', memories:'Souvenirs', home:'Chez soi', journeys:'Voyages', journey:'Voyage', nature:'Nature', identity:'Identité', community:'Communauté', love:'Amour', 'open topic':'Sujet libre' };

  function renderQuickControls() {
    const purpose = currentPurpose();
    $$('[data-purpose]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.purpose === purpose)));
    const root = $('#pmdQuickFilters');
    if (root) {
      const chosen = [...selectedFor('places')];
      const options = [{ value:'', label:tr('Anywhere','Partout') }, ...(chosen.length > 1 ? [{value:'__multiple',label:tr('Multiple places','Plusieurs lieux')}] : []), ...(axes.get('places')?.options || [])];
      root.innerHTML = (surface === 'monitoring' ? '' : selectMarkup('pmdQuickDate', tr('When','Quand'), DATE_OPTIONS, state.date, 'data-quick-axis="date"')) + selectMarkup('pmdQuickPlace', tr('Where','Où'), options, chosen.length > 1 ? '__multiple' : chosen[0] || '', 'data-quick-axis="places"');
    }
    const scope = $('#pmdSearchScope');
    if (scope) {
      scope.hidden = purpose !== 'apply';
      scope.innerHTML = scope.hidden ? '' : selectMarkup('pmdScopeSelect', tr('Search in','Chercher dans'), [{value:'all',label:tr('All details','Toute la fiche')},{value:'prompt',label:tr('Prompt text','Consignes')}], state.scope, 'data-scope-select');
    }
    const promptRoot = $('#pmdPromptControls');
    if (promptRoot) {
      promptRoot.hidden = purpose !== 'apply';
      if (!promptRoot.hidden) {
        const candidates = events.filter(event => POLICY.isOpportunity(event) && routeMatches(event) && eventMatchesDate(event) && CORE.matchesFacets(event,state.facets));
        const covered = candidates.filter(hasPrompt).length;
        const select = (key, values) => selectMarkup('pmdPrompt-' + key, submissionLabel(key), [{value:'',label:tr('Any','Tous')}, ...values.map(value => ({value,label:submissionValueLabel(key,value)}))],state[key],`data-submission-filter="${key}"`);
        const forms = [...new Set(candidates.flatMap(event => asArray(event.submission?.genres).map(normalizeText)).filter(value => FORM_VALUES.has(value)))].sort();
        if (state.genre && !forms.includes(state.genre)) forms.push(state.genre);
        const themes = [...new Set(candidates.flatMap(event => asArray(event.submission?.themes)))].sort();
        if (state.theme && !themes.includes(state.theme)) themes.push(state.theme);
        promptRoot.innerHTML = `<div class="pmd-prompt-filters">${select('promptStatus',['verified','themed','open-topic','unknown'])}${select('genre',forms)}${select('theme',themes)}</div><p class="pmd-help">${tr(`${covered} of ${candidates.length} matching opportunities have a sourced brief. All details also includes listings whose brief has not been recorded.`,`${covered} possibilités sur ${candidates.length} ont une consigne sourcée. Toute la fiche inclut aussi les appels sans consigne enregistrée.`)}</p>`;
      }
    }
    const sky = $('#pmdSkyControls');
    if (sky) {
      sky.hidden = purpose !== 'sky';
      sky.innerHTML = sky.hidden ? '' : selectMarkup('pmdSkySelect',tr('Explore','Explorer'),[['occurrences',tr('All sky events','Tous les phénomènes')],['moon',tr('Moon phases','Phases de la Lune')],['eclipse',tr('Eclipses','Éclipses')],['meteor',tr('Meteor showers','Pluies de météores')],['astronomy',tr('Astronomy events','Événements d’astronomie')],['astrology',tr('Astrology & symbolism','Astrologie et symbolisme')],['observances',tr('Seasons & observances','Saisons et célébrations')]].map(([value,label])=>({value,label})),state.sky,'data-sky-select');
    }
    const counter = $('#pmdActiveFilterCount');
    if (counter) { const count = countSelections(); counter.textContent = count ? ` (${count})` : ''; }
  }

  function setPurpose(value) {
    if (value === currentPurpose()) return;
    window.clearTimeout(searchTimer);
    state.purpose = value;
    state.kindExplicitAll = value === 'all';
    setFacet('kind', value === 'all' ? [] : [value === 'apply' ? 'apply' : 'attend']);
    const compatibleWhat = [...selectedFor('what')].filter(item => value === 'all' || item.startsWith(value === 'apply' ? 'opportunity:' : 'event:'));
    setFacet('what',compatibleWhat);
    if (value !== 'apply') { state.scope='all'; state.promptStatus=''; state.genre=''; state.theme=''; }
    if (value === 'sky') state.sky='occurrences';
    state.page=1;
    renderAll({history:'push'});
    $(`[data-purpose="${value}"]`)?.focus({preventScroll:true});
  }

  function setSkyCategory(value) {
    state.purpose='sky'; state.sky=value;
    setFacet('kind',['attend']);
    state.page=1;
    if (['moon','eclipse','meteor'].includes(value) && !axes.has('celestialKinds')) { writeUrl('push'); loadData(); return; }
    renderAll({history:'push',focus:{id:'pmdSkySelect'}});
  }

  let previewOpener = null;
  function openPreview(id, opener) {
    const event = events.find(item => item.id === id);
    if (!event) return;
    let dialog = $('#pmdPreview');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'pmdPreview'; dialog.className = 'pmd-preview-dialog';
      dialog.setAttribute('aria-labelledby', 'pmdPreviewTitle');
      document.body.append(dialog);
      dialog.addEventListener('close', () => previewOpener?.isConnected && previewOpener.focus());
      dialog.addEventListener('click', click => { if (click.target === dialog) dialog.close(); });
    }
    const wasOpen = dialog.open;
    if (!wasOpen) previewOpener = opener;
    const item = event.submission;
    const group = resultGroups.find(group => group.type === 'series' && group.events.some(item => item.id === id));
    const occurrences = group?.occurrences?.length ? `<section class="pmd-preview-occurrences"><h3>${tr('Occurrences','Séances')}</h3><ul>${group.occurrences.map(item => `<li>${titleMarkup(item)}<p>${escapeHtml(displayDate(item))} · ${escapeHtml(displayTime(item))}</p>${previewButton(item)}</li>`).join('')}</ul></section>` : '';
    const source = hasPrompt(event) ? safeUrl(item.source_url) : '';
    dialog.innerHTML = `<div class="pmd-preview-head"><span>${tr('Quick look', 'Aperçu')}</span><button type="button" class="pmd-preview-close" data-close-preview aria-label="${tr('Close preview', 'Fermer l’aperçu')}">×</button></div><article class="pmd-preview-body pm-event-card pmd-preview-record" data-event-id="${escapeHtml(event.id)}"><h2 id="pmdPreviewTitle">${escapeHtml(sourceTitleWithUtc(event))}</h2><p>${escapeHtml(displayDate(event))} · ${escapeHtml(displayTime(event))}</p><p>${escapeHtml(displayPlace(event))}</p>${submissionMarkup(event, true)}${descriptionMarkup(event, ...eventDescription(event))}${decisionSummary(event)}<p class="pmd-card-trust">${escapeHtml(trustLine(event))}</p>${source ? `<p><a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${tr('Brief source', 'Source de la consigne')} ↗</a> · ${tr('Checked', 'Vérifié le')} ${escapeHtml(item.checked_on)}</p>` : ''}${eventActions(event)}${occurrences}</article>`;
    dialog.dataset.eventId = event.id;
    document.dispatchEvent(new CustomEvent('polymythcal:preview',{detail:{id:event.id}}));
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('[data-close-preview]')?.focus();
  }

  function axisLabel(key) {
    return axes.get(key)?.label || AXIS_LABELS[key] || titleCase(key);
  }

  function optionLabel(key, value) {
    if (key === 'date') return DATE_OPTIONS.find(option => option.value === value)?.label || titleCase(value);
    return axes.get(key)?.options.find(option => option.value === value)?.label || titleCase(value);
  }

  function queryTerms(query) {
    return CORE.queryTerms(query);
  }

  function queryIsInvalid(query, terms = queryTerms(query)) {
    return CORE.queryIsInvalid(query, terms);
  }

  function searchMatch(event, terms) {
    return CORE.searchMatch(event, terms, {
      scope: state.scope, bilingual: true,
      fieldLabels: FIELD_LABELS,
      matchLabels: { exact: COPY.exact, phrase: COPY.phrase, prefix: COPY.prefix, translated: tr('translated term','terme traduit') }
    });
  }

  function editDistance(left, right) {
    return CORE.editDistance(left, right);
  }

  function correctionSuggestions(query) {
    const normalized = normalizeText(query);
    if (!normalized || normalized.includes(' ') || normalized.length < 4) return [];
    const vocabulary = new Map();
    for (const axis of axes.values()) {
      for (const option of axis.options) {
        const label = normalizeText(option.label);
        if (label && !label.includes(' ')) vocabulary.set(label, option.label);
      }
    }
    const controlledWords = locale === 'fr'
      ? ['celeste', 'astronomie', 'astrologie', 'eclipse', 'festival', 'atelier', 'conference', 'spectacle']
      : ['celestial', 'astronomy', 'astrology', 'eclipse', 'festival', 'workshop', 'conference', 'performance', 'poetry', 'fiction', 'photography', 'residency', 'scholarship', 'essay'];
    for (const word of controlledWords) {
      vocabulary.set(word, titleCase(word));
    }
    return [...vocabulary.entries()]
      .map(([value, label]) => ({ value, label, distance: editDistance(normalized, value) }))
      .filter(item => item.distance > 0 && item.distance <= Math.max(1, Math.floor(normalized.length / 4)))
      .sort((left, right) => left.distance - right.distance || left.label.localeCompare(right.label))
      .slice(0, 3);
  }

  function validSort(value) {
    const allowed = surface === 'monitoring' ? ['checked', 'relevance', 'title'] : ['soonest', 'relevance', 'latest', 'title'];
    return allowed.includes(value) ? value : (surface === 'monitoring' ? 'checked' : 'soonest');
  }

  function readStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const requestedRoute = String(params.get('route') || '');
    routeScope = focusedRoute || (FOCUSED_ROUTES.includes(requestedRoute) ? requestedRoute : '');
    state.purpose = params.get('purpose') === 'sky' ? 'sky' : '';
    state.sky = ['occurrences','moon','eclipse','meteor','astronomy','astrology','observances'].includes(params.get('sky')) ? params.get('sky') : 'occurrences';
    state.q = String(params.get('q') || '').trim().slice(0, 240);
    state.scope = params.get('scope') === 'prompt' ? 'prompt' : 'all';
    state.promptStatus = ['themed', 'open-topic', 'unknown', 'verified'].includes(params.get('promptStatus')) ? params.get('promptStatus') : '';
    if (state.promptStatus === 'unknown') state.scope = 'all';
    for (const key of ['genre', 'theme']) state[key] = String(params.get(key) || '').slice(0, 100);
    state.date = surface === 'monitoring' ? 'all' : (DATE_OPTIONS.some(option => option.value === params.get('date')) ? params.get('date') : 'upcoming');
    const rawSort = params.get('sort');
    state.sort = validSort(rawSort);
    state.sortExplicit = Boolean(rawSort && state.sort === rawSort);
    if (!state.q && state.sort === 'relevance') {
      state.sort = surface === 'monitoring' ? 'checked' : 'soonest';
      state.sortExplicit = false;
    }
    state.view = surface !== 'monitoring' && params.get('view') === 'calendar' ? 'calendar' : 'list';
    state.month = /^\d{4}-\d{2}$/.test(params.get('month') || '') ? params.get('month') : '';
    state.page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
    state.facets = Object.create(null);
    state.kindExplicitAll = params.get('kind') === 'all';

    const compatibility = new Map();
    for (const [key, value] of Object.entries(LEGACY_EVENT_TYPES)) compatibility.set(`eventTypes:${key}`, value);
    for (const [key, value] of Object.entries(LEGACY_OPPORTUNITY_TYPES)) compatibility.set(`opportunityTypes:${key}`, value);
    for (const key of axes.keys()) {
      if (key === 'date') continue;
      const allowed = new Set(axes.get(key)?.options.map(option => option.value) || []);
      const values = String(params.get(key) || '').split(',').filter(value => allowed.has(value));
      if (values.length) state.facets[key] = new Set(values);
    }
    for (const legacyKey of ['eventTypes', 'opportunityTypes']) {
      for (const value of String(params.get(legacyKey) || '').split(',').filter(Boolean)) {
        const mapped = compatibility.get(`${legacyKey}:${value}`);
        if (mapped) selectedFor('what').add(mapped);
      }
    }
    if (params.get('content') === 'events') selectedFor('kind').add('attend');
    if (params.get('content') === 'opportunities') selectedFor('kind').add('apply');
    if (state.scope === 'prompt' || state.promptStatus || state.genre || state.theme) state.facets.kind = new Set(['apply']);
    // Start broadly. Place and date restrictions are choices, not hidden defaults.
    if (!state.purpose && selectedFor('what').has('event:celestial-occurrence')) state.purpose='sky';
    if (state.purpose === 'sky' && params.get('skyFilters') !== 'independent') {
      // Older URLs serialized the Sky preset into ordinary facets. Remove only
      // its redundant values so changing that preset cannot leave an old one
      // active. New URLs mark explicit filters to preserve their ownership.
      for (const [key, values] of Object.entries(skyFacets())) {
        if (key !== 'kind') for (const value of values) selectedFor(key).delete(value);
      }
    }
    if (!selectedFor('kind').size && !state.kindExplicitAll && ['attend', 'apply'].includes(defaultContent)) selectedFor('kind').add(defaultContent);
    if (!params.has('date') && params.has('time')) {
      const oldTime = params.get('time');
      state.date = ({ all: 'all', today: 'today', week: '7d', month: '30d' })[oldTime] || state.date;
    }
  }

  function stateParams(overrides = {}, targetSurface = surface) {
    const targetDate = surface === 'monitoring' && targetSurface !== 'monitoring' ? 'upcoming' : state.date;
    const values = { q: state.q, date: targetDate, sort: state.sort, view: state.view, month: state.month, page: state.page, ...overrides };
    const params = new URLSearchParams();
    if (values.q) params.set('q', values.q);
    if (state.purpose === 'sky') { params.set('purpose','sky'); params.set('sky',state.sky); params.set('skyFilters','independent'); }
    if (state.scope === 'prompt') params.set('scope', 'prompt');
    for (const key of ['promptStatus', 'genre', 'theme']) if (state[key]) params.set(key, state[key]);
    if (targetSurface !== 'monitoring' && values.date && values.date !== 'upcoming') params.set('date', values.date);
    const defaultSort = targetSurface === 'monitoring' ? 'checked' : 'soonest';
    const allowedSorts = targetSurface === 'monitoring' ? ['checked', 'relevance', 'title'] : ['soonest', 'relevance', 'latest', 'title'];
    if (allowedSorts.includes(values.sort) && (state.sortExplicit || values.sort !== defaultSort)) params.set('sort', values.sort);
    if (targetSurface !== 'monitoring' && values.view === 'calendar') params.set('view', 'calendar');
    if (targetSurface !== 'monitoring' && values.view === 'calendar' && values.month) params.set('month', values.month);
    if (Number(values.page) > 1 && values.view !== 'calendar') params.set('page', String(values.page));
    if (routeScope && !(focusedRoute && targetSurface === 'main')) params.set('route', routeScope);
    for (const key of [...axes.keys()].sort()) {
      if (key === 'date') continue;
      if (targetSurface === 'monitoring' && RESEARCH_ONLY_AXES.includes(key)) continue;
      const chosen = [...(state.facets[key] || [])].sort();
      if (chosen.length) params.set(key, chosen.join(','));
      else if (key === 'kind' && state.kindExplicitAll && (localAgenda || ['attend', 'apply'].includes(defaultContent))) params.set('kind', 'all');
    }
    return params;
  }

  function targetUrl(targetSurface = surface, overrides = {}) {
    const path = targetSurface === 'main' && routeScope
      ? `/${routeScope}/${locale === 'fr' ? 'fr/' : ''}`
      : (PATHS[targetSurface]?.[locale] || PATHS.main[locale]);
    const params = stateParams(overrides, targetSurface);
    if (targetSurface === 'main' && routeScope) params.delete('route');
    const query = params.toString();
    return `${path}${query ? `?${query}` : ''}`;
  }

  function writeUrl(mode = 'replace') {
    const query = stateParams().toString();
    const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    const method = mode === 'push' ? 'pushState' : 'replaceState';
    window.history[method]({}, '', url);
    updateStateLinks();
  }

  function updateStateLinks() {
    $$('[data-state-link]').forEach(link => {
      const target = link.dataset.stateLink;
      link.href = targetUrl(target, { page: 1, view: target === 'monitoring' ? 'list' : state.view });
    });
    const language = $('#pmdLanguageLink');
    if (language) {
      const query = stateParams().toString();
      const alternateLocale = locale === 'fr' ? 'en' : 'fr';
      const path = surface === 'main' && routeScope
        ? `/${routeScope}/${alternateLocale === 'fr' ? 'fr/' : ''}`
        : PATHS[surface][alternateLocale];
      language.href = `${path}${query ? `?${query}` : ''}`;
    }
  }

  function eventMatchesDate(event) {
    if (surface === 'monitoring' || state.date === 'all') return true;
    if (event.series?.role === 'parent' && event.series.occurrence_count > 0 && !nextSeriesOccurrences.has(event.series.id)) return false;
    // Keep cancelled occurrences in all-date history, outside attendance windows.
    if (!(event._availability || POLICY.availability(event, activeNow)).available) return false;
    if (event.temporal?.availability === 'rolling') return state.date === 'upcoming';
    if (!event._startDay) return false;
    const today = activeToday || calendarToday();
    if (state.date === 'upcoming') return event._endDay ? event._endDay >= today : event._startDay >= today;
    if (state.date === 'today') return event._startDay <= today && (event._endDay || event._startDay) >= today;
    const days = state.date === '7d' ? 7 : 30;
    const end = addDays(today, days - 1);
    return event._startDay <= end && (event._endDay || event._startDay) >= today;
  }

  function routeMatches(event) {
    if (!routeScope) return true;
    const routes = event.facets.routes || [];
    if (routes.length) return routes.includes(routeScope);
    const writing = asArray(event.writing_bands).map(String);
    const academic = asArray(event.academic_bands).map(String);
    if (routeScope === 'writingclub') return writing.length > 0;
    if (routeScope === 'writingkids') return writing.includes('kids');
    if (routeScope === 'writingjuniors') return writing.includes('juniors');
    if (routeScope === 'writingteens') return writing.includes('teens');
    if (routeScope === 'writinggrads') return writing.includes('grads');
    return academic.includes(routeScope);
  }

  function eventPasses(event, omittedAxis = '') {
    if (!routeMatches(event)) return false;
    if (!skyPasses(event)) return false;
    if (!submissionPasses(event)) return false;
    if (omittedAxis !== 'date' && !eventMatchesDate(event)) return false;
    if (state.q && !event._queryMatched) return false;
    return CORE.matchesFacets(event, state.facets, omittedAxis);
  }

  var optionCounts = new Map();
  var eligibleForCounts = null;
  function optionCount(key, value) {
    const cacheKey = key + ":" + value;
    if (optionCounts.has(cacheKey)) return optionCounts.get(cacheKey);
    if (key === 'date') {
      const count = events.reduce((count, event) => {
        if (!eventPasses(event, 'date')) return count;
        const prior = state.date;
        state.date = value;
        const matches = eventMatchesDate(event);
        state.date = prior;
        return count + (matches ? 1 : 0);
      }, 0);
      optionCounts.set(cacheKey, count);
      return count;
    }
    if (!eligibleForCounts) eligibleForCounts = events.filter(event => routeMatches(event) && skyPasses(event) && eventMatchesDate(event) && submissionPasses(event) && (!state.q || event._queryMatched));
    if (key === 'kind' && value === 'all') {
      const count = eligibleForCounts.filter(event => CORE.matchesFacets(event, state.facets, key)).length;
      optionCounts.set(cacheKey, count);
      return count;
    }
    if (!optionCounts.has(key)) optionCounts.set(key, CORE.facetCounts(eligibleForCounts, state.facets, key));
    return optionCounts.get(key).get(value) || 0;
  }

  function countSelections() {
    return allSelectedItems().filter(item => item.key !== 'kind').length;
  }

  function focusToken(element = document.activeElement) {
    if (!(element instanceof HTMLElement)) return null;
    const token = {
      id: element.id || '',
      axis: element.dataset.axis || '',
      value: element.dataset.value || '',
      action: element.dataset.action || '',
      view: element.dataset.view || '',
    };
    return Object.values(token).some(Boolean) ? token : null;
  }

  function restoreFocus(token, fallback = '#pmdResultsTitle') {
    if (!token) return;
    let target = token.id ? document.getElementById(token.id) : null;
    if (!target && token.axis && token.value) target = $(`[data-axis="${CSS.escape(token.axis)}"][data-value="${CSS.escape(token.value)}"]`);
    if (!target && token.action) {
      const valueSelector = token.value ? `[data-value="${CSS.escape(token.value)}"]` : '';
      target = $(`[data-action="${CSS.escape(token.action)}"]${valueSelector}`);
    }
    if (!target && token.view) target = $(`[data-view="${CSS.escape(token.view)}"]`);
    if (!target) target = $(fallback);
    target?.focus({ preventScroll: true });
  }

  function optionIsSelected(key, value) {
    return key === 'date'
      ? state.date === value
      : key === 'kind' && value === 'all'
        ? selectedFor('kind').size === 0
        : selectedFor(key).has(value);
  }

  function renderableOptions(key) {
    const axis = axes.get(key);
    if (!axis) return [];
    const options = key === 'kind'
      ? [{ value: 'all', label: TEXT.allListings, group: '' }, ...axis.options]
      : axis.options;
    return options;
  }

  function axisSelectionCount(key) {
    if (key === 'date') return state.date === 'upcoming' ? 0 : 1;
    return selectedFor(key).size;
  }

  function renderOption(key, option, count, inputType = 'checkbox') {
    const checked = optionIsSelected(key, option.value);
    const unavailable = count === 0 && !checked;
    const name = key === 'date' ? 'pmd-date' : `pmd-${key}`;
    const id = `pmd-${key}-${option.value}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    return `<label class="pmd-option" for="${escapeHtml(id)}"><input id="${escapeHtml(id)}" type="${inputType}" name="${escapeHtml(name)}" value="${escapeHtml(option.value)}" data-axis="${escapeHtml(key)}" data-value="${escapeHtml(option.value)}"${checked ? ' checked' : ''}${unavailable ? ' disabled' : ''}><span>${escapeHtml(option.label)}</span><span class="pmd-option-count" aria-label="${escapeHtml(TEXT.countLabel(count))}">${count.toLocaleString(UI_LOCALE)}</span></label>`;
  }

  function axisMarkup(key, visibleOptions = null) {
    const axis = axes.get(key);
    if (!axis) return '';
    const options = key === 'kind' && !visibleOptions
      ? [{ value: 'all', label: TEXT.allListings, group: '' }, ...axis.options]
      : (visibleOptions || axis.options);
    const radio = key === 'date' || key === 'kind';
    const rows = options.map(option => renderOption(key, option, optionCount(key, option.value), radio ? 'radio' : 'checkbox')).filter(Boolean);
    if (!rows.length) return '';
    const description = AXIS_HELP[key] || TEXT.genericAxisHelp(axis.label);
    if (key === 'what') {
      const eventRows = options.filter(option => option.value.startsWith('event:')).map(option => renderOption(key, option, optionCount(key, option.value))).filter(Boolean);
      const opportunityRows = options.filter(option => option.value.startsWith('opportunity:')).map(option => renderOption(key, option, optionCount(key, option.value))).filter(Boolean);
      return `<section class="pmd-filter-axis"><h3>${escapeHtml(axis.label)}</h3><p>${escapeHtml(description)}</p><fieldset><legend>${TEXT.chooseTypes}</legend>${eventRows.length ? `<div class="pmd-what-group"><h4>${TEXT.eventsAttend}</h4><div class="pmd-option-list">${eventRows.join('')}</div></div>` : ''}${opportunityRows.length ? `<div class="pmd-what-group"><h4>${TEXT.opportunitiesApply}</h4><div class="pmd-option-list">${opportunityRows.join('')}</div></div>` : ''}</fieldset></section>`;
    }
    return `<section class="pmd-filter-axis"><h3>${escapeHtml(axis.label)}</h3><p>${escapeHtml(description)}</p><fieldset><legend>${radio ? TEXT.chooseOne : TEXT.chooseAny}</legend><div class="pmd-option-list ${key === 'kind' ? 'pmd-purpose-list' : ''}">${rows.join('')}</div></fieldset></section>`;
  }

  function renderCommonFilters() {
    const root = $('#pmdCommonFilters');
    if (!root) return;
    const order = surface === 'monitoring' ? MONITORING_AXES : COMMON_AXES;
    const opened = new Set($$('details[open][data-common-axis]',root).map(item=>item.dataset.commonAxis));
    root.innerHTML = order.map(key => `<details class="pmd-common-axis" data-common-axis="${key}"${opened.has(key) ? ' open' : ''}><summary>${escapeHtml(axisLabel(key))}${axisSelectionCount(key) ? ` (${axisSelectionCount(key)})` : ''}</summary>${axisMarkup(key)}</details>`).join('') + `<details class="pmd-more-places" data-common-axis="places"${opened.has('places') ? ' open' : ''}><summary>${tr('Choose multiple places','Choisir plusieurs lieux')}</summary>${axisMarkup('places')}</details>`;
  }

  function renderResearchFamilies() {
    const commonRoot = $('#pmdResearchCommonFilters');
    if (commonRoot) {
      commonRoot.innerHTML = ['kind','places',...COMMON_AXES].filter(key => axes.has(key)).map(key => axisMarkup(key)).join('');
    }
    const root = $('#pmdResearchFilters');
    if (!root) return;
    const existing = new Map($$('.pmd-research-family', root).map(details => [details.dataset.axis, { open: details.open, userOpen: details.dataset.userOpen === 'true' }]));
    root.innerHTML = RESEARCH_SPECIALIST_ORDER.filter(key => axes.has(key)).map(key => {
      const axis = axes.get(key);
      const options = renderableOptions(key);
      const chosen = axisSelectionCount(key);
      if (!options.length && !chosen) return '';
      const suffix = chosen ? TEXT.selectedSuffix(chosen) : TEXT.optionSuffix(options.length);
      const prior = existing.get(key);
      const open = prior ? prior.open : chosen > 0;
      const userOpen = prior ? prior.userOpen : chosen > 0;
      return `<details class="pmd-research-family" data-axis="${escapeHtml(key)}" data-user-open="${userOpen ? 'true' : 'false'}"${open ? ' open' : ''}><summary><strong>${escapeHtml(axis.label)}</strong><span>${escapeHtml(suffix)}</span></summary><div class="pmd-research-family-body" data-lazy-axis="${escapeHtml(key)}"></div></details>`;
    }).filter(Boolean).join('');
    $$('.pmd-research-family[open]', root).forEach(details => mountResearchFamily(details));
  }

  function mountResearchFamily(details, options = null) {
    const key = details?.dataset.axis;
    const body = details?.querySelector('[data-lazy-axis]');
    if (!key || !body) return;
    const markup = axisMarkup(key, options);
    if (body.dataset.markup === markup) return;
    body.innerHTML = markup;
    body.dataset.markup = markup;
    body.dataset.mounted = 'true';
  }

  function filterResearchFamilies() {
    const input = $('#pmdFacetSearch');
    const status = $('#pmdFacetSearchStatus');
    if (!input || !status) return;
    const needle = normalizeText(input.value);
    const detailsList = $$('.pmd-research-family', $('#pmdResearchFilters'));
    let optionMatches = 0;
    facetSearchUpdating = true;
    for (const details of detailsList) {
      const key = details.dataset.axis;
      const axis = axes.get(key);
      if (!axis) continue;
      const available = renderableOptions(key);
      if (!needle) {
        details.hidden = !available.length;
        const intended = details.dataset.userOpen === 'true';
        details.open = intended;
        if (intended && available.length) mountResearchFamily(details, available);
        continue;
      }
      const familyMatch = normalizeText(axis.label).includes(needle);
      const options = familyMatch ? available : available.filter(option => normalizeText(option.label).includes(needle));
      details.hidden = !options.length;
      details.open = Boolean(options.length);
      if (options.length) {
        optionMatches += options.length;
        mountResearchFamily(details, options);
      }
    }
    facetSearchUpdating = false;
    status.textContent = needle ? TEXT.filterMatches(optionMatches) : '';
  }

  function allSelectedItems() {
    const items = [];
    if (state.scope === 'prompt') items.push({ key: 'scope', value: 'prompt', label: tr('Submission prompts only', 'Consignes de soumission') });
    for (const key of ['promptStatus', 'genre', 'theme']) if (state[key]) items.push({ key, value: state[key], label: `${submissionLabel(key)}: ${submissionValueLabel(key, state[key])}` });
    if (routeScope && !focusedRoute) items.push({ key: 'route', value: routeScope, label: COPY.scope(ROUTE_LABELS[routeScope] || titleCase(routeScope)) });
    if (surface !== 'monitoring' && state.date !== 'upcoming') items.push({ key: 'date', value: state.date, label: `${axisLabel('date')}: ${optionLabel('date', state.date)}` });
    for (const key of RESEARCH_ORDER) {
      for (const value of state.facets[key] || []) items.push({ key, value, label: `${axisLabel(key)}: ${optionLabel(key, value)}` });
    }
    for (const [key, values] of Object.entries(state.facets)) {
      if (RESEARCH_ORDER.includes(key)) continue;
      for (const value of values) items.push({ key, value, label: `${axisLabel(key)}: ${optionLabel(key, value)}` });
    }
    return items;
  }

  function renderSelected() {
    const root = $('#pmdSelected');
    const items = allSelectedItems().filter(item => item.key !== 'kind');
    if (!root) return;
    root.hidden = items.length === 0;
    if (!items.length) {
      root.innerHTML = '';
    } else {
      const visible = items;
      const hiddenCount = items.length - visible.length;
      root.innerHTML = `<strong>${TEXT.selected}</strong>${visible.map(item => `<button type="button" data-action="remove-filter" data-axis="${escapeHtml(item.key)}" data-value="${escapeHtml(item.value)}" aria-label="${escapeHtml(COPY.remove(item.label))}">${escapeHtml(item.label)} <span aria-hidden="true">×</span></button>`).join('')}${hiddenCount ? `<a href="${escapeHtml(targetUrl('research', { page: 1 }))}" data-state-link="research">${escapeHtml(COPY.reviewMore(hiddenCount))}</a>` : ''}<button type="button" data-action="clear-filters">${COPY.clearAll}</button>`;
    }
    const count = countSelections();
    const summary = $('#pmdFilterSummary');
    if (summary) summary.textContent = count ? COPY.filtersSelected(count) : '';
    const filterCount = $('#pmdMobileFilterCount');
    if (filterCount) filterCount.textContent = String(count);
  }

  function setFacet(key, values) {
    state.facets[key] = new Set(asArray(values));
    state.page = 1;
  }

  function taxonomyValuesMatching(key, expression) {
    return axes.get(key)?.options
      .filter(option => expression.test(normalizeText(option.label)) || expression.test(normalizeText(option.value)))
      .map(option => option.value) || [];
  }

  function facetActionCount(key, rawValues) {
    const eligible = events.filter(event => routeMatches(event) && skyPasses(event) && eventMatchesDate(event));
    const selections = { ...state.facets, [key]: new Set(asArray(rawValues)) };
    return eligible.filter(event => CORE.matchesFacets(event, selections)).length;
  }

  function exactFacetIntents(query) {
    const normalized = normalizeText(query);
    if (!normalized) return [];
    const matches = [];
    for (const [key, axis] of axes) {
      if (key === 'date') continue;
      for (const option of axis.options) {
        const aliases = option.aliases?.length ? option.aliases : [option.value, option.label];
        if (!aliases.some(alias => normalizeText(alias) === normalized)) continue;
        matches.push({ key, value: option.value, label: option.label, axis: axis.label, count: facetActionCount(key, [option.value]) });
      }
    }
    return matches.sort((left, right) => right.count - left.count || left.axis.localeCompare(right.axis, UI_LOCALE));
  }

  function renderSearchAssist() {
    const root = $('#pmdSearchAssist');
    if (!root) return;
    const normalized = normalizeText(state.q);
    if (normalized === 'celestial' || normalized === 'celeste') {
      const topics = taxonomyValuesMatching('topics', /astronom|astrolog/);
      const occurrenceCount = facetActionCount('what', ['event:celestial-occurrence']);
      const astronomyCount = facetActionCount('topics', topics);
      const seasonalCount = facetActionCount('what', ['event:seasonal-observance']);
      const ritualCount = facetActionCount('what', ['event:ritual-observance']);
      root.hidden = false;
      root.innerHTML = `<h2>${TEXT.celestialTitle}</h2><div class="pmd-intent-grid">
<section class="pmd-intent"><h3>${TEXT.occurrenceTitle}</h3><p>${TEXT.occurrenceText}</p><div class="pmd-intent-actions"><button type="button" data-intent-axis="what" data-intent-value="event:celestial-occurrence">${TEXT.occurrenceAction} (${occurrenceCount.toLocaleString(UI_LOCALE)})</button></div></section>
<section class="pmd-intent"><h3>${TEXT.astronomyTitle}</h3><p>${TEXT.astronomyText}</p><div class="pmd-intent-actions"><button type="button" data-intent-axis="topics" data-intent-values="${escapeHtml(topics.join(','))}"${topics.length ? '' : ' disabled'}>${TEXT.astronomyAction} (${astronomyCount.toLocaleString(UI_LOCALE)})</button></div></section>
<section class="pmd-intent"><h3>${TEXT.observanceTitle}</h3><p>${TEXT.observanceText}</p><div class="pmd-intent-actions"><button type="button" data-intent-axis="what" data-intent-value="event:seasonal-observance">${TEXT.seasonal} (${seasonalCount.toLocaleString(UI_LOCALE)})</button><button type="button" data-intent-axis="what" data-intent-value="event:ritual-observance">${TEXT.ritual} (${ritualCount.toLocaleString(UI_LOCALE)})</button></div></section>
</div>`;
      return;
    }
    const facetIntents = exactFacetIntents(state.q);
    if (facetIntents.length) {
      root.hidden = false;
      root.innerHTML = `<h2>${TEXT.facetMatch}</h2><p class="pmd-help">${TEXT.suggestionHelp}</p><div class="pmd-intent-actions">${facetIntents.map(item => `<button type="button" data-intent-axis="${escapeHtml(item.key)}" data-intent-value="${escapeHtml(item.value)}"${item.count ? '' : ' disabled'}>${escapeHtml(TEXT.useFacet(item.axis, item.label, item.count))}</button>`).join('')}</div>`;
      return;
    }
    const suggestions = activeQueryMatchCount ? [] : correctionSuggestions(state.q);
    if (suggestions.length) {
      root.hidden = false;
      root.innerHTML = `<h2>${TEXT.spelling}</h2><p class="pmd-help">${TEXT.suggestionHelp}</p><div class="pmd-intent-actions">${suggestions.map(item => `<button type="button" data-correction="${escapeHtml(item.value)}">${escapeHtml(TEXT.searchFor(item.label))}</button>`).join('')}</div>`;
      return;
    }
    root.hidden = true;
    root.innerHTML = '';
  }

  function updateSearchControls() {
    const input = $('#pmdSearch');
    const clear = $('#pmdClearSearch');
    // Preserve a trailing space while the visitor pauses between query words.
    // Only an actual query change (navigation, clearing, suggestion) replaces it.
    if (input && input.value.trim().slice(0, 240) !== state.q) input.value = state.q;
    if (input) input.placeholder = state.scope === 'prompt' ? tr('Search the actual brief: journeys, home, memory…', 'Rechercher dans le texte de l’appel…') : tr('Search titles, people, places, topics…', 'Titres, personnes, lieux, sujets…');
    if (clear) clear.hidden = !state.q;
    const status = $('#pmdSearchStatus');
    if (status) status.textContent = state.q ? (state.scope === 'prompt' ? tr(`Searching briefs for “${state.q}”.`, `Recherche de « ${state.q} » dans les consignes.`) : tr(`Searching for “${state.q}”.`, `Recherche de « ${state.q} ».`)) : '';
    const label = $('#pmdSearchLabel');
    if (label) label.textContent = state.scope === 'prompt' ? tr('Search submission prompts', 'Chercher des consignes') : surface === 'monitoring' ? tr('Search monitored listings', 'Chercher les fiches suivies') : tr('Search the calendar', 'Chercher dans le calendrier');
  }

  function effectiveSort() {
    return state.q && !state.sortExplicit ? 'relevance' : state.sort;
  }

  function compareEvents(left, right, sort = effectiveSort()) {
    if (selectedFor('kind').has('apply') && ['soonest', 'latest'].includes(sort)) {
      const leftDay = decisionDay(left), rightDay = decisionDay(right);
      if (leftDay && rightDay && +leftDay !== +rightDay) return (+leftDay - +rightDay) * (sort === 'latest' ? -1 : 1);
    }
    return CORE.compareRecords(left, right, sort, UI_LOCALE);
  }

  function decisionDay(event) {
    return POLICY.isOpportunity(event) && isDateRange(event) ? event._endDay : event._startDay;
  }

  function groupTitle(group) {
    const representative = group.event || group.parent || group.occurrences?.[0];
    return representative?.series?.title || representative?.title || '';
  }

  function groupSortEvent(group, sort = effectiveSort()) {
    if (group.event) return group.event;
    if (state.date !== 'all' && !group.occurrences.length && nextSeriesOccurrences.has(group.parent?.series?.id)) return nextSeriesOccurrences.get(group.parent.series.id);
    const chronology = ['soonest', 'latest'].includes(sort);
    const candidates = chronology && group.occurrences.length ? group.occurrences : group.events;
    // A series can mix months-long open periods with forthcoming sessions.
    // In a current-date view, place it by its next matching session.
    const forthcoming = chronology && state.date !== 'all'
      ? candidates.filter(event => event._startDay >= (activeToday || calendarToday())) : [];
    const dated = forthcoming.length ? forthcoming : candidates;
    return [...dated].sort((left, right) => compareEvents(left, right, sort))[0] || group.parent || group.occurrences[0];
  }

  function compareGroups(left, right, sort = effectiveSort()) {
    if (sort === 'title') return groupTitle(left).localeCompare(groupTitle(right), UI_LOCALE, { sensitivity: 'base' });
    return compareEvents(groupSortEvent(left, sort), groupSortEvent(right, sort), sort)
      || groupTitle(left).localeCompare(groupTitle(right), UI_LOCALE, { sensitivity: 'base' });
  }

  function buildResultGroups(list) {
    return CORE.groupSeries(list, effectiveSort(), UI_LOCALE, events).sort((left, right) => compareGroups(left, right));
  }

  function applyFiltersAndSort() {
    activeQueryTerms = queryTerms(state.q);
    activeQueryInvalid = queryIsInvalid(state.q, activeQueryTerms);
    activeQueryMatchCount = 0;
    activeToday = calendarToday();
    activeNow = Date.now();
    for (const event of events) event._availability = POLICY.availability(event, activeNow);
    nextSeriesOccurrences = POLICY.nextOccurrences(events, activeNow);
    filteredEvents = [];
    for (const event of events) {
      const match = activeQueryInvalid
        ? { matched: false, score: 0, reason: null }
        : searchMatch(event, activeQueryTerms);
      if (state.q && match.matched) activeQueryMatchCount += 1;
      event._queryMatched = match.matched;
      event._match = match.reason;
      event._matchScore = match.score;
      if (!routeMatches(event) || !skyPasses(event) || !match.matched || !eventMatchesDate(event) || !submissionPasses(event)) continue;
      if (CORE.matchesFacets(event, state.facets)) filteredEvents.push(event);
    }
    filteredEvents = CORE.sortRecords(filteredEvents, effectiveSort(), UI_LOCALE);
    resultGroups = buildResultGroups(filteredEvents);
  }

  function detailHref(event) {
    return `${locale === 'fr' ? '/polymythseminars/fr/events/' : '/polymythseminars/events/'}${encodeURIComponent(event.id)}/?from=${encodeURIComponent(targetUrl())}`;
  }

  // Formatting options are shared by thousands of records and repeated renders.
  const dateFormatters = new Map();
  const savedDisplayCache = new WeakMap();
  function dateFormatter(options) {
    const key = JSON.stringify(options);
    if (!dateFormatters.has(key)) dateFormatters.set(key, new Intl.DateTimeFormat(UI_LOCALE, options));
    return dateFormatters.get(key);
  }

  function savedDisplay(event) {
    if (!savedDisplayCache.has(event)) savedDisplayCache.set(event, {
      date: surface === 'monitoring' ? COPY.datePending : `${displayDate(event)} · ${displayTime(event)}`,
      place: displayPlace(event)
    });
    return savedDisplayCache.get(event);
  }

  function displayDate(event, compact = false) {
    if (event.temporal?.availability === 'rolling') return locale === 'fr' ? 'Soumissions continues' : 'Rolling submissions';
    if (!event._startDay) return COPY.datePending;
    const monthOnly = event.date_precision === 'month';
    const options = monthOnly
      ? { month: 'long', year: 'numeric', timeZone: 'UTC' }
      : compact
        ? { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
        : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
    const formatter = dateFormatter(options);
    const start = formatter.format(event._startDay);
    const value = !event._endDay || isoDay(event._endDay) === isoDay(event._startDay)
      ? start
      : `${start} ${locale === 'fr' ? 'au' : 'to'} ${event.end_date_precision === 'month' ? dateFormatter({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(event._endDay) : formatter.format(event._endDay)}`;
    return event.temporal?.type === 'estimated' || ['estimated', 'approximate'].includes(event.date_precision) ? COPY.estimatedDate(value) : value;
  }

  function displayTime(event) {
    if (event.time_precision === 'all-day') return COPY.allDay;
    if (POLICY.isOpportunity(event) && event.time_precision !== 'exact') {
      const declared = locale === 'fr' ? event.decision?.deadline_clock_fr : event.decision?.deadline_clock;
      return declared || tr('Exact closing time not confirmed', 'Heure limite exacte non confirmée');
    }
    if (event.time_precision === 'not-applicable') return COPY.timeNotApplicable;
    if (event.time_precision === 'unknown') return COPY.timePending;
    const clock = CORE.temporalClock(event.date, event.temporal || {}, UI_LOCALE);
    if (!clock) return COPY.timePending;
    const value = clock.text;
    if (event.time_precision === 'approximate') return COPY.approximateTime(value);
    if (event.time_precision === 'estimated') return COPY.estimatedTime(value);
    return value;
  }

  function displayPlace(event) {
    const venue = event.venue && !event.description.startsWith(event.venue) && event.venue.length < 140 ? event.venue : '';
    const city = event.city && !normalizeText(venue).includes(normalizeText(event.city)) ? event.city : '';
    return [venue, city, event.country].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join(' · ') || COPY.placePending;
  }

  function eventDescription(event) {
    return locale === 'fr' && event.description_fr
      ? [event.description_fr, 'fr-CA']
      : [event.description, event.description_language || 'und'];
  }

  function promptMarkup(item, prompt, inPreview = false) {
    if (!prompt) return '';
    const tag = String(item.prompt_language || '');
    const language = /^[a-z]{2,3}(?:-[a-z]{4})?(?:-[a-z]{2}|-\d{3})?$/iu.test(tag) ? tag : 'und';
    let notice = '';
    if (locale === 'fr' && !/^fr(?:-|$)/iu.test(language)) {
      notice = '<p class="pm-description-language pmd-prompt-language">' +
        (language === 'und' ? 'Langue de la consigne non indiquée.'
          : /^en(?:-|$)/iu.test(language) ? 'Consigne en anglais; traduction française non validée.'
          : 'Traduction française de la consigne non validée.') + '</p>';
    }
    return notice + `<p class="${inPreview ? 'pmd-brief-copy' : 'pmd-card-description'}" lang="${escapeHtml(language)}">${escapeHtml(prompt)}</p>`;
  }

  function descriptionMarkup(event, description, language = event.description_language || 'und') {
    if (!description) return '';
    const notice = locale === 'fr' && !/^fr(?:-|$)/.test(language) ? '<p class="pm-description-language">Description originale; traduction française non validée.</p>' : '';
    return notice + `<p class="pmd-card-description" lang="${escapeHtml(language)}">${escapeHtml(description)}</p>`;
  }

  function eventDomId(event) {
    const safe = String(event.id || event.title).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 90);
    return `pmd-event-${safe || 'listing'}`;
  }

  function trustLine(event) {
    const parts = [];
    if (LIFECYCLE_LABELS[event.lifecycle_status]) parts.push(LIFECYCLE_LABELS[event.lifecycle_status]);
    parts.push(POLICY.evidenceLabel(event, locale));
    if (POLICY.reviewOverdue(event, activeNow)) parts.push(locale === 'fr' ? 'Révision à renouveler' : 'Review overdue');
    if (event.destination_status) parts.push(`${TEXT.link}${locale === 'fr' ? ' :' : ':'} ${DESTINATION_LABELS[event.destination_status] || titleCase(event.destination_status).toLocaleLowerCase(UI_LOCALE)}`);
    const checkedValue = event.checked_on || event.last_checked_at;
    if (checkedValue) {
      const checked = parseDate(checkedValue);
      parts.push(`${COPY.checked} ${checked ? dateFormatter({ month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(checked) : checkedValue}`);
    }
    if (surface === 'monitoring') {
      const review = POLICY.review(event);
      if (review.due_on) parts.push((locale === 'fr' ? 'Révision visée ' : 'Review target ') + review.due_on);
    }
    return parts.join(' · ');
  }

  function eventActions(event) {
    const rendered = [];
    const seen = new Set();
    const addAction = (href, label, className = '') => {
      const url = safeUrl(href);
      if (!url || seen.has(url)) return;
      seen.add(url);
      const external = new URL(url).origin !== window.location.origin;
      rendered.push(`<a class="pm-action${className ? ` ${className}` : ''}" href="${escapeHtml(url)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(label)}${external ? ` <span aria-hidden="true">↗</span><span class="visually-hidden"> (${tr('opens in a new tab','nouvel onglet')})</span>` : ''}<span class="visually-hidden">${TEXT.forTitle}${escapeHtml(event.title)}</span></a>`);
    };
    // Every public record, including an undated monitoring record, owns a
    // stable internal detail route. The payload repeats this as a `details`
    // action so either layer can fail independently without removing the
    // visitor's path; `seen` makes the rendered action singular.
    let externalCount = 0;
    const priority = {application:0, submission:0, registration:1, tickets:1};
    for (const action of asArray(event.actions).filter(action => action?.kind !== 'details').sort((a,b) => (priority[a.kind] ?? 2) - (priority[b.kind] ?? 2))) {
      if (!action || typeof action !== 'object') continue;
      const kind = String(action.kind || 'detail');
      const scope = String(action.scope || '');
      const label = kind === 'detail' && scope === 'series'
        ? COPY.officialSeries
        : kind === 'detail' && scope === 'event'
          ? COPY.officialEvent
          : scope === 'series' && kind === 'source'
            ? COPY.officialSeries
            : (ACTION_LABELS[kind] || titleCase(kind));
      const href = kind === 'details' ? detailHref(event) : action.url;
      const before = rendered.length;
      addAction(href, label, externalCount === 0 ? 'primary-link' : 'pm-source-action');
      if (rendered.length > before) externalCount += 1;
    }
    if (!externalCount && officialUrl(event)) { addAction(officialUrl(event), tr('Official call', 'Appel officiel'), 'primary-link'); externalCount += 1; }
    if (surface === 'monitoring') addAction(`/polymythseminars/watches/${encodeURIComponent(event.id)}.xml`, locale === 'fr' ? 'Suivre (RSS)' : 'Follow updates (RSS)');
    addAction(detailHref(event), tr('Full calendar record','Fiche complète'));
    return `${externalCount ? '' : `<p class="pmd-link-missing">${COPY.noVerifiedLink}</p>`}<div class="pmd-card-actions pm-card-actions">${rendered.join('')}</div>`;
  }

  function decisionSummary(event) {
    if (!event.decision) return '';
    const pairs = [['eligibility', locale === 'fr' ? 'Admissibilité' : 'Eligibility'], ['cost', locale === 'fr' ? 'Frais' : 'Cost']];
    const parts = pairs.map(([key,label]) => {
      const value = (locale === 'fr' && event.decision[key+'_fr']) || event.decision[key];
      return value ? `<span><strong>${label}</strong> ${escapeHtml(value)}</span>` : '';
    }).filter(Boolean);
    return parts.length ? `<p class="pmd-decision">${parts.join(' · ')}</p>` : '';
  }

  function previewButton(event) {
    return `<button type="button" class="pmd-row-preview" data-preview="${escapeHtml(event.id)}" aria-label="${escapeHtml(tr('Preview: ','Aperçu : ') + sourceTitleWithUtc(event))}">${tr('Preview','Aperçu')}</button>`;
  }

  function rowDate(event) {
    if (event.temporal?.availability === 'rolling') return tr('Rolling','En continu');
    if (surface === 'monitoring') return LIFECYCLE_LABELS[event.lifecycle_status] || COPY.datePending;
    return POLICY.isOpportunity(event) && isDateRange(event) ? tr('Closes ','Clôture ') + dateFormatter({month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(event._endDay) : displayDate(event,true);
  }

  function rowContent(event) {
    const showPrompt = hasPrompt(event);
    const [text, language] = showPrompt ? [event.submission.prompt, null] : eventDescription(event);
    const excerpt = text.length > 190 ? text.slice(0,187).trim() + '…' : text;
    const reason = state.q && event._match ? `<p class="pmd-match-reason">${escapeHtml((event._match.translated ? COPY.translatedMatched : COPY.matched)(event._match.field,event._match.source))}</p>` : '';
    return `<p class="pmd-card-meta">${escapeHtml([event.speaker_or_director,displayPlace(event)].filter(Boolean).join(' · '))}</p>${showPrompt ? promptMarkup(event.submission,excerpt) : descriptionMarkup(event,excerpt,language)}${reason}`;
  }

  function eventCard(event) {
    return `<article class="pmd-card pm-event-card" data-event-id="${escapeHtml(event.id)}" id="${escapeHtml(eventDomId(event))}"><div class="pmd-card-date"><strong>${escapeHtml(rowDate(event))}</strong><span>${escapeHtml(displayTime(event))}</span></div><div class="pmd-card-main"><h3 lang="${escapeHtml(eventLanguage(event))}">${titleMarkup(event)}</h3>${rowContent(event)}</div>${previewButton(event)}</article>`;
  }

  function seriesCard(group) {
    const event = (!group.occurrences.length && group.parent) || groupSortEvent(group) || group.parent || group.occurrences[0];
    if (!event) return '';
    const title = selectedFor('kind').has('apply') ? event.title : event.series?.title || event.title;
    const total = Math.max(Number(event.series?.occurrence_count) || 0,group.occurrences.length);
    const count = group.occurrences.length < total ? COPY.matchingOccurrences(group.occurrences.length,total) : COPY.seriesOccurrences(total);
    return `<article class="pmd-card pmd-series-card pm-event-card" data-event-id="${escapeHtml(event.id)}"><div class="pmd-card-date"><strong>${escapeHtml(rowDate(event))}</strong><span>${escapeHtml(count)}</span></div><div class="pmd-card-main"><h3>${titleMarkup(event,title)}</h3>${rowContent(event)}</div>${previewButton(event)}</article>`;
  }

  function chronologyHeading(group) {
    const representative = groupSortEvent(group, effectiveSort());
    if (!representative?._startDay) return TEXT.dateConfirm;
    return dateFormatter({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(selectedFor('kind').has('apply') ? decisionDay(representative) : representative._startDay);
  }

  function renderPagination(totalPages) {
    const nav = $('#pmdPagination');
    if (!nav) return;
    if (totalPages <= 1 || state.view === 'calendar') {
      nav.hidden = true;
      nav.innerHTML = '';
      return;
    }
    nav.hidden = false;
    const pages = new Set([1, totalPages, state.page - 2, state.page - 1, state.page, state.page + 1, state.page + 2]);
    const chosen = [...pages].filter(page => page >= 1 && page <= totalPages).sort((left, right) => left - right);
    const items = [];
    if (state.page > 1) items.push(`<a href="${escapeHtml(targetUrl(surface, { page: state.page - 1 }))}" data-page="${state.page - 1}" rel="prev">${COPY.previous}</a>`);
    let prior = 0;
    for (const page of chosen) {
      if (prior && page - prior > 1) items.push('<span aria-hidden="true">…</span>');
      items.push(page === state.page ? `<span aria-current="page">${COPY.page(page)}</span>` : `<a href="${escapeHtml(targetUrl(surface, { page }))}" data-page="${page}">${COPY.page(page)}</a>`);
      prior = page;
    }
    if (state.page < totalPages) items.push(`<a href="${escapeHtml(targetUrl(surface, { page: state.page + 1 }))}" data-page="${state.page + 1}" rel="next">${COPY.next}</a>`);
    nav.innerHTML = items.join('');
  }

  function renderList() {
    const root = $('#pmdList');
    if (!root) return;
    const ongoing = state.date === 'all' || state.q || selectedFor('kind').has('apply') ? [] : resultGroups.filter(group => {
      const candidates = group.occurrences?.length ? group.occurrences : group.events;
      return candidates.every(event => event.temporal?.availability !== 'rolling' && isDateRange(event) && event._startDay < (activeToday || calendarToday()));
    });
    const rolling = resultGroups.filter(group => group.events.every(event => event.temporal?.availability === 'rolling'));
    const inactiveWatches = surface === 'monitoring' ? resultGroups.filter(group => group.events.every(event => ['paused','registration-closed','archived','superseded','cancelled'].includes(event.lifecycle_status))) : [];
    const datedGroups = resultGroups.filter(group => !ongoing.includes(group) && !rolling.includes(group) && !inactiveWatches.includes(group));
    const page = CORE.paginate(datedGroups, state.page, PAGE_SIZE);
    const totalPages = page.pages;
    state.page = page.page;
    const start = page.start;
    const pageGroups = page.items;
    if (!pageGroups.length) {
      root.innerHTML = `<div class="pmd-empty"><h3>${COPY.noResults}</h3><p>${COPY.noResultsHelp}</p><button type="button" data-action="clear-all">${COPY.clearAll}</button></div>`;
    } else {
      const chronology = ['soonest', 'latest'].includes(effectiveSort());
      let lastHeading = '';
      root.innerHTML = pageGroups.map(group => {
        const heading = chronology ? chronologyHeading(group) : '';
        const header = heading && heading !== lastHeading ? `<h3 class="pmd-month-heading">${escapeHtml(heading)}</h3>` : '';
        lastHeading = heading || lastHeading;
        return `${header}${group.type === 'series' ? seriesCard(group) : eventCard(group.event)}`;
      }).join('');
    }
    if (ongoing.length) {
      const label = locale === 'fr' ? 'En cours et périodes ouvertes' : 'Ongoing events and open periods';
      if (!pageGroups.length) root.innerHTML = '';
      root.insertAdjacentHTML('beforeend', `<details class="pmd-ongoing"><summary>${label} (${ongoing.length})</summary>${ongoing.map(group => group.type === 'series' ? seriesCard(group) : rangeList([group.event])).join('')}</details>`);
    }
    if (rolling.length) {
      if (!pageGroups.length && !ongoing.length) root.innerHTML = '';
      root.insertAdjacentHTML('beforeend', `<details class="pmd-ongoing"${state.q || selectedFor('kind').has('apply') ? ' open' : ''}><summary>${locale === 'fr' ? 'Soumissions continues sans date limite fixe' : 'Rolling submissions without a fixed deadline'} (${rolling.length})</summary>${rolling.map(group => group.type === 'series' ? seriesCard(group) : eventCard(group.event)).join('')}</details>`);
    }
    if (inactiveWatches.length) root.insertAdjacentHTML('beforeend', `<details class="pmd-ongoing"${state.q ? ' open' : ''}><summary>${locale === 'fr' ? 'Programmes en pause ou clos' : 'Paused or closed programmes'} (${inactiveWatches.length})</summary>${inactiveWatches.map(group => group.type === 'series' ? seriesCard(group) : eventCard(group.event)).join('')}</details>`);
    renderPagination(totalPages);
    const first = resultGroups.length ? start + 1 : 0;
    const last = page.end;
    $('#pmdLiveStatus').textContent = [datedGroups.length ? COPY.showing(start + 1, last, datedGroups.length) : '', ongoing.length ? `${ongoing.length} ${locale === 'fr' ? 'périodes en cours' : 'ongoing ranges'}` : '', rolling.length ? `${rolling.length} ${locale === 'fr' ? 'soumissions continues' : 'rolling submissions'}` : ''].filter(Boolean).join(' · ') || COPY.noResults;
  }

  function calendarMonth() {
    if (state.month) {
      const [year, month] = state.month.split('-').map(Number);
      if (year >= 1900 && month >= 1 && month <= 12) return new Date(Date.UTC(year, month - 1, 1, 12));
    }
    const firstDated = [...calendarVisibleEvents()].sort((a,b) => decisionDay(a)-decisionDay(b))[0];
    const basis = state.date === 'all' ? (firstDated ? decisionDay(firstDated) : calendarToday()) : calendarToday();
    state.month = monthValue(basis);
    return new Date(Date.UTC(basis.getUTCFullYear(), basis.getUTCMonth(), 1, 12));
  }

  function calendarEventLink(event) {
    return `<div class="pmd-calendar-entry">${titleMarkup(event)}${POLICY.isOpportunity(event) ? `<small>${tr('Deadline','Date limite')}</small>` : ''}${previewButton(event)}</div>`;
  }

  function eventOccursOnDay(event, day) {
    return event.series?.role !== 'parent'
      && Boolean(event._startDay)
      && event.temporal?.availability !== 'rolling'
      && (!isDateRange(event) || POLICY.isOpportunity(event))
      && dayInSelectedWindow(day)
      && isoDay(decisionDay(event)) === isoDay(day);
  }

  function isDateRange(event) {
    return Boolean(event._startDay && event._endDay && event._endDay > event._startDay);
  }

  function dayInSelectedWindow(day) {
    if (state.date === 'all') return true;
    const today = activeToday || calendarToday();
    if (day < today) return false;
    const days = { today: 1, '7d': 7, '30d': 30 }[state.date];
    return !days || day < addDays(today, days);
  }

  function rangeList(list) {
    return `<ul class="pmd-range-list">${list.map(event => `<li>${calendarEventLink(event)}<p>${escapeHtml(displayDate(event))}</p></li>`).join('')}</ul>`;
  }

  function calendarDayEvents(day) {
    return CORE.sortRecords(filteredEvents.filter(event => eventOccursOnDay(event, day)), 'soonest', UI_LOCALE);
  }

  function calendarVisibleEvents() {
    return filteredEvents.filter(event => event.series?.role !== 'parent' && event._startDay && event.temporal?.availability !== 'rolling');
  }

  function calendarMonthEvents(month = calendarMonth()) {
    const monthEnd = addMonths(month, 1);
    const today = activeToday || calendarToday();
    const days = { today: 1, '7d': 7, '30d': 30 }[state.date];
    if (state.date !== 'all' && (monthEnd <= today || (days && month >= addDays(today, days)))) return [];
    return calendarVisibleEvents().filter(event => POLICY.isOpportunity(event)
      ? decisionDay(event) >= month && decisionDay(event) < monthEnd && dayInSelectedWindow(decisionDay(event))
      : event._startDay < monthEnd && (event._endDay || event._startDay) >= month);
  }

  function emptyMonthMarkup(title) {
    const next = [...calendarVisibleEvents()].filter(event => decisionDay(event) >= addMonths(calendarMonth(),1)).sort((a,b) => decisionDay(a)-decisionDay(b))[0];
    return `<div class="pmd-empty"><h3>${escapeHtml(TEXT.emptyMonth(title))}</h3><p>${tr('Your current filters are still applied.', 'Vos filtres sont toujours actifs.')}</p>${next ? `<button type="button" data-next-month="${monthValue(decisionDay(next))}">${tr('Next matching month', 'Prochain mois correspondant')}</button>` : ''}<button type="button" data-action="clear-filters">${tr('Clear filters', 'Effacer les filtres')}</button></div>`;
  }

  function renderCalendar(focusDay = '') {
    const root = $('#pmdCalendar');
    if (!root) return;
    const month = calendarMonth();
    state.month = monthValue(month);
    const title = dateFormatter({ month: 'long', year: 'numeric', timeZone: 'UTC' }).format(month);
    const monthCount = calendarMonthEvents(month).length;
    const overallCount = calendarVisibleEvents().length;
    const calendarSummary = COPY.calendarShowing(monthCount, overallCount, title);
    const firstCell = addDays(month, -month.getUTCDay());
    const today = calendarToday();
    const weekdayNames = Array.from({ length: 7 }, (_, index) => dateFormatter({ weekday: 'long', timeZone: 'UTC' }).format(addDays(new Date(Date.UTC(2026, 7, 2, 12)), index)));
    const weeks = [];
    const agenda = [];
    for (let week = 0; week < 6; week += 1) {
      const cells = [];
      for (let weekday = 0; weekday < 7; weekday += 1) {
        const day = addDays(firstCell, week * 7 + weekday);
        const key = isoDay(day);
        const dayEvents = calendarDayEvents(day);
        const expanded = expandedDays.has(key);
        const visible = expanded ? dayEvents : dayEvents.slice(0, 3);
        const classes = [day.getUTCMonth() !== month.getUTCMonth() ? 'pmd-outside' : '', key === isoDay(today) ? 'pmd-today' : ''].filter(Boolean).join(' ');
        const label = dateFormatter({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(day);
        cells.push(`<td class="${classes}" data-calendar-day="${key}"><time class="pmd-calendar-day-number" datetime="${key}" aria-label="${escapeHtml(label)}">${day.getUTCDate()}</time>${dayEvents.length ? `<ul class="pmd-calendar-events">${visible.map(event => `<li>${calendarEventLink(event)}</li>`).join('')}</ul>` : ''}${dayEvents.length > 3 ? `<button class="pmd-calendar-more" type="button" data-action="toggle-day" data-value="${key}" aria-expanded="${expanded}" aria-label="${escapeHtml(expanded ? `${COPY.showFewerDay} ${TEXT.onDate} ${label}` : `${COPY.showMoreDay(dayEvents.length - 3)} ${TEXT.onDate} ${label}`)}">${escapeHtml(expanded ? COPY.showFewerDay : COPY.showMoreDay(dayEvents.length - 3))}</button>` : ''}</td>`);
        if (day.getUTCMonth() === month.getUTCMonth() && dayEvents.length) {
          agenda.push(`<section class="pmd-agenda-day"><h4><time datetime="${key}">${escapeHtml(label)}</time></h4><ul>${dayEvents.map(event => `<li>${calendarEventLink(event)}</li>`).join('')}</ul></section>`);
        }
      }
      weeks.push(`<tr>${cells.join('')}</tr>`);
    }
    const ranges = calendarMonthEvents(month).filter(event => isDateRange(event) && !POLICY.isOpportunity(event));
    const rangeSection = ranges.length ? `<details class="pmd-ongoing"><summary>${locale === 'fr' ? 'Périodes en cours ce mois-ci' : 'Date ranges this month'} (${ranges.length})</summary><p>${locale === 'fr' ? 'Consultez la fiche pour les séances et heures d’ouverture.' : 'Open a listing for individual sessions and opening hours.'}</p>${rangeList(ranges)}</details>` : '';
    root.innerHTML = `${rangeSection}${!monthCount ? emptyMonthMarkup(title) : ''}<div class="pmd-calendar-head"><div class="pmd-calendar-nav"><button type="button" data-action="calendar-previous" aria-label="${COPY.previousMonth}">${COPY.previous}</button><button class="pmd-calendar-today" type="button" data-action="calendar-today">${COPY.today}</button></div><h3><label for="pmdMonthJump" class="visually-hidden">${tr('Jump to month', 'Choisir un mois')}</label><input type="month" id="pmdMonthJump" value="${state.month}" aria-label="${tr('Jump to month', 'Choisir un mois')}"></h3><div class="pmd-calendar-nav"><button type="button" data-action="calendar-next" aria-label="${COPY.nextMonth}">${COPY.next}</button></div></div><div class="pmd-calendar-table-wrap"><table class="pmd-calendar-table"><caption class="visually-hidden">${escapeHtml(TEXT.calendarCaption(title))}</caption><thead><tr>${weekdayNames.map(name => `<th scope="col">${escapeHtml(name)}</th>`).join('')}</tr></thead><tbody>${weeks.join('')}</tbody></table></div><div class="pmd-calendar-agenda" aria-label="${escapeHtml(`${title} ${locale === 'fr' ? 'ordre du jour' : 'agenda'}`)}">${agenda.length ? agenda.join('') : ranges.length ? `<p class="pmd-help">${locale === 'fr' ? 'Les périodes figurent ci-dessus; aucune séance distincte n’est publiée pour cette vue.' : 'Date ranges are listed above; no individual sessions are listed in this view.'}</p>` : ''}</div>`;
    renderPagination(1);
    $('#pmdLiveStatus').textContent = calendarSummary;
    if (focusDay) restoreFocus({ action: 'toggle-day', value: focusDay }, '#pmdCalendar h3');
  }

  function renderResults() {
    const list = $('#pmdList');
    const calendar = $('#pmdCalendar');
    const inCalendar = state.view === 'calendar' && surface !== 'monitoring';
    const visibleCount = filteredEvents.length;
    if (list) list.hidden = inCalendar;
    if (calendar) calendar.hidden = !inCalendar;
    if (inCalendar) renderCalendar();
    else renderList();
    const fallback = $('#pmdFallback'); if (fallback) fallback.hidden = true;
    const title = $('#pmdResultsTitle');
    if (title) title.textContent = surface === 'monitoring' ? TEXT.monitored : inCalendar ? TEXT.calendarResults : TEXT.listings;
    const count = $('#pmdResultsCount');
    if (count) count.textContent = COPY.compactResults(resultGroups.length);
    const note = $('#pmdCountNote');
    if (note) {
      const parents = filteredEvents.filter(event => event.series?.role === 'parent').length;
      const rolling = filteredEvents.filter(event => event.temporal?.availability === 'rolling').length;
      note.textContent = inCalendar ? (parents || rolling ? tr('Series headers and rolling calls appear in List view.', 'Les séries et appels continus figurent dans la liste.') : '')
        : ''; 
    }
    const preview = $('#pmdFilterPreview');
    if (preview) preview.textContent = COPY.results(visibleCount);
    const mobile = $('#pmdMobileResults');
    if (mobile) {
      mobile.textContent = COPY.compactResults(visibleCount);
      mobile.setAttribute('aria-label', COPY.viewResults(visibleCount));
    }
    const sort = $('#pmdSort');
    if (sort) sort.value = effectiveSort();
    const relevanceOption = sort?.querySelector('option[value="relevance"]');
    if (relevanceOption) {
      relevanceOption.hidden = !state.q;
      relevanceOption.disabled = !state.q;
    }
    const sortControl = $('#pmdSortControl');
    if (sortControl) sortControl.hidden = inCalendar;
    if (sort) sort.disabled = inCalendar;
    $$('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === state.view)));
    // Geometry and other listeners need the final layout, including removal
    // of the static fallback and the current result controls.
    const searchLabel = [
      routeScope ? ROUTE_LABELS[routeScope] || titleCase(routeScope) : '',
      state.q ? `“${state.q}”` : '',
      surface === 'monitoring' ? TEXT.dateConfirm : optionLabel('date', state.date),
      ...allSelectedItems().filter(item => !['date', 'route'].includes(item.key)).map(item => item.label)
    ].filter(Boolean).join(' · ');
    const shell = $('.pmd-shell');
    if (shell) shell.dataset.savedSearchLabel = searchLabel;
    const detailBase = locale === 'fr' ? '/polymythseminars/fr/events/' : '/polymythseminars/events/';
    const returnQuery = `?from=${encodeURIComponent(targetUrl())}`;
    document.dispatchEvent(new CustomEvent('polymythcal:results', { detail: {
      catalogue: events.map(event => ({ id: event.id, title: event.title,
        official_href: officialUrl(event),
        href: `${detailBase}${encodeURIComponent(event.id)}/${returnQuery}`,
        // Only visible or saved records need a formatted description.
        get date() { return savedDisplay(event).date; },
        get place() { return savedDisplay(event).place; } }))
    } }));
  }

  function renderAll({ history = 'replace', focus = null } = {}) {
    if (loadFailed) return;
    if (!state.q && state.sort === 'relevance') {
      state.sort = surface === 'monitoring' ? 'checked' : 'soonest';
      state.sortExplicit = false;
    }
    applyFiltersAndSort();
    optionCounts.clear();
    eligibleForCounts = null;
    if (surface === 'research') {
      renderResearchFamilies();
      if ($('#pmdFacetSearch')?.value) filterResearchFamilies();
    }
    else renderCommonFilters();
    renderSelected();
    renderQuickControls();
    renderResults();
    renderSearchAssist();
    updateSearchControls();
    writeUrl(history);
    if (focus) restoreFocus(focus);
  }

  function clearFilters(includeSearch = false) {
    window.clearTimeout(searchTimer);
    state.facets = Object.create(null);
    state.purpose=''; state.sky='occurrences';
    state.scope = 'all'; state.promptStatus = ''; state.genre = ''; state.theme = '';
    state.kindExplicitAll = localAgenda;
    if (!focusedRoute) routeScope = '';
    if (['attend', 'apply'].includes(defaultContent)) selectedFor('kind').add(defaultContent);
    state.date = surface === 'monitoring' ? 'all' : 'upcoming';
    state.page = 1;
    state.month = '';
    expandedDays.clear();
    if (includeSearch) { state.q = ''; if ($('#pmdSearch')) $('#pmdSearch').value = ''; }
  }

  function handleFilterChange(input) {
    const key = input.dataset.axis;
    const value = input.dataset.value;
    const token = focusToken(input);
    if (key === 'date') { state.date = value; state.month = ''; }
    else if (key === 'kind') {
      state.purpose='';
      if (value !== 'apply') { state.scope = 'all'; state.promptStatus = ''; state.genre = ''; state.theme = ''; }
      if (value === 'all') {
        selectedFor('kind').clear();
        state.kindExplicitAll = true;
      } else {
        state.kindExplicitAll = false;
        setFacet('kind', [value]);
      }
    }
    else if (input.checked) selectedFor(key).add(value);
    else selectedFor(key).delete(value);
    state.page = 1;
    renderAll({ history: 'push', focus: token });
  }

  function moveCalendar(amount) {
    const current = calendarMonth();
    const next = addMonths(current, amount);
    state.month = monthValue(next);
    state.page = 1;
    renderAll({ history: 'push', focus: { action: amount < 0 ? 'calendar-previous' : 'calendar-next' } });
  }

  function bindEvents() {
    const searchHelp = $('#pmdSearchHelp');
    if (searchHelp && !searchHelp.dataset.bilingualExplained) {
      searchHelp.append(' ' + tr('Some search terms match their French or English equivalent. Quoted phrases and explicit title or description searches stay literal.', 'Certains termes de recherche trouvent leur équivalent français ou anglais. Les expressions entre guillemets et les recherches limitées au titre ou à la description restent littérales.'));
      searchHelp.dataset.bilingualExplained = 'true';
    }
    document.addEventListener('keydown', event => {
      if (event.key !== '/' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement || event.target?.isContentEditable) return;
      event.preventDefault();
      $('#pmdSearch')?.focus();
    });
    $('#pmdSearch')?.addEventListener('input', event => {
      window.clearTimeout(searchTimer);
      state.q = event.target.value.trim().slice(0, 240);
      state.page = 1;
      searchTimer = window.setTimeout(() => {
        renderAll({ history: 'replace' });
      }, 180);
    });
    $('#pmdSearch')?.addEventListener('search', event => {
      window.clearTimeout(searchTimer);
      state.q = event.target.value.trim().slice(0, 240);
      state.page = 1;
      renderAll({ history: 'push' });
    });
    $('#pmdClearSearch')?.addEventListener('click', () => {
      window.clearTimeout(searchTimer);
      state.q = '';
      state.page = 1;
      $('#pmdSearch').value = '';
      renderAll({ history: 'push' });
      $('#pmdSearch').focus();
    });
    $('#pmdSort')?.addEventListener('change', event => {
      state.sort = validSort(event.target.value);
      state.sortExplicit = true;
      state.page = 1;
      renderAll({ history: 'push', focus: focusToken(event.target) });
    });
    $('#pmdFacetSearch')?.addEventListener('input', filterResearchFamilies);

    document.addEventListener('change', event => {
      if (event.target.matches('[data-sky-select]')) { setSkyCategory(event.target.value); return; }
      if (event.target.matches('[data-scope-select]')) { state.scope=event.target.value; if (state.scope==='prompt' && state.promptStatus==='unknown') state.promptStatus=''; state.page=1; renderAll({history:'push',focus:{id:'pmdScopeSelect'}}); return; }
      const quick = event.target.closest('[data-quick-axis]');
      if (quick) {
        if (quick.value === '__multiple') return;
        if (quick.dataset.quickAxis === 'date') { state.date = quick.value; state.month = ''; }
        else setFacet(quick.dataset.quickAxis, quick.value ? [quick.value] : []);
        state.page = 1;
        renderAll({ history: 'push', focus: focusToken(quick) });
        return;
      }
      const submission = event.target.closest('[data-submission-filter]');
      if (submission) {
        state[submission.dataset.submissionFilter] = submission.value;
        if (state.promptStatus === 'unknown') state.scope = 'all';
        state.page = 1;
        renderAll({ history: 'push', focus: focusToken(submission) });
        return;
      }
      const month = event.target.closest('#pmdMonthJump');
      if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month.value)) {
        state.month = month.value;
        renderAll({ history: 'push', focus: focusToken(month) });
        return;
      }
      const input = event.target.closest('input[data-axis][data-value]');
      if (input) handleFilterChange(input);
    });
    document.addEventListener('toggle', event => {
      const details = event.target.closest?.('.pmd-research-family');
      if (!details) return;
      if (!facetSearchUpdating && event.isTrusted) details.dataset.userOpen = String(details.open);
      if (details.open && !details.querySelector('[data-lazy-axis]')?.dataset.mounted) mountResearchFamily(details);
    }, true);
    document.addEventListener('click', event => {
      const nextMonth = event.target.closest('[data-next-month]');
      if (nextMonth) {
        state.month = nextMonth.dataset.nextMonth;
        renderAll({ history: 'push', focus: { id: 'pmdMonthJump' } });
        return;
      }
      const close = event.target.closest('[data-close-preview]');
      if (close) { $('#pmdPreview')?.close(); return; }
      const preview = event.target.closest('[data-preview]');
      if (preview) { openPreview(preview.dataset.preview, preview); return; }
      const purpose = event.target.closest('[data-purpose]');
      if (purpose) { setPurpose(purpose.dataset.purpose); return; }
      const scope = event.target.closest('[data-search-scope]');
      if (scope) {
        state.scope = scope.dataset.searchScope;
        if (state.scope === 'prompt' && state.promptStatus === 'unknown') state.promptStatus = '';
        state.page = 1;
        renderAll({ history: 'push' });
        $('#pmdSearch')?.focus();
        return;
      }
      const skyQuery = event.target.closest('[data-sky-query]');
      if (skyQuery) {
        state.q = skyQuery.dataset.skyQuery;
        state.page = 1;
        renderAll({ history: 'push' });
        $('#pmdResultsTitle')?.focus();
        return;
      }
      const sky = event.target.closest('[data-sky-topic]');
      if (sky) {
        state.q = ''; setFacet('what', []); setFacet('topics', []);
        if (sky.dataset.skyTopic === 'observances') setFacet('what', ['event:seasonal-observance', 'event:ritual-observance']);
        else setFacet('topics', taxonomyValuesMatching('topics', sky.dataset.skyTopic === 'astrology' ? /astrolog/ : /astronom/));
        renderAll({ history: 'push' });
        $('#pmdResultsTitle')?.focus();
        return;
      }
      const pageLink = event.target.closest('#pmdPagination a[data-page]');
      if (pageLink) {
        event.preventDefault();
        state.page = Number(pageLink.dataset.page);
        renderAll({ history: 'push' });
        $('#pmdResultsTitle')?.focus();
        return;
      }
      const view = event.target.closest('[data-view]');
      if (view) {
        state.view = view.dataset.view === 'calendar' ? 'calendar' : 'list';
        state.page = 1;
        renderAll({ history: 'push', focus: focusToken(view) });
        return;
      }
      const correction = event.target.closest('[data-correction]');
      if (correction) {
        state.q = correction.dataset.correction;
        state.page = 1;
        renderAll({ history: 'push' });
        $('#pmdSearch')?.focus();
        return;
      }
      const intent = event.target.closest('[data-intent-axis][data-intent-value], [data-intent-axis][data-intent-values]');
      if (intent) {
        state.q = '';
        const values = String(intent.dataset.intentValues || intent.dataset.intentValue || '').split(',').filter(Boolean);
        setFacet(intent.dataset.intentAxis, values);
        renderAll({ history: 'push' });
        $('#pmdResultsTitle')?.focus();
        return;
      }
      const action = event.target.closest('[data-action]');
      if (!action) return;
      if (action.dataset.action === 'remove-filter') {
        const key = action.dataset.axis;
        if (key === 'route' && !focusedRoute) routeScope = '';
        else if (key === 'scope') state.scope = 'all';
        else if (['promptStatus', 'genre', 'theme'].includes(key)) state[key] = '';
        else if (key === 'date') state.date = 'upcoming';
        else {
          selectedFor(key).delete(action.dataset.value);
          if (key === 'kind' && !selectedFor(key).size) { state.scope = 'all'; state.promptStatus = ''; state.genre = ''; state.theme = ''; }
          if (key === 'kind' && selectedFor(key).size === 0 && ['attend', 'apply'].includes(defaultContent)) state.kindExplicitAll = true;
        }
        state.page = 1;
        renderAll({ history: 'push', focus: { action: 'remove-filter' } });
      } else if (action.dataset.action === 'clear-filters') {
        clearFilters(false);
        renderAll({ history: 'push', focus: { action: 'clear-filters' } });
      } else if (action.dataset.action === 'clear-all') {
        clearFilters(true);
        renderAll({ history: 'push' });
        $('#pmdSearch')?.focus();
      } else if (action.dataset.action === 'calendar-previous') moveCalendar(-1);
      else if (action.dataset.action === 'calendar-next') moveCalendar(1);
      else if (action.dataset.action === 'calendar-today') {
        state.month = monthValue(calendarToday());
        renderAll({ history: 'push', focus: { action: 'calendar-today' } });
      } else if (action.dataset.action === 'toggle-day') {
        const key = action.dataset.value;
        if (expandedDays.has(key)) expandedDays.delete(key); else expandedDays.add(key);
        renderCalendar(key);
      }
    });

    $('#pmdFiltersToggle')?.addEventListener('click', event => {
      const drawer = $('#pmdFilterDrawer') || $('#pmdResearchCommonDrawer');
      if (!drawer) return;
      drawer.hidden=false; drawer.open=!drawer.open; drawer.hidden=!drawer.open;
      event.currentTarget.setAttribute('aria-expanded',String(drawer.open));
    });
    for (const drawer of [$('#pmdFilterDrawer'),$('#pmdResearchCommonDrawer')].filter(Boolean)) drawer.addEventListener('toggle',()=>{ drawer.hidden=!drawer.open; $('#pmdFiltersToggle')?.setAttribute('aria-expanded',String(drawer.open)); });
    $('#pmdMobileFilters')?.addEventListener('click', event => {
      if (surface === 'research') {
        const common = $('#pmdResearchCommonDrawer');
        if (common) {
          common.open = true;
          common.scrollIntoView({ block: 'start' });
          common.querySelector('input')?.focus() || common.querySelector('summary')?.focus();
        }
        return;
      }
      const drawer = $('#pmdFilterDrawer');
      if (!drawer) return;
      drawer.open = !drawer.open;
      event.currentTarget.setAttribute('aria-expanded', String(drawer.open));
      if (drawer.open) drawer.querySelector('input')?.focus();
    });
    $('#pmdMobileResults')?.addEventListener('click', () => {
      const drawer = $('#pmdFilterDrawer');
      if (drawer) drawer.open = false;
    });
    $('#pmdFilterDrawer')?.addEventListener('toggle', event => {
      $('#pmdMobileFilters')?.setAttribute('aria-expanded', String(event.target.open));
    });
    $('#pmdShare')?.addEventListener('click', async () => {
      const share = { title: document.title, url: window.location.href };
      try {
        if (navigator.share) await navigator.share(share);
        else await navigator.clipboard.writeText(share.url);
        $('#pmdLiveStatus').textContent = navigator.share ? TEXT.shareOpened : TEXT.copied;
        document.dispatchEvent(new CustomEvent('polymythcal:notice',{detail:{message:navigator.share ? TEXT.shareOpened : TEXT.copied}}));
      } catch (error) {
        if (error?.name !== 'AbortError') { $('#pmdLiveStatus').textContent=TEXT.copyFailed; document.dispatchEvent(new CustomEvent('polymythcal:notice',{detail:{message:TEXT.copyFailed}})); }
      }
    });
    window.addEventListener('popstate', () => {
      const focus = focusToken();
      if (urlNeedsResearchProjection() && !RESEARCH_ONLY_AXES.some(key => axes.has(key))) {
        loadData();
        return;
      }
      readStateFromUrl();
      renderAll({ history: 'replace', focus });
    });
  }

  function validatePayload(candidate) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) throw new Error('Discovery payload is not an object');
    const expectedSchema = surface === 'monitoring' ? 'polymythcal-watchlist-v2' : 'polymythcal-discovery-v2';
    const schema = candidate._schema || candidate.schema;
    if (schema !== expectedSchema) throw new Error(`Unexpected discovery schema: ${String(schema || 'missing')}`);
    const collection = surface === 'monitoring' ? candidate.items : candidate.events;
    if (!Array.isArray(collection)) throw new Error('Discovery payload has no public collection');
    if (!Number.isInteger(candidate.count) || candidate.count !== collection.length) throw new Error('Discovery payload count does not match its public collection');
    const seen = new Set();
    for (const item of collection) {
      const id = String(item?.id || '').trim();
      if (!id || seen.has(id)) throw new Error('Discovery payload has an empty or duplicate listing id');
      seen.add(id);
      if (item.content_language && !/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(String(item.content_language))) throw new Error(`Listing ${id} has an invalid content language`);
      if (!item.facets || typeof item.facets !== 'object' || Array.isArray(item.facets)) throw new Error(`Listing ${id} has no safe facet projection`);
      for (const key of REQUIRED_PUBLIC_FACETS) {
        if (!Array.isArray(item.facets[key])) throw new Error(`Listing ${id} is missing the canonical ${key} facet`);
      }
      for (const key of ['kind', 'what', 'places', 'formats', 'statuses']) {
        if (!item.facets[key].length) throw new Error(`Listing ${id} has no canonical ${key} value`);
      }
      for (const [key, values] of Object.entries(item.facets)) {
        if (!Array.isArray(values) || values.some(value => typeof value !== 'string' || !value.trim())) throw new Error(`Listing ${id} has an invalid ${key} facet array`);
      }
      if (surface === 'monitoring') {
        if (Object.hasOwn(item, 'date') || Object.hasOwn(item, 'end_date')) throw new Error(`Monitoring listing ${id} exposes a date marker`);
        if (item.temporal?.type !== 'undated' || item.temporal?.start || item.temporal?.end) throw new Error(`Monitoring listing ${id} exposes a dated temporal value`);
      } else {
        if (item.temporal?.availability !== 'rolling' && !validCalendarDay(item.date)) throw new Error(`Listing ${id} has an invalid chronology date`);
        if (item.end_date && !validCalendarDay(item.end_date)) throw new Error(`Listing ${id} has an invalid chronology end date`);
      }
    }
    return collection;
  }

  function validateResearchEnvelope(candidate, discovery) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) throw new Error('Research payload is not an object');
    if (candidate._schema !== 'polymythcal-research-v1') throw new Error(`Unexpected Research schema: ${String(candidate._schema || 'missing')}`);
    if (!Array.isArray(candidate.records) || !Number.isInteger(candidate.count) || candidate.count !== candidate.records.length) throw new Error('Research payload count does not match its public records');
    const validHash = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
    if (!validHash(discovery?.freshness?.content_hash) || !validHash(candidate.base_content_hash)) throw new Error('Research or calendar data has no valid release fingerprint');
  }

  function validateResearchPayload(candidate, discovery) {
    validateResearchEnvelope(candidate, discovery);
    if (!POLICY.researchCompatible(discovery, candidate)) throw new Error('Research and calendar data versions differ. Retry to load matching data.');
    const chronology = new Map((discovery?.events || []).map(item => [String(item.id), item]));
    if (candidate.records.length !== chronology.size) throw new Error('Research payload does not cover the chronology projection');
    const seen = new Set();
    for (const record of candidate.records) {
      const id = String(record?.id || '').trim();
      if (!id || seen.has(id) || !chronology.has(id)) throw new Error('Research payload has an empty, duplicate, or unknown listing id');
      seen.add(id);
      const canonical = chronology.get(id);
      if (record.title && String(record.title) !== String(canonical.title)) throw new Error(`Research title drift for ${id}`);
      if (record.route && canonical.route && String(record.route) !== String(canonical.route)) throw new Error(`Research route drift for ${id}`);
      for (const [key, values] of Object.entries(record.facets || {})) {
        if (!Array.isArray(values) || values.some(value => typeof value !== 'string' || !value.trim())) throw new Error(`Research listing ${id} has an invalid ${key} facet array`);
      }
      for (const [key, values] of Object.entries(record.search || {})) {
        if (!Array.isArray(values) || values.some(value => typeof value !== 'string' || !value.trim())) throw new Error(`Research listing ${id} has an invalid ${key} search array`);
      }
      for (const source of asArray(record.sources)) {
        if (!source || typeof source !== 'object' || !safeUrl(source.url)) throw new Error(`Research listing ${id} has an unsafe source`);
      }
    }
    return candidate.records;
  }

  function urlNeedsResearchProjection() {
    if (surface === 'research') return true;
    if (surface !== 'main') return false;
    const params = new URLSearchParams(window.location.search);
    return (params.get('purpose') === 'sky' && ['moon','eclipse','meteor'].includes(params.get('sky'))) || RESEARCH_ONLY_AXES.some(key => String(params.get(key) || '').split(',').some(Boolean));
  }

  async function fetchPayload(url, generation, cacheMode = 'default', attempts = FETCH_ATTEMPTS) {
    let finalError = null;
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      if (generation !== loadGeneration || pageIsHiding) throw new DOMException('Discovery load superseded', 'AbortError');
      const controller = new AbortController();
      activeFetchController = controller;
      activeFetchControllers.add(controller);
      const timeout = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          credentials: 'same-origin',
          cache: cacheMode,
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        if (generation !== loadGeneration || pageIsHiding) throw error;
        finalError = error;
      } finally {
        window.clearTimeout(timeout);
        activeFetchControllers.delete(controller);
        if (activeFetchController === controller) activeFetchController = null;
      }
    }
    throw finalError || new Error('Discovery payload could not be loaded');
  }

  async function loadData({cacheMode = 'default'} = {}) {
    const results = $('#pmdResults');
    const generation = ++loadGeneration;
    for (const controller of activeFetchControllers) controller.abort();
    results?.setAttribute('aria-busy', 'true');
    try {
      const needsResearch = urlNeedsResearchProjection();
      const decodeDiscovery = data => monitoringTransportUrl ? CORE.decodeWatchlistTransport(data) : browseTransportUrl ? CORE.decodeBrowseTransport(data) : data;
      const fetchPair = async (mode, attempts) => {
        const [discovery, research] = await Promise.all([
          fetchPayload(dataUrl, generation, mode, attempts),
          needsResearch ? fetchPayload(researchDataUrl, generation, mode, attempts) : Promise.resolve(null),
        ]);
        if (generation !== loadGeneration || pageIsHiding) return [null, null];
        return [decodeDiscovery(discovery), research];
      };
      let [candidate, researchCandidate] = await fetchPair(cacheMode);
      if (generation !== loadGeneration || pageIsHiding) return;
      validatePayload(candidate);
      if (needsResearch) {
        validateResearchEnvelope(researchCandidate, candidate);
        // A returning visitor can have cached one half of the previous release.
        // Refresh both once, or fail without merging two different catalogues.
        if (cacheMode === 'default' && !POLICY.researchCompatible(candidate, researchCandidate)) {
          [candidate, researchCandidate] = await fetchPair('reload', 1);
          if (generation !== loadGeneration || pageIsHiding) return;
          validatePayload(candidate);
        }
        validateResearchPayload(researchCandidate, candidate);
        candidate = CORE.mergeResearchProjection(candidate, researchCandidate);
      }
      payload = candidate;
      const collection = validatePayload(payload);
      events = collection.map(item => normalizeEvent(
        CORE.expandTaxonomyAliases(item, payload.taxonomy), surface === 'monitoring'
      ));
      axes = taxonomyFromPayload(payload);
      registerFacetSearchAliases();
      readStateFromUrl();
      dataReady = true;
      const status = $('#pmdDataStatus');
      if (status) {
        const built = POLICY.validDay(payload.freshness?.built_at || payload._generated_at);
        status.textContent = (locale === 'fr' ? 'Catalogue généré le ' : 'Catalogue generated ') + built + '. ' + (locale === 'fr' ? 'Les dates de vérification des sources sont propres à chaque fiche. Aujourd’hui suit le fuseau de Toronto.' : 'Source-check dates belong to individual listings. Today uses Toronto calendar time.');
      }
      loadFailed = false;
      renderAll();
      results?.setAttribute('aria-busy', 'false');
      scheduleClockRefresh();
      const mobileBar = $('#pmdMobileBar');
      if (mobileBar) {
        const updateMobileBar = () => { mobileBar.hidden = window.scrollY < 180; };
        updateMobileBar();
        if (!mobileBar.dataset.scrollBound) {
          window.addEventListener('scroll', updateMobileBar, {passive:true});
          mobileBar.dataset.scrollBound = 'true';
        }
        if (surface === 'research') {
          $('#pmdMobileFilters')?.setAttribute('aria-controls', 'pmdResearchCommonDrawer pmdResearchFilters');
          $('#pmdMobileFilters')?.removeAttribute('aria-expanded');
        }
      }
    } catch (error) {
      if (generation !== loadGeneration || pageIsHiding) return;
      dataReady = false;
      loadFailed = true;
      payload = null;
      events = [];
      filteredEvents = [];
      resultGroups = [];
      axes = new Map();
      if (results) {
        const list = $('#pmdList');
        const calendar = $('#pmdCalendar');
        if (list) list.hidden = false;
        if (calendar) calendar.hidden = true;
        results.setAttribute('aria-busy', 'false');
        $('#pmdResultsTitle').textContent = COPY.unavailable;
        $('#pmdResultsCount').textContent = COPY.unavailableHelp;
        const fallback = $('#pmdFallback'); if (fallback) fallback.hidden = false;
        if (list) list.innerHTML = `<div class="pmd-empty"><h3>${COPY.unavailable}</h3><p>${COPY.unavailableHelp}</p><button type="button" id="pmdRetry">${COPY.retry}</button></div>`;
        $('#pmdRetry')?.addEventListener('click', () => loadData({cacheMode: 'reload'}), { once: true });
      }
      console.error('Polymythcal discovery data failed to load.', error);
    }
  }

  let clockTimer = null;
  function scheduleClockRefresh() {
    window.clearTimeout(clockTimer);
    if (!dataReady || document.hidden || pageIsHiding) return;
    clockTimer = window.setTimeout(() => {
      renderAll({focus:focusToken()});
      scheduleClockRefresh();
    }, POLICY.nextRefreshDelay(events));
  }

  bindEvents();
  window.addEventListener('pagehide', () => {
    pageIsHiding = true;
    window.clearTimeout(clockTimer);
    for (const controller of activeFetchControllers) controller.abort();
  });
  window.addEventListener('pageshow', event => {
    const shouldResume = pageIsHiding;
    pageIsHiding = false;
    if (shouldResume && (!dataReady || event.persisted)) loadData();
  });
  document.addEventListener('visibilitychange', () => {
    if (dataReady && !document.hidden) renderAll({focus:focusToken()});
    scheduleClockRefresh();
  });
  loadData();
})();
