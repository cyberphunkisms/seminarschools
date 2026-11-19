#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const os = require('node:os');
const root=path.resolve(__dirname,'..'),base=path.join(root,'data/dominusmundi'),route=path.join(root,'dominusmundi/mindmap'),read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const Campaign=require(path.join(base,'campaign.js')),star=read(path.join(base,'dm-star.json'));
const C=require(path.join(route,'assets/atlas-core.js')),Q=require(path.join(route,'assets/quantities.js')),F=require(path.join(route,'assets/food-balance.js')),E=require(path.join(route,'assets/campaign-engine.js'));
const m=read(path.join(base,'model.json')),old=read(path.join(base,'source-model-v01.json')),pub=read(path.join(route,'graph/model.json'));let count=0;const test=(name,f)=>{f();count++;console.log('PASS '+name);};
const ids=new Map();for(const [kind,items]of Object.entries(m))if(Array.isArray(items))for(const x of items){assert(x.id&&!ids.has(x.id),'Duplicate '+x.id);ids.set(x.id,{...x,kind});}
test('All 328 source fields and original source banks remain exact',()=>{assert.equal(old.variables.length,328);for(const k of ['variables','mechanisms','relationships','evidence','activities','claims','coverage','instances','rules','scenarios'])for(const x of old[k])assert.deepEqual(m[k].find(y=>y.id===x.id),x,x.id);});
test('Original game identities retain source editions beside current references',()=>{for(const o of old.games){const n=m.games.find(g=>g.id===o.id);for(const[k,v]of Object.entries(o)){if(k==='source_refs')for(const id of v)assert(n[k].includes(id));else assert.deepEqual(n[k],v);}}assert.equal(m.games.find(g=>g.id==='game.bb').active_source_ref,'source.bb_v26');});
test('All relationship endpoints and source references resolve',()=>{for(const x of ids.values()){for(const k of ['source_refs','evidence_refs','memberships','field_refs','mechanism_refs'])for(const id of x[k]||[])assert(ids.has(id),x.id+' '+id);if(x.kind==='relationships'){assert(ids.has(x.source));assert(ids.has(x.target));if(x.mechanism_ref)assert(ids.has(x.mechanism_ref));}if(x.owner)assert(ids.has(x.owner));}for(const mm of m.mechanisms)for(const i of [...mm.inputs,...mm.outputs])assert(ids.has(i.ref));});
test('Every family has an explicit role and every proposed field has process use',()=>{assert.equal(m.family_roles.length,100);assert.equal(m.variables.filter(v=>v.adoption==='proposal').length,131);const used=new Set(m.mechanisms.flatMap(mm=>[...mm.inputs,...mm.outputs].map(i=>i.ref)));for(const f of m.families)assert(m.family_roles.find(r=>r.owner===f.id)?.field_refs.length);for(const v of m.variables.filter(v=>v.adoption==='proposal'))assert(used.has(v.id),v.id);});
test('Structured fields and entity contracts expose declared nested schemas',()=>{assert.equal(m.entity_types.length,8);for(const v of [...m.variables.filter(v=>v.adoption==='proposal'),...m.entity_types]){assert(v.value_schema);const s=v.value_schema.type==='array'?v.value_schema.items:v.value_schema;if(['object','array'].includes(v.data_type))assert(s.properties&&s.required&&s.additionalProperties===false,v.id);}assert(m.components.length>600);});
test('Known values reject wrong types while unknown remains distinct from zero',()=>{const d=ids.get('dm.food_stock'),index=Object.fromEntries(d.dimensions.map(k=>[k,'fixture']));assert(C.validateValue(d,'2').length);assert.deepEqual(C.validateInstance(d,{definition_id:d.id,value_state:'unknown',index}),[]);assert(C.validateInstance(d,{definition_id:d.id,value_state:'unknown',value:0,index}).length);assert(C.validateInstance(d,{definition_id:d.id,value_state:'known',value:2,index:{}}).length);assert(C.validateValue(ids.get('dm.capacity_profile'),{administration:'strong'}).length);});
test('Supplied die values and non-overlapping age bands have semantic checks',()=>{assert(C.validateValue(ids.get('dm.supplied_roll'),{faces:6,result:7,supplied_by:'fixture',recorded_day:0,purpose:'test'}).length);assert(C.validateValue(ids.get('dm.age_distribution'),{population_boundary:'fixture',bands:[{from_age:0,to_age_exclusive:5,count:3},{from_age:4,to_age_exclusive:8,count:2}],unclassified_count:0,as_of_day:0}).length);});
test('Oral learning and early supply have method-specific prerequisites',()=>{assert(!ids.get('mechanism.dm.diffusion').inputs.find(i=>i.ref==='dm.recording').required);assert(!ids.get('mechanism.dm.supply').inputs.find(i=>i.ref==='dm.access_rights').required);assert(!ids.get('mechanism.dm.religious_reform').inputs.find(i=>i.ref==='dm.recording').required);});
test('Paths show required side inputs without certifying feasibility',()=>{const path=C.findPath(m.relationships,'dm.food_output','dm.food_stock');assert(path);const req=C.pathRequirements(path,m);assert(req.some(r=>r.required.some(i=>i.ref==='dm.consumed_food'&&!i.on_path)));assert(req.every(r=>r.evaluated===false));});
test('World summaries are navigation-only with mechanism provenance',()=>{const es=m.relationships.filter(e=>e.kind==='summarizes');assert(es.length>20);for(const e of es)assert(e.navigation_only&&e.effect_sign==='not_applicable'&&e.mechanism_refs.length);});
test('Long notes and backups above the old 2 MB boundary round-trip',()=>{for(const n of [50001,2100000]){const text='N'.repeat(n),saved=C.encodeWork({notes:{field:text},view:{view:'early'}});assert.equal(C.parseWork(saved).notes.field,text);}assert.equal(C.parseWork(JSON.stringify({format:'dominus-mundi-personal-work',version:1,notes:{field:'old'}})).notes.field,'old');});
test('Conflicts preserve both texts and retain unmatched record IDs',()=>{const r=C.mergeNotes({field:'current'},{field:'incoming',missing:'retain'},new Set(['field']));assert.deepEqual(r.conflicts,[{id:'field',current:'current',incoming:'incoming'}]);assert.equal(r.notes.missing,'retain');assert.deepEqual(r.unmatched,['missing']);assert.throws(()=>C.noteMap(JSON.parse('{"__proto__":"bad"}')));});
test('View links preserve filters, camera, neighborhood and path',()=>{const s={view:'atlas',selected:'dm.food_stock',dimension:3,expanded:['dm.food_stock'],zoom:1.5,yaw:.4,pitch:.2,panX:22,panY:-10,era:'early',adoption:'proposal',relation:'mechanism',focus:true,list:false,labels:true,detailsHidden:false,pathEdges:['edge.fixture'],pathFrom:'a',pathTo:'b'};assert.deepEqual(C.decodeView(C.encodeView(s)),s);assert.equal(C.decodeView('#view=atlas&node=dm.food_stock').selected,'dm.food_stock');});
test('Exact decimals reject overdraw below the former epsilon',()=>{assert.equal(F.balance({opening:.1,production:.2,imports:0,consumption:.3,exports:0,spoilage:0,losses:0,demand:.3}).closing,0);assert.throws(()=>F.balance({opening:0,production:0,imports:0,consumption:.000001,exports:0,spoilage:0,losses:0,demand:0}),/Withdrawals/);assert.throws(()=>Q.atoms(.0000001),/precision/);assert.throws(()=>Q.number(BigInt(Number.MAX_SAFE_INTEGER)+1n),/range/);assert.equal(Q.intervalAmount(.5,.1,.3),.1);});
for(const id of ['community','oral','reservation','transit','duration','information','succession','history'])test('Fictional scenario '+id,()=>{const r=E.runCase(id);assert(r.checks.every(c=>c.pass));assert(r.conservation.every(c=>c.balanced));});
test('Reservations reject overbooking and duplicate settlement',()=>{const w=E.baseFixture();assert.throws(()=>E.reserve(w,{id:'r',inventory:'river.work',actor:'hill',quantity:1}),/authority/);E.reserve(w,{id:'r',inventory:'river.work',actor:'river',quantity:3});assert.throws(()=>E.reserve(w,{id:'s',inventory:'river.work',actor:'river',quantity:2}),/committed/);E.consumeReservation(w,'r','Accepted task');assert.throws(()=>E.consumeReservation(w,'r','Again'),/settled/);assert(E.conservation(w).every(c=>c.balanced));});
test('Concurrent shipments conserve cargo and settle arrival once',()=>{const w=E.baseFixture();for(const id of ['b','a'])E.dispatch(w,{id,inventory:'river.grain',quantity:10,actor:'river',destination:'hilltop',recipient:'hill',travel_days:2});E.loseShipment(w,'a',2,'Supplied loss');E.advance(w,2);assert.deepEqual(w.events.filter(e=>e.type==='shipment_arrived').map(e=>e.shipment),['a','b']);const before=JSON.stringify(E.totals(w));assert.equal(E.advance(w,3).length,0);assert.equal(JSON.stringify(E.totals(w)),before);assert(E.conservation(w).every(c=>c.balanced));});
test('Expiry releases an open reservation once',()=>{const w=E.baseFixture();E.reserve(w,{id:'r',inventory:'river.work',actor:'river',quantity:3});E.scheduleRelease(w,{id:'e',reservation:'r',due_day:1,accepted:true});E.advance(w,1);assert.equal(E.available(w,'river.work'),4);const n=w.events.length;E.advance(w,2);assert.equal(w.events.length,n);});
test('Production requires acceptance and idempotent event identifiers',()=>{const w=E.baseFixture();assert.throws(()=>E.produce(w,{id:'p',inventory:'river.grain',quantity:5,accepted:false}),/accepted/);E.produce(w,{id:'p',inventory:'river.grain',quantity:5,accepted:true});assert.throws(()=>E.produce(w,{id:'p',inventory:'river.grain',quantity:5,accepted:true}),/already/);assert(E.conservation(w).every(c=>c.balanced));});
test('Actor projections exclude future and private reports without world effects',()=>{const w=E.baseFixture();w.reports.push({id:'future',recipients:['hill'],received_day:3,event_day:0,claim:'Future'});const before=JSON.stringify(w),view=E.actorView(w,'hill'),p=E.backgroundProposal(view);assert.deepEqual(view.reports.map(r=>r.id),['report.river']);assert.deepEqual(p.accepted_world_effects,[]);assert.equal(JSON.stringify(w),before);assert.throws(()=>E.backgroundProposal(w),/actor-specific/);});
test('Succession and recorded teaching require supplied conditions',()=>{const w=E.baseFixture();assert.throws(()=>E.succeed(w,{office:'crown',successor:'regent',adjudicator:'fixture',accepted:true}),/Vacancy/);w.actors.find(a=>a.id==='king').alive=false;assert.throws(()=>E.succeed(w,{office:'crown',successor:'regent',adjudicator:'fixture',accepted:false}),/Human-confirmed/);assert.throws(()=>E.teach(w,{teacher:'teacher',learner:'learner',technique:'knapping',method:'recorded',accepted:true}),/interpret/);});
test('Source projection excludes private locators and retains every record',()=>{assert.equal(pub.variables.length,m.variables.length);assert.equal(pub.relationships.length,m.relationships.length);assert(!JSON.stringify(pub).includes('libfile_'));assert(!fs.existsSync(path.join(route,'sources/visible-user-requirements.json')));});
test('Generator is a content fixed point', () => {
  const builder = 'scripts/build-dominus-mundi.js';
  const landingTemplate = 'data/page-templates/games/dominusmundi.html.in';
  const outputs = [
    'data/dominusmundi/model.json', 'dominusmundi/dm-star.txt',
    ...['model.json', 'model-meta.json', 'model.schema.json', 'plan.json']
      .map(name => `dominusmundi/mindmap/graph/${name}`),
  ];
  const inputs = [builder, landingTemplate,
    ...['model-v02-preserved.json', 'extension-v03.json', 'dm-star.json', 'plan-v01.json',
      'bb-v26-excerpt.json', 'external-definitions.json'].map(name => `data/dominusmundi/${name}`),
  ];
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-dm-generator-'));
  const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  try {
    for (const relative of new Set([...inputs, ...outputs])) {
      const target = path.join(fixture, relative);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.copyFileSync(path.join(root, relative), target);
    }
    const before = outputs.map(file => digest(path.join(fixture, file)));
    // Test the raw generator away from the normalized, deployable landing page.
    cp.execFileSync(process.execPath, [path.join(fixture, builder)], {cwd: fixture, stdio: 'pipe'});
    assert.deepEqual(outputs.map(file => digest(path.join(fixture, file))), before);
    assert.equal(digest(path.join(fixture, 'dominusmundi/index.html')), digest(path.join(fixture, landingTemplate)));
  } finally {
    fs.rmSync(fixture, {recursive: true, force: true});
  }
});
test('The canonical star names the game and the referee separately', () => {
  assert.equal(star.game_title, 'Dominium Mundi');
  assert.equal(star.referee_title, 'Dominus Mundi');
  assert.equal(m.meta.title, `${star.game_title} civilization atlas`);
  assert.equal(pub.meta.title, m.meta.title);
  const text = fs.readFileSync(path.join(route, '../dm-star.txt'), 'utf8');
  assert(text.startsWith(`${star.game_title}\n`));
  assert(text.includes(`The referee is the ${star.referee_title}.`));
  assert.deepEqual(read(path.join(route, 'graph/plan.json')), read(path.join(base, 'plan-v01.json')));
});

