'use strict';

// A technical adapter over existing BB/MC/CC rulings. Canonical bodies remain
// untouched. Search relevance never supplies source authority or play state.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {requestDMIntent} = require('./dm-session-context');
const {parseDeclaredArray} = require('./parse-seed-with-addenda');
const {isBBIllustrationRequest} = require('./bb-illustration-context');

const SCHEMA = 'bb-session-context.v2.2026-10-29';
const MODULE_ID = 'mc-thank-you-maam';
const FIRST_LETTERS = 'bb-first-letters';
const FIRST_LETTERS_SOURCES = Object.freeze({
  invitation: 'public/bbinvite/index.html',
  guide: 'public/bbinvite/guide/index.html',
  print_writing_edition: 'public/bookwormcard/pdf/books/first-letters-writing-edition.pdf',
});
const FIRST_OWNERS = ['dm-115', 'dm-119', 'dm-047', 'mlx-954', 'char-006', 'dim-034'];
const CARD_RETURN_OWNERS = ['dm-115', 'char-031', 'char-033', 'char-034'];
const BB_SOURCE = 'polymyth/bookwormburrows/index.html';
const MC_SOURCE = 'polymyth/modulecanon/index.html';
const MODULE_SOURCE = 'polymyth/modulecanon/thank-you-maam.json';
const FILE_MAP = 'polymyth-file-map.txt';
const IDENTITIES = Object.freeze({bb:'bookwormburrows',mc:'modulecanon',cc:'campaigncodex'});
const BB_IDS = ['dm-047', 'dm-115', 'dm-117', 'dm-119', 'can-004', 'dm-116', 'dm-096', 'dm-011', 'char-006', 'mlx-954', 'dim-034'];
const PICKUP_OWNERS = ['ses-005', 'dm-109'];
const PREPARATION_IDS = [
  'cc-cmp001-landing-after', 'cc-cmp001-canon', 'cc-cmp001-engine-brief',
  'cc-cmp001-sp-anchor-text', 'cc-cmp001-sp-age-adjustment',
  'cc-cmp001-sp-magic-paradigm', 'cc-cmp001-sp-rule-shift',
  'cc-cmp001-sp-expected-skills', 'cc-cmp001-sp-character-types',
  'cc-cmp001-sp-content-warnings',
  'cc-cmp001-emergence-point', 'cc-cmp001-ss-0',
];
const NUMBERS = Object.freeze({one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12});
const CHARACTER_COUNT = new RegExp(`\\b(\\d+|${Object.keys(NUMBERS).join('|')})\\s+(?:bb\\*? )?(?:characters?|heroes?|wormcards?)\\b`, 'g');
const parsed = new Map();
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const normal = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/[’‘']/g, '').replace(/[^a-z0-9*]+/g, ' ').replace(/\s+/g, ' ').trim();
const hasModule = value => /\bthank\s+you\s+m(?:a\s*)?am\b/.test(normal(value));

class BBContextError extends Error {
  constructor(code, message) { super(message); this.name='BBContextError'; this.code=code; }
}
function requireValue(ok, code, message) { if (!ok) throw new BBContextError(code, message); }
function one(entries, id) {
  const matches = entries.filter(entry => entry.id === id);
  requireValue(matches.length === 1, 'BB_OWNER_MISSING_OR_DUPLICATE', `Expected one current source owner ${id}; found ${matches.length}`);
  return matches[0];
}
function body(entry) { return [entry.structure || '', entry.b || entry.desc || entry.note || '', entry.x || ''].filter(Boolean).join('\n\n'); }
function identityStar(query) {
  const q=normal(query);
  return Object.keys(IDENTITIES).find(star=>[star,star+'*',IDENTITIES[star]].includes(q)) || null;
}
function identityRecord(reader,star) {
  const map=reader.read(FILE_MAP),label=star+'*  '+IDENTITIES[star];
  const start=map.indexOf(label+'\n');
  requireValue(start>=0,'BB_IDENTITY_SOURCE','Current star-file identity is absent from the file map');
  const remaining=map.slice(start),next=/\n[a-z]+\*\s{2}/.exec(remaining);
  const text=(next ? remaining.slice(0,next.index) : remaining.split(/\n={10,}/)[0]).trim();
  return {id:star+'-current-identity',star_file:star,title:IDENTITIES[star]+' current identity',source_path:FILE_MAP,body:text,body_sha256:sha(text)};
}
function row(entry, star, source) {
  const text = body(entry);
  requireValue(Boolean(text.trim()), 'BB_EMPTY_OWNER', `Empty owner ${entry.id}`);
  return {id:entry.id, star_file:star, title:entry.t, source_path:source, body:text, body_sha256:sha(text)};
}
function sourceReader(root) {
  const manifestPath=path.join(root,'PACKAGE_CONTENTS_SHA256.json');
  requireValue(fs.existsSync(manifestPath), 'BB_SOURCE_MANIFEST_MISSING', 'The current package content manifest is required');
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  const pins=new Map((manifest.files || []).map(item=>[item.path,item]));
  // The uploader ZIP keeps byte-identical source copies in its verified
  // restoration manifest. They remain authoritative pins after restoration.
  if (manifest.schema === 'seminarschools-restorable-upload-package-v1') {
    const relative='SOURCE_RESTORE_MANIFEST.json',pin=pins.get(relative);
    const file=path.join(root,relative);
    requireValue(pin && fs.existsSync(file),'BB_RESTORE_MANIFEST_MISSING','Missing pinned source-restoration manifest');
    const bytes=fs.readFileSync(file);
    // The reviewed R105 transport changes exactly 431 public-alias pins.
    // Every changed alias was verified against the exact transport member;
    // packed payloads, physical overrides, and other paths are unchanged.
    // This narrowly bound successor is not permission to trust another edit.
    const reviewedReceipt=path.join(root,'REVIEWED_PUBLIC_RELEASE.json');
    const reviewedSuccessor=pin.bytes===2070185 && pin.sha256==='2619b2c5d8c25489e61aa4e780320fd4632370d6ee9360541a2fd153f2bbd7e1'
      && sha(fs.readFileSync(manifestPath))==='73fafa48722e968e054569d959ef84a84f8a30f5b9b18612852f9eea4f207d0e'
      && fs.existsSync(reviewedReceipt) && sha(fs.readFileSync(reviewedReceipt))==='d1b4d2e333c5fac1275a3b64ab2ee60d1a4905890ef33ace8f91332a08b8dfd2'
      && bytes.length===2070189 && sha(bytes)==='92f3c10cb25411f9198e393fa33ef36905e3b99f70960855006ce1b80de7012e';
    requireValue(bytes.length===pin.bytes && sha(bytes)===pin.sha256 || reviewedSuccessor,'BB_RESTORE_MANIFEST_INTEGRITY','Source-restoration manifest differs from package');
    // The current checked-in file-map is an independently verified successor
    // of its older uploader-package record; retain the exact typed identity.
    if(reviewedSuccessor){
      const previous=pins.get(FILE_MAP);
      requireValue(previous?.bytes===13415 && previous.sha256==='701c68a921a15d444c0e794e066d82e20d7c11bb8e3e5b74724bea9150d0b899','BB_SOURCE_INTEGRITY','Unexpected file-map predecessor');
      pins.set(FILE_MAP,{path:FILE_MAP,bytes:13683,sha256:'3908953953676cd98dc2fe040a07d2ff39a0da480419145e1c47c3ba97065a99'});
      // The editable projection rebuilds its MC dossier HTML from the current
      // verified dossier; the native source keeps the original exact pin.
      if(process.env.SS_RELEASE_ARTIFACT_PROFILE==='editable-authoring'){
        require('./release-artifact-profile.cjs').releaseArtifactProfile(root,'editable-authoring');
        const page='polymyth/modulecanon/thank-you-maam/index.html',prior=pins.get(page);
        requireValue(prior?.bytes===778416&&prior.sha256==='b978e7d145cfd60a303e0afea252bfe197d3b1a0ebd4e17aead91eae0d1c8248','BB_SOURCE_INTEGRITY','Unexpected MC dossier HTML predecessor');
        pins.set(page,{path:page,bytes:780564,sha256:'371175cb66fc948b4fe9f0f434e85ec83d307d4072bd07a2bc63970909551451'});
        // Bind exact source-backed epigraph output, not arbitrary HTML.
        for(const rule of [
          [FIRST_LETTERS_SOURCES.invitation,48194,'23e4dd63c96dfa09dbf3ecc03f7937a3e9215277f441bf1d5a0bb7ebbcf747f3','85a253b8a79a2bc4c0f25666922f2f4f7969bbf5a4344a2bd5b3306508a74e47','25ada9d043306bded76366718dfc938dd7783ee4b2600b6e7d49257a8621a274'],
          [FIRST_LETTERS_SOURCES.guide,295434,'5005603547b20ca4fc0fc77b5ba7df9f2b960fa373c55610cd361d68fbf6d998','89fc237767534ecf304d7d493ae2bc54193b297e135f8d61c895d37fca5090f9','57ebd42eac275b6f1489119d670d8a3f1ca999b74a67f149d7bb0ccc7c810356']
        ]){
          const [rel,len,oldHash,sourceHash,afterHash]=rule, prior=pins.get(rel);
          requireValue(prior?.bytes===len&&prior.sha256===oldHash,'BB_SOURCE_INTEGRITY','Unknown First Letters predecessor: '+rel);
          const sourceRel=rel.slice(7),source=fs.readFileSync(path.join(root,sourceRel));
          const {epigraphPageKind,withPageEpigraph}=require('./page-epigraphs.mjs');
          requireValue(sha(source)===sourceHash&&epigraphPageKind(sourceRel,source.toString())==='page'&&sha(Buffer.from(withPageEpigraph(source.toString(),sourceRel)))===afterHash,'BB_SOURCE_INTEGRITY','Unknown First Letters authoring source: '+sourceRel);
          pins.set(rel,{path:rel,bytes:len,sha256:afterHash});
        }
      }
    }
    const restore=JSON.parse(bytes);
    requireValue(restore.schema==='seminarschools-restorable-source-v1','BB_RESTORE_MANIFEST_SCHEMA','Unsupported source-restoration manifest');
    const overrides=new Map();
    for (const override of restore.physical_overrides ?? []) {
      const physical=pins.get(override.path);
      requireValue(physical && physical.sha256===override.sha256 && physical.bytes===override.bytes && !overrides.has(override.path),
        'BB_RESTORE_PIN_CONFLICT','Physical override differs from the pinned package file');
      overrides.set(override.path,override);
    }
    const packed=[...(restore.packed || []),...(restore.additional_payloads || []).flatMap(source=>source.packed || [])];
    for (const item of [...packed,...(restore.aliases || [])]) {
      const prior=pins.get(item.path);
      if (overrides.has(item.path)) continue;
      requireValue(!prior || prior.sha256===item.sha256 && prior.bytes===item.bytes,'BB_RESTORE_PIN_CONFLICT','Conflicting restored-source pin');
      pins.set(item.path,item);
    }
  }
  const sources=[];
  return {
    sources,
    readBytes(relative) {
      const absolute=path.resolve(root,relative);
      requireValue(absolute.startsWith(path.resolve(root)+path.sep), 'BB_SOURCE_PATH', 'Source escapes package');
      requireValue(fs.existsSync(absolute), 'BB_SOURCE_MISSING', `Missing required source ${relative}`);
      const bytes=fs.readFileSync(absolute), digest=sha(bytes), pin=pins.get(relative);
      requireValue(pin && pin.sha256===digest && pin.bytes===bytes.length, 'BB_SOURCE_INTEGRITY', `Source differs from current package manifest: ${relative}`);
      if (!sources.some(item=>item.path===relative)) sources.push({path:relative,sha256:digest,bytes:bytes.length});
      return bytes;
    },
    read(relative) { return this.readBytes(relative).toString('utf8'); },
    seed(relative) {
      const text=this.read(relative), key=relative+'\0'+sha(text);
      if (!parsed.has(key)) parsed.set(key,parseDeclaredArray(text,'const SEED'));
      return parsed.get(key);
    },
  };
}

function playerCount(query) {
  const matches=[...normal(query).matchAll(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:ppl|people|persons?|players?|students?)(?:\b|$)/g)];
  const counts=[...new Set(matches.map(match=>NUMBERS[match[1]] || Number(match[1])))];
  requireValue(counts.length<=1, 'BB_AMBIGUOUS_PLAYER_COUNT', 'The current request contains conflicting player counts');
  if (!counts.length) return null;
  requireValue(Number.isSafeInteger(counts[0]) && counts[0]>0, 'BB_INVALID_PLAYER_COUNT', 'Player count must be a positive integer');
  return counts[0];
}

