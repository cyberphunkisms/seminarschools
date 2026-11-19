'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const Campaign = require('../../data/dominusmundi/campaign');
const { projectActorReports } = require('../../data/dominusmundi/review');
const { actorView } = require('../../dominusmundi/mindmap/assets/campaign-engine');

const SOURCE = 'dominusmundi/dm-star.txt';
const STAR = 'data/dominusmundi/dm-star.json';

function requestDMIntent(query) {
  const text = String(query || '').trim();
  const named = /\b(?:dominium|dominus) mundi\b|\bdm\*(?!\w)/i.exec(text);
  const bb = /\bbookworm ?burrows\b|\bbb\*(?!\w)/i.exec(text);
  if (!named || (bb && bb.index < named.index)) return null;
  if (/^(?:please\s+)?(?:compare|contrast)\b/i.test(text)) return null;
  const command = /^(?:please\s+)?(start|begin|play|new game|resume|continue|resolve|adjudicate)\b/i.exec(text)?.[1].toLowerCase();
  const action = ['start','begin','play','new game'].includes(command) ? 'new'
    : ['resume','continue'].includes(command) ? 'resume'
    : command ? 'turn' : 'lookup';
  return { action };
}

function loadDMRules(root) {
  const body = fs.readFileSync(path.join(root,SOURCE), 'utf8');
  const star = JSON.parse(fs.readFileSync(path.join(root,STAR), 'utf8'));
  if (star.id!=='dm-star' || star.game_title!=='Dominium Mundi' || !body.includes('edition '+star.version)) {
    throw new Error('Dominium Mundi operating instructions and edition do not match.');
  }
  const sha256 = createHash('sha256').update(body).digest('hex');
  return { star, body, sha256 };
}

function dmSearchResult(query, root) {
  if (!requestDMIntent(query)) return null;
  const {star,body,sha256}=loadDMRules(root);
  return {score:10000,doc:{id:star.id,canonical_id:star.id,title:star.game_title+' operating instructions',
    star_file:'dm',source_path:SOURCE,route:'https://seminarschools.com/'+SOURCE,
    preview:body.replace(/\s+/g,' ').slice(0,600),full_body:body,body_sha256:sha256}};
}

function buildDMContext(query, {root=process.cwd(), dm_input:input}={}) {
  const intent=requestDMIntent(query);
  if (!intent) return null;
  const {star,body,sha256}=loadDMRules(root);
  const packet={game:star.game_title,referee:star.referee_title,intent,source:SOURCE,
    edition:star.version,body_sha256:sha256,context_status:'loaded',blockers:[]};
  if (!input) {
    if (intent.action!=='lookup') {
      packet.context_status='blocked';
      packet.blockers.push(intent.action==='new'?'Supply a versioned opening and the agreed play contract.':'Supply the identified saved campaign and requested role.');
    }
    return packet;
  }
  if (intent.action==='lookup' || !input.audience) throw new Error('Select a play action and an explicit referee or player audience.');
  if (input.audience!=='referee' && (input.audience!=='player' || intent.action!=='resume')) {
    throw new Error('The referee handles opening and adjudication. Player output is a read-only view.');
  }
  let campaign;
  if (intent.action==='new') {
    const setup={...input.setup,rules:{id:star.id,version:star.version}};
    const check=Campaign.checkSetup(setup);
    if(check.issues.length)throw new Error('Complete campaign setup before opening: '+check.issues.map(issue=>issue.field+': '+issue.message).join(' '));
    campaign=Campaign.startCampaign(setup);
  } else {
    campaign=Campaign.resumeCampaign(typeof input.snapshot==='string'?input.snapshot:JSON.stringify(input.snapshot),input.campaign_id);
    if (intent.action==='turn') {
      if (campaign.rules.id!==star.id || campaign.rules.version!==star.version) {
        throw new Error('A turn requires the campaign’s exact operating edition or an agreed migration.');
      }
      campaign=Campaign.applyTurn(campaign,input.turn);
    }
  }
  const state={campaign_id:campaign.id,opening:campaign.opening,rules:campaign.rules,kind:campaign.kind,
    cadence:campaign.cadence,play_agreement:campaign.play_agreement??null,absence_policy:campaign.absence_policy??null,
    resolution_conventions:campaign.resolution_conventions??null,day:campaign.world.day};
  if (input.audience==='referee') {
    return {...packet,audience:'referee',state,rules_text:campaign.rules.version===star.version?body:null,
      snapshot:JSON.parse(Campaign.saveCampaign(campaign))};
  }
  const role=campaign.roles.find(role=>role.player===input.player && role.target===input.role_target && role.kind===input.role_kind);
  if (!role) throw new Error('The selected player does not control that role.');
  const actor=role.kind==='actor'?role.target:campaign.world.offices.find(office=>office.id===role.target).holder;
  const view=actorView({...campaign.world,reports:[]},actor);
  view.reports=projectActorReports(campaign.world,actor);
  return {...packet,audience:'player',state:{...state,opening:{id:state.opening.id,version:state.opening.version}},
    role,view};
}

function renderDMContext(packet) {
  if (!packet) return '';
  return ['## Dominium Mundi session context','',
    'The human referee chooses the opening and accepts or rejects orders. Player views are read only.',
    '',JSON.stringify(packet,null,2)].join('\n');
}

module.exports={requestDMIntent,loadDMRules,dmSearchResult,buildDMContext,renderDMContext};