const openingWorld = E.baseFixture();
const opening = {
  id: 'test-opening',
  version: '1',
  provenance: { mode: 'fictional_fixture' },
  world: Object.fromEntries(['day', 'actors', 'places', 'commodities', 'inventories', 'offices', 'reports', 'knowledge']
    .map(key => [key, openingWorld[key]])),
};
const setup = {
  opening,
  play_agreement: {mode:'group',referee:'Fixture human referee; accepts each ruling.',ai_authority:'Fixture calculations and proposals only.'},
  rules: { id: star.id, version: star.version },
  kind: 'Human DM test',
  cadence: { count: 3, unit: 'month' },
  roles: [{ player: 'one', kind: 'actor', target: 'river' }, { player: 'two', kind: 'actor', target: 'hill' }],
};

test('Independent campaigns share the opening without sharing changes or history', () => {
  const unchangedOpening = structuredClone(opening);
  const first = Campaign.startCampaign({ ...setup, id: 'first' });
  const second = Campaign.startCampaign({ ...setup, id: 'second' });
  E.reserve(first.world, { id: 'work', inventory: 'river.work', actor: 'river', quantity: 1 });
  first.world.reports.push({ id: 'private', recipients: ['river'], event_day: 0, received_day: 0, claim: 'Private order.' });
  E.advance(first.world, 1);
  assert.deepEqual(opening, unchangedOpening);
  assert.equal(second.world.day, 0);
  assert.deepEqual(second.world.reservations, []);
  assert(!second.world.reports.some(report => report.id === 'private'));
  assert(!E.actorView(first.world, 'hill').reports.some(report => report.id === 'private'));
  assert.throws(() => Campaign.resumeCampaign(Campaign.saveCampaign(first), 'second'), /different campaign/);
});