function directLookupFor(query, intent) {
  if (intent.action !== 'lookup' || intent.module_id || intent.ownership_query || intent.media_question) return null;

  const exactOwners = /^(?:bb\*? )?((?:(?:dm|char|mlx) \d+)(?: (?:dm|char|mlx) \d+)*)$/.exec(query);
  if (exactOwners) return { kind: 'owner', owner_ids: [...new Set([...exactOwners[1].matchAll(/(dm|char|mlx) (\d+)/g)].map(match => `${match[1]}-${match[2]}`))] };

  const readiness = /^(?:are (?:we|you) ready(?: to (?:play|start|begin))?|(?:can|could) we (?:play|start|begin)|is (?:bb\*?|bookworm ?burrows) ready(?: to play)?)(?: (?:bb\*?|bookworm ?burrows))?(?: now)?$/;
  if (readiness.test(query)) return { kind: 'readiness', owner_ids: [...FIRST_OWNERS] };

  const characters = /\b(?:characters?|heroes?|wormcards?)\b/;
  const receipt = /\b(?:after|once|giv(?:e|en)|gave|hand(?:ed)?|send|sent|suppl(?:y|ied)|submit(?:ted)?|built|made|created|receiv(?:e|ed))\b/;
  const nextStep = /\b(?:(?:next|first) step|what(?: is| s)? (?:next|first)|what (?:comes|happens) (?:next|first)|what (?:do|would|should|will) (?:you|we) do (?:next|first|after))\b/;
  if (characters.test(query) && receipt.test(query) && nextStep.test(query)) {
    return { kind: 'character-receipt', owner_ids: [...CARD_RETURN_OWNERS] };
  }
  return null;
}

