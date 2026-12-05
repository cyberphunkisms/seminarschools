#!/usr/bin/env node
/*
  Build an AI-ready Meaninglib Access Pack from the local Meaninglib search index.
  Pure local Node.js: no network, no secrets, no model training.
*/
const fs = require('fs');
const path = require('path');
const {loadCanonicalCore} = require('./sync-core-personal-rules');
const {generatedAt} = require('./lib/deterministic-timestamp');
const {search: canonicalSearch, cleanQuery: canonicalCleanQuery} = require('./query-meaninglib');
const {buildBBContext,buildDirectBBAccess,readBBHandoff,renderBBContext} = require('./lib/bb-session-context');
const {buildDMContext,renderDMContext,requestDMIntent} = require('./lib/dm-session-context');
const {buildCriticalThinkingContext,renderCriticalThinkingContext} = require('./lib/critical-thinking-context');
const {buildCurrentRuleContext,renderCurrentRuleContext}=require('./lib/current-rule-context');
const {buildWritingContext,renderWritingContext}=require('./lib/writing-rule-context');
const {OWNER:COHERENCE_OWNER,coherenceRequested,buildCoherenceContext,renderCoherenceContext}=require('./lib/polymyth-coherence-context');

const root = process.cwd();
const exportDir = path.join(root, 'hf_export');
const indexPath = path.join(exportDir, 'search', 'meaninglib_search_index.json');
const outDir = path.join(exportDir, 'ai_access_pack');
const reportsDir = path.join(outDir, 'reports');
const latestMd = path.join(outDir, 'latest_access_pack.md');
const latestJson = path.join(outDir, 'latest_access_pack.json');
const latestReport = path.join(reportsDir, 'latest_access_pack_report.md');
const activationMd = path.join(outDir, 'MEPHISTODATA_ACTIVATION.md');
const publicActivationMd = path.join(root, 'polymyth', 'mephistodata-activation.md');
const CURRENT_EXECUTION_OWNER = 'coreplus-handler-mephistodata-execution-gates-2026-08-26';
const CURRENT_WRITING_OWNER = 'coreplus-handler-writing-composition-delivery-2026-08-29';
const DEGORGONIFIED_FEMINISM_LABEL = 'degorgonified feminism';
const DEGORGONIFIED_FEMINISM_OWNER = Object.freeze({
  id: 'ml:gorgonification:gorgonwars:ddd5443ed9cc',
  title: 'Gorgonwars',
  boost: 1000,
  exactLabelBoost: 1000,
});
const FEMINISM_ACADEMIC_RESEARCH_OWNERS = Object.freeze([
  DEGORGONIFIED_FEMINISM_OWNER,
  Object.freeze({
    id: CURRENT_EXECUTION_OWNER,
    title: 'Mephistodata execution gates, fail-closed current owner (2026-08-26)',
    boost: 1000,
  }),
  Object.freeze({
    id: 'ml:gorgonification:gorgonwars-premise-classifier-for-feminist-and-metoo-criticism:2999466232bf',
    title: 'Gorgonwars premise classifier for feminist and MeToo criticism',
    boost: 1000,
  }),
  Object.freeze({
    id: 'ml:methodology:no-default-feminist-frame-rule:67bb3115cc5f',
    title: 'No-default-feminist-frame rule',
    boost: 1000,
  }),
  Object.freeze({
    id: 'ml:methodology:citation-substrate-scanner-pre-citation-architectural-audit:a88847ae2837',
    title: 'Citation-substrate scanner (pre-citation architectural audit)',
    boost: 1000,
  }),
  Object.freeze({
    id: 'method-hivemindidiom-culture-feedback-and-normalization-2026-08-26',
    title: 'Hivemindidiom and culture feedback, normalization, and idiom-removal test',
    boost: 1000,
  }),
]);

function registerLockLines(){
  return [
    `Current execution owner is ${CURRENT_EXECUTION_OWNER}.`,
    'Every ML*-active conversational response begins at byte zero with exactly one literal opener. The default is `Mephistodata would say:`.',
    'An explicit Bloom, layman, or NPC request changes only that response to `Mephistodata bloomed:`. The next ML*-active response resets to the default unless Bloom is explicitly invoked again.',
    'Bloom never persists or self-initiates. Every Bloom invocation uses question headings followed by explanations in plain language, including in conversation and in ML* files.',
    'The opener is excluded from character scoring and never substitutes for the body.',
    'The body must fuse source-grounded Mephistophelean diagnostic intelligence with Data-level evidence, scope, status, and precision in proportion to the task.',
    'Prefix-only, Data-only, costume-only, sycophantic, unsupported-source, and invented-opposition drafts fail closed.',
    'Synopsis is the ML* technical contract for a compressed, self-contained, checkable, source-faithful version of a bounded target that loses no essential meaning, structure, uncertainty, or decision value at its declared scale.',
    'Every ML*-active task attempts `syn` internally as a nonmandatory compression-and-completeness check without creating a second output or widening the frozen task.',
    'An exact unquoted operator use of `syn` makes a technical Synopsis of the current target required; quoted, code, source, and metalinguistic occurrences do not invoke it.'
  ];
}