test('Campaign resume preserves versioned rules and pending work without rerunning the opening', () => {
  const campaign = Campaign.startCampaign({ ...setup, id: 'resume' });
  E.reserve(campaign.world, { id: 'work', inventory: 'river.work', actor: 'river', quantity: 1 });
  E.scheduleRelease(campaign.world, { id: 'expiry', reservation: 'work', due_day: 3, accepted: true });
  E.dispatch(campaign.world, {
    id: 'grain', inventory: 'river.grain', actor: 'river', quantity: 4,
    destination: 'hilltop', recipient: 'hill', travel_days: 2, transfer_ownership: false,
  });
  E.advance(campaign.world, 1);
  const restored = Campaign.resumeCampaign(Campaign.saveCampaign(campaign), 'resume');
  assert.deepEqual(restored, campaign);
  assert.deepEqual(restored.rules, setup.rules);
  assert.equal(restored.opening.version, opening.version);
  assert.deepEqual(E.actorView(restored.world, 'hill'), E.actorView(campaign.world, 'hill'));
  assert.throws(() => Campaign.startCampaign({ ...setup, id: 'reinit', opening: { ...opening, world: restored.world } }), /cannot contain/);
  E.advance(restored.world, 3);
  assert.equal(restored.world.shipments[0].state, 'arrived');
  assert.equal(restored.world.reservations[0].state, 'released');
  assert.equal(campaign.world.shipments[0].state, 'in_transit');
  assert.deepEqual(E.advance(restored.world, 4), []);
});

