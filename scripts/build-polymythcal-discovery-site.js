#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { geometryBodyAttributes, geometryAssetVersion } = require('./lib/geometry-asset-version');
const { aliasMarkup } = require('./lib/polymythcal-compact-css.cjs');
const { refreshTranslationGovernance } = require('./lib/translation-governance');
const { SITEWIDE_TYPE_ZOOM_VERSION } = require('./lib/sitewide-type-zoom-version');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://seminarschools.com';
const release = JSON.parse(fs.readFileSync(path.join(ROOT, 'RELEASE_MANIFEST.json'), 'utf8'));
const geometryContracts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'geometry-route-contracts.json'), 'utf8'));
const siteAssetVersion = String(release.polymythcal_asset_version || '20260815-sets1-15-synthesis');
const discoveryAssetVersion = String(release.polymythcal_discovery_asset_version || siteAssetVersion);
const geometryVersion = geometryAssetVersion(ROOT);
const localizationStyle = '<link rel="stylesheet" href="/css/audit45-localization.css?v=20260725-audit45" data-audit45-localization="true">';
const outputMtimeText = String(process.env.SS_BUILD_OUTPUT_MTIME || '').trim();
const outputMtime = outputMtimeText ? new Date(outputMtimeText) : null;
if (outputMtime && Number.isNaN(outputMtime.getTime())) {
  throw new Error('SS_BUILD_OUTPUT_MTIME must be a valid timestamp');
}

const surfaces = {
  main: {
    en: { relative: 'polymythseminars/index.html', path: '/polymythseminars/', alternate: '/polymythseminars/fr/', title: 'Polymythcal | Seminar Schools', heading: 'Polymythcal', kicker: 'Seminar Schools public calendar', lede: 'Find events, submission prompts, and celestial occurrences.', description: 'Search and filter public events, opportunities, celestial occurrences, and observances without opening the full research taxonomy.' },
    fr: { relative: 'polymythseminars/fr/index.html', path: '/polymythseminars/fr/', alternate: '/polymythseminars/', title: 'Polymythcal | Seminar Schools', heading: 'Polymythcal', kicker: 'Calendrier public de Seminar Schools', lede: 'Trouvez des événements, des appels à contributions et des phénomènes célestes.', description: 'Recherchez et filtrez les événements publics, les possibilités, les phénomènes célestes et les observances sans ouvrir toute la taxonomie de recherche.' },
  },
  research: {
    en: { relative: 'polymythseminars/research/index.html', path: '/polymythseminars/research/', alternate: '/polymythseminars/fr/research/', title: 'Research filters | Polymythcal | Seminar Schools', heading: 'Research filters', kicker: 'Polymythcal connected research view', lede: 'Use the specialist taxonomy when a broad calendar filter is not precise enough.', description: 'Search the complete Polymythcal research taxonomy by people, academic form, arts format, participation, civic form, community form, live media, programme, and celestial kind.' },
    fr: { relative: 'polymythseminars/fr/research/index.html', path: '/polymythseminars/fr/research/', alternate: '/polymythseminars/research/', title: 'Filtres de recherche | Polymythcal | Seminar Schools', heading: 'Filtres de recherche', kicker: 'Vue de recherche connectée de Polymythcal', lede: 'Utilisez la taxonomie spécialisée lorsqu’un filtre général du calendrier n’est pas assez précis.', description: 'Parcourez toute la taxonomie de recherche de Polymythcal par personne, forme universitaire, forme artistique, participation, vie civique, communauté, média en direct, programme et phénomène céleste.' },
  },
  monitoring: {
    en: { relative: 'polymythseminars/monitoring/index.html', path: '/polymythseminars/monitoring/', alternate: '/polymythseminars/fr/monitoring/', title: 'Date monitoring | Polymythcal | Seminar Schools', heading: 'Date monitoring', kicker: 'Polymythcal watchlist', lede: 'Public announcements awaiting a confirmed event date stay here until they belong in the dated calendar.', description: 'Browse Polymythcal announcements and opportunities that are being monitored for a confirmed date.' },
    fr: { relative: 'polymythseminars/fr/monitoring/index.html', path: '/polymythseminars/fr/monitoring/', alternate: '/polymythseminars/monitoring/', title: 'Suivi des dates | Polymythcal | Seminar Schools', heading: 'Suivi des dates', kicker: 'Liste de suivi de Polymythcal', lede: 'Les annonces publiques en attente d’une date confirmée restent ici jusqu’à leur entrée dans le calendrier daté.', description: 'Parcourez les annonces et les possibilités que Polymythcal surveille en attendant une date confirmée.' },
  },
};

