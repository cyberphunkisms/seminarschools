(function(root){'use strict';const Q=typeof module!=='undefined'&&module.exports?require('./quantities.js'):root.DMQuantities,clone=x=>JSON.parse(JSON.stringify(x)),ok=(p,m)=>{if(!p)throw Error(m);};const get=(a,id)=>{const x=a.find(x=>x.id===id);ok(x,'Unknown identifier '+id);return x;};
function amount(w,c,n){return Q.nonnegative(n,get(w.commodities,c).precision);}function value(w,c,n){return Q.number(n,get(w.commodities,c).precision);}
function totals(w){return Object.fromEntries(w.commodities.map(c=>[c.id,value(w,c.id,w.inventories.filter(i=>i.commodity===c.id).reduce((n,i)=>n+amount(w,c.id,i.quantity),0n))]));}
function makeWorld(v){const w=clone(v);if(w.day===undefined)w.day=0;ok(Number.isFinite(w.day)&&w.day>=0,'Declare a finite starting day.');Q.nonnegative(w.day);for(const k of ['actors','places','commodities','inventories','offices','reports','knowledge'])w[k]=w[k]||[];for(const k of ['shipments','reservations','events','sinks','production','rulings','scheduled'])w[k]=[];for(const k of ['actors','places','commodities','inventories','offices','reports'])ok(new Set(w[k].map(x=>x.id)).size===w[k].length,'Duplicate '+k+' identifier.');for(const c of w.commodities)ok(Number.isInteger(c.precision)&&c.precision>=0&&c.precision<=12,'Declare resource precision.');for(const i of w.inventories){get(w.actors,i.owner);get(w.actors,i.custodian);get(w.places,i.place);amount(w,i.commodity,i.quantity);if(i.deposit)validateDeposit(w,i.deposit,i.owner,i.custodian);}w.opening_totals=totals(w);return w;}
function conservation(w){const t=totals(w);return w.commodities.map(c=>{const p=w.production.filter(p=>p.commodity===c.id).reduce((n,p)=>n+amount(w,c.id,p.quantity),0n),s=w.sinks.filter(p=>p.commodity===c.id).reduce((n,p)=>n+amount(w,c.id,p.quantity),0n),o=amount(w,c.id,w.opening_totals[c.id]);return{commodity:c.id,opening:value(w,c.id,o),produced:value(w,c.id,p),consumed_or_lost:value(w,c.id,s),remaining:t[c.id],balanced:o+p-s===amount(w,c.id,t[c.id])};});}
function record(w,type,data){w.events.push({id:'event.'+(w.events.length+1),type,day:w.day,...clone(data)});}
function transitLedger(w,id){return w.shipments.some(s=>s.transit_inventory===id);}
function requireSpendableLocation(w,id){ok(!transitLedger(w,id),'Transit cargo is not spendable. Use the arrival record after delivery.');}
function available(w,id){const i=get(w.inventories,id);if(transitLedger(w,id))return 0;const r=w.reservations.filter(r=>r.inventory===id&&r.state==='reserved').reduce((n,r)=>n+amount(w,i.commodity,r.quantity),0n);return value(w,i.commodity,amount(w,i.commodity,i.quantity)-r);}
function reserve(w,r){ok(!w.reservations.some(x=>x.id===r.id),'Reservation exists.');const i=get(w.inventories,r.inventory);ok(i.owner===r.actor||i.custodian===r.actor,'No resource authority.');ok(!i.deposit,'Deposited stock requires an authorized withdrawal.');requireSpendableLocation(w,i.id);const n=amount(w,i.commodity,r.quantity);ok(n>0n&&n<=amount(w,i.commodity,available(w,i.id)),'Resource is unavailable or already committed.');w.reservations.push({...clone(r),state:'reserved'});record(w,'resource_reserved',r);}
function release(w,id){const r=get(w.reservations,id);ok(r.state==='reserved','Only an open reservation can be released.');r.state='released';record(w,'reservation_released',{reservation:id});}
function consumeReservation(w,id,reason){const r=get(w.reservations,id);ok(r.state==='reserved','Reservation already settled.');const i=get(w.inventories,r.inventory);i.quantity=value(w,i.commodity,amount(w,i.commodity,i.quantity)-amount(w,i.commodity,r.quantity));r.state='consumed';w.sinks.push({commodity:i.commodity,quantity:r.quantity,reason});record(w,'reservation_consumed',{reservation:id,reason});}
function produce(w,p){ok(p.accepted===true,'An accepted method and result are required.');ok(!w.production.some(x=>x.id===p.id),'Production already applied.');const i=get(w.inventories,p.inventory);requireSpendableLocation(w,i.id);const n=amount(w,i.commodity,p.quantity);ok(n>0n,'Production must be positive.');const next=value(w,i.commodity,amount(w,i.commodity,i.quantity)+n);i.quantity=next;w.production.push({...clone(p),commodity:i.commodity});record(w,'production_settled',p);}
function validateDeposit(w,deposit,owner,custodian){
  ok(deposit && typeof deposit.receipt==='string' && deposit.receipt.trim(),'A deposit requires an identified receipt.');
  const office=get(w.offices,deposit.office);
  ok(owner!==custodian && office.holder===custodian,'Deposit requires the named office and its custodian.');
}
function dispatch(w,s){
  const i=get(w.inventories,s.inventory);
  ok(!i.deposit,'Deposited stock requires an authorized withdrawal.');
  if(s.deposit){
    ok(s.transfer_ownership===false,'A deposit must retain the original owner.');
    validateDeposit(w,s.deposit,i.owner,s.recipient);
    ok(!w.inventories.some(x=>x.deposit?.receipt===s.deposit.receipt) && !w.shipments.some(x=>x.deposit?.receipt===s.deposit.receipt),'Deposit receipt already exists.');
  }
  return moveShipment(w,s);
}
function withdrawDeposit(w,s,ruling){
  const i=get(w.inventories,s.inventory), deposit=i.deposit;
  ok(deposit && s.actor===i.owner && s.recipient===i.owner,'Withdrawal must return a deposit to its owner.');
  ok(ruling?.accepted===true && ruling.order===s.id && typeof ruling.adjudicator==='string' && ruling.adjudicator.trim(),'A referee must approve this withdrawal.');
  ok(ruling.receipt===deposit.receipt && ruling.office===deposit.office,'The ruling must cite the matching receipt and office.');
  const office=get(w.offices,deposit.office);
  ok(office.holder===i.custodian && office.powers?.includes('release deposit'),'The custodian office lacks authority to release this deposit.');
  const {id,inventory,actor,quantity,destination,recipient,travel_days}=s;
  moveShipment(w,{id,inventory,actor,quantity,destination,recipient,travel_days,transfer_ownership:false});
  w.rulings.push({...clone(ruling),kind:'deposit_withdrawal'});
  record(w,'deposit_withdrawal_approved',{shipment:id,office:deposit.office});
}
function moveShipment(w,s){ok(!w.shipments.some(x=>x.id===s.id),'Shipment exists.');ok(Number.isFinite(s.travel_days)&&s.travel_days>0,'Declare a positive journey duration.');get(w.places,s.destination);get(w.actors,s.recipient);const i=get(w.inventories,s.inventory);ok(i.owner===s.actor||i.custodian===s.actor,'No dispatch authority.');requireSpendableLocation(w,i.id);const n=amount(w,i.commodity,s.quantity);ok(n>0n&&n<=amount(w,i.commodity,available(w,i.id)),'Dispatch exceeds uncommitted stock.');const transit='transit.'+s.id,place='route.'+s.id;ok(!w.inventories.some(i=>[transit,'arrived.'+s.id].includes(i.id))&&!w.places.some(p=>p.id===place),'Shipment identifier collision.');const due=Q.number(Q.atoms(w.day)+Q.atoms(s.travel_days));i.quantity=value(w,i.commodity,amount(w,i.commodity,i.quantity)-n);w.places.push({id:place,kind:'transit'});w.inventories.push({id:transit,commodity:i.commodity,owner:i.owner,custodian:s.actor,place,quantity:s.quantity});w.shipments.push({...clone(s),due,departed:w.day,state:'in_transit',transit_inventory:transit,original_owner:i.owner,commodity:i.commodity});record(w,'shipment_departed',{shipment:s.id,due});}
function loseShipment(w,id,n,reason){const s=get(w.shipments,id);ok(s.state==='in_transit','Only in-transit goods can incur transit loss.');const i=get(w.inventories,s.transit_inventory),a=amount(w,s.commodity,n);ok(a<=amount(w,s.commodity,i.quantity),'Loss exceeds cargo.');i.quantity=value(w,s.commodity,amount(w,s.commodity,i.quantity)-a);w.sinks.push({commodity:s.commodity,quantity:n,reason});record(w,'transit_loss',{shipment:id,quantity:n,reason});}
function scheduleRelease(w,s){ok(s.accepted===true,'Accept the release procedure.');ok(!w.scheduled.some(x=>x.id===s.id),'Schedule exists.');ok(Number.isFinite(s.due_day),'Declare a finite due day.');Q.nonnegative(s.due_day);ok(s.due_day>=w.day,'Expiry is before current day.');ok(get(w.reservations,s.reservation).state==='reserved','Reservation is closed.');w.scheduled.push({...clone(s),due:s.due_day,state:'pending'});}
function advance(w,end){ok(Number.isFinite(end)&&end>=w.day,'Clock cannot move backwards.');Q.nonnegative(end);const pending=[...w.shipments.filter(s=>s.state==='in_transit').map(s=>({type:'arrival',s})),...w.scheduled.filter(s=>s.state==='pending').map(s=>({type:'release',s}))].filter(x=>x.s.due<=end).sort((a,b)=>a.s.due-b.s.due||a.type.localeCompare(b.type)||a.s.id.localeCompare(b.s.id)),arrivals=[];for(const{type,s}of pending){w.day=s.due;if(type==='release'){const r=get(w.reservations,s.reservation);if(r.state==='reserved')release(w,r.id);else record(w,'scheduled_release_unneeded',{reservation:r.id});s.state='applied';continue;}const cargo=get(w.inventories,s.transit_inventory),id='arrived.'+s.id;ok(!w.inventories.some(i=>i.id===id),'Arrival already exists.');w.inventories.push({id,commodity:s.commodity,owner:s.transfer_ownership===false?s.original_owner:s.recipient,custodian:s.recipient,place:s.destination,quantity:cargo.quantity,...(s.deposit?{deposit:clone(s.deposit)}:{})});cargo.quantity=0;s.state='arrived';s.arrival_inventory=id;record(w,'shipment_arrived',{shipment:s.id,inventory:id});arrivals.push(clone(s));}w.day=end;return arrivals;}
function teach(w,t){get(w.actors,t.teacher);get(w.actors,t.learner);ok(t.accepted===true,'Accept the teaching conditions.');ok(w.knowledge.some(k=>k.actor===t.teacher&&k.technique===t.technique),'Teacher does not know this technique.');ok(['oral','demonstration','recorded'].includes(t.method),'Declare a transmission method.');if(t.method==='recorded')ok(w.knowledge.some(k=>k.actor===t.learner&&k.technique==='read.recording'),'Recipient cannot interpret recording.');const known=w.knowledge.some(k=>k.actor===t.learner&&k.technique===t.technique);if(!known)w.knowledge.push({actor:t.learner,technique:t.technique,method:t.method,learned_day:w.day});record(w,known?'instruction_repeated':'knowledge_transmitted',t);}
function hasReportDay(day){return Number.isFinite(day)&&day>=0;}
function actorView(w,id){const a=get(w.actors,id);return{actor:{id:a.id,label:a.label,goals:clone(a.goals||[])},day:w.day,reports:w.reports.filter(r=>(r.public||r.recipients?.includes(id))&&hasReportDay(r.received_day)&&r.received_day<=w.day).map(clone),own_inventories:w.inventories.filter(i=>i.owner===id||i.custodian===id).map(clone),known_techniques:w.knowledge.filter(k=>k.actor===id).map(clone)};}
function backgroundProposal(v){ok(v?.actor&&Array.isArray(v.reports),'Supply an actor-specific view.');const r=v.reports.at(-1);return{status:'proposal',actor:v.actor.id,method:'deterministic demonstration policy',intent:r?'Negotiate using the received report.':'Request information.',assumptions:r?[{report:r.id,claim:r.claim,confidence:r.confidence||'unknown',age_days:hasReportDay(r.event_day)&&hasReportDay(v.day)&&r.event_day<=v.day?v.day-r.event_day:null}]:[],accepted_world_effects:[]};}
function succeed(w,s){const o=get(w.offices,s.office),previous=get(w.actors,o.holder);ok(previous.alive===false,'Vacancy trigger has not occurred.');ok(s.accepted===true&&typeof s.adjudicator==='string'&&s.adjudicator.trim(),'Human-confirmed succession is required.');ok(o.eligible.includes(s.successor),'Successor is ineligible.');get(w.actors,s.successor);o.holder=s.successor;w.rulings.push(clone(s));record(w,'office_holder_changed',s);}
function assertStartProvenance(s){ok(['fictional_fixture','saved_campaign','historical_researched'].includes(s.mode),'Declare start mode.');if(s.mode==='saved_campaign')ok(s.snapshot_id&&s.accepted_history_ref,'Saved state needs snapshot and history.');if(s.mode==='historical_researched')ok(Array.isArray(s.sources)&&s.sources.length&&s.sources.every(s=>/^https?:\/\//.test(s.url||'')&&s.scope&&s.uncertainty),'Historical initialization needs scoped sources and uncertainty.');return true;}
function baseFixture(){return makeWorld({day:0,actors:[{id:'river',label:'River community'},{id:'hill',label:'Hill community'},{id:'teacher',label:'Teacher'},{id:'learner',label:'Learner'},{id:'king',alive:true},{id:'regent',alive:true}],places:[{id:'riverbank'},{id:'hilltop'}],commodities:[{id:'grain',unit:'kg',precision:3},{id:'work',unit:'person-days',precision:3}],inventories:[{id:'river.grain',commodity:'grain',owner:'river',custodian:'river',place:'riverbank',quantity:100},{id:'hill.grain',commodity:'grain',owner:'hill',custodian:'hill',place:'hilltop',quantity:10},{id:'river.work',commodity:'work',owner:'river',custodian:'river',place:'riverbank',quantity:4}],knowledge:[{actor:'teacher',technique:'knapping'}],offices:[{id:'crown',holder:'king',institution:'river',eligible:['regent'],powers:['appoint','negotiate'],controller:'player A',control_binding:'office'},{id:'stores',holder:'teacher',institution:'river',eligible:['learner'],powers:['reserve stores'],controller:'player B',control_binding:'office'}],reports:[{id:'report.river',recipients:['hill'],event_day:0,received_day:0,claim:'River has only 5 kg of grain.',confidence:'uncertain'},{id:'report.private',recipients:['river'],event_day:0,received_day:0,claim:'Private inspection.'}]});}
function runCase(id){const w=baseFixture(),checks=[],notes=[];let extra={};const test=(name,p)=>{ok(p,name);checks.push({name,pass:!!p});};
if(id==='community'){reserve(w,{id:'harvest',inventory:'river.work',quantity:2,actor:'river'});scheduleRelease(w,{id:'expiry',reservation:'harvest',due_day:2,accepted:true});advance(w,1);consumeReservation(w,'harvest','Accepted harvest work');produce(w,{id:'harvest.output',inventory:'river.grain',quantity:30,accepted:true});reserve(w,{id:'meals',inventory:'river.grain',quantity:80,actor:'river'});consumeReservation(w,'meals','Household consumption');dispatch(w,{id:'shared',inventory:'river.grain',quantity:20,actor:'river',destination:'hilltop',recipient:'hill',travel_days:2});teach(w,{teacher:'teacher',learner:'learner',technique:'knapping',method:'oral',accepted:true});advance(w,3);test('Work, production, meals and delayed arrival settle once',get(w.inventories,'river.grain').quantity===30&&get(w.inventories,'arrived.shared').quantity===20);test('Expiry preserves a settled commitment',w.events.some(e=>e.type==='scheduled_release_unneeded'));test('Oral teaching needs no book',w.knowledge.some(k=>k.actor==='learner'));notes.push('Production yield, learning acceptance and allocation are explicit fixture assumptions.');}
else if(id==='oral'){teach(w,{teacher:'teacher',learner:'learner',technique:'knapping',method:'demonstration',accepted:true});test('A recipient learns without recording',w.knowledge.some(k=>k.actor==='learner'));test('The teacher retains knowledge',w.knowledge.some(k=>k.actor==='teacher'));const prior=JSON.stringify(w.knowledge),untouched=JSON.stringify(w);const restatement={teacher:'teacher',learner:'learner',technique:'knapping',method:'demonstration',description:'Show how to shape the stone again.'};let rejected=false;try{teach(w,{...restatement,accepted:false});}catch(e){rejected=e.message==='Accept the teaching conditions.';}test('Rewording without acceptance changes neither the world nor its log',rejected&&JSON.stringify(w)===untouched);advance(w,1);teach(w,{...restatement,accepted:true});test('An accepted review is logged without creating a second transfer',w.events.filter(e=>e.type==='knowledge_transmitted').length===1&&w.events.filter(e=>e.type==='instruction_repeated').length===1);test('Review preserves the original learning record and date',JSON.stringify(w.knowledge)===prior&&w.knowledge.find(k=>k.actor==='learner').learned_day===0);notes.push('The first demonstration adds a technique to the fictional learner’s record. A later accepted review records instruction, with no new technique or assessment.');}
else if(id==='reservation'){reserve(w,{id:'one',inventory:'river.work',quantity:3,actor:'river'});let rejected=false;try{reserve(w,{id:'two',inventory:'river.work',quantity:2,actor:'river'});}catch{rejected=true;}test('A second project cannot reuse committed work',rejected);release(w,'one');test('Cancellation releases availability',available(w,'river.work')===4);}
else if(id==='transit'){dispatch(w,{id:'boat',inventory:'river.grain',quantity:20,actor:'river',destination:'hilltop',recipient:'hill',travel_days:3});advance(w,1);test('Departure retains in-transit physical stock',totals(w).grain===110&&w.shipments[0].state==='in_transit');loseShipment(w,'boat',2,'Supplied storm loss');advance(w,3);test('Only surviving cargo arrives under the transfer rule',get(w.inventories,'arrived.boat').quantity===18&&get(w.inventories,'arrived.boat').owner==='hill');}
else if(id==='duration'){test('A daily rate integrates one day',Q.intervalAmount(2,0,1)===2);test('Seven days produce seven daily amounts',Q.intervalAmount(2,0,7)===14);}
else if(id==='information'){const view=actorView(w,'hill'),proposal=backgroundProposal(view);test('Only delivered and permitted reports reach the actor',view.reports.length===1);test('Another actor actual inventory is excluded',!view.own_inventories.some(i=>i.id==='river.grain'));test('An inaccurate claim remains an uncertain proposal',proposal.assumptions[0].claim.includes('5 kg')&&proposal.accepted_world_effects.length===0);return{id,checks,notes,view,proposal,events:w.events,conservation:conservation(w)};}
else if(id==='succession'){const other=JSON.stringify(get(w.offices,'stores'));get(w.actors,'king').alive=false;succeed(w,{office:'crown',successor:'regent',adjudicator:'Fixture facilitator',accepted:true});test('The accepted successor holds the office',get(w.offices,'crown').holder==='regent');test('Institutional resources and another human office persist',totals(w).grain===110&&JSON.stringify(get(w.offices,'stores'))===other);notes.push('This fixture binds controller permissions to offices. It adopts no universal monarchy arrangement.');}
else if(id==='history'){test('A fictional fixture declares its status',assertStartProvenance({mode:'fictional_fixture'}));let rejected=false;try{assertStartProvenance({mode:'historical_researched',year:1390});}catch{rejected=true;}test('A year label alone cannot certify a historical start',rejected);}
else if(id==='rule-change'){
 const oldRule={id:'meal-v1',effective_day:0,grain_kg:2},rules=[oldRule],accepted=[];
 const decision=(d)=>{if(!d.accepted)throw Error('The meal is still a proposal.');const rule=rules.filter(r=>r.effective_day<=w.day).at(-1);if(d.expected_rule!==rule.id)throw Error('Review the rule now in force before accepting this meal.');
 const entry={id:d.id,accepted_day:w.day,rule_id:rule.id,grain_kg:rule.grain_kg};reserve(w,{...entry,inventory:'river.grain',quantity:entry.grain_kg,actor:'river'});accepted.push(entry);return entry;};
 const revise=r=>{if(r.approved!==true)throw Error('The rule change is only a proposal.');if(r.effective_day<=w.day)throw Error('The example requires advance notice before a new rule takes effect.');if(rules.some(x=>x.id===r.id||x.effective_day===r.effective_day))throw Error('That rule or start day is already recorded.');rules.push(clone(r));rules.sort((a,b)=>a.effective_day-b.effective_day);};
 const assertUnchanged=(name,f)=>{const prior=JSON.stringify({w,rules,accepted});let refused=false;try{f();}catch{refused=true;}test(name,refused&&JSON.stringify({w,rules,accepted})===prior);};
 const first=decision({id:'day0.meal',accepted:true,expected_rule:'meal-v1'}),prior=JSON.stringify(first),pending={id:'day0.draft',accepted:false,expected_rule:'meal-v1'};
 advance(w,1);
 assertUnchanged('A proposed rule changes no stock or agreements',()=>revise({id:'draft',grain_kg:4,effective_day:2,approved:false}));
 assertUnchanged('A later ruling cannot backdate a higher cost',()=>revise({id:'backdated',grain_kg:4,effective_day:0,approved:true}));
 revise({id:'meal-v2',grain_kg:3,effective_day:2,approved:true});
 const noticeDay=decision({id:'day1.meal',accepted:true,expected_rule:'meal-v1'});
 test('Giving notice does not change the current 2 kg cost',noticeDay.grain_kg===2);
 consumeReservation(w,noticeDay.id,'Meal under the still-current rule');
 advance(w,2);
 consumeReservation(w,first.id,'Meal agreed before the rule changed');
 test('An earlier commitment still costs 2 kg after the rule changes',JSON.stringify(first)===prior&&w.reservations[0].quantity===2&&w.sinks[1].quantity===2);
 assertUnchanged('An old draft needs fresh acceptance under the 3 kg rule',()=>decision({...pending,accepted:true}));
 const current=decision({...pending,accepted:true,expected_rule:'meal-v2'});consumeReservation(w,current.id,'Meal accepted under the new rule');
 test('A newly accepted meal costs 3 kg',current.grain_kg===3&&current.accepted_day===2&&w.sinks[2].quantity===3);
 test('Exactly 7 kg were consumed across the three agreements',w.sinks.reduce((q,s)=>q+s.quantity,0)===7&&get(w.inventories,'river.grain').quantity===93);
 notes.push('This example uses fictional costs and a notice period. The old agreement stays at 2 kg even when the meal occurs after the change. An unaccepted draft can still be chosen after seeing and accepting the new cost.');
 extra={declared_rules:rules,accepted_receipts:accepted,source_links:[{url:'https://seminarschools.com/dominusmundi/dm-star.txt',label:'Dominus Mundi rules, lines 323–333 and DM-0.3.35-06'}]};
}
else if(id==='learning-evidence'){
 const shipment=(world,loss)=>{dispatch(world,{id:'lesson.cargo',inventory:'river.grain',quantity:20,actor:'river',destination:'hilltop',recipient:'hill',travel_days:2});if(loss)loseShipment(world,'lesson.cargo',loss,'Fictional cargo loss');advance(world,2);return get(world.inventories,'arrived.lesson.cargo').quantity;};
 const other=baseFixture(),goal=20,arrivedA=shipment(w,0),arrivedB=shipment(other,2),task={participant:'observer-b',task:'explain-delivery',criterion:'Link change in stock to documented loss',session:'example-b'};
 const evidence={...task,id:'sample.explanation',assistance:'No help recorded in this fictional case.',response:'We sent 20 kg. The cargo record shows a 2 kg loss. That leaves 18 kg delivered.'};
 const review={role:'fixture.teacher',assessed_by:'Sample teacher',evidence_refs:[evidence.id],assistance_considered:evidence.assistance,criterion:task.criterion,judgment:'The explanation connects the loss record to the arrival quantity.',feedback:'Point to both records before making the comparison.',revision_available:true};
 const verifyReview=(items,r)=>{if(!r||r.role!=='fixture.teacher'||!r.assessed_by||r.criterion!==task.criterion||!r.assistance_considered||!r.judgment||!r.feedback||!Array.isArray(r.evidence_refs)||!r.evidence_refs.length||new Set(r.evidence_refs).size!==r.evidence_refs.length)return null;
 if(!r.evidence_refs.every(id=>items.some(e=>e.id===id&&e.response?.trim()&&e.assistance?.trim()&&Object.keys(task).every(k=>e[k]===task[k]))))return null;
 const {role,...judgment}=r;return judgment;};
 const a=verifyReview([],null),b=verifyReview([evidence],review);
 test('Delivery A: 20 kg arrived; the game goal was met',arrivedA===goal);
 test('Delivery A: no learner evidence, so no learning judgment',a===null&&verifyReview([],review)===null);
 test('Delivery B: 18 kg arrived; the game goal was missed',arrivedB===18&&arrivedB<goal);
 test('Delivery B: a sample teacher can assess the attributed explanation',b?.evidence_refs[0]===evidence.id&&b.assessed_by==='Sample teacher');
 test('A judgment cannot use another participant, task, criterion or session',Object.keys(task).every(k=>verifyReview([{...evidence,[k]:'different'}],review)===null));
 test('A missing assistance record or an automated judgment cannot be approved in this example',verifyReview([{...evidence,assistance:''}],review)===null&&verifyReview([evidence],{...review,role:'automation'})===null);
 test('Both fictional shipment ledgers balance independently',[w,other].every(v=>conservation(v).every(c=>c.balanced)));
 notes.push('The first delivery met the target without showing what anyone learned. The second missed it and includes a separate, fictional learner explanation and sample teacher judgment. Neither delivery sets a grade.');
 extra={delivery_target_kg:goal,examples:[{arrived_kg:arrivedA,assessment:a},{arrived_kg:arrivedB,evidence,assessment:b,conservation:conservation(other),events:other.events}],source_links:[{url:'https://www.edu.gov.on.ca/eng/policyfunding/growSuccess.pdf#page=45',label:'Ontario Growing Success (2010), printed p. 39: individual evidence and teacher judgment'}]};
}
else if(id==='craft-practice'){
 const seed=baseFixture(),c=makeWorld({actors:seed.actors,places:seed.places,day:0,commodities:[
  {id:'clay',unit:'fixture lumps',precision:0},{id:'fuel',unit:'fixture bundles',precision:0},
  {id:'fibre',unit:'fixture bundles',precision:0},{id:'dry_storage',unit:'fixture units',precision:0}
 ],inventories:[
  {id:'river.clay',commodity:'clay',owner:'river',custodian:'river',place:'riverbank',quantity:8},
  {id:'river.fuel',commodity:'fuel',owner:'river',custodian:'river',place:'riverbank',quantity:4},
  {id:'hill.fibre',commodity:'fibre',owner:'hill',custodian:'hill',place:'hilltop',quantity:5},
  {id:'river.jar',commodity:'dry_storage',owner:'river',custodian:'river',place:'riverbank',quantity:0},
  {id:'hill.bin',commodity:'dry_storage',owner:'hill',custodian:'hill',place:'hilltop',quantity:0}
 ],knowledge:[{actor:'teacher',technique:'dry.clay'},{actor:'hill',technique:'dry.weave'},{actor:'river',technique:'read.recording'}]});
 const accepted=[], adopted=[], local={river:{dry_clay:true},hill:{dry_clay:false}};
 const know=(actor,technique)=>c.knowledge.some(x=>x.actor===actor&&x.technique===technique);
 const use=(actor,materials,id)=>{for(const [suffix,n] of materials){const k=id+'.'+suffix;reserve(c,{id:k,inventory:actor+'.'+suffix,actor,quantity:n});consumeReservation(c,k,'Supplied outcome for '+id);}};
 const tryWork=(p)=>{
  ok(p.accepted===true,'The workshop has not accepted this attempt.');
  ok(!accepted.some(x=>x.id===p.id),'This attempt is already settled.');
  ok(p.method==='dry.clay'||p.method==='dry.weave','Unknown workshop method.');
  ok(['failed','made'].includes(p.result),'Declare a fictional referee result.');
  const clay=p.method==='dry.clay';
  if(clay)ok(p.actor==='river'&&local.river.dry_clay&&know('teacher','dry.clay'),'Local clay workshop is unavailable.');
  else ok(p.actor==='hill'&&know('hill','dry.weave'),'Local weaving workshop is unavailable.');
  const materials=clay?[['clay',2],['fuel',1]]:[['fibre',3]];
  const product=p.actor+(clay?'.jar':'.bin');
  for(const [suffix,n] of materials)ok(available(c,p.actor+'.'+suffix)>=n,'Workshop inputs are unavailable.');
  use(p.actor,materials,p.id);accepted.push(clone(p));
  if(p.result==='made')produce(c,{id:p.id,inventory:product,quantity:1,accepted:true});
  record(c,'fictional_workshop_result',{id:p.id,actor:p.actor,method:p.method,result:p.result});
 };
 const refused=(name,reason,fn)=>{
  const old=JSON.stringify({c,accepted,adopted,local});let actual;try{fn();}catch(e){actual=e.message;}
  test(name,actual===reason&&JSON.stringify({c,accepted,adopted,local})===old);
 };
 const failure={id:'trial-failed',actor:'river',method:'dry.clay',result:'failed',accepted:true};
 refused('An unaccepted trial changes nothing','The workshop has not accepted this attempt.',()=>tryWork({...failure,accepted:false}));
 tryWork(failure);
 test('The failed clay trial uses two clay and one fuel',get(c.inventories,'river.clay').quantity===6&&get(c.inventories,'river.fuel').quantity===3);
 test('The failed trial makes no jar',get(c.inventories,'river.jar').quantity===0);
 test('A failed trial adds no learned technique',!know('river','dry.clay'));
 refused('Repeating the same accepted failure cannot spend the supplies again','This attempt is already settled.',()=>tryWork(failure));
 advance(c,1);
 tryWork({id:'jar-made',actor:'river',method:'dry.clay',result:'made',accepted:true});
 refused('Repeating a successful attempt neither spends again nor makes a second jar','This attempt is already settled.',()=>tryWork({id:'jar-made',actor:'river',method:'dry.clay',result:'made',accepted:true}));
 teach(c,{teacher:'teacher',learner:'river',technique:'dry.clay',method:'demonstration',accepted:true});
 adopted.push({actor:'river',method:'dry.clay',status:'using'});
 teach(c,{teacher:'teacher',learner:'hill',technique:'dry.clay',method:'demonstration',accepted:true});
 test('River chooses clay after a successful supplied result',get(c.inventories,'river.jar').quantity===1&&adopted[0].method==='dry.clay');
 test('Hill learns the clay method without acquiring local clay practice',know('hill','dry.clay')&&!local.hill.dry_clay);
 refused('Knowing the steps does not make the missing clay workshop usable','Local clay workshop is unavailable.',()=>tryWork({id:'hill-clay',actor:'hill',method:'dry.clay',result:'made',accepted:true}));
 tryWork({id:'bin-made',actor:'hill',method:'dry.weave',result:'made',accepted:true});
 adopted.push({actor:'hill',method:'dry.weave',status:'using'});
 test('Hill instead chooses weaving and makes a bin',get(c.inventories,'hill.bin').quantity===1&&adopted[1].method==='dry.weave');
 test('Jar and bin each count as one unit only for this fictional dry-storage task',totals(c).dry_storage===2&&totals(c).fibre===2);
 advance(c,2);
 local.river.dry_clay=false;
 adopted[0].status='practice interrupted';
 record(c,'fictional_workshop_departure',{actor:'teacher',workshop:'river',in_force:c.day});
 const recordCopy={method:'dry.clay',place:'riverbank',readable:know('river','read.recording')};
 test('A last maker leaving interrupts River’s practice',adopted[0].status==='practice interrupted');
 test('Leaving does not destroy an existing jar or bin',get(c.inventories,'river.jar').quantity===1&&get(c.inventories,'hill.bin').quantity===1);
 test('River’s readable record and Hill’s learned method both remain',recordCopy.readable&&know('river','dry.clay')&&know('hill','dry.clay'));
 refused('A record alone does not restart the clay workshop','Local clay workshop is unavailable.',()=>tryWork({id:'new-jar',actor:'river',method:'dry.clay',result:'made',accepted:true}));
 test('Hill keeps its own working method',adopted[1].status==='using'&&know('hill','dry.weave'));
 test('No output was assigned for the failed or refused attempts',c.production.length===2&&accepted.length===3);
 test('Each supplied material use and output reconciles',conservation(c).every(x=>x.balanced));
 notes.push('A failed jar uses supplies without teaching the method or making a vessel. River can make a jar while the workshop has a maker. Hill learns the clay steps but uses fibre instead. When the maker leaves River, its jar and its readable record remain; its clay practice stops. All costs and results here are fictional.');
 return{id,checks,notes,events:c.events,conservation:conservation(c),world:c,accepted,adopted,record_copy:recordCopy,
  source_links:[{url:'/dominusmundi/dm-star.txt',label:'Dominus Mundi rules, DM-0.3.34-08 and DM-0.3.34-15'},{url:'#view=dm&node=mechanism.dm.adoption',label:'Inspect the Atlas adoption proposal'}]};
}
else if(id==='stock-summary'){
 // Summaries hold the identity of the underlying physical ledger entries.
 const collect=(entry)=>Array.isArray(entry)?entry.flatMap(collect):
   typeof entry==='string'?[entry]:entryCovered(entry);
 function entryCovered(summary){
  ok(summary?.day===w.day&&summary.commodity==='grain'&&Array.isArray(summary.covered),'Summary scope or date does not match.');
  return summary.covered;
 }
 function summarize(entries){
  const covered=collect(entries);
  ok(covered.length>0,'Name at least one store.');
  ok(new Set(covered).size===covered.length,'The same store is already included in this summary.');
  const total=covered.reduce((s,k)=>{const item=get(w.inventories,k);
   ok(item.commodity==='grain','Only grain may be counted in this grain summary.');
   ok(!transitLedger(w,k),'This summary counts stores on land, not moving cargo.');
   return s+amount(w,'grain',item.quantity);
  },0n);
  return {day:w.day,commodity:'grain',covered,total_kg:value(w,'grain',total)};
 }
 const before=actorView(w,'hill'), dated={...summarize(['hill.grain']),day:-1};
 const both=summarize(['river.grain','hill.grain']);
 const hill=summarize('hill.grain'),river=summarize('river.grain');
 const guard=(name,reason,fn)=>{const prior=JSON.stringify(w);let error;try{fn();}catch(e){error=e.message;}test(name,error===reason&&prior===JSON.stringify(w));};
 test('Two distinct stores total 110 kg',both.total_kg===110&&both.covered.length===2);
 test('Adding nonoverlapping summaries gives exactly the same 110 kg',summarize([river,hill]).total_kg===110);
 guard('The combined total already covers the Hill store','The same store is already included in this summary.',()=>summarize([both,'hill.grain']));
 guard('Renaming a summary does not make its store a new stock','The same store is already included in this summary.',()=>summarize([hill,{...hill,display:'Second name for Hill'}]));
 guard('Grain cannot absorb a different unit','Only grain may be counted in this grain summary.',()=>summarize(['river.grain','river.work']));
 guard('A summary from a different day cannot count as current','Summary scope or date does not match.',()=>summarize([river,dated]));
 guard('A missing store cannot silently be counted','Unknown identifier missing.store',()=>summarize(['hill.grain','missing.store']));
 test('Hill starts with only its own 10 kg as a verified stock',before.own_inventories.length===1&&before.own_inventories[0].quantity===10);
 test('The prior claim about River stays uncertain',before.reports[0].confidence==='uncertain');
 const disclosure={accepted:true,recipients:['hill'],verified_day:w.day,total_kg:both.total_kg,included_stores:both.covered};
 function estimate(s,viewer){
  if(s?.accepted!==true||!s.recipients.includes(viewer.actor.id)||s.verified_day!==viewer.day||s.included_stores.length!==2)return null;
  const own=viewer.own_inventories.find(i=>s.included_stores.includes(i.id));
  if(!own)return null;
  const other=s.included_stores.find(k=>k!==own.id);
  return {store:other,implied_kg:s.total_kg-own.quantity};
 }
 test('A private summary leaves River’s balance undisclosed',estimate({...disclosure,accepted:false},before)===null);
 test('A stale summary does not establish today’s other balance',estimate({...disclosure,verified_day:-1},before)===null);
 test('A total without known membership does not name the other store',estimate({...disclosure,included_stores:[]},before)===null);
 test('The supplied disclosure lets Hill infer 100 kg from 110 minus 10',estimate(disclosure,before)?.implied_kg===100);
 test('The disclosure example changes neither physical ledger nor actual role view',totals(w).grain===110&&JSON.stringify(actorView(w,'hill'))===JSON.stringify(before));
 notes.push('A store already included in 110 kg cannot be counted again. The two named stores make the exact total informative: Hill knows its own 10 kg, so it could infer River holds 100 kg only in the supplied sharing example. No actual faction report or payment changes. The financial settlement case is separate.');
 extra={verified_summary:both,undisclosed:estimate({...disclosure,accepted:false},before),fictional_disclosure:disclosure,hill_after_disclosure:estimate(disclosure,before),
  source_links:[{url:'#view=atlas&node=dm.aggregate_boundary',label:'Inspect the Atlas aggregate boundary proposal'},{url:'#view=dm&node=mechanism.dm.food_balance',label:'Inspect the model’s physical stock ledger'}]};
}
else throw Error('Unknown fixture.');test('All resource ledgers reconcile',conservation(w).every(x=>x.balanced));return{id,checks,notes,events:w.events,conservation:conservation(w),world:w,...extra};}
const api={makeWorld,totals,conservation,available,reserve,release,consumeReservation,produce,dispatch,withdrawDeposit,loseShipment,scheduleRelease,advance,teach,actorView,backgroundProposal,succeed,assertStartProvenance,baseFixture,runCase};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DMCampaign=api;
})(globalThis);