test('Coin custody, claims and later observations preserve separate evidence boundaries', () => {
  const world = E.makeWorld({
    actors: [{ id: 'owner' }, { id: 'custodian' }, { id: 'rival' }, { id: 'researcher' }],
    places: ['home', 'cache', 'office'].map(id => ({ id })),
    commodities: [{ id: 'coin', precision: 0 }],
    inventories: [{ id: 'cash', commodity: 'coin', owner: 'owner', custodian: 'owner', place: 'home', quantity: 10 }],
  });
  for (const move of [
    { id: 'conceal', quantity: 6, destination: 'cache', recipient: 'owner' },
    { id: 'deposit', quantity: 2, destination: 'office', recipient: 'custodian' },
  ]) E.dispatch(world, { ...move, actor: 'owner', inventory: 'cash', travel_days: 1, transfer_ownership: false });
  E.advance(world, 1);
  const claim = { claimant: 'owner', holder: 'custodian', backing: 'arrived.deposit', amount: 2 };
  world.reports.push(
    { id: 'receipt', recipients: ['owner', 'custodian'], received_day: 1, claim: 'Receipt for two coins.' },
    { id: 'departure', recipients: ['rival'], received_day: 2, claim: 'The owner left.' },
    { id: 'find', recipients: ['researcher'], received_day: 10, claim: 'Six coins recovered at the cache site.' },
  );
  const backing = world.inventories.find(row => row.id === claim.backing);
  assert.deepEqual([backing.owner, backing.custodian, backing.quantity], [claim.claimant, claim.holder, claim.amount]);
  assert.equal(E.available(world, 'cash'), 2);
  assert.equal(E.totals(world).coin, 10);
  assert.deepEqual(E.actorView(world, 'rival').reports, []);
  E.advance(world, 3);
  assert.deepEqual(E.actorView(world, 'rival').reports.map(row => row.id), ['departure']);
  assert.deepEqual(E.actorView(world, 'rival').own_inventories, []);
  assert.deepEqual(E.actorView(world, 'researcher').reports, []);
  E.advance(world, 10);
  assert.deepEqual(E.actorView(world, 'researcher').reports.map(row => row.id), ['find']);
  assert.equal(E.totals(world).coin, 10);
  assert(E.conservation(world).every(row => row.balanced));
});