const ui = {
  en: {
    calendar: 'Calendar', research: 'Research filters', monitoring: 'Date monitoring', views: 'Polymythcal views',
    popularTitle: 'Popular starting points', popularHelp: 'Each link opens a clear, shareable view.', week: 'Next 7 days', apply: 'Applications and deadlines', toronto: 'Toronto and GTA', online: 'Online', celestial: 'Celestial occurrences', openResearch: 'Open Research filters',
    searchCalendar: 'Search the calendar', searchMonitoring: 'Search date monitoring', searchPlaceholder: 'Search titles, people, organizers, places, and topics', monitoringPlaceholder: 'Search monitored announcements', clear: 'Clear', searchHelp: 'Use exact words, quoted phrases, forward prefixes of at least five characters, or a field such as title:, person:, organizer:, place:, topic:, or format:. Similar spellings appear only as suggestions you choose. Press / to focus search.',
    filters: 'Filters', none: 'No filters selected', loading: 'Loading…', commonFilters: 'Common filters', commonHelp: 'Date, attend or apply, place, topic, audience, and participation mode', researchTaxonomy: 'Research taxonomy', researchHelp: 'Families stay closed until you open one or search for a filter.', findFilter: 'Find a specialist filter', filterExample: 'For example: repair café, filmmaker, eclipse', families: 'Research filter families', precise: 'Need a precise format, participant role, level, or celestial kind? Open Research filters.',
    loadingListings: 'Loading listings', calendarLoading: 'The calendar is loading.', sort: 'Sort', soonest: 'Soonest first', relevance: 'Best search match', latest: 'Farthest date first', checked: 'Recently checked', title: 'Title A to Z', chooseView: 'Choose list or calendar view', list: 'List', calendarView: 'Calendar', selected: 'Selected filters', pages: 'Results pages',
    tools: 'Calendar tools', toolsHelp: 'Share, contribute, subscribe, or change language', share: 'Share this view', feeds: 'Calendar feeds', submit: 'Submit an event', correct: 'Correct a listing', french: 'Français', english: 'English',
    related: 'Related Polymyth Commons projects', commons: 'Polymyth Commons', commonsText: 'See the collection and shared method.', teacher: 'Teacher Resources', teacherText: 'Find classroom material.', library: 'Polymythlib', libraryText: 'Browse libraries and commons projects.', noScript: 'Interactive discovery requires JavaScript. You can still use the calendar feeds or site map.', siteMap: 'site map', skip: 'Skip to results', theme: 'Switch colour theme', publicCalendar: 'public calendar', researchView: 'research filters', monitoringView: 'date monitoring', viewResults: 'View results',
  },
  fr: {
    calendar: 'Calendrier', research: 'Filtres de recherche', monitoring: 'Suivi des dates', views: 'Vues de Polymythcal',
    popularTitle: 'Points de départ populaires', popularHelp: 'Chaque lien ouvre une vue claire et partageable.', week: '7 prochains jours', apply: 'Candidatures et échéances', toronto: 'Toronto et le Grand Toronto', online: 'En ligne', celestial: 'Phénomènes célestes', openResearch: 'Ouvrir les filtres de recherche',
    searchCalendar: 'Rechercher dans le calendrier', searchMonitoring: 'Rechercher dans le suivi des dates', searchPlaceholder: 'Rechercher des titres, personnes, organismes, lieux et sujets', monitoringPlaceholder: 'Rechercher les annonces surveillées', clear: 'Effacer', searchHelp: 'Utilisez des mots exacts, des expressions entre guillemets, des préfixes progressifs d’au moins cinq caractères ou un champ comme titre:, personne:, organisme:, lieu:, sujet: ou forme:. Les graphies proches ne paraissent que comme suggestions à choisir. Appuyez sur / pour atteindre la recherche.',
    filters: 'Filtres', none: 'Aucun filtre sélectionné', loading: 'Chargement…', commonFilters: 'Filtres courants', commonHelp: 'Date, assister ou postuler, lieu, sujet, public et mode de participation', researchTaxonomy: 'Taxonomie de recherche', researchHelp: 'Les familles restent fermées jusqu’à leur ouverture ou à la recherche d’un filtre.', findFilter: 'Trouver un filtre spécialisé', filterExample: 'Par exemple : café de réparation, cinéaste, éclipse', families: 'Familles de filtres de recherche', precise: 'Besoin d’une forme, d’un rôle, d’un niveau ou d’un phénomène céleste précis? Ouvrez les filtres de recherche.',
    loadingListings: 'Chargement des fiches', calendarLoading: 'Le calendrier se charge.', sort: 'Trier', soonest: 'Plus proche d’abord', relevance: 'Meilleure correspondance', latest: 'Date la plus éloignée d’abord', checked: 'Vérification la plus récente', title: 'Titre de A à Z', chooseView: 'Choisir la vue liste ou calendrier', list: 'Liste', calendarView: 'Calendrier', selected: 'Filtres sélectionnés', pages: 'Pages de résultats',
    tools: 'Outils du calendrier', toolsHelp: 'Partager, contribuer, s’abonner ou changer de langue', share: 'Partager cette vue', feeds: 'Fils du calendrier', submit: 'Proposer un événement', correct: 'Corriger une fiche', french: 'Français', english: 'English',
    related: 'Projets connexes de Polymyth Commons', commons: 'Polymyth Commons', commonsText: 'Voir la collection et la méthode commune.', teacher: 'Ressources pédagogiques', teacherText: 'Trouver du matériel pour la classe.', library: 'Polymythlib', libraryText: 'Parcourir les bibliothèques et les projets communs.', noScript: 'La découverte interactive exige JavaScript. Vous pouvez toujours utiliser les fils du calendrier ou le plan du site.', siteMap: 'plan du site', skip: 'Aller aux résultats', theme: 'Changer le thème de couleur', publicCalendar: 'calendrier public', researchView: 'filtres de recherche', monitoringView: 'suivi des dates', viewResults: 'Voir les résultats',
  },
};

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function writeOutput(target, output) {
  const old = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (old === output) return false;
  const priorMtime = fs.existsSync(target) ? fs.statSync(target).mtimeMs : 0;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, output, 'utf8');
  const futurePrior = priorMtime > Date.now() + 60_000 ? priorMtime + 2_000 : 0;
  const requested = outputMtime ? outputMtime.getTime() : 0;
  const preserved = Math.max(futurePrior, requested);
  if (preserved) fs.utimesSync(target, preserved / 1000, preserved / 1000);
  return true;
}