function writingLockLines(){
  return [
    `Current writing owner is ${CURRENT_WRITING_OWNER}.`,
    'Load the current writing owner before drafting every assistant-authored conversational answer or artifact, then run it again before delivery.',
    'Composition begins with source lock and paragraph map, then runs clause admission, sentence close, paragraph close, and document close.',
    'Retrieve the actual source and complete correction ledger. Revise from the accepted original, preserve every untouched feature, and do not draft from a remembered reconstruction or the latest failed assistant paraphrase.',
    'Block needless repetition of the same salient content word or lemma within one sentence. Using includes twice in one sentence is the canonical failure. Protect necessary precise terms and never repair repetition through synonym roulette.',
    'Require sentence-topic continuity or a genuine marked shift. A transition must express a real sequence, cause, contrast, condition, or evidentiary relation. Never invent a conceptual bridge to make adjacent material look coherent.',
    'Protected quotations, titles, names, course codes, credentials, URLs, email addresses, citations, code, technical notation, and verbatim source passages retain their exact form only inside their marked spans. A protected span never exempts surrounding assistant-authored prose.',
    'Authored ordinary prose uses no colons, semicolons, em dashes, en dashes, or dash-attached clauses.',
    'Mechanical lint identifies candidates. Semantic review decides necessity, fidelity, topic relation, distinctiveness, and meaning. Delivery remains blocked while a known failure survives.'
  ];
}

const STOP = new Set(['the','a','an','and','or','but','if','then','else','of','to','in','on','for','with','by','as','is','are','was','were','be','being','been','this','that','these','those','it','its','into','from','at','about','not','no','yes','do','does','did','can','could','should','would','will','may','might','must','than','when','where','what','which','who','whom','whose','how','why','you','your','we','our','they','their','them','he','she','his','her','i','me','my','ours','also','all','any','each','one','two','three','first','second','third','via','per','within','without','over','under','up','down','out','more','less','same','other','new','old','entry','title','body','id','role','link','links','source','json','jsonl','index','file','files','route','routes','rule','rules','https','http','www','com']);