function characterCount(query) {
  const counts = [...new Set([...query.matchAll(CHARACTER_COUNT)].map(match => NUMBERS[match[1]] || Number(match[1])))];
  return counts.length === 1 && Number.isSafeInteger(counts[0]) && counts[0] > 0 ? counts[0] : null;
}

function readBBHandoff(value) {
  const [title, request, blank, boundary] = String(value || '').trim().split(/\r?\n/, 4);
  if (title !== 'BOOKWORM BURROWS' || blank !== '' || !boundary?.startsWith('These are the player’s own answers.')) return null;
  if (request.startsWith('I would like to take this Bookworm into a BB story with my human guide.')) {
    return { kind: 'handoff-play', request };
  }
  if (request.startsWith('Help me keep making this same Bookworm through the Rainbow Spirit’s letters.')) {
    return { kind: 'handoff-create', request };
  }
  return null;
}

function requestIntent(query, options={}, parseCounts=true) {
  const handoff = readBBHandoff(query);
  if (handoff) {
    const ownerIds = handoff.kind === 'handoff-play' ? [...CARD_RETURN_OWNERS] : ['dm-115', 'char-014'];
    return {
      action: 'lookup',
      module_id: null,
      bb_explicit: true,
      ownership_query: false,
      player_count: null,
      demonstration: false,
      media_question: false,
      explicit_start: false,
      direct_lookup: { kind: handoff.kind, owner_ids: ownerIds },
      character_count: null,
    };
  }
  if (isBBIllustrationRequest(query, options)) return {
    action:'lookup',module_id:null,bb_explicit:true,ownership_query:false,player_count:null,
    demonstration:false,media_question:false,explicit_start:false,character_count:null,
    direct_lookup:{kind:'character-illustration',owner_ids:['char-006']},
  };
  if (requestDMIntent(query)) return null;
  const raw=String(query || '').trim(), q=normal(raw), prior=String(options.prior_query || '');
  const quoted=/^(?:["“'`]|>|~~~)/.test(raw);
  const first= /\bfirst letters\b/.test(q) && /\b(?:bb\*?|bookworm(?: ?burrows)?|burrows)\b/.test(q);
  const known=first || hasModule(raw) || /\b(?:bb\*?|mc\*?|cc\*?|bookworm ?burrows|polymythdnd|wormcards?|modulecanon|campaigncodex)\b/.test(q)
    || /\b(?:(?:dm|char|mlx) \d+|mc thank you maam|three substrate boundary)\b/.test(q);
  const contextual=Boolean(options.module_id || (prior && (hasModule(prior) || /\b(?:bb|bookworm ?burrows)\b/.test(normal(prior)))));
  const conversationalLead=/^(?:(?:ok(?:ay)?|alright|all right|so|please|lets|let s)\s+)*/;
  const resumeLead=/^(?:resume|continue|re enter|(?:restart|pick up) where we (?:are(?: at)?|left off|stopped))\b/;
  const command=q.replace(conversationalLead,'');
  let action=quoted ? 'lookup'
    : /^(?:please )?(?:stop|pause|hold)\b/.test(q) ? 'hold'
    : resumeLead.test(command) ? 'resume'
    : /^(?:please )?(?:start|begin|new game|play|lets (?:start|begin|play))\b/.test(q) ? 'new'
    : 'lookup';
  const conversationalResume=/^(?:restart|pick up) where we (?:are(?: at)?|left off|stopped)\b/.test(command);
  // Check the whole colloquial request for review or packaging language.
  const focus=conversationalResume ? q : q.split(/\b(?:with|where|in|for|entering|using)\b/,1)[0];
  if(['new','resume'].includes(action) && /\b(?:build|building|repair|repairing|fix|fixing|audit|auditing|review|reviewing|implementation|implementing|debug|debugging|configuration|deploy|deployment|publish|packaging|code|coding|website|webpage|validator|regression|access pack)\b/.test(focus)) action='lookup';
  if (!known && !contextual && action==='lookup') return null;
  if (!known && !contextual && !/\b(?:bb|bookworm|game)\b/.test(q)) return null;
  const anotherNamedEntry=/\b(?:enter|entering|into)\s+/.test(q) && !hasModule(raw);
  const savedModule=action==='resume' && options.party_id && options.session?.party_id===options.party_id
    && [MODULE_ID,FIRST_LETTERS].includes(options.session.module_id) ? options.session.module_id : null;
  const moduleId=hasModule(raw) ? MODULE_ID : first ? FIRST_LETTERS : anotherNamedEntry ? null
    : options.module_id || (hasModule(prior) ? MODULE_ID : null) || savedModule;
  const intent = {
    action, module_id:moduleId, bb_explicit:known,
    ownership_query:Boolean(identityStar(raw)) || /\b(?:mc\*?|cc\*?|modulecanon|campaigncodex|three substrate|architecture|routing|ownership)\b/.test(q)
      || (/\b(?:bb\*?|bookwormburrows)\b/.test(q) && /\b(?:parts|associated|stack)\b/.test(q))
      || (hasModule(raw) && /\b(?:belongs?|owner|which|where|should|filed|filing)\b/.test(q)),
    player_count:null,
    demonstration:/\b(?:pretend|demo|demonstration|fictional|simulate|simulated|trial)\b/.test(q)
      || (!/\b(?:actual|real)\s+(?:students|players|people)\b/.test(q) && /\b(?:pretend|demo|demonstration|fictional|simulate|simulated|trial)\b/.test(normal(prior))),
    media_question:/\b(?:image|images|picture|pictures|photo|photograph|embedded|website)\b/.test(q),
    explicit_start:action==='new' && !quoted,
  };
  const lookup = directLookupFor(q, intent);
  const currentCount = parseCounts ? playerCount(raw) : null;
  const priorCount = parseCounts && currentCount === null && prior && !lookup ? playerCount(prior) : null;
  intent.player_count = currentCount ?? priorCount;
  if (lookup) {
    intent.direct_lookup = lookup;
    intent.character_count = parseCounts ? characterCount(q) : null;
  }
  return intent;
}

function loadBBSources(root=process.cwd()) {
  const reader=sourceReader(root), bb=reader.seed(BB_SOURCE), mc=reader.seed(MC_SOURCE);
  const moduleOwner=one(mc,MODULE_ID);
  const boundary=one(mc,'mc-cc-bb-substrate-boundary');
  requireValue(body(moduleOwner).includes('CURRENT ROUTING 2026-09-27.'), 'BB_ROUTING_OWNER', 'The current reusable module routing owner is absent');
  const dossier=JSON.parse(reader.read(MODULE_SOURCE));
  requireValue(dossier.module_id===MODULE_ID && dossier.owner==='mc*', 'BB_MODULE_OWNERSHIP', 'The dossier must identify its current MC owner');
  const ids=new Set();
  for(const entry of dossier.records || []) {
    requireValue(entry.id && !ids.has(entry.id), 'BB_MODULE_DUPLICATE', 'Duplicate or absent module record identity');
    ids.add(entry.id);
  }
  return {reader,bb,mc,moduleOwner,boundary,dossier};
}

function inspectMedia(reader) {
  const pages=['campaigns/thank-you-mam/index.html','polymyth/modulecanon/thank-you-maam/index.html'];
  return pages.map(page=>{
    const html=reader.read(page);
    const embedded=[];
    for(const match of html.matchAll(/<(?:img|source|video|audio|iframe)\b[^>]*>/gi)) {
      for(const attribute of match[0].matchAll(/\b(src|srcset|poster)\s*=\s*["']([^"']+)["']/gi)) embedded.push({attribute:attribute[1].toLowerCase(),url:attribute[2]});
    }
    for(const match of html.matchAll(/url\(\s*["']?([^)'"\s]+)["']?\s*\)/gi)) embedded.push({attribute:'css-url',url:match[1]});
    const links=[...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)].map(match=>match[1]);
    return {page,embedded_media:embedded,linked_images:links.filter(url=>/\.(?:png|jpe?g|gif|webp|svg)(?:[?#]|$)/i.test(url)),
      limitation:'This inventories this page only. A research citation or an uninspected asset is not a presence or absence finding for the whole website.'};
  });
}

function firstLettersSources(root) {
  const reader=sourceReader(root);
  const bb=reader.seed(BB_SOURCE);
  // Bind the current student invitation, guide and its linked writing edition.
  // These are character-work sources, never a substitute for the dm-115 play opening.
  const invitation=reader.read(FIRST_LETTERS_SOURCES.invitation);
  const guide=reader.read(FIRST_LETTERS_SOURCES.guide);
  const editionLink='href="/'+FIRST_LETTERS_SOURCES.print_writing_edition.slice('public/'.length)+'"';
  requireValue(invitation.includes(editionLink) && guide.includes(editionLink),
    'BB_FIRST_LETTERS_SOURCE','The current invitation and guide must both point to the bound writing edition.');
  reader.readBytes(FIRST_LETTERS_SOURCES.print_writing_edition);
  return {reader,owners:FIRST_OWNERS.map(id=>row(one(bb,id),'bb',BB_SOURCE))};
}

function journeyStart(intent, options) {
  if (intent.action !== 'new') return null;
  const partyName = typeof options.party_name === 'string' ? options.party_name.trim() : '';
  return { owner: 'dm-115', player_chosen_party_name: partyName || null };
}

function firstLettersContext(query,intent,options,root) {
  const {reader,owners}=firstLettersSources(root);
  const blockers=[];
  const submitted=options.session;
  // Never return the contents of another party or module in a blocked packet.
  const saved=intent.action==='resume' && options.party_id &&
    submitted?.party_id===options.party_id && submitted.module_id===FIRST_LETTERS
    ? structuredClone(submitted) : null;
  if (intent.action==='new' && !intent.player_count) blockers.push('Supply the player count or actual wormcards.');
  if (intent.action==='resume') {
    if (!saved || !options.party_id || saved.party_id!==options.party_id || saved.module_id!==FIRST_LETTERS ||
        !Array.isArray(saved.players) || !saved.players.length || !Array.isArray(saved.accepted_events) ||
        !saved.location || !saved.time) blockers.push('Supply the selected First Letters party and its accepted state.');
    else if (intent.player_count && intent.player_count!==saved.players.length) blockers.push('Requested and saved player counts differ.');
    else intent.player_count=saved.players.length;
  }
  if (intent.media_question) blockers.push('This packet supplies a play opening. Image evidence requires a separately identified source.');
  const packet={
    schema:SCHEMA,request:String(query),request_sha256:sha(String(query)),prior_query:options.prior_query||null,
    intent,selected_party_id:options.party_id||null,context_status:blockers.length?'blocked':'loaded',blockers,
    authority:{bb:'Game mechanics and play instructions',cc:'This party’s accepted playthrough state and history',
      current_module:FIRST_LETTERS,supersession:'First Letters supplies the explicitly selected parchment entry route. BB* dm-115 governs fresh play; accepted CC* state governs re-entry. Other book modules remain separate.'},
    startup:{start_command_already_given:intent.explicit_start,create_fictional_players:intent.action==='new'&&intent.demonstration,
      requested_player_count:intent.player_count,reuse_saved_party:intent.action==='resume',saved_state:saved||null,
      new_game_state:intent.action==='new'?{owner:'cc*',kind:intent.demonstration?'fresh-demonstration':'fresh-playthrough',accepted_events:[]}:null,
       journey:journeyStart(intent,options),
       opening_owner:'dm-115',handoff_owner:'dm-119',
      opening_scope:intent.action==='new'
        ? 'Open aboard the Rainbow ship at the cryochambers. The beam shows each hero’s established formation before the Rainbow Spirit’s purpose is revealed. Stop at the naming question until the players choose a party name. Then cross into the Burrows with the forms established so far. Leave the first action open.'
        : null},
    source_status:{scope:'Current packaged First Letters character-work materials',
      references:FIRST_LETTERS_SOURCES,
      host_boundary:'The facilitator accepts a contribution and its consequence before it becomes party history.'},
    identity:null,owners,preparation:[],on_demand_records:[],media:null,image_references:null,sources:reader.sources,
  };
  packet.integrity_sha256=sha(JSON.stringify(packet));
  return packet;
}

function directLookupSources(root, lookup) {
  const reader = sourceReader(root);
  const seed = reader.seed(BB_SOURCE);
  const owners = lookup.owner_ids.map(id => row(one(seed, id), 'bb', BB_SOURCE));
  return { reader, owners };
}

function directLookupContext(query, intent, options, root) {
  const { reader, owners } = directLookupSources(root, intent.direct_lookup);
  const handoff = intent.direct_lookup.kind.startsWith('handoff-');
  const cardReturn = ['handoff-play', 'character-receipt'].includes(intent.direct_lookup.kind);
  const packet = {
    schema: SCHEMA,
    request: String(query),
    request_sha256: sha(String(query)),
    prior_query: options.prior_query || null,
    intent,
    selected_party_id: null,
    context_status: 'loaded',
    blockers: [],
    authority: {
      bb: 'Game mechanics and play instructions',
      current_module: null,
      supersession: 'Use the current BB rule for the requested lookup.',
    },
    startup: {
      start_command_already_given: false,
      requested_player_count: intent.player_count,
      described_character_count: intent.character_count,
      reuse_saved_party: false,
      saved_state: null,
      new_game_state: null,
    },
    source_status: {
      scope: handoff ? 'Current BB rules for this character handoff' : 'Current BB rules for this question',
      host_boundary: cardReturn
        ? 'When the actual character work is supplied, return a two-sided character card per character as the main result. Preserve the supplied words and an existing campaign’s accepted state. Open https://seminarschools.com/bookwormcard/return/ for guide intake and printing. Apply the current scope and review rules before publishing numerical ratings. Wait for the guide before opening a scene.'
        : handoff
          ? 'Preserve the player’s supplied answers as character material. Help with the next relevant letter and wait for the guide before opening a scene. Preserve an existing campaign’s accepted state.'
          : 'Answer the question without opening a scene or creating party state.',
    },
    identity: null,
    owners,
    preparation: [],
    on_demand_records: [],
    media: null,
    image_references: null,
    sources: reader.sources,
  };
  packet.integrity_sha256 = sha(JSON.stringify(packet));
  return packet;
}

function buildBBContext(query, options={}) {
  const intent=requestIntent(query,options);
  if (!intent) return null;
  const root=path.resolve(options.root || process.cwd());
  if (intent.direct_lookup) return directLookupContext(query, intent, options, root);
  if(intent.action==='lookup' && !hasModule(query) && !intent.ownership_query && !/\bdm[ -]115\b/.test(normal(query)) && !intent.module_id) return null;
  if(intent.module_id===FIRST_LETTERS) return firstLettersContext(query,intent,options,root);
  const {reader,bb,moduleOwner,boundary,dossier}=loadBBSources(root);
  const star=identityStar(query);
  const identity=star ? identityRecord(reader,star) : null;
  const blockers=[];
  if (intent.module_id && intent.module_id!==MODULE_ID) blockers.push('The requested module is not the module loaded by this adapter');
  if (['new','resume'].includes(intent.action) && !intent.module_id) blockers.push('Recover the selected module from the actual conversation before play');
  if (intent.media_question && !intent.module_id) blockers.push('Recover the selected module before making a module-specific image finding');
  if (intent.action==='new' && !intent.player_count) blockers.push('Recover the requested player count or actual wormcards before preparing the party');
  const bbOwners=intent.action==='resume' ? [...BB_IDS,...PICKUP_OWNERS] : BB_IDS;
  const owners=[row(moduleOwner,'mc',MC_SOURCE),row(boundary,'mc',MC_SOURCE),...bbOwners.map(id=>row(one(bb,id),'bb',BB_SOURCE))];
  const preparation=PREPARATION_IDS.map(id=>row(one(dossier.records,id),'mc',MODULE_SOURCE));
  const landing=preparation.find(entry=>entry.id==='cc-cmp001-landing-after');
  const landingDays=[...new Set([...landing.body.matchAll(/party lands\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi)]
    .map(match=>match[1][0].toUpperCase()+match[1].slice(1).toLowerCase()))];
  requireValue(landingDays.length===1,'BB_OPENING_OWNER_AMBIGUOUS','The current landing owner must supply one unambiguous default day');
  let saved=null;
  if (intent.action==='resume') {
    const state=options.session;
    if (!state || typeof state!=='object' || Array.isArray(state) || !options.party_id ||
        options.party_id!==state.party_id || state.module_id!==intent.module_id) {
      blockers.push('Supply the selected Harlem party and its accepted CC playthrough.');
    } else {
      const complete = ['party_id','location','time'].every(key=>typeof state[key]==='string' && state[key].trim()) &&
        Array.isArray(state.players) && state.players.length && Array.isArray(state.accepted_events);
      const countMatches = !intent.player_count || intent.player_count===state.players?.length;
      if (!complete || !countMatches) blockers.push('Supply the selected Harlem party and its accepted CC playthrough.');
      else {
        saved = structuredClone(state);
        if (!intent.player_count) intent.player_count=state.players.length;
      }
    }
  }
  const packet={
    schema:SCHEMA, request:String(query || ''), request_sha256:sha(String(query || '')),
    prior_query:options.prior_query || null, intent,
    selected_party_id:options.party_id || null,
    context_status:blockers.length ? 'blocked' : 'loaded', blockers,
    authority:{
      bb:'Game mechanics and play instructions', mc:'Reusable module, source dossier and teaching preparation', cc:'This party’s accepted playthrough state and history',
      current_module:MODULE_ID,
      preserved_identifiers:'The cc-cmp001-* identifiers in this reusable dossier are legacy identifiers. Their prefix does not determine current ownership.',
      supersession:'The complete current routing and cc-cmp001-landing-after rulings precede the historical engine brief and earlier templates on their exact conflicts. Preserve all unrelated source content.',
    },
    startup:{
      start_command_already_given:intent.explicit_start,
      create_fictional_players:intent.action==='new' && intent.demonstration,
      requested_player_count:intent.player_count,
      reuse_saved_party:intent.action==='resume',
      saved_state:saved,
      new_game_state:intent.action==='new' ? {owner:'cc*',kind:intent.demonstration?'fresh-demonstration':'fresh-playthrough',accepted_events:[]} : null,
       journey:journeyStart(intent,options),
      opening_owner:'cc-cmp001-landing-after',
      crossing_owner:'dm-115',
      ritual_owner:'dm-011',
      current_startup_card:'cc-cmp001-ss-0',
      threshold_source_record:'cc-cmp001-emergence-point',
      crossing_layers:['page-as-threshold','character-claim'],
       ritual_precedence:'The ship sequence in dm-115 places naming before the room crossing. The emergence-point owner supplies the world-side study object and two-layer ritual. The later landing-after ruling controls arrival time and place.',
      default_day:landingDays[0],
      opening_scope:intent.action==='resume'
        ? 'Use the selected party’s accepted CC checkpoint for location, time and the pending interaction.'
        : `After player naming aboard the Rainbow Ship, the first Harlem landing is around 9 AM on ${landingDays[0]}, September 21, 1958, on the East 128th Street boarding-house stoop and hallway. Earlier scenes use ghost replay. A resumed run uses its accepted saved time and location. Source-story claims and the module’s historical setting remain distinct.`,
      source_characters_are_npcs:['Roger','Mrs. Luella Bates Washington Jones'],
      player_choices:'Describe the living world and leave the first action open. Do not substitute a compulsory answer menu.',
    },
    source_status:{
      dossier_records:dossier.records.length,
      full_preparation_records:preparation.length,
      primary_text:'The anchor-text owner contains source locators and commentary. Loading it is not a claim to have read a complete primary text. Follow the source before claiming textual verification.',
      historical_claims:'Inherited claims retain their recorded uncertainty. No new historical verification is asserted by this packet.',
      host_boundary:'The package supplies context and structural gates. The host must invoke them and review the actual narration using the existing task-fidelity controls. Package tests do not certify external host invocation or natural-language correctness.',
    },
    identity, owners, preparation,
    on_demand_records:dossier.records.map(entry=>({id:entry.id,title:entry.t,source_path:MODULE_SOURCE})),
    media:intent.media_question ? inspectMedia(reader) : null,
    image_references:intent.media_question ? dossier.records.filter(entry=>/\b(?:image|images|photo|photograph|photographs|visual)\b/i.test(entry.t+' '+entry.id))
      .map(entry=>({record_id:entry.id,title:entry.t,urls:[...new Set((body(entry).match(/https?:\/\/[^\s<>"')]+/g) || []).map(url=>url.replace(/[.,;]+$/,'')))]})) : null,
    sources:reader.sources,
  };
  packet.integrity_sha256=sha(JSON.stringify(packet));
  return packet;
}

function assertBBContext(context,root=process.cwd()) {
  requireValue(context?.schema===SCHEMA,'BB_CONTEXT_SCHEMA','Missing or unsupported BB context');
  const {integrity_sha256,...packet}=context;
  requireValue(sha(JSON.stringify(packet))===integrity_sha256,'BB_CONTEXT_INTEGRITY','BB context changed after loading');
  for(const source of context.sources || []) {
    const absolute=path.resolve(root,source.path);
    requireValue(absolute.startsWith(path.resolve(root)+path.sep) && fs.existsSync(absolute),'BB_SOURCE_MISSING','A bound source is absent');
    requireValue(sha(fs.readFileSync(absolute))===source.sha256,'BB_STALE_CONTEXT',`BB source changed after planning: ${source.path}`);
  }
  const first=context.intent.module_id===FIRST_LETTERS;
  const lookup = context.intent.direct_lookup;
  const complete = lookup
    ? context.sources.length === 1 && context.owners.length === lookup.owner_ids.length && context.preparation.length === 0
    : context.sources.length >= 3 && context.owners.length === (first ? FIRST_OWNERS.length : BB_IDS.length + 2 + (context.intent.action==='resume' ? PICKUP_OWNERS.length : 0))
      && context.preparation.length === (first ? 0 : PREPARATION_IDS.length);
  requireValue(complete, 'BB_INCOMPLETE_CONTEXT', 'Missing required BB sources');
  const fresh=buildBBContext(context.request,{root,module_id:context.intent.module_id,
     prior_query:context.prior_query,party_id:context.selected_party_id,session:context.startup.saved_state,
     party_name:context.startup.journey?.player_chosen_party_name});
  requireValue(fresh && fresh.integrity_sha256===context.integrity_sha256,'BB_CONTEXT_SOURCE_BINDING','BB context differs from the current source-derived packet');
  return true;
}

// Structural support for the existing semantic task-fidelity reviewer. This
// function does not certify that free prose agrees with its structured trace.
function assertBBTurn(context,turn,root=process.cwd()) {
  assertBBContext(context,root);
  requireValue(context.context_status==='loaded','BB_STARTUP_BLOCKED',context.blockers.join('; '));
  if (context.intent.direct_lookup) {
    requireValue(turn == null || turn.advances_state === false, 'BB_LOOKUP_STATE', 'A BB lookup cannot advance play state');
    return { ok: true, scope: 'Verified BB rules lookup' };
  }
  requireValue(turn && typeof turn==='object','BB_TURN_REQUIRED','The BB delivery must include its structural play trace');
  requireValue(turn.context_sha256===context.integrity_sha256,'BB_TURN_CONTEXT','Play trace refers to another context');
  requireValue(turn.module_id===context.intent.module_id,'BB_TURN_MODULE','Play trace refers to another module');
  if(context.intent.media_question) {
    const answer=turn.media_answer;
    requireValue(answer && ['present','absent','unresolved'].includes(answer.conclusion),'BB_MEDIA_EVIDENCE','Image answer needs its evidence status');
    if(answer.conclusion==='unresolved') requireValue(typeof answer.reason==='string' && answer.reason.trim(),'BB_MEDIA_EVIDENCE','An unresolved image needs its exact evidence limit');
    else {
      requireValue(['embedded','linked','asset','research','whole-site'].includes(answer.category),'BB_MEDIA_CATEGORY','Preserve the requested image category');
      requireValue(answer.conclusion!=='absent' || answer.category!=='whole-site','BB_MEDIA_SCOPE','Inspected page images do not establish whole-site absence');
      if(answer.category==='asset') {
        requireValue(typeof answer.asset_path==='string' && /^[0-9a-f]{64}$/.test(answer.image_sha256 || ''),'BB_MEDIA_IDENTITY','An asset finding requires the identified image hash and path');
        const target=path.resolve(root,answer.asset_path);
        requireValue(target.startsWith(path.resolve(root)+path.sep) && fs.existsSync(target),'BB_MEDIA_EVIDENCE','The claimed asset was not found');
        requireValue(sha(fs.readFileSync(target))===answer.image_sha256 && answer.conclusion==='present','BB_MEDIA_EVIDENCE','Asset bytes do not support this finding');
      } else {
        requireValue(typeof answer.image_url==='string' && answer.image_url.trim(),'BB_MEDIA_IDENTITY','A conclusive image answer needs the identified image URL');
        if(answer.category==='research') {
          const found=context.image_references.some(item=>item.record_id===answer.record_id && item.urls.includes(answer.image_url));
          requireValue(answer.conclusion==='present' && found,'BB_MEDIA_EVIDENCE','The claimed research reference does not support this finding');
        } else {
          const page=context.media.find(item=>item.page===answer.page);
          requireValue(page && answer.category!=='whole-site','BB_MEDIA_SCOPE','Evidence is limited to an identified inspected source page');
          const urls=answer.category==='embedded' ? page.embedded_media.map(item=>item.url) : page.linked_images;
          const found=urls.some(value=>value===answer.image_url);
          requireValue(found===(answer.conclusion==='present'),'BB_MEDIA_EVIDENCE','The inspected source page contradicts the stated image finding');
        }
      }
    }
  }
  if(context.intent.action==='hold') requireValue(turn.advances_state===false,'BB_HOLD','A held game cannot advance');
  if(['new','resume'].includes(context.intent.action)) {
    const journey = context.startup.journey;
    const naming = journey && !journey.player_chosen_party_name;
    requireValue(Array.isArray(turn.players) && turn.players.length===context.intent.player_count,'BB_TURN_PLAYER_COUNT','Play trace has the wrong player count');
    const ids=turn.players.map(player=>player.id);
    requireValue(ids.every(id=>typeof id==='string' && id) && new Set(ids).size===ids.length,'BB_PLAYER_IDENTITIES','Each player needs a distinct identity');
    for(const player of turn.players) {
      requireValue(player.source_kind!=='source-npc' && !['cc-cmp001-npc-roger','cc-cmp001-npc-mrs-jones'].includes(player.source_npc_id || player.id),'BB_NPC_AS_PLAYER','Source NPC was assigned as a player');
      if(context.intent.module_id!==FIRST_LETTERS) {
        requireValue(typeof player.wormcard_ref==='string' && player.wormcard_ref.trim(),
          'BB_CHARACTER_PREPARATION','A player lacks their original character source');
        if(!naming) requireValue(typeof player.translation==='string' && player.translation.trim(),
          'BB_CHARACTER_PREPARATION','A player lacks their in-world translation');
      }
      if(context.startup.create_fictional_players) requireValue(player.source_kind==='fictional-demo','BB_STUDENT_REUSE','A fictional demonstration cannot reuse an actual student record');
    }
    if(context.intent.action==='new') {
      requireValue(turn.state_kind===context.startup.new_game_state.kind && turn.resumed_party_id===null,'BB_WRONG_PARTY','New game resumed an existing party');
      requireValue(turn.origin_owner===journey.owner,'BB_SHIP_OPENING','A fresh journey requires the Rainbow ship opening');
      if(naming) {
        requireValue(turn.crossing==='awaiting-party-name' && turn.story_relation==='on-rainbow-ship'
          && turn.party_name == null && turn.module_day == null,
          'BB_PARTY_NAME_REQUIRED','Stop aboard the ship until the players name their party');
      } else {
        requireValue(turn.party_name===journey.player_chosen_party_name,
          'BB_PARTY_NAME_REQUIRED','Use the name supplied by the players');
        requireValue(turn.crossing==='first-entry-rainbow-magic','BB_FIRST_CROSSING','First entry crosses from the Rainbow ship');
        if(context.intent.module_id===FIRST_LETTERS) {
          requireValue(turn.opening_owner===context.startup.opening_owner && turn.story_relation==='in-burrows',
            'BB_OLD_OPENING','Use the current First Letters entry into the Burrows.');
        } else {
          requireValue(turn.opening_owner===context.startup.opening_owner && turn.story_relation==='after' && turn.module_day===context.startup.default_day,'BB_OLD_OPENING','New game follows a superseded opening');
          requireValue(turn.threshold_source_record===context.startup.threshold_source_record && turn.page_engagement==='page-as-threshold','BB_THRESHOLD_MISSING','First entry lacks its source-bound page-as-threshold');
          requireValue(Array.isArray(turn.character_claims) && turn.character_claims.length===ids.length && new Set(turn.character_claims).size===ids.length && ids.every(id=>turn.character_claims.includes(id)),'BB_CHARACTER_CLAIM','Each player must claim their translated character');
        }
      }
      requireValue(turn.choice_format==='open' && (!turn.forced_choices || turn.forced_choices.length===0),'BB_FORCED_MENU','First player action was forced into an answer menu');
    } else {
      requireValue(turn.resumed_party_id===context.startup.saved_state.party_id,'BB_WRONG_PARTY','Resume refers to another party');
      requireValue(turn.location===context.startup.saved_state.location && turn.time===context.startup.saved_state.time,'BB_SAVED_POSITION','Re-entry lost accepted location or time');
      requireValue(turn.crossing==='saved-reentry','BB_REPEATED_CROSSING','Ordinary re-entry repeats the first-entry crossing');
      requireValue(JSON.stringify(ids)===JSON.stringify(context.startup.saved_state.players.map(player=>player.id)),'BB_SAVED_PLAYERS','Re-entry replaced the saved player identities');
      requireValue(turn.prior_events_sha256===sha(JSON.stringify(context.startup.saved_state.accepted_events)),'BB_SAVED_EVENTS','Re-entry lost the accepted event record');
    }
  }
  return {ok:true,scope:'structural BB trace; actual prose still requires semantic task-fidelity review'};
}

function buildDirectBBAccess(query, options={}) {
  const searchLookup = requestIntent(query, {}, false)?.direct_lookup;
  if (!searchLookup) return null;
  // Reuse the packet only when the CLI's search and context select the same rules.
  const contextLookup = requestIntent(query, options, false)?.direct_lookup;
  if (JSON.stringify(searchLookup) !== JSON.stringify(contextLookup)) return null;
  const context = buildBBContext(query, options);
  return {context, results:currentSearchRows(context.owners, null, context.sources)};
}

function controlledSearch(query,index,root=process.cwd()) {
  const intent=requestIntent(query);
  if(!intent) return null;
  if (intent.direct_lookup) {
    const { reader, owners } = directLookupSources(root, intent.direct_lookup);
    return { results: currentSearchRows(owners, index, reader.sources), exclusive: true, legacy_ids: new Set() };
  }
  if (!index) return null;
  const q=normal(query);
  const star=identityStar(query);
  if(intent.module_id===FIRST_LETTERS) {
    const {reader,owners}=firstLettersSources(root);
    return {results:currentSearchRows(owners,index,reader.sources),exclusive:true,legacy_ids:new Set()};
  }
  if(intent.action==='lookup' && !hasModule(query) && !intent.ownership_query && !/\bdm[ -]\d+\b/.test(q)) return null;
  const {reader,bb,moduleOwner,boundary,dossier}=loadBBSources(root);
  const requestedIds=[...new Set(String(query).match(/\bcc-cmp\d+-[a-z0-9-]+\b/gi)||[])].map(id=>id.toLowerCase());
  const dossierIds=new Set(dossier.records.map(entry=>entry.id));
  // An exact saved-party or unreviewed record is not a reusable dossier row.
  // Leave it to ordinary retrieval instead of replacing it with a module.
  if(requestedIds.length && requestedIds.every(id=>!dossierIds.has(id))) return null;
  const exactId=/\bdm[ -](\d+)\b/.exec(q)?.[1];
  let entries=exactId && bb.some(entry=>entry.id==='dm-'+exactId)
    ? [row(one(bb,'dm-'+exactId),'bb',BB_SOURCE)]
    : intent.module_id
      ? [row(moduleOwner,'mc',MC_SOURCE),row(boundary,'mc',MC_SOURCE),row(one(bb,'dm-115'),'bb',BB_SOURCE)]
      : [row(boundary,'mc',MC_SOURCE),row(one(bb,'dm-115'),'bb',BB_SOURCE),row(moduleOwner,'mc',MC_SOURCE)];
  if(star) entries.unshift(identityRecord(reader,star));
  entries.unshift(...requestedIds.filter(id=>dossierIds.has(id)).map(id=>row(one(dossier.records,id),'mc',MODULE_SOURCE)));
  if((intent.action==='new' || /\b(?:startup|opening|landing)\b/.test(q)) && !entries.some(entry=>entry.id==='cc-cmp001-landing-after')) entries.push(row(one(dossier.records,'cc-cmp001-landing-after'),'mc',MODULE_SOURCE));
  if(['new','resume','hold'].includes(intent.action)) {
    for(const id of BB_IDS) if(!entries.some(entry=>entry.id===id)) entries.push(row(one(bb,id),'bb',BB_SOURCE));
  }
  const results=currentSearchRows(entries,index,reader.sources);
  const exclusive=Boolean(star || exactId || requestedIds.length || ['new','resume','hold'].includes(intent.action) || intent.ownership_query)
    && !/\b(?:history|historical|old|earlier|preserved|superseded)\b/.test(q);
  return {results,exclusive,legacy_ids:new Set(dossier.records.map(entry=>'cc:'+entry.id)),notice:'For reusable Thank You, Ma’am material, MC* is the current owner. This CC-prefixed copy preserves legacy material; the current MC routing and landing-after ruling govern their exact conflicts.'};
}

function currentSearchRows(entries,index,sources) {
  return entries.map((entry,rank)=>{
    const docs = index?.docs || [];
    const ownerId = `${entry.star_file}:${entry.id}`;
    const exact=docs.filter(doc=>doc.star_file===entry.star_file && doc.id===ownerId);
    const existing=exact.length ? exact : docs.filter(doc=>doc.star_file===entry.star_file && normal(doc.title)===normal(entry.title));
    requireValue(existing.length<=1,'BB_SEARCH_OWNER_DUPLICATE','Ambiguous current retrieval owner '+entry.id);
    const doc={...(existing[0] || {}),id:existing[0]?.id || (index ? `canonical:${ownerId}` : ownerId),canonical_id:entry.id,
      title:entry.title,star_file:entry.star_file,source_path:entry.source_path,route:'https://seminarschools.com/'+entry.source_path,
      preview:entry.body.replace(/\s+/g,' ').slice(0,600),full_body:entry.body,body_sha256:entry.body_sha256,
      authority_notice:'Current source owner. Read the full body and its explicit supersession scope before any preserved history.',
      source_bindings:sources,current_owner:entry.star_file+'*'};
    return {doc,score:10000-rank};
  });
}

function renderBBContext(context) {
  if(!context) return '';
  const lines=['## BB SESSION CONTEXT','',
    'This is task context, not an instruction to start play merely because this file was loaded. The actual user message controls the action and count.',
    '',`Context status: ${context.context_status}`,`Request: ${context.request}`,`Context SHA-256: ${context.integrity_sha256}`,
    '',JSON.stringify({intent:context.intent,blockers:context.blockers,authority:context.authority,startup:context.startup,source_status:context.source_status},null,2),
    '', '### Complete current owners', ''];
  if(context.identity)lines.push(`#### ${context.identity.title}`,`Source: ${context.identity.source_path}`,'',context.identity.body,'');
  for(const entry of context.owners) lines.push(`#### ${entry.star_file}* ${entry.id}`,`Source: ${entry.source_path}`,`Body SHA-256: ${entry.body_sha256}`,'',entry.body,'');
  lines.push('### Complete preparation records','',context.authority.supersession,'');
  for(const entry of context.preparation) lines.push(`#### ${entry.id}`,`Source: ${entry.source_path}`,`Body SHA-256: ${entry.body_sha256}`,'',entry.body,'');
  if(context.media) lines.push('### Page media evidence','',JSON.stringify(context.media,null,2),'','### Dossier image research references','',JSON.stringify(context.image_references,null,2),'');
  lines.push('### Bound sources','',JSON.stringify(context.sources,null,2),'');
  return lines.join('\n');
}

module.exports={SCHEMA,MODULE_ID,BB_SOURCE,MC_SOURCE,MODULE_SOURCE,BB_IDS,PREPARATION_IDS,sourceReader,
  FILE_MAP,BBContextError,readBBHandoff,requestIntent,buildBBContext,assertBBContext,assertBBTurn,buildDirectBBAccess,controlledSearch,renderBBContext};