function staticNavigation(surface, locale) {
  const t = ui[locale];
  const links = [
    [t.calendar, surfaces.main[locale].path, 'main'],
    [t.research, surfaces.research[locale].path, 'research'],
    [t.monitoring, surfaces.monitoring[locale].path, 'monitoring'],
  ];
  return `<nav class="pmd-context-nav" aria-label="${esc(t.views)}" data-i18n-key="views-nav">
${links.map(([label, href, key]) => `<a href="${href}" data-state-link="${key}"${key === surface ? ' aria-current="page"' : ''}>${label}</a>`).join('\n')}
</nav>`;
}

function focusedCalendars(locale, includePopular = false) {
  const labels = locale === 'fr'
    ? [['Club d’écriture', 'writingclub'], ['Écriture : enfants', 'writingkids'], ['Écriture : juniors', 'writingjuniors'], ['Écriture : adolescents', 'writingteens'], ['Écriture : cycles supérieurs', 'writinggrads'], ['Université', 'university'], ['Philosophie', 'philosophy'], ['Sciences humaines', 'humanities'], ['Appels à contributions', 'cfps'], ['Conférences', 'lectures'], ['Bourses', 'fellowships']]
    : [['Writing Club', 'writingclub'], ['Writing Kids', 'writingkids'], ['Writing Juniors', 'writingjuniors'], ['Writing Teens', 'writingteens'], ['Writing Grads', 'writinggrads'], ['University', 'university'], ['Philosophy', 'philosophy'], ['Humanities', 'humanities'], ['Calls for papers', 'cfps'], ['Lectures', 'lectures'], ['Fellowships', 'fellowships']];
  const title = includePopular ? (locale === 'fr' ? 'Raccourcis du calendrier' : 'Calendar shortcuts') : (locale === 'fr' ? 'Calendriers ciblés' : 'Focused calendars');
  return `<details class="pmd-focused"><summary><strong>${title}</strong></summary>${includePopular ? taskStarts(locale) + popularStarts(locale) : ''}<nav aria-label="${title}">${labels.map(([label, slug]) => `<a href="/${slug}/${locale === 'fr' ? 'fr/' : ''}">${label}</a>`).join('')}</nav></details>`;
}

function popularStarts(locale) {
  const t = ui[locale];
  return `<nav class="pmd-popular" aria-labelledby="pmdPopularTitle">
<div class="pmd-section-heading"><h2 id="pmdPopularTitle" data-i18n-key="popular-title">${t.popularTitle}</h2></div>
<div class="pmd-popular-links">
<a href="?date=7d" data-i18n-key="popular-week">${t.week}</a>
<a href="?kind=apply" data-i18n-key="popular-apply">${t.apply}</a>
<a href="?places=toronto-gta" data-i18n-key="popular-toronto">${t.toronto}</a>
<a href="?formats=online" data-i18n-key="popular-online">${t.online}</a>
<a href="?what=event%3Acelestial-occurrence" data-i18n-key="popular-celestial">${t.celestial}</a>
</div></nav>`;
}

function taskStarts(locale) {
  const fr = locale === 'fr';
  return `<nav class="pmd-task-actions" aria-label="${fr ? 'Choisir les événements' : 'Choose events'}"><a href="?kind=attend&amp;date=7d&amp;places=toronto-gta">${fr ? 'Cette semaine à Toronto' : 'This week in Toronto'}</a><a href="?kind=attend&amp;date=7d&amp;formats=online">${fr ? 'En ligne cette semaine' : 'Online this week'}</a><a href="?kind=attend">${fr ? 'Tous les événements à venir' : 'All upcoming events'}</a><a href="?kind=apply">${fr ? 'Dates limites et candidatures' : 'Application deadlines'}</a></nav>`;
}