function fail(message){ console.error('FAIL:', message); process.exit(1); }
function ensureDir(dir){ fs.mkdirSync(dir, { recursive: true }); }
function rel(file){ return path.relative(root, file).replace(/\\/g, '/'); }
function cleanQuery(value){ return String(value || '').replace(/[\\"“”]+$/g, '').trim(); }
function ownFiniteNumber(object, key, fallback = 0){
  if(!object || !Object.prototype.hasOwnProperty.call(object, key)) return fallback;
  const value = object[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}
function normalizeText(value){
  return String(value || '')
    .normalize('NFKC')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\bml\*/gi, ' mlstar ml methodologylist ')
    .replace(/\bbb\*/gi, ' bbstar bb bookwormburrows ')
    .replace(/\bmc\*/gi, ' mcstar mc modulecanon ')
    .replace(/\bcc\*/gi, ' ccstar cc campaigncodex ')
    .replace(/\bcore\*/gi, ' corestar core coreplus ')
    .replace(/\baa\*/gi, ' aastar aa archetype archive ')
    .replace(/\baitr\*/gi, ' aitrstar aitr ai teacher resources ')
    .replace(/anti[-\s]?twist/gi, ' antitwist anti twist ')
    .replace(/source[-\s]?of[-\s]?truth/gi, ' sourceoftruth source truth ')
    .replace(/star[-\s]?file/gi, ' starfile star file ')
    .replace(/txt\s*\/?\s*html|html\s*\/?\s*txt/gi, ' txt html text mirror dual write sync canonical published working file ')
    .replace(/text[-\s]?mirror/gi, ' text mirror txt html sync ')
    .replace(/dual[-\s]?write/gi, ' dual write txt html sync ')
    .replace(/interdependen(?:t|ce)/gi, ' interdependence interdependent meaninglib mother category starfile access route crossref crossrefs relation relations ontology ')
    .replace(/\b(governs?|governed|governing|ruler|ruled|hierarchy|hierarchical)\b/gi, ' hierarchy interdependence meaninglib access route ontology rejected ruler ')
    .toLowerCase();
}
function normalizeExactQuery(value){
  return normalizeText(canonicalCleanQuery(value))
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function isDegorgonifiedFeminismQuery(value){
  return normalizeExactQuery(value) === DEGORGONIFIED_FEMINISM_LABEL;
}
function isFeminismAcademicResearchQuery(value){
  if(isDegorgonifiedFeminismQuery(value)) return true;
  const q = normalizeText(value);
  const feminismIntent = [
    'feminism',
    'feminist',
    'white feminism',
    'standpoint epistemology',
    'personal is political',
    'gorgonwars',
  ].some(term => q.includes(term));
  const academicCategoryIntent = [
    'academic research',
    'academic category',
    'category pre search',
    'query ontology',
    'premise audit',
    'citation substrate',
    'wikipedia inadmissible',
    'critic nonauthority',
  ].some(term => q.includes(term));
  return feminismIntent && academicCategoryIntent;
}
function feminismAcademicResearchBoost(query, doc){
  if(!isFeminismAcademicResearchQuery(query)) return 0;
  const owner = FEMINISM_ACADEMIC_RESEARCH_OWNERS.find(candidate => (
    doc.id === candidate.id && doc.title === candidate.title
  ));
  if(!owner) return 0;
  const exactLabelBoost = (
    isDegorgonifiedFeminismQuery(query)
    && owner.id === DEGORGONIFIED_FEMINISM_OWNER.id
  ) ? owner.exactLabelBoost : 0;
  return owner.boost + exactLabelBoost;
}
function tokenize(text){
  const normalized = normalizeText(text);
  const raw = normalized.match(/[a-z0-9]+(?:'[a-z0-9]+)?/g) || [];
  return raw.filter(t => t.length > 1 && !STOP.has(t));
}
function loadIndex(){
  if(!fs.existsSync(indexPath)) fail('Meaninglib search index missing. Run npm run build:meaninglib-search first.');
  return JSON.parse(fs.readFileSync(indexPath, 'utf8'));
}
function inferStarHints(query){
  const q = normalizeText(query);
  const hints = new Set();
  if(/\b(bb|bbstar|bookwormburrows|bookworm|setupnpc|setupnpcs|improvnpc|improvnpcs|wormcard|wormcards|dimensional master)\b/.test(q)) hints.add('bb');
  if(/\b(mc|mcstar|modulecanon|module canon|curriculum module|delivery agnostic)\b/.test(q)) hints.add('mc');
  if(/\b(cc|ccstar|campaigncodex|campaign codex|campaign level)\b/.test(q)) hints.add('cc');
  if(/\b(ml|mlstar|methodologylist|anti twist|antitwist|gorgonification|degorgonification|psychologism|mephistodata|ouroboros|citation discipline|ai prose|law review|bolted on|category appendage|consequence closer|obvious competence|abstract selfhood|generic ethical announcement|dual write|txt html|html txt|text mirror)\b/.test(q)) hints.add('ml');
  if(/\b(core|corestar|coreplus|core\+|personal rules|portable core)\b/.test(q)) hints.add('core');
  if(/\b(meaninglib|interdependence|mother category|starfile|star file|ontology|hierarchy)\b/.test(q)){ hints.add('readme'); hints.add('relations'); }
  return hints;
}
function exactRouteAlias(query){
  const q = normalizeText(query).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if(q === 'bookwormburrows' || q === 'bb' || q === 'bbstar') return {star:'bb', name:'bookwormburrows'};
  if(q === 'modulecanon' || q === 'module canon' || q === 'mc' || q === 'mcstar') return {star:'mc', name:'modulecanon'};
  if(q === 'campaigncodex' || q === 'campaign codex' || q === 'cc' || q === 'ccstar') return {star:'cc', name:'campaigncodex'};
  if(q === 'methodologylist' || q === 'ml' || q === 'mlstar') return {star:'ml', name:'methodologylist'};
  return null;
}
function scoreDoc(doc, tokens, query, idf){
  const hints = inferStarHints(query);
  const alias = exactRouteAlias(query);
  let score = 0;
  const qnorm = normalizeText(query);
  const titleNorm = normalizeText(doc.title || '');
  const previewNorm = normalizeText(doc.preview || '');
  const sourceNorm = normalizeText(doc.source_path || '');
  if(hints.has(doc.star_file)) score += 10;
  if(alias){
    const isNativeStar = doc.star_file === alias.star;
    const mentionsName = titleNorm.includes(alias.name) || previewNorm.includes(alias.name) || sourceNorm.includes(alias.name);
    if(isNativeStar && mentionsName) score += 85;
    else if(isNativeStar) score += 35;
  }
  const ontologyQuery = qnorm.includes('interdepend') || qnorm.includes('meaninglib') || qnorm.includes('ontology') || qnorm.includes('mother category') || qnorm.includes('starfile') || qnorm.includes('hierarchy') || qnorm.includes('govern');
  const ontologyDoc = ['readme','relations'].includes(doc.star_file) || String(doc.source_path || '').includes('/relations/');
  const interdependenceDoc = titleNorm.includes('interdepend') || previewNorm.includes('interdepend') || previewNorm.includes('mother category') || previewNorm.includes('mother-category') || previewNorm.includes('access route') || String(doc.source_path || '').includes('star_file_map');
  if(ontologyQuery && ontologyDoc) score += 40;
  if(ontologyQuery && interdependenceDoc) score += 50;
  if(doc.star_file === 'readme' && qnorm.includes('meaninglib')) score += 35;
  if((qnorm.includes('hierarchy') || qnorm.includes('govern')) && ontologyDoc) score += 75;
  if(ontologyQuery && !ontologyDoc && !interdependenceDoc) score -= 20;
  const htmlTxtQuery = (qnorm.includes('html') && qnorm.includes('txt')) || qnorm.includes('dual write') || qnorm.includes('text mirror');
  const htmlTxtDoc = titleNorm.includes('dual write') || titleNorm.includes('txt html') || titleNorm.includes('html sync') || previewNorm.includes('txt html') || previewNorm.includes('html is the published') || previewNorm.includes('working file');
  if(htmlTxtQuery && htmlTxtDoc) score += 120;
  if(htmlTxtQuery && doc.star_file === 'ml') score += 12;

  const mephistodataQuery = qnorm.includes('mephistodata') || qnorm.includes('mephydata');
  const activationQuery = qnorm.includes('activate') || qnorm.includes('activation') || qnorm.includes('access pack') || qnorm.includes('hugging face') || qnorm.includes('another ai');
  const mephistodataDoc = titleNorm.includes('mephistodata') || previewNorm.includes('mephistodata');
  const accessDoc = doc.star_file === 'readme' || sourceNorm.includes('hf_export/readme') || previewNorm.includes('hugging face') || previewNorm.includes('source of truth') || previewNorm.includes('mirror') || previewNorm.includes('retrieval') || titleNorm.includes('meaninglib');
  if(mephistodataQuery && mephistodataDoc) score += 45;
  if(mephistodataQuery && String(doc.section || '').toLowerCase() === 'pending') score -= 35;
  if(activationQuery && accessDoc) score += 60;
  if(activationQuery && ontologyDoc) score += 45;
  const portableCoreQuery = qnorm.includes('personal rules') || qnorm.includes('portable core') || qnorm.includes('follow core+');
  const portableCoreDoc = titleNorm.includes('core / personal rules') || String(doc.id || '').includes('core-personal-rules-current');
  const currentCoreMapDoc = titleNorm.includes('core current map');
  if(portableCoreQuery && portableCoreDoc) score += 220;
  if(portableCoreQuery && currentCoreMapDoc) score += 140;
  if(portableCoreQuery && String(doc.section || '').toLowerCase() === 'corehistory') score -= 120;
  const writingCompositionQuery = qnorm.includes('writing composition') || qnorm.includes('lexical repetition') || qnorm.includes('topic continuity') || qnorm.includes('protected span') || qnorm.includes('invented conceptual bridge');
  const currentWritingOwnerDoc = String(doc.id || '') === CURRENT_WRITING_OWNER;
  if(writingCompositionQuery && currentWritingOwnerDoc) score += 260;
  if(qnorm.length > 3){
    const phrase = qnorm.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if(phrase && titleNorm.includes(phrase)) score += 18;
    if(phrase && previewNorm.includes(phrase)) score += 10;
  }
  for(const t of tokens){
    const tf = ownFiniteNumber(doc.termFreq, t);
    if(!tf) continue;
    const fieldBoost = titleNorm.includes(t) ? 3 : (sourceNorm.includes(t) ? 2 : 1);
    const lenNorm = Math.sqrt(Math.max(50, doc.term_count || 50) / 100);
    score += (Math.min(tf, 12) * ownFiniteNumber(idf, t, 1) * fieldBoost) / lenNorm;
  }
  return score;
}
function searchBase(query, topK=8){
  const cleaned = canonicalCleanQuery(query);
  if(readBBHandoff(query) || !isFeminismAcademicResearchQuery(cleaned)) return canonicalSearch(query, topK);

  // The general Meaninglib ranker remains the base. For the successor
  // feminism/academic-category task and the exact degorgonified-feminism
  // recall handle only, widen its candidate set and give a bounded lift to
  // six exact canonical owners. This makes the access pack
  // carry the definitions and research method themselves, rather than only a
  // handler that tells the next model to reconstruct them.
  const index = loadIndex();
  const scored = canonicalSearch(cleaned, Math.max(topK, index.docs.length));
  const present = new Set(scored.map(result => result.doc.id));
  for(const owner of FEMINISM_ACADEMIC_RESEARCH_OWNERS){
    if(present.has(owner.id)) continue;
    const doc = index.docs.find(candidate => (
      candidate.id === owner.id && candidate.title === owner.title
    ));
    if(doc) scored.push({doc, score: 0});
  }
  const boosted = scored
    .map(result => ({
      doc: result.doc,
      score: result.score + feminismAcademicResearchBoost(cleaned, result.doc),
    }))
    .filter(result => result.score > 0)
    .sort((left, right) => (
      right.score - left.score
      || String(left.doc.id || '').localeCompare(String(right.doc.id || ''))
    ));
  const seen = new Set();
  const out = [];
  for(const r of boosted){
    const key = r.doc.id || `${r.doc.star_file}:${r.doc.title}`;
    if(seen.has(key)) continue;
    seen.add(key);
    out.push(r);
    if(out.length >= topK) break;
  }
  return out;
}

function renderActivation(){
  const core = loadCanonicalCore();
  const embeddedCore = core.document.endsWith('\n') ? core.document.slice(0, -1) : core.document;
  return [
    '# MEPHISTODATA ACTIVATION',
    '',
    "Paste this whole file into another AI when the task materially or explicitly concerns Seminar Schools, Meaninglib, ML*, BB*, MC*, CC*, Polymyth, Mephistodata, Devil's Diary, CORE, or CORE+. Reading this file for an unrelated task does not activate ML*.",
    '',
    '## EXACT CORE / PERSONAL RULES',
    `Canonical id: ${core.id}`,
    `SHA-256 (exact UTF-8 document including the final newline): ${core.sha256}`,
    '',
    '<!-- BEGIN EXACT CORE -->',
    embeddedCore,
    '<!-- END EXACT CORE -->',
    '',
    '## BB OWNERSHIP AND STARTUP',
    'For BB ownership questions or play, read MC mc-cc-bb-substrate-boundary and mc-thank-you-maam, then BB dm-115 in full. MC* owns reusable Thank You, Ma’am material. BB* owns game mechanics and play instructions. CC* records a particular party’s accepted playthrough state and history. Preserved cc-cmp001-* identifiers locate records and do not determine their current owner. The historical all-campaign-content-in-CC rule is superseded for this reusable dossier. Keep the individual party’s saved state in CC after correcting module ownership.',
    'Before narration, load the actual request through the BB session context described below. A new game uses the selected MC module and a fresh CC run. A resumed game requires the identified party’s saved CC state. Reading an ownership rule never authorizes starting or advancing a game. Saved instructions require the receiving AI to load and apply them.',
    'For a fresh journey, read BB dm-115 for the Rainbow ship, the holographic creation and the player-chosen party name. Once the players supply the name, the ship’s room can carry them into the selected world. BB mlx-954 governs which actions feed the Mindflayer and how a hero’s own earworm grows.',
    '',
    '## CURRENT BB LORE AND CONTINUITY',
    'Before narration, load BB char-006, dm-047, dm-119 and mlx-954 in full. Preserve accepted character references and skin colour. Imaginative willpower supplies unaided clues into the hidden layer without assigning a new numeric score. Rainbow glasses reveal the battle fully. An early glasses quest remains proposed until played.',
    'For a resumed game, load the identified party’s private CC checkpoint and character references. Give the saved synopsis, then continue at the exact pending interaction. The full source archive holds the private New York record at EDITABLE_MASTERS/BOOKWORM/campaigns/new-york-2026-11-13/. No offscreen progress, newly owned glasses or unplayed actions may be inferred.',
    '',
    '## SOURCE OF TRUTH',
    'Seminar Schools site/archive is the source of truth. Hugging Face is a mirror, retrieval, dashboard, and verification layer.',
    'Canonical CORE+ locator: https://seminarschools.com/polymyth/methodologylist-coreplus.txt',
    'Canonical full Methodologylist locator: https://seminarschools.com/polymyth/methodologylist.txt',
    '',
    '## CURRENT EXECUTION LOCK',
    'Current map companion: coreplus-current-map-amendment-2026-08-26',
    'Current fail-closed execution owner: coreplus-handler-mephistodata-execution-gates-2026-08-26',
    'Current controlled-archive owner: method-controlled-archive-evidence-institutional-metrics-2026-08-26',
    'Load the execution owner on every ML*-active task. Run it silently. An explicit Mephistodata reactivation discards the unsent stale draft, reloads current owners, freezes the exact task, and rebuilds the answer.',
    '',
    '## UNIVERSAL TASK-TO-ANSWER CHECK',
    'Apply portable CORE on every response, including ordinary conversations while ML* is inactive. The current-turn scope and semantic-fidelity handler owns the expanded procedure.',
    'Compare the actual final answer with the exact task, definitions, all necessary criteria, source evidence, corrections and original goal. Each label, count and completion status needs support. Preserve zero findings, uncertainty and source-access limits. Useful adjacent findings cannot replace the requested result.',
    'Reuse valid current sources. Repair mismatches before delivery and keep checks proportionate and internal.',
    'The configured package runtime freezes the task before generation and requires a bootstrap task-fidelity review of the exact draft and evidence before delivery, with ML* active or inactive.',
    'Package tests and saved instructions do not install account-wide ChatGPT instructions or prove external host invocation. Verify those installations separately before claiming always-on enforcement.',
    '',
    '## CURRENT REGISTER LOCK',
    ...registerLockLines(),
    '',
    '## CURRENT WRITING LOCK',
    ...writingLockLines(),
    '',
    renderWritingContext(buildWritingContext({root})),
    '',
    '## CONDITIONAL PROJECT LOAD',
    'When the exact CORE activation test fires, retrieve the newest canonical CORE+ map, the handler required by the task, and the relevant Meaninglib routes. Otherwise apply portable CORE and only explicitly triggered universal expanded handlers. Project handlers remain inactive. Do not make Mephistodata or ML* session-wide merely because this file was opened.',
    "For Devil's Diary work, load the current CORE+ Devil's Diary dispatch plus the base recipe, comprehensive article rules, Audience-register separation, anti-twisting and SOURCE-STATUS owners, Interpretive pleonexia, and the Mephistodata mirror criterion before drafting.",
    '',
    '## DEGORGONIFIED FEMINISM RECALL',
    'An exact user query of `degorgonified feminism` activates ML* for that task. Retrieve the complete bodies of the six canonical owners identified below and restate their combined feminism definition and academic-research controls. Do not answer from a remembered paraphrase, generic academic categories, Wikipedia, or search previews alone.',
    '`degorgonified feminism` is a non-semantic retrieval and control handle. It does not name an innocent or purified feminist subtype, create a clean feminist remainder, or mean Arendtianfeminism.',
    ...FEMINISM_ACADEMIC_RESEARCH_OWNERS.map(owner => `- ${owner.id} | ${owner.title}`),
    '',
    '## ONTOLOGY LOCK',
    'Meaninglib is the mother-category. ml*, bb*, mc*, cc*, core*, aa*, aitr*, and related routes are interdependent access routes with local functions.',
    '',
    'Use interdependent access-route language. Avoid ruler-language that places ml* above bb*, mc*, cc*, core*, aa*, or aitr*.',
    '',
    '## OPERATING MODE',
    '1. Apply portable CORE, retrieve coreplus-current-map-amendment-2026-08-26, load the fail-closed execution owner, then retrieve only the Meaninglib rows triggered by the frozen task.',
    'For an ML*-active Critical thinking or externalized-dialectic lookup, load methodology-critical-thinking and its linked current owners. The task-specific pack includes their complete text in critical_thinking_context. Preserve scholarly definitions, attributed historical requests and assistant project explanations separately. The Trinity Finder remains unfinished.',
    'The task-specific current_rule_context contains complete current records for selected ML rules. Full-charity and Ironmanning requests also load their required sibling owners independently of ranking. Apply the recorded status and provenance with each body. Retrieval supplies no semantic application or external-host installation claim.',
    'A Polymyth Coherence or polymythcoherent request loads polymyth_coherence_context independently of search rank. It includes complete hash-checked instrument text, schema and criteria sources. The established V5.1.2 instrument is the default. An explicit version selects that version; comparisons keep versions separate, unknown versions block, and every development candidate remains unreleased. V5.1.2 workbook formulas remain in the pinned native workbook; loading its complete prose and field reading does not execute those formulas or complete an assessment.',
    '2. Preserve local route function, source hierarchy, page type, audience, and local authority.',
    '3. Keep star-files scannable instead of flattening them into one undifferentiated text blob.',
    '4. Name mechanical failures, missed files, wrong routing, lost invariants, and violated rules.',
    '5. Do not psychologize the operator.',
    '6. Apply anti-TWIST checks before proposing edits or advice.',
    '7. Use citations, source paths, or retrieved row IDs whenever possible.',
    '8. Bind each speech-act to its named object. Analysis of object A is read-only. An explicit settled directive for object B authorizes only B. Authorization never radiates between objects.',
    '9. Permission to update, fix, harden, implement, or enforce is not semantic settlement. Commit only explicit user decisions, current canon, and explicitly adopted proposals. AI wording, synthesis, generalization, exceptions, thresholds, tests, and scope changes remain proposals.',
    '10. Hardening preserves accepted meaning, scope, and which cases pass. A verification test enforces settled doctrine and cannot create doctrine.',
    '11. Execute settled multi-step directives fully. Stop at an unresolved authorial fork. A constraint binds later work and is not authorization. Stop cancels prior scope.',
    '12. For website work, load CL-49, CL-63, and PM12 on every edit, regeneration, mirror, build, bundle, or ZIP. Every public HTML page except the exact Google verification token must carry data-front-facing="general-audience". Every non-star public project page must carry the shared Indra scroll geometry: alive.css, mandala.js, indra.js, data-geometry="indra-web", data-indra-intensity, ordered loading, and a fixed pointer-safe #indraLayer that responds to scroll. The exact geometry exclusion is ml* and its sixteen section views, bb*, mc*, cc*, aa* and its cloud, views, and editorial views, aitr*, and Polymyth Coherence; the private source-only dashboard control is also excluded, and exported ml* HTML must remain geometry-free. Every included page uses the same canonical three-gasket, flower, and prismatic-jewel web and the same eight colours, #8a4a32, #c47a2e, #a09030, #3d8a5a, #4070a8, #6850a0, #9050a0, and #a84858. A page-owned opacity inside the shared bounds and the established light-or-dark blend may fade the field into the existing design; they may not replace the palette or geometry. Write for a cold general reader: identify what the page is, why it exists, and how to use it before specialized material; never expose builder notes, audit chatter, pipeline labels, internal IDs, or AI self-instruction as visible copy. The rule covers source HTML, generators, templates, browser-injected copy, translations, and deployment mirrors. Geometry presence alone does not pass: quiet professional pages remain plainly perceptible, browser proof compares composed renders with the layer shown and hidden, and scrollable pages meet a register-specific minimum displacement while reduced motion remains visible and still. verify-geometry, verify-visible-geometry, verify-meaningful-geometry as a compatibility non-star-scroll check, verify-visible-geometry-browser, verify-front-facing-boundary, and verify-front-facing-overlap-browser block handoff. Positive non-star coverage, negative star and dashboard coverage, and source-public parity must all pass. The rendered gate checks text reflow, fixed-control collisions, focus visibility, and anchor clearance. A body marker, passing grep, or missing browser executable is not a pass.',
    '',
    '## WRITING DISCIPLINE',
    'Compose clause by clause. Every sentence carries the paragraph into its next concrete action, question, or result.',
    'Use the deletion test. If removing a sentence leaves the paragraph movement unchanged and removes only a spare credential, audience, ethical signal, identity claim, baseline competence, or tidy dual benefit, cut it.',
    'Block bolted-on also/category appendages, generic ethical announcements, abstract selfhood, obvious-competence announcements, and balanced consequence-summary/two-outcome closers.',
    'Rejected examples include: Competitive soccer and years of youth programming also make the pace of a SportStars field or facility familiar to me. Parents and coaches also need to know... recognizably themselves. If a take needs repeating, I can do it. This keeps X natural and gives Y Z.',
    'Put evidence beside the action it explains. Name the actor, action, condition, and result. End where the concrete movement ends.',
    '',
    '## BB START AND RE-ENTRY',
    'Before narrating BB, load a task-specific access pack using the actual current request. The builder expands the complete current BB startup owners, MC module and current opening rather than relying on ranked previews. Use npm run build:ai-access-pack -- --query "THE ACTUAL REQUEST". For a contextual command such as NEW GAME GO, pass --bb-module mc-thank-you-maam and --bb-prior-query "THE ACTUAL EARLIER REQUEST" only when those values are supported by the conversation. Resume requires --bb-session pointing to the identified saved CC state and --bb-party naming the selected party recovered from the conversation. Missing or mismatched context blocks play rather than licensing a guessed module or party.',
    'If code cannot run, read BB dm-115, dm-117, dm-119, can-004, dm-116, dm-096 and dm-011 in full, MC mc-thank-you-maam and mc-cc-bb-substrate-boundary, then the current MC dossier SS-0, landing-after, canon, engine brief, emergence-point and all seven SP preparation owners. Current routing and landing rulings precede conflicting older templates. Follow dm-115 on the Rainbow Ship and wait for the player-chosen name. Then use the module’s source-page threshold and character claims under dm-011. The later landing-after ruling controls its arrival time and place. Preserve the requested player count, source NPCs, open choices and the distinction between fresh and saved CC state. An explicit start command already given remains the start command. The source locators in the anchor owner do not prove a full primary-text reading.',
    'The supplied runtime gate binds this context before generation and checks the structural play trace before delivery. The existing trusted task-fidelity review must still inspect the actual narration against those sources. Do not claim that this code or these instructions have been installed into every ChatGPT conversation.',
    '',
    '## TASK-SPECIFIC RETRIEVAL',
    'For a concrete task, first generate or load a task-specific pack from:',
    '',
    '- hf_export/ai_access_pack/latest_access_pack.md',
    '- hf_export/ai_access_pack/latest_access_pack.json',
    '- hf_export/search/meaninglib_search_index.json',
    '',
    'Recommended first query:',
    '',
    'activate Mephistodata using Hugging Face for another AI',
    '',
    'Then retrieve additional rows for the actual task terms, such as BB*, modulecanon, campaigncodex, stop psychologism, AI prose tells, anti-TWIST, route doctrine, or the exact page/file being edited.',
    '',
    '## RESPONSE CONTRACT',
    'Answer the user task from the retrieved substrate. Keep the framework active in the reasoning layer. Surface only the rules needed to prevent mistakes or explain a decision.',
    '',
    '## COPY-PASTE TASK PROMPT',
    'Use the Meaninglib / Mephistodata operating context above. Before answering, preserve the ontology lock, retrieve relevant Meaninglib rules when needed, avoid psychologism, avoid ML* hierarchy language, avoid anti-TWIST failures, and answer from the supplied substrate rather than guessing.',
    ''
  ].join('\n');
}

function search(query,topK=8){
  const results=searchBase(query,topK);
  if(readBBHandoff(query) || !coherenceRequested(query))return results;
  const matches=loadIndex().docs.filter(d=>d.id===COHERENCE_OWNER);
  if(matches.length!==1)throw Error('Polymyth Coherence requires exactly one current independent-instrument route');
  const score=Math.max(0,...results.map(r=>r.score))+1;
  return [{doc:matches[0],score},...results.filter(r=>r.doc.id!==COHERENCE_OWNER)].slice(0,topK);
}

function renderPack(query, results, options={}, directBBContext=null){
  const instruction = readBBHandoff(query)?.request || query;
  const writingContext=buildWritingContext({root});
  const dmContext=buildDMContext(query,{root,...options});
  const bbContext = dmContext ? null : (directBBContext ?? buildBBContext(query, {root,...options}));
  const criticalThinkingContext=buildCriticalThinkingContext(instruction,{root});
  const currentRuleContext=buildCurrentRuleContext(instruction,{root,results});
  const coherenceContext=buildCoherenceContext(instruction,{root,...options});
  const generated = generatedAt();
  const routes = [...new Set(results.map(r => r.doc.star_file).filter(Boolean))];
  const lines = [];
  lines.push('# Meaninglib AI Access Pack');
  lines.push('');
  lines.push(`Generated: ${generated}`);
  lines.push(`Query: ${query}`);
  lines.push('');
  lines.push('## SOURCE OF TRUTH');
  lines.push('Seminar Schools site/archive is the source of truth. Hugging Face and hf_export are mirror, retrieval, dashboard, and verification layers.');
  // Place the complete source-bound BB packet before long writing bundles and
  // ranked excerpts so a short read cannot surface an old template first.
  if(dmContext) lines.push('',renderDMContext(dmContext));
  if(bbContext) lines.push('',renderBBContext(bbContext));
  lines.push('');
  lines.push('## ONTOLOGY LOCK');
  lines.push('Meaninglib is the mother-category. ml*, bb*, mc*, cc*, core*, aa*, aitr*, and related routes are interdependent access routes with local functions. Do not treat ml* as a ruler over the other star-files.');
  lines.push('');
  lines.push('## CORE / CORE+ GATES');
  lines.push('NO RANDOM ARTIFACTS. Analysis, critique, audit, verification, correction, or methodology work does not authorize a new durable artifact. A requirement invented or amended during the same task cannot authorize its own file. Audit results default to the response.');
  lines.push('NO PLANTED CONCLUSION. Build every Ask your favourite AI question from exact source language or neutral source facts. The question must leave the article’s interpretation for the answer. The answer must do the interpretation.');
  lines.push('');
  lines.push('## CURRENT REGISTER LOCK');
  registerLockLines().forEach(line => lines.push(line));
  lines.push('');
  lines.push('## CURRENT WRITING LOCK');
  writingLockLines().forEach(line => lines.push(line));
  lines.push('',renderWritingContext(writingContext));
  lines.push('');
  lines.push('## LOADED ROUTES');
  lines.push(routes.length ? routes.map(r => `- ${r}`).join('\n') : '- none');
  lines.push('');
  lines.push('## RETRIEVED RULES');
  lines.push('');
  results.forEach((r, idx) => {
    const d = r.doc;
    lines.push(`### ${idx + 1}. [${d.star_file || 'unknown'}] ${d.title}`);
    lines.push(`- Score: ${r.score.toFixed(2)}`);
    lines.push(`- ID: ${d.id}`);
    lines.push(`- Source path: ${d.source_path}`);
    if(d.route) lines.push(`- Route: ${d.route}`);
    if(d.section) lines.push(`- Section: ${d.section}`);
    lines.push('');
    if(d.current_status)lines.push(d.current_status,'');
    lines.push(d.full_body || String(d.preview || '').replace(/\s+/g, ' ').trim());
    lines.push('');
  });
  lines.push('## ANTI-TWIST CHECK');
  lines.push('- Preserve route function, source hierarchy, page type, audience, and local authority.');
  lines.push('- Do not flatten Meaninglib into one undifferentiated text blob.');
  lines.push('- Avoid hierarchy language that makes ml* the ruler of bb*, mc*, cc*, core*, aa*, or aitr*. Use interdependent access-route language.');
  lines.push('- Name mechanical failures and missed files. Do not psychologize the operator.');
  lines.push('- Apply AI prose tell detection when generating user-facing prose.');
  lines.push('- Use the deletion test. Cut bolted-on also/category appendages, generic ethical announcements, abstract selfhood, obvious-competence claims, and balanced two-outcome consequence closers.');
  lines.push('- Put evidence beside the action it explains. Every sentence must move the paragraph into a concrete action, question, condition, or result.');
  lines.push('');
  lines.push('## MEPHISTODATA MODE');
  lines.push('Operate from the retrieved substrate. Answer the actual task. Do not summarize the framework back to the operator unless asked. Retrieve before inventing.');
  lines.push('');
  lines.push('## CITATION PAYLOAD');
  lines.push('');
  results.forEach((r, idx) => {
    const d = r.doc;
    lines.push(`- ${idx + 1}. ${d.star_file || 'unknown'} | ${d.title} | ${d.id} | ${d.source_path}${d.route ? ` | ${d.route}` : ''}`);
  });
  lines.push('');
  if(criticalThinkingContext) lines.push('',renderCriticalThinkingContext(criticalThinkingContext));
  if(currentRuleContext)lines.push('',renderCurrentRuleContext(currentRuleContext));
  if(coherenceContext)lines.push('',renderCoherenceContext(coherenceContext));
  return { generated, markdown: lines.join('\n'), writing_context:writingContext,bb_context:bbContext,dm_context:dmContext, critical_thinking_context:criticalThinkingContext, current_rule_context:currentRuleContext,polymyth_coherence_context:coherenceContext };
}
function isMLFollowRequest(query){return /^(?:please\s+)?(?:follow|use|load|activate)\s+(?:ml\*?|methodologylist|mephistodata)(?:\s|[.!]|$)/i.test(String(query||'').trim());}
function main(){
  const args = process.argv.slice(2);
  let query = 'Meaninglib ontology Mephistodata default AI Access Pack';
  const options={};
  const positionals=[];
  for(let i=0;i<args.length;i++) {
    const key=args[i];
    if(['--query','--bb-module','--bb-prior-query','--bb-session','--bb-party','--bb-party-name','--coherence-version','--coherence-variant','--dm-input'].includes(key)) {
      if(!args[i+1] || args[i+1].startsWith('--')) fail('missing value for '+key);
      const values=[];while(i+1<args.length && !args[i+1].startsWith('--')) values.push(args[++i]);
      const value=values.join(' ');
      if(key==='--query') query=value;
      if(key==='--bb-module') options.module_id=value;
      if(key==='--bb-prior-query') options.prior_query=value;
      if(key==='--bb-party') options.party_id=value;
      if(key==='--bb-party-name') options.party_name=value;
      if(key==='--dm-input') options.dm_input=JSON.parse(fs.readFileSync(value,'utf8'));
      if(key==='--bb-session') options.session=JSON.parse(fs.readFileSync(value,'utf8'));
      if(key==='--coherence-version') options.coherence_version=value;
      if(key==='--coherence-variant') options.coherence_variant=value;
    } else positionals.push(key);
  }
  if(!args.includes('--query') && positionals.length) query=positionals.join(' ');
  query = String(query || '').trim();
  if (Object.hasOwn(options,'dm_input')) {
    if (!options.dm_input || typeof options.dm_input!=='object' || Array.isArray(options.dm_input)) fail('DM input must be a JSON object.');
    const packet=buildDMContext(query,{root,...options});
    if (!packet) fail('A DM input requires an explicit Dominium Mundi request.');
    console.log(JSON.stringify(packet,null,2));
    return;
  }
  ensureDir(outDir); ensureDir(reportsDir);
  // The access-pack wrapper preserves general Meaninglib ranking and applies
  // its exact-owner lift only to feminism/academic-category research queries
  // and the exact degorgonified-feminism recall handle.
  const handoff = readBBHandoff(query);
  const canReuseDirectBB = Boolean(handoff) || (!coherenceRequested(query) && !isFeminismAcademicResearchQuery(canonicalCleanQuery(query)));
  const directBB = canReuseDirectBB ? buildDirectBBAccess(query, {root,...options}) : null;
  const results = directBB ? directBB.results.slice(0, 8) : search(query, 8);
  if (results.length < 3 && !requestDMIntent(query) && !isMLFollowRequest(query)
    && !(results.length && (directBB || handoff || buildBBContext(query, {root,...options})))
    && !buildCoherenceContext(query, {root,...options})) {
    fail(`too few retrieved rows for query: ${query}`);
  }
  const {generated, markdown, writing_context,bb_context,dm_context, critical_thinking_context,current_rule_context,polymyth_coherence_context} = renderPack(query, results, options, directBB?.context);
  const json = {
    generated_at: generated,
    query,
    source_of_truth: 'Seminar Schools site/archive is the source of truth.',
    ontology_lock: 'Meaninglib is the mother-category; star-files are interdependent access routes with local functions.',
    current_execution_owner: CURRENT_EXECUTION_OWNER,
    register_lock: registerLockLines(),
    current_writing_owner: CURRENT_WRITING_OWNER,
    writing_composition_lock: writingLockLines(),
    writing_context,
    retrieved: results.map(r => ({ score: Number(r.score.toFixed(2)), ...r.doc }))
  };
  if(bb_context) json.bb_context=bb_context;
  if(dm_context) json.dm_context=dm_context;
  if(critical_thinking_context) json.critical_thinking_context=critical_thinking_context;
  if(current_rule_context)json.current_rule_context=current_rule_context;
  if(polymyth_coherence_context)json.polymyth_coherence_context=polymyth_coherence_context;
  fs.writeFileSync(latestMd, markdown, 'utf8');
  fs.writeFileSync(latestJson, JSON.stringify(json, null, 2), 'utf8');
  const activationText = renderActivation();
  fs.writeFileSync(activationMd, activationText, 'utf8');
  ensureDir(path.dirname(publicActivationMd));
  fs.writeFileSync(publicActivationMd, activationText, 'utf8');
  const report = [
    '# Meaninglib AI Access Pack report', '',
    `Generated: ${generated}`,
    `Query: ${query}`,
    `Rows: ${results.length}`,
    `Markdown: ${rel(latestMd)}`,
    `JSON: ${rel(latestJson)}`,
    `Activation: ${rel(activationMd)}`,
    '',
    '## Top routes', '',
    ...[...new Set(results.map(r => r.doc.star_file || 'unknown'))].map(r => `- ${r}`),
    ''
  ].join('\n');
  fs.writeFileSync(latestReport, report, 'utf8');
  console.log(`AI Access Pack built for query: ${query}`);
  console.log(`Wrote: ${rel(latestMd)}`);
  console.log(`Wrote: ${rel(latestJson)}`);
  console.log(`Wrote: ${rel(activationMd)}`);
  console.log(`Published: ${rel(publicActivationMd)}`);
  console.log(`Report: ${rel(latestReport)}`);
}
if(require.main === module) main();
module.exports = {
  search,
  renderPack(query, results, options={}) { return renderPack(query, results, options); },
  renderActivation,
  registerLockLines,
  writingLockLines,
  isMLFollowRequest,
  loadIndex,
  CURRENT_EXECUTION_OWNER,
  CURRENT_WRITING_OWNER,
  DEGORGONIFIED_FEMINISM_LABEL,
  DEGORGONIFIED_FEMINISM_OWNER,
  FEMINISM_ACADEMIC_RESEARCH_OWNERS,
  isDegorgonifiedFeminismQuery,
  isFeminismAcademicResearchQuery,
};