test('The packaged launcher starts, adjudicates a disputed withdrawal, and resumes the same role-filtered campaign', () => {
  const directory=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'dm-launch-test-'));
  const input=path.join(directory,'input.json');
  const launch=(query,payload)=>{
    fs.writeFileSync(input,JSON.stringify(payload),{mode:0o600});
    return JSON.parse(cp.execFileSync(process.execPath,[
      'scripts/build-ai-access-pack.js','--query',query,'--dm-input',input,
    ],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}));
  };
  try {
    const q='Start a new Dominium Mundi game with 2 players.';
    const access=require('./build-ai-access-pack');
    const rows=access.search(q);
    assert.deepEqual(rows.map(row=>row.doc.id),['dm-star']);
    const pack=access.renderPack(q,rows);
    assert.equal(pack.bb_context,null);
    assert.equal(pack.dm_context.context_status,'blocked');
    const started=launch(q,{audience:'referee',setup:{
      play_agreement:{mode:'group',referee:'Fixture referee resolves the batch.',ai_authority:'Test calculations only; every consequence is explicitly ruled.'},
      id:'dispute',kind:'fictional referee test',cadence:{count:1,unit:'day'},
      absence_policy:'Hold an absent player’s orders.',resolution_conventions:'Referee resolves the batch.',
      roles:[{player:'owner-player',kind:'actor',target:'owner'},{player:'rival-player',kind:'actor',target:'rival'}],
      opening:{id:'coin-fixture',version:'1',provenance:{mode:'fictional_fixture'},world:{
        actors:['owner','custodian','rival'].map(id=>({id})),
        places:['office','home'].map(id=>({id})),commodities:[{id:'coin',precision:0}],
        inventories:[{id:'deposit',commodity:'coin',owner:'owner',custodian:'custodian',place:'office',quantity:2,deposit:{receipt:'receipt-A',office:'registry'}}],
        offices:[{id:'registry',holder:'custodian',powers:['release deposit']}],
        reports:[{id:'receipt',claim:'Private receipt evidence.',recipients:['owner'],received_day:0},
          {id:'future',claim:'Future report.',recipients:['rival'],received_day:4}],
      }},
    }});
    const s=started.snapshot;
    const original=structuredClone(s);
    const move={inventory:'deposit',quantity:2,destination:'home',recipient:'owner',travel_days:2};
    assert.throws(()=>E.dispatch(s.world,{...move,id:'bypass',actor:'owner'}),/authorized withdrawal/);
    assert.throws(()=>E.reserve(s.world,{...move,id:'bypass',actor:'owner'}),/authorized withdrawal/);
    const turn={id:'first-turn',expected_day:0,expected_turn_count:0,end_day:1,adjudicator:'Fixture referee',orders:[
      {...move,id:'release',player:'owner-player',actor:'owner',kind:'withdraw_deposit'},
      {...move,id:'rival-order',player:'rival-player',actor:'rival',kind:'withdraw_deposit'},
    ],rulings:[
      {order:'rival-order',accepted:false,reason:'Rival has no title to the deposit.'},
      {order:'release',accepted:true,reason:'Receipt and office mandate verified.',office:'registry',receipt:'receipt-A'},
    ]};
    const attempt=(t)=>launch('Resolve a Dominium Mundi turn',{audience:'referee',snapshot:s,campaign_id:'dispute',turn:t});
    const wrong=structuredClone(turn);wrong.rulings[1].receipt='invented';
    assert.throws(()=>attempt(wrong),/matching receipt and office/);
    const unstaffed=structuredClone(s);unstaffed.world.offices[0].powers=[];
    assert.throws(()=>Campaign.applyTurn(unstaffed,turn),/lacks authority/);
    assert.deepEqual(s,original);
    const applied=attempt(turn).snapshot;
    assert.equal(applied.world.rulings[0].receipt,'receipt-A');
    assert.equal(applied.world.shipments[0].state,'in_transit');
    assert.equal(applied.turns[0].rulings[0].accepted,false);
    assert.equal(E.totals(applied.world).coin,2);
    assert.throws(()=>Campaign.applyTurn(applied,turn),/Stale or already accepted/);
    const resumed=launch('Resume Dominium Mundi',{audience:'referee',snapshot:applied,campaign_id:'dispute'});
    assert.deepEqual(resumed.snapshot,applied);
    const rival=launch('Resume Dominium Mundi',{audience:'player',snapshot:applied,campaign_id:'dispute',
      player:'rival-player',role_kind:'actor',role_target:'rival'});
    assert.equal(rival.state.absence_policy,s.absence_policy);
    assert.equal(rival.state.resolution_conventions,s.resolution_conventions);
    assert.equal(rival.state.rules.version,star.version);
    assert(!Object.hasOwn(rival,'snapshot'));
    assert.deepEqual(rival.view.reports,[]);
    assert.deepEqual(rival.view.own_inventories,[]);
    assert(!JSON.stringify(rival).includes('receipt-A'));
    const second={...turn,id:'second-turn',expected_day:1,expected_turn_count:1,end_day:2,
      rulings:turn.rulings.map(ruling=>({order:ruling.order,accepted:false,reason:'No second withdrawal while the first is in transit.'}))};
    const settled=launch('Resolve a Dominium Mundi turn',{audience:'referee',snapshot:resumed.snapshot,campaign_id:'dispute',turn:second}).snapshot;
    assert.equal(settled.world.shipments[0].state,'arrived');
    assert.equal(settled.world.inventories.find(row=>row.id==='arrived.release').quantity,2);
    assert.equal(E.totals(settled.world).coin,2);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});

const result={status:'passed',test_groups:count,scenarios:8,source_fields:328,proposal_fields:131,components:m.components.length,scope:'Module regression and preservation checks. Whole-site and browser gates remain separate.'};writeReport();function writeReport(){fs.writeFileSync(path.join(base,'test-results.json'),JSON.stringify(result,null,2)+'\n');}console.log(JSON.stringify(result));