function searchPanel(surface, locale) {
  const t = ui[locale], fr = locale === 'fr';
  const monitoring = surface === 'monitoring';
  const purposes = [['all', fr ? 'Tout' : 'All'], ['attend', fr ? 'Événements' : 'Events'], ['apply', fr ? 'Soumissions' : 'Submissions'], ...(!monitoring ? [['sky', fr ? 'Ciel' : 'Sky']] : [])];
  return `<section class="pmd-search-panel" aria-labelledby="pmdSearchLabel">
<div id="pmdPurposeTabs" class="pmd-purpose-tabs" role="group" aria-label="${fr ? 'Que cherchez-vous?' : 'What are you looking for?'}">${purposes.map(([value, label]) => `<button type="button" data-purpose="${value}" aria-pressed="${value === 'all'}">${label}</button>`).join('')}</div>
<label id="pmdSearchLabel" class="visually-hidden" for="pmdSearch">${monitoring ? t.searchMonitoring : t.searchCalendar}</label>
<div class="pmd-search-row"><div class="pmd-search-control">
<svg class="pmd-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m15.5 15.5 5 5"></path></svg>
<input id="pmdSearch" type="search" inputmode="search" autocomplete="off" spellcheck="false" maxlength="240" placeholder="${monitoring ? t.monitoringPlaceholder : t.searchPlaceholder}" aria-describedby="pmdSearchStatus">
<button id="pmdClearSearch" type="button" hidden aria-label="${t.clear}">×</button></div>
<button id="pmdFiltersToggle" type="button" aria-expanded="false" aria-controls="${surface === 'research' ? 'pmdResearchCommonDrawer' : 'pmdFilterDrawer'}">${t.filters}<span id="pmdActiveFilterCount"></span></button></div>
<div class="pmd-search-options"><div id="pmdSearchScope" hidden></div><div id="pmdSkyControls" class="pmd-sky-controls" hidden></div></div>
<div id="pmdSearchAssist" class="pmd-search-assist" hidden></div>
<p id="pmdSearchStatus" class="visually-hidden" role="status" aria-live="polite"></p></section>`;
}

function filters(surface, locale) {
  const t = ui[locale];
  if (surface === 'monitoring') {
    return `<details class="pmd-filter-drawer" id="pmdFilterDrawer" hidden>
<summary><span><strong>${locale === 'fr' ? 'Fermer les filtres' : 'Close filters'}</strong><span id="pmdFilterSummary">${t.none}</span></span><span id="pmdFilterPreview" hidden>${t.loading}</span></summary>
<div class="pmd-filter-body"><div id="pmdQuickFilters" class="pmd-quick-filters"></div><div id="pmdPromptControls" class="pmd-prompt-controls" hidden></div><div id="pmdCommonFilters" class="pmd-filter-grid" data-filter-mode="monitoring"></div></div>
</details>`;
  }
  if (surface === 'research') {
    return `<section class="pmd-research-tools" aria-labelledby="pmdResearchTitle">
<div class="pmd-section-heading"><h2 id="pmdResearchTitle" data-i18n-key="research-taxonomy">${t.researchTaxonomy}</h2><p data-i18n-key="research-taxonomy-help">${t.researchHelp}</p></div>
<details class="pmd-filter-drawer pmd-research-common" id="pmdResearchCommonDrawer" hidden>
<summary><span><strong>${t.commonFilters}</strong><span id="pmdFilterSummary">${t.none}</span></span><span id="pmdFilterPreview" hidden>${t.loading}</span></summary>
<div class="pmd-filter-body"><div id="pmdQuickFilters" class="pmd-quick-filters"></div><div id="pmdPromptControls" class="pmd-prompt-controls" hidden></div><p class="pmd-help">${t.commonHelp}</p><div id="pmdResearchCommonFilters" class="pmd-filter-grid" data-filter-mode="research-common"></div></div>
</details>
<label for="pmdFacetSearch" data-i18n-key="find-filter">${t.findFilter}</label>
<input id="pmdFacetSearch" type="search" autocomplete="off" spellcheck="false" placeholder="${t.filterExample}" aria-describedby="pmdFacetSearchStatus">
<p id="pmdFacetSearchStatus" class="pmd-status" role="status" aria-live="polite"></p>
</section>
<div id="pmdResearchFilters" class="pmd-research-families" aria-label="${t.families}"></div>`;
  }
  return `<details class="pmd-filter-drawer" id="pmdFilterDrawer" hidden>
<summary><span><strong>${locale === 'fr' ? 'Fermer les filtres' : 'Close filters'}</strong><span id="pmdFilterSummary">${t.none}</span></span><span id="pmdFilterPreview" hidden>${t.loading}</span></summary>
<div class="pmd-filter-body"><div id="pmdQuickFilters" class="pmd-quick-filters"></div><div id="pmdPromptControls" class="pmd-prompt-controls" hidden></div>
<div id="pmdCommonFilters" class="pmd-filter-grid" data-filter-mode="common"></div>
<p class="pmd-research-path"><a href="${surfaces.research[locale].path}" data-state-link="research" data-i18n-key="research-path">${t.precise}</a></p>
</div></details>`;
}

function sourceTitleLanguage(event) {
  const value = String(event?.content_language || '').trim();
  const lang = /^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/.test(value) ? value : 'und';
  return ` lang="${esc(lang)}" data-source-language="${esc(lang)}"`;
}
function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return '';
  const day = value.slice(0, 10);
  const instant = new Date(day + 'T00:00:00Z');
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === day ? day : '';
}

function staticSnapshotDay(data) {
  const override = process.env.SITE_BUILD_DATE;
  if (override) {
    const day = calendarDay(override);
    if (!day) throw new Error('SITE_BUILD_DATE must start with a valid YYYY-MM-DD');
    return day;
  }
  const raw = [data.freshness?.built_at, data._generated_at, release.polymythcal_discovery_built_at,
    release.polymythcal_repair_as_of, release.generated_at].find(calendarDay);
  if (!raw) throw new Error('Polymythcal static snapshot has no valid source date');
  if (/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(raw) && Number.isFinite(Date.parse(raw))) {
    return new Intl.DateTimeFormat('en-CA', {timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(raw));
  }
  return calendarDay(raw);
}

function fallbackListings(surface, locale) {
  const monitoring = surface === 'monitoring';
  const filename = monitoring ? 'watchlist.json' : 'browse.json';
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'polymythseminars', filename), 'utf8'));
  const today = staticSnapshotDay(data);
  const fr = locale === 'fr';
  const label = fr ? 'Liens vers les fiches' : 'Listing links';
  const note = fr
    ? `Sélection statique au ${today}, jusqu’à 24 fiches. Les sources peuvent avoir été vérifiées plus tôt. Les filtres et la liste complète se chargent avec JavaScript.`
    : `Static snapshot as of ${today}, up to 24 listings. Source checks may be older. Filters and the full collection load with JavaScript.`;
  const all = data.events || data.items || [];
  const list = records => `<ul>${records.map(event => {
    const href = `/polymythseminars/${locale === 'fr' ? 'fr/' : ''}events/${encodeURIComponent(event.id)}/`;
    const action = (event.actions || []).find(item => item.kind !== 'details' && /^https:\/\//.test(item.url));
    const newTab = locale === 'fr' ? 'Nouvel onglet' : 'New tab';
    const title = action ? `<a href="${esc(action.url)}" target="_blank" rel="noopener noreferrer"${sourceTitleLanguage(event)}>${esc(event.title)} <span class="pmd-external-mark" aria-hidden="true">↗</span><span class="sr-only"> (${newTab})</span></a>` : `<span${sourceTitleLanguage(event)}>${esc(event.title)}</span>`;
    const first = calendarDay(event.date);
    const last = calendarDay(event.end_date);
    const dateLabel = first ? ` · <time datetime="${first}">${first}</time>${last && last > first ? ` – <time datetime="${last}">${last}</time>` : ''}` : '';
    return `<li>${title}${dateLabel} · <a href="${href}">${locale === 'fr' ? 'Fiche du calendrier' : 'Calendar record'}</a></li>`;
  }).join('')}</ul>`;
  if (monitoring) return `<section id="pmdFallback" class="pmd-fallback"><h2>${label}</h2><p>${note}</p>${list(all.slice(0,24))}</section>`;

  const byDate = (a,b) => a.first.localeCompare(b.first) || String(a.event.date).localeCompare(String(b.event.date)) || String(a.event.id).localeCompare(String(b.event.id));
  const dated = all.filter(event => (!event.lifecycle_status || event.lifecycle_status === 'active')
    && (surface !== 'main' || event.facets?.kind?.includes('attend')))
    .map(event => ({event, first: calendarDay(event.date), last: calendarDay(event.end_date)}))
    .filter(row => row.first && (!row.last || row.last >= row.first));
  const next = dated.filter(row => row.first >= today).sort(byDate);
  const current = dated.filter(row => row.first < today && row.last && row.last >= today)
    .sort((a,b) => a.last.localeCompare(b.last) || byDate(a,b)).slice(0,4);
  const upcomingLabel = fr ? 'À venir' : 'Upcoming';
  const currentLabel = fr ? 'Déjà en cours' : 'Already underway';
  const empty = fr ? 'La sélection ne contient aucune fiche à venir.' : 'No upcoming listings in this snapshot.';
  const upcoming = next.length ? list(next.slice(0,24-current.length).map(row => row.event)) : `<p>${empty}</p>`;
  const ongoing = current.length ? `<h3>${currentLabel}</h3>${list(current.map(row => row.event))}` : '';
  return `<section id="pmdFallback" class="pmd-fallback"><h2>${label}</h2><p>${note}</p><h3>${upcomingLabel}</h3>${upcoming}${ongoing}</section>`;
}

function results(surface, locale) {
  const t = ui[locale];
  const calendar = surface !== 'monitoring';
  return `<section class="pmd-results" id="pmdResults" aria-busy="true" aria-labelledby="pmdResultsTitle">
<div class="pmd-results-heading">
<div><h2 id="pmdResultsTitle" tabindex="-1">${t.loadingListings}</h2><p id="pmdResultsCount">${t.calendarLoading}</p><p id="pmdCountNote" class="pmd-count-note"></p></div>
<div class="pmd-result-controls">
<div class="pmd-sort-control" id="pmdSortControl">
<label for="pmdSort" data-i18n-key="sort">${t.sort}</label>
<select id="pmdSort">
${surface !== 'monitoring' ? `<option value="soonest">${t.soonest}</option><option value="relevance">${t.relevance}</option><option value="latest">${t.latest}</option>` : `<option value="checked">${t.checked}</option><option value="relevance">${t.relevance}</option>`}
<option value="title">${t.title}</option>
</select>
</div>
${calendar ? `<div class="pmd-view-switch" role="group" aria-label="${t.chooseView}"><button type="button" data-view="list" aria-pressed="true">${t.list}</button><button type="button" data-view="calendar" aria-pressed="false">${t.calendarView}</button></div>` : ''}
</div></div>
<div id="pmdSelected" class="pmd-selected" hidden aria-label="${t.selected}"></div>
<p id="pmdLiveStatus" class="pmd-live-status visually-hidden" role="status" aria-live="polite"></p>
<div id="pmdList" class="pmd-list"></div>
${calendar ? '<div id="pmdCalendar" class="pmd-calendar" hidden></div>' : ''}
<nav id="pmdPagination" class="pmd-pagination" aria-label="${t.pages}" hidden></nav>
</section>`;
}

function utilityTools(surface, locale) {
  const t = ui[locale], fr = locale === 'fr';
  return `<details class="pmd-more"><summary>${fr ? 'Plus' : 'More'}</summary><div class="pmd-more-body">
<div id="pmdPersonalTools" class="pmd-personal-tools" aria-label="${fr ? 'Vos outils' : 'Your tools'}"><button id="pmdShare" type="button">${t.share}</button></div>
${staticNavigation(surface, locale)}${focusedCalendars(locale, surface === 'main')}
<div class="pmd-tool-links"><a href="/polymythseminars/${fr ? 'fr/' : ''}subscribe/">${t.feeds}</a><a href="/polymythseminars/${fr ? 'fr/' : ''}submit/">${t.submit}</a><a href="/polymythseminars/${fr ? 'fr/' : ''}correct/">${t.correct}</a><a id="pmdLanguageLink" href="${surfaces[surface][locale].alternate}" hreflang="${fr ? 'en-CA' : 'fr-CA'}">${fr ? t.english : t.french}</a></div>
<details class="pmd-search-tips"><summary>${fr ? 'Aide à la recherche' : 'Search tips'}</summary><p id="pmdSearchHelp">${fr ? 'Cherchez un mot, une forme au pluriel ou une expression entre guillemets. Les filtres se combinent. Dans Soumissions, choisissez Consignes pour chercher le texte de l’appel.' : 'Search a word, a plural form, or an exact phrase in quotes. Combine filters to narrow the results. In Submissions, choose Prompt text to search the actual brief.'}</p></details>
</div></details>`;
}

function page(surface, locale) {
  const cfg = surfaces[surface][locale];
  const t = ui[locale];
  const geometry = geometryBodyAttributes(geometryContracts, cfg.relative, 'calendar');
  const isMonitoring = surface === 'monitoring';
  const dataUrl = isMonitoring ? '/polymythseminars/watchlist.json' : '/polymythseminars/browse.json';
  const mobileFilterAttributes = surface === 'research'
    ? 'aria-controls="pmdResearchCommonDrawer pmdResearchFilters"'
    : 'aria-controls="pmdFilterDrawer" aria-expanded="false"';
  const noScript = locale === 'fr'
    ? `La découverte interactive exige JavaScript. Vous pouvez toujours utiliser les <a href="/polymythseminars/fr/subscribe/">fils du calendrier</a> ou le <a href="/sitemap/">plan du site</a>.`
    : `Interactive discovery requires JavaScript. You can still use the <a href="/polymythseminars/subscribe/">calendar feeds</a> or <a href="/sitemap/">site map</a>.`;
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${SITE}${cfg.path}#webpage`,
    url: `${SITE}${cfg.path}`,
    name: cfg.title,
    description: cfg.description,
    inLanguage: locale === 'fr' ? 'fr-CA' : 'en-CA',
    isPartOf: { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Seminar Schools' },
    about: { '@type': 'Thing', name: surface === 'main' ? 'Polymythcal public calendar' : surface === 'research' ? 'Polymythcal research taxonomy' : 'Polymythcal date monitoring' },
  }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${locale === 'fr' ? 'fr-CA' : 'en-CA'}">
<head>
<meta charset="utf-8">
<script src="/js/theme-init.js?v=20260723-steady"></script>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="ss-build" content="${esc(discoveryAssetVersion)}">
<meta name="description" content="${esc(cfg.description)}">
<meta name="robots" content="index,follow">
<title>${esc(cfg.title)}</title>
<link rel="canonical" href="${SITE}${cfg.path}">
<link rel="alternate" hreflang="en-CA" href="${SITE}${surfaces[surface].en.path}">
<link rel="alternate" hreflang="fr-CA" href="${SITE}${surfaces[surface].fr.path}">
<link rel="alternate" hreflang="x-default" href="${SITE}${surfaces[surface].en.path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Seminar Schools">
<meta property="og:url" content="${SITE}${cfg.path}"><meta property="og:title" content="${esc(cfg.title)}"><meta property="og:description" content="${esc(cfg.description)}"><meta property="og:image" content="${SITE}/og-image.png"><meta property="og:locale" content="${locale === 'fr' ? 'fr_CA' : 'en_CA'}">
<script type="application/ld+json">${schema}</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="manifest" href="/manifest.json">
<link rel="stylesheet" href="/css/theme.css?v=${esc(siteAssetVersion)}">
<link rel="stylesheet" href="/css/alive.css?v=${esc(geometryVersion)}">
<link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=${esc(SITEWIDE_TYPE_ZOOM_VERSION)}" data-site-wide-type-zoom="${esc(SITEWIDE_TYPE_ZOOM_VERSION)}">
<link rel="stylesheet" href="/css/polymythcal-features.css?v=${esc(siteAssetVersion)}">
<link rel="stylesheet" href="/css/polymythcal-discovery.min.css?v=${esc(discoveryAssetVersion)}">
${locale === 'fr' ? `${localizationStyle}\n` : ''}<link rel="stylesheet" href="/css/audit43-approved.css?v=20260725-audit43">
<link rel="stylesheet" href="/css/calm-ux.css?v=20260723-steady">
</head>
<body ${geometry} data-page-weight="light" data-pm-app="discovery-v2" data-pmd-surface="${surface}" data-pmd-source="${dataUrl}"${isMonitoring ? ' data-pmd-watch-transport="/polymythseminars/watchlist-compact-v3.json"' : ' data-pmd-browse-transport="/polymythseminars/browse-compact-v2.json"'}${surface === 'main' ? ' data-pmd-landing="local-agenda"' : ''}${surface === 'research' ? ' data-pmd-research-source="/polymythseminars/research.json"' : ''}>
<a class="skip-link" href="#pmdResultsTitle">${t.skip}</a>
<button class="theme-toggle" type="button" aria-label="${t.theme}" aria-pressed="false"><span class="sun" aria-hidden="true">☀</span><span class="moon" aria-hidden="true">☾</span></button>
<main class="pmd-shell" id="main-content">
<header class="pmd-header"><p class="pmd-commons"><a href="/">Seminar Schools</a><span aria-hidden="true"> / </span><a href="/polymythcommons/">Polymyth Commons</a></p>${utilityTools(surface, locale)}<h1>${esc(cfg.heading)}</h1><p>${esc(cfg.lede)}</p></header>
${searchPanel(surface, locale)}
<div class="pmd-discovery-controls">${filters(surface, locale)}</div>
${results(surface, locale)}
${fallbackListings(surface, locale)}
<p class="pmd-data-status" id="pmdDataStatus"></p><p class="pmd-method-link"><a href="/polymythseminars/${locale === 'fr' ? 'fr/' : ''}method/">${locale === 'fr' ? 'Méthode et états des fiches' : 'Method and listing statuses'}</a></p>
<nav class="pmd-related" aria-label="${t.related}"><a href="/polymythcommons/"><strong>${t.commons}</strong><span>${t.commonsText}</span></a><a href="/teacherresources/"><strong>${t.teacher}</strong><span>${t.teacherText}</span></a><a href="/polymythlib/"><strong>${t.library}</strong><span>${t.libraryText}</span></a></nav>
<noscript><p class="pmd-noscript">${noScript}</p></noscript>
</main>
<div class="pmd-mobile-bar" id="pmdMobileBar" hidden><button id="pmdMobileFilters" type="button" ${mobileFilterAttributes}>${t.filters} <span id="pmdMobileFilterCount">0</span></button><a id="pmdMobileResults" href="#pmdResults">${t.viewResults}</a></div>
<script defer src="/js/polymythcal-policy.js?v=${esc(discoveryAssetVersion)}"></script>
<script defer src="/js/polymythcal-discovery-core.js?v=${esc(discoveryAssetVersion)}"></script>
<script defer src="/js/polymythcal-discovery.min.js?v=${esc(discoveryAssetVersion)}"></script>
<script defer src="/js/polymythcal-features.js?v=${esc(siteAssetVersion)}"></script>
<script defer src="/js/theme.js?v=cl91"></script>
<script src="/js/mandala.js?v=${esc(geometryVersion)}" defer></script>
<script src="/js/indra.js?v=${esc(geometryVersion)}" defer></script>
<script defer src="/js/footer.js?v=20260805-predeploy-audit"></script>
<script defer src="/js/site-keyboard-enhancements.js?v=${esc(siteAssetVersion)}"></script>
</body>
</html>`;
}

let changed = 0;
for (const surface of Object.keys(surfaces)) {
  for (const locale of ['en', 'fr']) {
    const cfg = surfaces[surface][locale];
    const output = aliasMarkup(page(surface, locale)) + '\n';
    const target = path.join(ROOT, cfg.relative);
    changed += Number(writeOutput(target, output));
  }
}


function methodPage(locale) {
  const fr = locale === 'fr';
  const route = `/polymythseminars/${fr ? 'fr/' : ''}method/`;
  const title = fr ? 'Méthode et états des fiches' : 'Method and listing statuses';
  const paragraphs = fr ? [
    ['Périmètre', 'Polymythcal rassemble des événements culturels, civiques et éducatifs et des possibilités de candidature. Les calendriers ciblés conservent leurs publics et disciplines. Une fiche doit avoir une source identifiable et une date réelle ou un état explicite de suivi.'],
    ['Choisir une action', 'Les événements à suivre, les candidatures et les annonces sans date sont distincts. Les liens officiels donnent accès aux règles de l’organisateur. Une fiche enregistrée reste dans ce navigateur et ne déclenche aucune notification.'],
    ['Preuves', 'Les champs documentés figurent dans la section des sources de chaque fiche, avec les champs vérifiés, la source et la date de consultation. Les anciennes évaluations sans reçu détaillé restent signalées comme preuves à vérifier. Un lien général ne confirme pas tous les détails d’un événement.'],
    ['États', 'La disponibilité d’une source, l’évaluation des faits, la précision des dates et l’état du programme sont indépendants. Les programmes annulés, suspendus ou remplacés et les candidatures closes restent consultables dans les archives. La disparition d’une page ne prouve aucune annulation.'],
    ['Dates et décompte', 'Aujourd’hui et les fenêtres de navigation suivent le calendrier de Toronto. Les instants publiés respectent leur décalage horaire. Une heure limite absente reste non publiée. Les en-têtes de séries comptent comme fiches mais ne sont pas des occurrences dans les cases. Les périodes en cours et les soumissions continues apparaissent séparément. Les anciens marqueurs des soumissions continues ne sont pas des échéances.'],
    ['Suivi', 'Les objectifs éditoriaux de révision sont de 7 jours pour les possibilités, 14 jours pour les annonces sans date et 30 jours pour les autres fiches. La date visée se calcule depuis la dernière vérification enregistrée. Elle ne prouve pas qu’une vérification automatique a eu lieu. La file privée classe les révisions en retard et les observations à résoudre.'],
    ['Langues et corrections', 'La langue de la source, celle de la description et celle de l’événement sont distinctes. Une description conservée sans traduction validée est signalée. Les corrections exigent une source publique. Les courriels de formulaire restent hors des fiches publiques. Aucune durée fixe de conservation n’est publiée; contacter Seminar Schools pour demander une suppression.'],
  ] : [
    ['Scope', 'Polymythcal collects cultural, civic and educational events and application opportunities. Focused calendars retain their audiences and disciplines. A listing needs an identifiable source and a real date or an explicit monitoring state.'],
    ['Choose an action', 'Attendance, applications and announcements awaiting dates are distinct. Official links lead to organizer rules. Saved listings stay in this browser. Individual undated watches offer RSS feeds for published updates. Saving alone does not send notifications.'],
    ['Evidence', 'Documented fields appear in each listing’s sources section with the fields checked, the source and the retrieval date. Earlier assessments without detailed receipts are labelled as needing evidence review. A general source link does not confirm every event detail.'],
    ['Statuses', 'Source availability, factual assessment, date precision and programme lifecycle are independent. Cancelled, paused, superseded and closed opportunities remain discoverable in all-date history. A missing page does not establish cancellation.'],
    ['Dates and counts', 'Today and navigation windows use Toronto calendar time. Published instants retain their declared time-zone offsets. An absent closing time remains unpublished. Series headers count as records and are excluded from day-cell occurrences. Ongoing ranges and rolling submissions appear separately. Retained catalogue markers for rolling routes are not deadlines.'],
    ['Monitoring', 'Editorial review targets are 7 days for opportunities, 14 days for undated announcements and 30 days for other listings. The target is calculated from the recorded source check. A target does not establish that an automatic check happened. The private queue orders overdue reviews and unresolved source observations.'],
    ['Languages and corrections', 'Source language, description language and event participation language are distinct. Retained descriptions without a validated translation are labelled. Corrections require public source evidence. Form email addresses stay outside public listing data. A fixed retention period has not been published; contact Seminar Schools to request deletion.'],
  ];
  let html = page('main', locale);
  html = html.replace('href="#pmdResultsTitle"', 'href="#main-content"');
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${title} · Polymythcal</title>`);
  const description = fr ? 'Sources, états, dates, objectifs de révision et incertitudes des fiches Polymythcal.' : 'How Polymythcal records sources, lifecycle states, dates, review targets and uncertainty.';
  html = html.replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${description}">`);
  html = html.replace(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${description}">`);
  html = html.replace(/<body[^>]*>/, `<body ${geometryBodyAttributes(geometryContracts, `polymythseminars/${fr ? 'fr/' : ''}method/index.html`, 'calendar')}>`);
  html = html.replace(/<link rel="alternate"[^>]*>/g, '');
  html = html.replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${SITE}${route}">`);
  html = html.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title} · Polymythcal">`);
  html = html.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${SITE}${route}">`);
  html = html.replace(/<main[\s\S]*?<\/main>/, `<main id="main-content" class="pmd-shell pmd-method"><nav class="pmd-context-nav"><a href="/polymythseminars/${fr ? 'fr/' : ''}">Polymythcal</a><a href="/polymythseminars/${fr ? '' : 'fr/'}method/">${fr ? 'English' : 'Français'}</a></nav><h1>${title}</h1>${paragraphs.map(([heading,body]) => `<section><h2>${heading}</h2><p>${body}</p></section>`).join('')}<p><a href="/about/">${fr ? 'Contacter Seminar Schools' : 'Contact Seminar Schools'}</a></p></main>`);
  html = html.replace(/<script defer src="\/js\/polymythcal-(?:discovery-core|discovery(?:\.min)?|policy|features)\.js[^>]*><\/script>/g, '');
  html = html.replace(/<div class="pmd-mobile-bar"[\s\S]*?<\/div>/, '');
  html = html.replace(/ data-pm-app="discovery-v2"| data-pmd-surface="main"/g, '');
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:title,description,url:SITE+route,inLanguage:fr?'fr-CA':'en-CA'})}</script>`);
  return html;
}
for (const locale of ['en','fr']) {
  const relative = `polymythseminars/${locale === 'fr' ? 'fr/' : ''}method/index.html`;
  writeOutput(path.join(ROOT, relative), aliasMarkup(methodPage(locale)) + '\n');
}

require('node:child_process').execFileSync(process.execPath,[path.join(ROOT,'scripts/build-polymythcal-browser-assets.js')],{cwd:ROOT,stdio:'inherit'});
refreshTranslationGovernance(ROOT, ['/polymythseminars/fr/']);

console.log(`POLYMYTHCAL DISCOVERY SITE BUILT — ${Object.keys(surfaces).length * 2} bilingual routes, ${changed} changed.`);
