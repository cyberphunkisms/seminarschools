// Authenticated player and guide records. The only points calculation is BB-RUBRIC-7.2.
import {createHash,randomUUID} from 'node:crypto'
import catalogue from './novel-assignments.mjs'
import notebookTasks from './notebook-tasks.mjs'
import {notebookAction,notebookIndex,canOpenPages,submittedPages,selection,verifySelection,setShared,clearShared} from './notebook.mjs'
// Check the source IDs before spreading. Otherwise an exact collision would
// silently replace an existing task and its completion requirements.
const taskIds=[...Object.keys(catalogue),...Object.keys(notebookTasks)]
if(new Set(taskIds.map(id=>id.trim().toLowerCase())).size!==taskIds.length)
  throw new Error('Duplicate notebook assignment')
const tasks=Object.freeze({...catalogue,...notebookTasks})
const pageActions=new Set(['notebookSave','notebookDelete','notebookWithdraw','notebookList','notebookIndex'])
import resourcePolicy from './resource-policy.mjs'
import tablet from './tablet.cjs'
import {approved,adult,flagged,coreId,declaration} from './access.mjs'
import {grade} from './assessment.mjs'

export class Problem extends Error {constructor(status,message){super(message);this.status=status}}
const requireThat=(ok,message='Check the highlighted information.',status=400)=>{if(!ok)throw new Problem(status,message)}
const plain=(v,max,required=false)=>{
  requireThat(v===undefined||typeof v==='string','Use text in this field.')
  const s=(v||'').trim()
  requireThat(s.length<=max,'Shorten the response to '+max+' characters or fewer.')
  requireThat(!required||s,'Complete all required fields.')
  return s
}
const known=(obj,key)=>typeof key==='string'&&Object.hasOwn(obj,key)
// Normalize the comparison key on both sides so old records cannot be claimed
// again with different spacing. Preserve the register's punctuation and case.
// Comparison only. Preserve the original written response and its language.
const neat=s=>s.replace(/[\p{Default_Ignorable_Code_Point}\p{Cf}\u2800]|(?!\s)\p{Cc}/gu,'')
  .normalize('NFKC').replace(/\s+/gu,' ').trim()
const graphemes=new Intl.Segmenter(undefined,{granularity:'grapheme'})
const sameReference=(first,second)=>neat(first||'').toLowerCase()===neat(second||'').toLowerCase()
const reference=(value,required=false)=>{
  const raw=plain(value,96,required).normalize('NFKC')
  requireThat(!/[\r\n@]/.test(raw),'Use a short register code without personal information.')
  return plain(neat(raw),96,required)
}
// One assignment, many sources. The authoritative ID is supplied separately from
// free text. Re-read the decision at each submission, transfer and confirmation.
const resourceTask='bb-study-resource'
const sourceClean=s=>s.normalize('NFKC').replace(/\p{Default_Ignorable_Code_Point}/gu,'').trim()
function resourceRecord(row,input,response){
  if(row.kind!=='task'||row.task!==resourceTask)return {}
  const id=input.sourceId
  requireThat(known(resourcePolicy,id),'Choose a catalogue source by its TR code before sending this work.')
  const rule=resourcePolicy[id]
  requireThat(rule.eligible,'This source is on hold. Choose an eligible source with your guide.')
  const step=plain(input.sourceStep,1200)
  if(rule.step){
    requireThat(sourceClean(step).length>=8,rule.step+' Give at least eight characters.')
    if(rule.attemptFirst)requireThat(neat(sourceClean(step))!==neat(sourceClean(response)),'Show your own first attempt separately from the final response.')
  }else requireThat(!step,'Only include a first step or passage when this source asks for one.')
  const code=/\bTR[\s\p{Dash_Punctuation}\u2212]*([0-9]{4})\b/giu
  for(const text of [step,response]){
    for(const m of sourceClean(text).matchAll(code)){
      requireThat('TR-'+m[1]===id,'The TR code in this work does not match the selected source. Send one source per response.')
    }
  }
  return {resource:{id,step,revision:rule.revision}}
}
function checkResource(row,submission){
  if(row.kind!=='task'||row.task!==resourceTask)return {}
  const r=submission.resource
  const {resource}=resourceRecord(row,{sourceId:r?.id,sourceStep:r?.step},submission.response)
  requireThat(r.revision===resource.revision,'The source conditions changed. Return the work and check a new submission.',409)
  return {...resourcePolicy[r.id],...resource}
}
function displayResource(row,submission){
  if(row.kind!=='task'||row.task!==resourceTask)return {}
  try{return {resource:checkResource(row,submission)}}
  catch(e){
    if(!(e instanceof Problem))throw e
    return {resource:{id:submission.resource?.id,step:submission.resource?.step,blocked:e.message}}
  }
}
// BB* char-034. A proposed tier is evidence for an authorised guide to inspect.
// It never participates in the stored score until that guide signs the decision.
const schedule = Object.freeze({easy:0, standard:1, hard:2})
const scheduleId = 'char-034/2026-12-21'
// Authority stays in the signed ledger. Course labels and user-provided text are
// context for review. Neither is the source of the rubric, proof or award.
import {skills as bands, pairings, lessons, abilityRoutes} from './review-tablet.mjs'
const novelTask=id=>/^seminar-[kp]\d{2}$|^novel-[fkp]-\d{2}$/.test(id)
const routeRules=Object.freeze({
  easy:['easy','Q3'],standard:['standard','J2'],peer:['standard','M3'],
  hard:['hard','J4'],transfer:['hard','M5'],own:['standard','Q1']
})
const alias={hint:'easy',practice:'peer',challenge:'hard',course:'standard',question:'own'}
const courseCode=v=>/^(?:ESLDO|ENG2[DP]|ENG[34][UCE])$/.test(v)
function routeInfo(id,challenge){
  if(!novelTask(id))return {}
  const tier=challenge?.tier||'easy'
  // For a paper or notebook entry, use the assignment the guide will verify.
  const variant=challenge?.variant
  const fallback=!variant||variant==='BB account or signed paper'
  const route=fallback?tier:known(alias,variant)?alias[variant]:variant
  requireThat(known(routeRules,route)&&routeRules[route][0]===tier,
    'Reopen the assigned question and check its level.')
  const course=challenge?.course||''
  requireThat(!course||courseCode(course),'Check the course on the assigned question.')
  const assigned=lessons[id]
  const official=route==='standard'?assigned.courses?.[course]:
    route==='own'?'What would you ask someone who disagrees with you about “'+assigned.title+'”? Give them your strongest reason for changing their mind.':
    route==='easy'?assigned.hint:assigned[route==='peer'?'practice':route==='hard'?'challenge':route]
  return {route,routeCriterion:routeRules[route][1],official:official||assigned.opening}
}
function reviewRequirements(id,challenge){
  const primary=tasks[id].targets
  const {routeCriterion,route,official}=routeInfo(id,challenge)
  const codes=[...new Set([primary,routeCriterion].filter(Boolean))]
  requireThat((id===coreId&&!codes.length)||(codes.length>0&&codes.every(c=>known(bands,c))), 'The assigned Tablet criteria need review.',409)
  return {edition:tablet.EDITION,codes,revision:taskVersion(id),route,official,
    participation:id===coreId,proposedAbility:challenge?.ability||''}
}
// Descriptors, eligibility and grading bands come from the frozen Tablet.
// A score of zero after a full review is different from no review.
function reviewedTask(input,who,doc,id,hero,submitted,guide){
  const owned=find(doc.heroes,hero)
  requireThat(guide!==who&&owned&&neat(owned.name)&&submitted.hero===hero&&submitted.task===id,
    'The assignment must belong to this player and a saved character.',409)
  requireThat(neat(plain(input.evidence,1600,true))&&neat(plain(input.initials,30,true)),
    'Record the evidence and your signature.')
  requireThat(neat(plain(submitted.response,12000,true)),'An attributable submission is required.')
  const r=reviewRequirements(id,submitted.rainbow),a=input.tablet
  requireThat(record(a)&&a.checked===true&&a.edition===r.edition&&a.revision===r.revision&&
    Array.isArray(a.rows)&&a.rows.length===r.codes.length,
    'Review the current Tablet and verify the assignment, character and individual contribution before confirming.')
  const decision={edition:r.edition,revision:r.revision,participant:who,hero,task:id,checked:true,guide,
    demand:input.authorizedTier||'original',route:r.route||'original'}
  if(r.participation){
    // This completion-only task must never disclose or grade personality data.
    requireThat(input.sawCompletion===true&&submitted.response===declaration&&a.privateCompletion===true,
      'Verify completion without sharing personal answers.')
    return {...decision,participation:true,rows:[]}
  }
  const result=a.rows.map((v,i)=>{
    const code=r.codes[i]
    requireThat(record(v)&&v.code===code&&Number.isInteger(v.rating)&&v.rating>=0&&v.rating<=4&&
      (i||v.rating===input.band),'Choose a valid Tablet descriptor for each assigned skill.')
    const reason=plain(v.reason,480,true)
    requireThat(neat(reason),'Describe the observed action that supports each descriptor.')
    return {code,rating:v.rating,descriptor:bands[code].levels[v.rating],reason}
  })
  requireThat(new Set(result.map(v=>neat(v.reason).toLowerCase())).size===result.length,
    'Explain the separate observation that supports each Tablet judgment.')
  const assessment=tablet.form(r.codes,Object.fromEntries(result.map(v=>[v.code,v.rating])),Object.keys(bands))
  const ability=r.proposedAbility
  if(ability)requireThat(result.some(v=>abilityRoutes[v.code]?.includes(ability)),
    'This ability needs evidence from a related Tablet skill.')
  return {...decision,rows:result,mean:assessment.exact,ability}
}
function soundDecision(row,a,who){
  const t=a.tablet
  if(!t)return a.reviewVersion===undefined&&!row.id.startsWith('seminar-') // older, already-posted records
  const required=t.route==='original'?undefined:routeRules[t.route]?.[1]
  const codes=[...new Set([tasks[row.id].targets,required].filter(Boolean))]
  if(!(a.reviewVersion===2&&t.checked===true&&t.edition===tablet.EDITION&&t.participant===who&&t.task===row.id&&
      t.hero===row.hero&&t.guide===a.guide&&label(a.guide)&&label(t.revision)&&Array.isArray(t.rows)))return false
  if(row.id===coreId)return t.participation===true&&a.sawCompletion===true&&t.rows.length===0
  return (!novelTask(row.id)||!!required)&&codes.length===t.rows.length&&t.rows.every((v,i)=>
    v?.code===codes[i]&&Number.isInteger(v.rating)&&v.rating>=0&&v.rating<=4&&
    (i||v.rating===a.band)&&label(v.descriptor)&&label(v.reason))
}
function publicReview(a){
  if(!a?.tablet)return {}
  const {edition,rows,ability,participation}=a.tablet
  return {tablet:{edition,rows,ability,participation}}
}
const sameLesson=(a,b)=>pairings[a]?.includes(b)||pairings[b]?.includes(a)

function taskVersion(id) {
  const {task,proof,targets,flagged}=tasks[id]
  return createHash('sha256').update(JSON.stringify([scheduleId,id,task,proof,targets,!!flagged,...(novelTask(id)?[lessons[id],routeRules,tablet.EDITION]:[])])).digest('hex')
}
function challengeRecord(input, row) {
  if(input.rainbow === undefined)return {}
  const p = input.rainbow
  requireThat(row.kind==='task' && ![resourceTask,coreId].includes(row.task) &&
    p && typeof p==='object' && !Array.isArray(p) && known(schedule,p.tier), 'Choose an eligible challenge.')
  requireThat(p.revision===taskVersion(row.task), 'This task has changed. Reopen its instructions.',409)
  // A course, photo, character, variant or difficulty cannot create a second key.
  const question=plain(p.question,3000), course=plain(p.course,80), variant=plain(p.variant,100)
  const {routeCriterion,route}=routeInfo(row.task,{tier:p.tier,course,variant})
  const codes=[...new Set([tasks[row.task].targets,routeCriterion].filter(Boolean))]
  const ability=plain(p.ability,6)
  requireThat(!ability||codes.some(c=>abilityRoutes[c]?.includes(ability)), 'Choose a skill connected to your selected task.')
  return {rainbow:{tier:p.tier,revision:p.revision,course,variant,question,criterion:codes.join(' · '),route,ability}}
}
function verifyTier(input, current, challenge, extra) {
  requireThat(challenge.revision===taskVersion(current.task) && known(schedule,challenge.tier),
    'Check this task against its original edition before confirming. Return it for a fresh submission if needed.',409)
  requireThat(input.tierChecked===true && known(schedule,input.authorizedTier) &&
    schedule[input.authorizedTier] <= schedule[challenge.tier] &&
    schedule[input.authorizedTier]===extra, 'Verify the demand and select a supported award.')
  const reason=plain(input.awardReason,400,true)
  requireThat(neat(reason).length>=8, 'Explain which evidence supports the selected challenge.')
  return {authorizedTier:input.authorizedTier,awardReason:reason,taskVersion:challenge.revision,schedule:scheduleId}
}
// Match the two documented paths of each numbered or CGC1W lesson.
// The source can be shared by genuinely different assignments.
function readerPracticePair(a,b) {
  const [card,practice]=a.startsWith('L-')?[a,b]:[b,a]
  const match=/^L-(\d{1,3}|CGC1W-\d{3})$/.exec(card)
  return !!match&&practice==='ss-'+match[1].toLowerCase().padStart(3,'0')+'-practice'
}

const stale='This record changed in another tab or device. Refresh it before saving again.'
const notAllowed='This action requires a guide.'
import {participantKey as pupil,reviewScope} from './review-scope.mjs'
const find=(arr,id)=>arr.find(r=>r.id===id)
function character(input){
  requireThat(input&&typeof input==='object'&&!Array.isArray(input),'Choose a character.')
  const {name,role,purpose,signature,moves,limits,items=[],portrait,edition}=input
  requireThat(['kids','studio','teen'].includes(edition),'Choose an edition.')
  requireThat(Array.isArray(items)&&items.length<=6,'Choose up to six items.')
  const picture=plain(portrait,96000)
  requireThat(!picture||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(picture),'Use a small JPEG portrait.')
  return {name:plain(name,96,true),role:plain(role,256),purpose:plain(purpose,512),signature:plain(signature,512),
    moves:plain(moves,1200),limits:plain(limits,1200),items:items.map(i=>plain(i,256)).filter(Boolean),portrait:picture,edition}
}
const path=who=>'players/'+who
function score(records,who,hero){
  return tablet.assignmentXP(records.filter(r=>r.kind==='task'&&r.accepted&&r.hero===hero).map(r=>{
    const a=r.accepted,assignment=catalogue[r.id]||notebookTasks[r.id]
    return {participant_id:who,assignment_id:r.id.toLowerCase(),task:assignment.task,completion_condition:assignment.proof,
      complete:1,reviewed_by:a.initials,evidence:a.evidence,additional_xp:a.extra,bonus_authority:a.why}
  })).byParticipant[who]||{xp:0,assignments:0,additional:0}
}
// Progress adds XP across the whole account. A correction replaces the prior
// award. Check before writing any events, including earlier register credits.
function checkAward(work,replaced,extra){
  let total=1n+BigInt(extra)
  for(const row of work){
    if(row!==replaced&&row.kind==='task'&&row.accepted)total+=1n+BigInt(row.accepted.extra??0)
  }
  requireThat(total<=BigInt(Number.MAX_SAFE_INTEGER),'This award exceeds the exact account XP range.')
}
// Old work may lack a character snapshot. Reading the live sheet instead
// would disclose edits the player has never submitted to this guide.
const submittedName=row=>row.submittedName||'Earlier character'
function shared(a){
  return a?{...publicReview(a),at:a.at,extra:a.extra,band:a.band,strength:a.strength,next:a.next,upgrade:a.upgrade,
    ...(a.authorizedTier?{authorizedTier:a.authorizedTier,awardReason:a.awardReason}:{}),
    ...(a.photoAward?{initials:a.initials,photoAward:true}:{}),
    ...(a.withdrawn?{withdrawn:true}:{}),
    ...(a.profile?{profile:a.profile}:{})}:null
}
// A second roster change with no intervening edit must also invalidate an open
// transfer form. This digest is a concurrency check, never an authorization.
// The local simulator issues a new roster object for every reassignment.
// Hosted calls always pass a trusted revision explicitly, or null if missing.
const localRosters=new WeakMap()
function localRevision(groups){
  if(!groups||typeof groups!=='object')return null
  const fingerprint=JSON.stringify(groups)
  const previous=localRosters.get(groups)
  if(!previous||fingerprint!==previous.fingerprint)
    localRosters.set(groups,{fingerprint,revision:randomUUID()})
  return localRosters.get(groups).revision
}
const transferToken=(who,row,group,revision)=>createHash('sha256')
  .update(JSON.stringify([who,row.id,row.submission,row.group,group,revision])).digest('hex')
// Derive an opaque decision from the two immutable history heads. Even when
// the guide repeats the same wording, a new decision has a different head.
// A revision to either record also requires opening the character again.
function storyDecision(state,who,row){
  const hero=find(state.heroes,row.hero),source=find(state.work,row.task)
  if(!hero||row.kind!=='upgrade'||!row.accepted?.upgrade||!source?.accepted||source.hero!==hero.id)return ''
  return createHash('sha256').update(JSON.stringify(['story/decision/v1',who,hero.id,hero.edition,hero.limits,
    row.id,row.history,source.history,row.accepted.submission,source.accepted.submission])).digest('hex')
}
function sheet(state,who,isGuide,canOpenStrong,group,revision){
  const {version,heroes,work}=state
  const chars=heroes.map(h=>({...h,...score(work,who,h.id)}))
  const entries=work.map(r=>({id:r.id,kind:r.kind,task:r.task,hero:r.hero,status:r.status,at:r.at,attempt:r.attempt,
    proposal:r.proposal,campaign:r.campaign,prior:r.prior,accepted:shared(r.accepted),feedback:shared(r.feedback),
    ...(r.kind==='upgrade'&&r.accepted?.upgrade?{storyDecision:storyDecision(state,who,r)}:{}),
    ...(r.photoCount?{photoCount:r.photoCount}:{}),
    ...(r.transferred?{transferred:true}:{}),...(r.priorAward?{priorAward:true}:{}),
    ...(group&&r.group!==group&&!(r.kind==='upgrade'&&r.accepted)?{transferRequired:true,...(revision?{transferToken:transferToken(who,r,group,revision)}:{})}:{})}))
  return {who,version,isGuide,canOpenStrong,heroes:chars,entries}
}
// Store immutable response history separately. Conditional replacement of the index is the commit.
async function event(store,who,data){
  const id=randomUUID()
  const res=await store.setJSON('evidence/'+who+'/'+id,data,{onlyIfNew:true})
  requireThat(res.modified,'Unable to save the work. Try again.',503)
  return id
}
// char-034 counts one active assignment per participant, even when the
// student uses several characters. Never pick a winner from conflicting
// saved rows or replace a damaged player index with an empty account.
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const label=v=>typeof v==='string'&&v.trim().length>0
const intact=ok=>requireThat(ok,'This account needs a record check. Keep your work and contact your guide.',503)
function checkPlayer(doc,who){
  intact(record(doc)&&Number.isSafeInteger(doc.version)&&doc.version>=0&&
    Array.isArray(doc.heroes)&&Array.isArray(doc.work)&&
    (doc.notebook===undefined||Array.isArray(doc.notebook)))
  const heroes=new Set(),ids=new Set(),codes=new Set(),refs=new Set()
  const pages=new Set(),slots=new Set()
  for(const h of doc.heroes){
    intact(record(h)&&label(h.id)&&!heroes.has(h.id)&&label(h.name)&&['kids','studio','teen'].includes(h.edition))
    heroes.add(h.id)
  }
  for(const p of doc.notebook||[]){
    intact(record(p)&&label(p.id)&&!pages.has(p.id)&&heroes.has(p.hero)&&label(p.task)&&label(p.slot))
    const slot=JSON.stringify([p.hero,p.task,p.slot])
    intact(!slots.has(slot))
    pages.add(p.id);slots.add(slot)
  }
  if(doc.previousHeroes!==undefined){
    intact(Array.isArray(doc.previousHeroes))
    const from=new Set(),to=new Set()
    for(const l of doc.previousHeroes){
      intact(record(l)&&typeof l.from==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(l.from)&&
        heroes.has(l.to)&&!from.has(l.from)&&!to.has(l.to)&&Number.isSafeInteger(l.version)&&l.version>=0)
      from.add(l.from);to.add(l.to)
    }
  }
  let total=0
  for(const row of doc.work){
    intact(record(row)&&label(row.id)&&!ids.has(row.id)&&heroes.has(row.hero)&&
      ['task','upgrade','sheet'].includes(row.kind)&&['pending','confirmed','returned'].includes(row.status))
    ids.add(row.id)
    // A revision or transfer can keep its previous accepted submission
    // while a new one awaits review. Neither may support a second work row.
    const a=row.accepted
    intact(a==null||record(a)&&!a.withdrawn&&a.guide!==who)
    intact(row.status!=='confirmed'||a)
    // Compact older approvals can lack both history pointers. Keep their
    // existing credit visible, without accepting a decision on a missing head.
    intact(label(row.submission)&&label(row.history)||
      row.status==='confirmed'&&row.submission===undefined&&row.history===undefined)
    for(const ref of new Set([row.submission,row.history,row.registerSubmission,a?.submission])){
      if(ref===undefined)continue
      intact(label(ref)&&!refs.has(ref))
      refs.add(ref)
    }
    if(row.kind!=='task'){
      intact(!known(tasks,row.id)&&(!a||!a.extra))
      continue
    }
    intact(row.task===row.id&&(known(catalogue,row.id)||known(notebookTasks,row.id)))
    // Moving a register entry removes its old link. Transferring classes
    // reserves the same code privately, even after another guide confirms it.
    intact(!(row.prior&&row.reservedPrior))
    for(const raw of [row.prior,row.reservedPrior]){
      if(raw===undefined||raw==='')continue
      intact(label(raw))
      const code=neat(raw).toLowerCase()
      intact(code&&!codes.has(code))
      codes.add(code)
    }
    if(!a)continue
    intact(soundDecision(row,a,who))
    const extra=a.extra??0
    intact(label(a.initials)&&label(a.evidence)&&Number.isSafeInteger(extra)&&extra>=0&&(!extra||label(a.why)))
    intact(row.id!==coreId||extra===0)
    if(a.schedule!==undefined||a.authorizedTier!==undefined){
      intact(a.schedule===scheduleId&&known(schedule,a.authorizedTier)&&
        schedule[a.authorizedTier]===extra&&label(a.awardReason)&&label(a.taskVersion)&&
        label(a.guide)&&label(a.at)&&row.id!==coreId)
    }
    intact(row.status!=='confirmed'||a.submission===row.submission)
    total+=1+extra
    intact(Number.isSafeInteger(total))
  }
}
export {read as readPlayer}
async function read(store,who){
  const item=await store.getWithMetadata(path(who),{type:'json',consistency:'strong'})
  if(item==null)return {doc:{version:0,heroes:[],work:[]}}
  intact(record(item)&&label(item.etag)&&item.etag===item.etag.trim()&&
    item.etag!=='*'&&!/[\r\n]/.test(item.etag))
  checkPlayer(item.data,who)
  return {doc:item.data,etag:item.etag}
}
const detailsKey=(who,eid)=>'evidence/'+who+'/'+eid
async function getEvent(store,who,id){
  const e=await store.get(detailsKey(who,id),{type:'json',consistency:'strong'})
  requireThat(e,'This record could not be read. Please try again.',503)
  return e
}
// Matching writing may document distinct work. A second credit requires a
// separate explanation. No earlier class, assignment ID or answer is disclosed.
const responseKey=(who,text)=>createHash('sha256').update(who+'\n'+neat(text).toLowerCase()).digest('hex')
// Automatically generated reconciliation notes describe dates, not learner work.
const autoNote=(row,version)=>version.submission===row.registerSubmission||
  (row.accepted?.completedOn&&version.submission===row.accepted.submission)
function visibleReview(row){
  const visible=structuredClone(row)
  for(const k of ['photoRefs','photoHashes','photoRoster','pastPhotos','earlierPhotos','photoWithdrawn'])delete visible[k]
  delete visible.privateKeys
  delete visible.evidenceIndex
  // Campaign labels stay on the player's list. A change of class never
  // consents to sharing the former class's label with another guide.
  if(visible.transferred)delete visible.campaign
  delete visible.reservedPrior
  if(row.priorAward)delete visible.accepted
  for(const item of [visible,visible.accepted,visible.feedback])if(item)delete item.responseKey
  return visible
}
// Version 1.4 cached the most recent and credited response only. Rebuild
// older records from the committed chain, never from a list of uncommitted
// blobs. Store only account-specific digests. Decisions do not add evidence.
async function evidenceIndex(store,who,row){
  const saved=row.evidenceIndex
  if(saved?.v===2&&saved.head===row.submission)return saved
  const current=new Set(),earlier=new Set(row.privateKeys||[]),notes=new Set()
  const seen=new Set(),register=new Set([row.registerSubmission])
  let id=row.history||row.submission,privateSegment=false
  while(id){
    requireThat(!seen.has(id),'The record history is incomplete. Please ask the guide to check it.',503)
    seen.add(id)
    const e=await getEvent(store,who,id)
    if(e.decision){
      if(e.completedOn)register.add(e.submission)
    }else{
      if(e.response)(register.has(id)?notes:privateSegment?earlier:current).add(responseKey(who,e.response))
      if(e.campaign&&row.transferred&&!row.campaign)row.campaign=e.campaign
      if(e.transfer)privateSegment=true
    }
    id=e.previous
  }
  requireThat(!row.submission||seen.has(row.submission),'The current submission is unavailable. Try again.',503)
  row.evidenceIndex={v:2,head:row.submission,current:[...current],earlier:[...earlier],notes:[...notes]}
  return row.evidenceIndex
}
// A new class can never receive the old response by following up an explicit
// transfer with an ordinary revision. Include returned and superseded drafts.
async function newEvidence(store,who,row,response,moving=false){
  requireThat(neat(response),'Enter a visible response.')
  const index=await evidenceIndex(store,who,row),key=responseKey(who,response)
  if(moving){
    index.earlier=[...new Set([...index.earlier,...index.current])]
    index.current=[]
  }
  requireThat(!index.earlier.includes(key)&&!index.notes.includes(key),'Enter fresh evidence for the new guide.',409)
  if(!index.current.includes(key))index.current.push(key)
  if(row.kind==='task')row.responseKey=key
  delete row.privateKeys
}
// An older record can carry the active submission hashes without the
// cumulative index. Preserve those hashes before a revision clears the page
// references or a transfer closes the former class's evidence.
const submittedHashes=row=>[...new Set([...(row.pastPhotos||[]),...(row.photoHashes||[])])]
async function duplicateEvidence(store,who,work,current,text){
  if(current.kind!=='task'||current.task===coreId||autoNote(current,current))return {duplicateEvidence:[]}
  const key=responseKey(who,text)
  const matches=new Set()
  let privateMatch=false
  const others=work.filter(r=>r.kind==='task'&&r.task!==current.task&&r.task!==coreId)
  for(let n=0;n<others.length;n+=8){
    await Promise.all(others.slice(n,n+8).map(async other=>{
      const index=await evidenceIndex(store,who,other)
      // A changed caption cannot conceal reuse of identical notebook pages.
      const samePhoto=pool=>current.photoHashes?.some(hash=>pool?.includes(hash))
      if(index.earlier.includes(key)||samePhoto(other.earlierPhotos))privateMatch=true
      if((other.accepted&&(readerPracticePair(other.task,current.task)||sameLesson(other.task,current.task)))||index.current.includes(key)||samePhoto(other.pastPhotos)||samePhoto(other.photoHashes)){
        if(other.group===current.group)matches.add(other.task)
        else privateMatch=true
      }
    }))
  }
  return {duplicateEvidence:[...matches].sort(),...(privateMatch?{privateMatch:true}:{})}
}
const priorCode=row=>row.prior||row.reservedPrior
// Historic awards are never silently reversed. Reusing one for a new upgrade
// requires the same checked conditions that a new submission would require.
async function checkSourceSupport(store,who,row){
  if(row.task!==resourceTask)return
  const source=await getEvent(store,who,row.accepted.submission)
  const resource=checkResource(row,source)
  requireThat(row.accepted.checkedSource===resource.id&&(!resource.attemptFirst||row.accepted.checkedAttempt===true),
    'Ask your guide to check the source conditions before proposing an upgrade.',409)
}
const validSupport=(source,group)=>source?.group===group&&source.accepted?.tablet?.checked&&!source.priorAward
// Keep the account record and its committed history. Only the new submission
// belongs to the destination class. Even a move back opens a new history segment.
async function transfer(store,who,doc,row,group,input,user,now,revision){
  requireThat(revision,'Ask your guide to update the class roster before transferring work.',409)
  requireThat(row&&row.group!==group&&input.transferToken===transferToken(who,row,group,revision),
    'The class roster or submission changed. Reload your account and review what to share again.',409)
  requireThat(input.confirmTransfer===true,'Confirm which new evidence to share with your current guide.')
  requireThat(!input.campaign&&!input.prior,'Leave the earlier class and register details private.')
  const h=find(doc.heroes,input.hero)
  requireThat(h&&row.hero===h.id,'Choose the original character.',409)
  const completion=row.task===coreId,upgrade=row.kind==='upgrade',assessment=row.kind==='sheet'
  if(!assessment){
    requireThat(known(tasks,row.task),'Choose a current assignment.')
    if(flagged(row.task,tasks[row.task]))requireThat(adult(user)&&h.edition==='teen'&&input.openStrong===true,'This assignment requires adult approval.',403)
  }
  const response=plain(input.response,12000,true)
  const proposal=upgrade?plain(input.proposal,220,true):''
  if(upgrade){
    const source=find(doc.work,row.task)
    requireThat(!row.accepted&&validSupport(source,group)&&source.hero===row.hero,'Your current guide must first confirm the supporting work. Approved abilities stay on your character.',409)
    await checkSourceSupport(store,who,source)
    requireThat(!doc.work.some(r=>r!==row&&r.kind==='upgrade'&&r.task===row.task&&(r.status==='pending'||r.accepted&&r.proposal===proposal)),'This change already has an active request or approval.',409)
  }
  if(completion)requireThat(input.coreConfirmed===true&&response===declaration,'Confirm completion with the fixed declaration only.')
  else await newEvidence(store,who,row,response,true)
  const {name,role,purpose,signature,moves,limits,items,edition}=h
  const snapshot=assessment?{character:{name,role,purpose,signature,moves,limits,items,edition}}:
    {disclosed:completion?{name}:{name,role,moves,limits}}
  const submission=await event(store,who,{...snapshot,...resourceRecord(row,input,response),...challengeRecord(input,row),at:now,response,proposal,task:row.task,hero:h.id,transfer:true,previous:row.history||null})
  const priorPhotos=submittedHashes(row)
  if(priorPhotos.length){
    row.earlierPhotos=[...new Set([...(row.earlierPhotos||[]),...priorPhotos])]
    delete row.pastPhotos
  }
  clearShared(row)
  if(row.prior)row.reservedPrior=row.prior
  if(row.accepted)row.priorAward=true
  for(const k of ['prior','feedback','registerSubmission','registerMovedTo'])delete row[k]
  if(!completion)row.evidenceIndex.head=submission
  Object.assign(row,{group,transferred:true,submission,submittedName:name,proposal,at:now,status:'pending',history:submission,attempt:1})
  await store.setJSON('submitted/'+who,{present:true},{onlyIfNew:true})
}
// Withdrawal replaces the active approval only. The original decision and its
// private evidence stay in the chain. Action and dependent decisions commit
// together at the existing conditional player-index write.
async function withdraw(store,who,doc,current,input,guide,at){
  requireThat(current.kind==='task'&&current.accepted,'Only a credited assignment can have credit withdrawn.',409)
  const initials=plain(input.initials,30,true),correction=plain(input.correction,400,true)
  const evidence=plain(input.evidence,1600,true),next=plain(input.next,480,true)
  const affected=[current,...doc.work.filter(r=>r.kind==='upgrade'&&
    r.task===current.task&&r.hero===current.hero&&(r.status==='pending'||r.accepted))]
  for(const row of affected){
    const entry={guide,at,initials,submission:row.submission,withdrawn:true,band:null,extra:0,
      correction,evidence,why:'',strength:'',upgrade:'',next:row===current?next:
        'The supporting assignment was returned. After it is confirmed again, you can resubmit this ability for review.'}
    // A linked proposal may belong to a different class. Do not send a
    // transfer guide's notes or identity back through that class's timeline.
    if(row.group!==current.group)Object.assign(entry,{guide:'',initials:'',evidence:'',correction:'Supporting credit withdrawn.'})
    row.history=await event(store,who,{...entry,decision:row===current||row.accepted?'withdraw':'return',
      supersedes:row.accepted?.submission||null,previous:row.history})
    row.feedback=entry
    row.at=at
    row.status='returned'
    delete row.accepted
    delete row.priorAward
  }
}
// Follow only the committed chain for this player's work. A revision, return and
// correction are different events. Student history never includes guide evidence.
async function trail(store,who,row,guide,offset){
  requireThat(Number.isSafeInteger(offset)&&offset>=0,'Choose a valid history page.')
  let id=row.history,skip=offset
  const events=[]
  while(id&&events.length<4){
    const e=await getEvent(store,who,id)
    if(guide&&e.decision==='unshare')break
    id=guide&&e.transfer?null:e.previous
    if(skip>0){skip--;continue}
    if(e.decision){
      const decision={...shared(e),decision:e.decision,corrected:!!e.correction}
      if(guide)Object.assign(decision,{initials:e.initials,correction:e.correction,evidence:e.evidence,
        why:e.why,contribution:e.contribution,record:e.record,context:e.context,sawRegister:e.sawRegister,sawCompletion:e.sawCompletion})
      events.push(decision)
    }else events.push({at:e.at,...(e.rainbow?{rainbow:e.rainbow}:{}),...(e.resource?{resource:{id:e.resource.id,step:e.resource.step}}:{}),...(e.transfer?{transfer:true}:{}),response:e.response,proposal:e.proposal,character:e.character,campaign:e.campaign,prior:e.prior})
  }
  return {events,more:id?offset+events.length:null}
}
async function inbox(store,start,scope,revision){
  const {blobs}=await store.list({prefix:'submitted/'})
  const keys=blobs.map(x=>x.key.slice(10)).filter(x=>/^[a-f0-9]{32}$/.test(x)&&scope.canReview(x)).sort()
  // Detect roster changes between pages without exposing any other class.
  const rosterVersion=createHash('sha256').update(JSON.stringify([revision,keys.map(k=>[k,scope.groupOf(k)])])).digest('hex')
  requireThat(!start||/^[a-f0-9]{32}(?::[1-9]\d{0,7})?$/.test(start),'Choose a valid queue page.')
  const [last,index]=start.split(':')
  const offset=keys.findIndex(x=>index?x>=last:x>last)
  if(offset<0)return {rows:[],next:null,rosterVersion}
  // Cap the response even if one learner has completed thousands of tasks.
  // A row keeps its insertion position through corrections and resubmissions.
  const rows=[]
  let next=null,unavailableCount=0
  for(let i=offset;i<Math.min(keys.length,offset+16);i++){
    const who=keys[i]
    let state
    try{state=await read(store,who)}
    catch(error){
      // A conflicting index must never be scored. Keep other students'
      // submissions accessible and tell the guide the queue is incomplete.
      if(!(error instanceof Problem)||error.status!==503)throw error
    }
    if(!state?.etag){
      unavailableCount++
      next=i+1<keys.length?keys[i+1]:null
      continue
    }
    const scoped=state.doc.work.filter(r=>r.group===scope.groupOf(who)&&canOpenPages(r,revision,scope.groupOf(who)))
    const startAt=index&&who===last?Number(index):0
    const end=Math.min(scoped.length,startAt+128-rows.length)
    for(const r of scoped.slice(startAt,end)){
      rows.push({who,id:r.id,task:r.task,at:r.at,kind:r.kind,status:r.status,
        name:submittedName(r),revision:!!r.accepted,...(r.photoCount?{photoCount:r.photoCount}:{})})
    }
    next=end<scoped.length?who+':'+end:(i+1<keys.length?who:null)
    if(rows.length===128)break
  }
  return {rows:rows.sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))),next,rosterVersion,...(unavailableCount?{unavailableCount}:{})}
}
export async function operate(store,user,input,trustedGroups,revision=localRevision(trustedGroups),previous=null){
  requireThat(typeof user?.id==='string'&&user.id.length>0,'Please sign in again.',401)
  requireThat(input&&typeof input==='object'&&!Array.isArray(input))
  requireThat(approved(user),'Open your verified BB account first.',403)
  const scope=reviewScope(user,trustedGroups),admin=scope.isGuide
  const me=pupil(user.id),act=input.action,guide=['inbox','inspect','review','guideHistory','reconcileReading'].includes(act)
  if(input.actor!==undefined)requireThat(input.actor===me,'The signed-in account has changed. Open your characters again.',409)
  if(guide)requireThat(admin,notAllowed,403)
  if(act==='inbox')return inbox(store,plain(input.after,42),scope,revision)
  const who=guide?plain(input.who,32,true):me
  requireThat(/^[a-f0-9]{32}$/.test(who),'Unknown player.')
  const group=scope.groupOf(who)
  if(guide)requireThat(scope.canReview(who),notAllowed,403)
  if(['sendSheet','submit','propose','transfer'].includes(act))requireThat(group,'Your guide needs to confirm your review class before you can send work.',403)
  const {doc,etag}=await read(store,who)
  if (petActions.includes(act)) {
    requireThat(approved(user) && input.actor === me, petDenied, 403)
    const hero = doc.heroes.find(h => h.id === input.hero)
    return petAccount(store, me, hero, input, info => ledgerGrants(doc, hero, user, info),
      (key, bank, guard) => store.setJSON(key, bank, guard))
  }
  // Recover owner-only campaign labels removed by 1.4 transfers. Reading
  // the account does not write a migration or change the user's version.
  if(!guide)for(const row of doc.work){
    if(row.kind==='task'&&row.task!==coreId&&row.transferred&&!row.campaign&&!row.evidenceIndex)
      await evidenceIndex(store,who,row)
  }
  if(act==='storyApprovals'||act==='commitStoryMove'){
    requireThat(approved(user)&&input.actor===me,'Reopen the saved character from your account.',403)
    const h=doc.heroes.find(item=>item.edition===input.edition&&createHash('sha256')
      .update('bb/character/story/v1/'+item.id).digest('hex')===input.gameLink)
    requireThat(h,'Reopen the saved character from your account.',403)
    const choices=doc.work.filter(r=>{
      if(r.kind!=='upgrade'||r.hero!==h.id||!r.accepted?.upgrade||!known(tasks,r.task))return false
      const source=find(doc.work,r.task)
      return source?.hero===h.id&&source.accepted&&(!flagged(r.task,tasks[r.task])||adult(user)&&h.edition==='teen')
    })
    const head=doc.lastStoryMove
    const next=(head?.sequence??0)+1
    if(act==='storyApprovals')return {who:me,limits:h.limits,abilities:choices.map(r=>r.accepted.upgrade),
      ...(input.withDecisions===true?{decisions:choices.map(r=>storyDecision(doc,me,r)),next}:{})}
    // The initial read is advisory only. Resolve the exact launch decision
    // again and condition the receipt on this same player index. A simultaneous
    // correction, withdrawal, changed limit or competing commit defeats the CAS.
    const {decision,moveId}=input
    requireThat(typeof decision==='string'&&/^[a-f0-9]{64}$/.test(decision)&&
      choices.some(r=>storyDecision(doc,me,r)===decision),stale,409)
    requireThat(typeof moveId==='string'&&/^[1-9]\d{0,15}:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(moveId),
      'Choose this ability again.')
    // The sequence is part of the move ID. An exact retry can recover the
    // latest receipt. Older IDs can never be issued again, even after restart.
    if(head?.moveId===moveId){
      requireThat(head.decision===decision,stale,409)
      return {who:me,moveId,decision,at:head.at}
    }
    requireThat(etag&&Number.isSafeInteger(next)&&moveId.startsWith(next+':'),stale,409)
    const at=new Date().toISOString()
    const receipt={moveId,decision,at,sequence:next}
    const ref=await event(store,who,{kind:'storyMove',...receipt,previous:head?.ref||null})
    // Only opaque identifiers and the check time are recorded. No story or
    // work data is written. Public account version, progress and XP stay put.
    doc.lastStoryMove={...receipt,ref}
    const saved=await store.setJSON(path(who),doc,{onlyIfMatch:etag})
    requireThat(saved.modified,stale,409)
    return {who:me,moveId,decision,at}
  }
  if(act==='load')return {...sheet(doc,who,admin,adult(user),group,revision),canSubmit:!!group}
  if(!guide)requireThat(input.who===me,'The signed-in account has changed. Open your characters again.',409)
  if(act==='rainbowOpen'){
    requireThat(approved(user)&&input.actor===me&&group,'Open your approved class account first.',403)
    const id=plain(input.task,90,true)
    requireThat(known(tasks,id)&&id!==coreId&&id!==resourceTask,'Open this assignment in your BB account.')
    const task=tasks[id], prior=find(doc.work,id)
    requireThat(!prior||prior.group===group,'Open your earlier BB assignment to check its class.',409)
    const restricted=flagged(id,task)
    requireThat(!restricted||adult(user),'This task needs adult access.',403)
    const heroes=doc.heroes.filter(h=>(!prior||prior.hero===h.id)&&(!restricted||h.edition==='teen'))
      .map(({name,id})=>({name,id}))
    return {who,version:doc.version,id,heroes,restricted,proof:task.proof,criterion:task.targets,
      revision:taskVersion(id),status:prior?.status||'new',
      ...(prior?.accepted&&heroes.some(h=>h.id===prior.hero)&&!prior.priorAward?{
        credit:1+(prior.accepted.extra||0),hero:prior.hero,
        explanation:prior.accepted.awardReason||prior.accepted.strength||'',
        ...publicReview(prior.accepted)}:{})}
  }
  if(pageActions.has(act)){
    if(!['notebookList','notebookIndex'].includes(act))intact(doc.version<Number.MAX_SAFE_INTEGER)
    requireThat(approved(user),'Sign in to an approved account.',403)
    if(act==='notebookIndex')return notebookIndex(doc,who,tasks,(task,hero)=>
      !flagged(task,tasks[task])||(adult(user)&&find(doc.heroes,hero)?.edition==='teen'))
    const h=find(doc.heroes,input.hero)
    requireThat(h,'Choose your saved character.',404)
    requireThat(known(tasks,input.task)&&input.task!==coreId,'Choose an assignment in the current catalogue.')
    const restricted=flagged(input.task,tasks[input.task]),canRead=!restricted||(adult(user)&&h.edition==='teen')
    if(act==='notebookSave'||act==='notebookList')
      requireThat(canRead&&(!restricted||act==='notebookList'||input.openStrong===true),'This assignment requires adult approval.',403)
    return notebookAction({store,doc,who,input,etag,revision,group,check:requireThat,plain,stale,event,canRead})
  }
  const current=find(doc.work,input.id)
  if(guide)requireThat(current&&current.group===group&&canOpenPages(current,revision,group),notAllowed,403)
  if(act==='history'||act==='guideHistory'){
    requireThat(current,'No submission found.',404)
    requireThat(doc.version===input.version,stale,409)
    return trail(store,who,current,guide,input.offset??0)
  }
  if(act==='inspect'||act==='detail'){
    requireThat(current,'No submission found.',404)
    const submission=await getEvent(store,who,current.submission)
    const result={...displayResource(current,submission),...(submission.rainbow?{rainbow:submission.rainbow}:{}),response:submission.response,submittedAt:submission.at,character:submission.character}
    if(current.photoRefs?.length&&(guide||!flagged(current.task,tasks[current.task])||
       (adult(user)&&find(doc.heroes,current.hero)?.edition==='teen'))){
      result.photos=await submittedPages(store,who,doc,current,revision,group,requireThat)
    }
    if(!guide)return result
    if(current.kind==='task'){
      result.requirements=reviewRequirements(current.task,submission.rainbow?.revision===taskVersion(current.task)?submission.rainbow:undefined)
      if(submission.rainbow?.revision&&submission.rainbow.revision!==result.requirements.revision)
        result.requirements.needsRenewal=true
    }
    if(current.task!==coreId)result.restoration=Object.fromEntries(Object.keys(tasks)
      .filter(id=>/^bb-read-a(?:0[1-9]|1[0-9]|2[0-3])$/.test(id)).map(id=>[id,reviewRequirements(id)]))
    const hero=submission.character||submission.disclosed||{name:submittedName(current)}
    const linked=current.kind==='upgrade'?find(doc.work,current.task):null
    const source=validSupport(linked,group)?linked.accepted:null
    const baseEvidence=source?await getEvent(store,who,source.submission):null
    const support=baseEvidence?.response??null
    if(source&&linked.task===resourceTask)result.supportResource=displayResource(linked,baseEvidence).resource
    const previousReview=current.kind==='sheet'&&current.accepted&&!current.priorAward?await getEvent(store,who,current.accepted.ref):null
    return {...result,who,version:doc.version,hero:current.task===coreId?{name:hero.name}:hero,support,row:visibleReview(current),self:who===me,
      ...await duplicateEvidence(store,who,doc.work,current,submission.response),
      previousReview:previousReview?{record:previousReview.record,context:previousReview.context}:null,
      previous:current.accepted&&!current.priorAward?(await getEvent(store,who,current.accepted.submission)).response:null}
  }
  requireThat(doc.version===input.version,stale,409)
  intact(doc.version<Number.MAX_SAFE_INTEGER)
  if(guide)intact(label(current.submission)&&label(current.history))
  const now=new Date().toISOString()
  if(act==='linkHero'){
    // Only the gateway can supply this verified, server-read snapshot. Names,
    // grades, user-supplied IDs, awards and legacy review flags never link accounts.
    requireThat(previous&&previous.hero.id===input.hero&&previous.version===input.sourceVersion&&input.actor===me,stale,409)
    const links=doc.previousHeroes??=[]
    requireThat(!links.some(l=>l.from===input.hero),stale,409)
    requireThat(doc.heroes.length<12,'Your shelf holds twelve characters. Earlier work remains available.')
    const h=character(previous.hero),id=randomUUID()
    doc.heroes.push({...h,id})
    links.push({from:previous.hero.id,to:id,version:previous.version})
  }else if(act==='transfer'){
    await transfer(store,who,doc,current,group,input,user,now,revision)
  }else if(act==='hero'){
    const h=character(input.hero)
    // Cosmetic story history. Only these two fields can enter the character record.
    // Existing lives retain their own origins. Neither field can grant XP or a score.
    const a=input.hero.bbArrival
    if(a?.v===1&&['sphere','chamber','unknown'].includes(a.origin)&&typeof a.iris==='boolean'){
      h.bbArrival={v:1,origin:a.origin,iris:a.iris||a.origin==='sphere'}
    }
    if(input.id){
      const old=find(doc.heroes,input.id)
      requireThat(old,'Choose your own character.',404)
      if(h.bbArrival){
        h.bbArrival.origin=old.bbArrival?.origin||'unknown'
        h.bbArrival.iris=old.bbArrival?.iris===true||h.bbArrival.iris
      }
      Object.assign(old,h)
    }else{
      requireThat(doc.heroes.length<12,'Your shelf holds twelve characters. Choose one to continue.')
      doc.heroes.push({...h,id:randomUUID()})
    }
  }else if(act==='sendSheet'){
    const h=find(doc.heroes,input.hero)
    requireThat(h,'Choose a saved character.',404)
    const response=plain(input.response,12000,true)
    const id='sheet-'+h.id
    let row=find(doc.work,id)
    requireThat(!row||row.group===group,'Your earlier assessment belongs to another class. Ask your guide to reconcile it.',409)
    requireThat(row?.status!=='pending','This sheet is already awaiting review.',409)
    if(!row){
      row={id,group,kind:'sheet',hero:h.id,task:'',attempt:0}
      doc.work.push(row)
    }
    // Freeze exactly the disclosed written fields. Never copy a portrait or claimed awards.
    const {name,role,purpose,signature,moves,limits,items,edition}=h
    const snapshot={name,role,purpose,signature,moves,limits,items,edition}
    if(row.submission){
      const old=await getEvent(store,who,row.submission)
      requireThat(responseKey(who,response)!==responseKey(who,old.response)||JSON.stringify(snapshot)!==JSON.stringify(old.character),'Add new evidence or edit your sheet before asking for a new review.',409)
    }
    await newEvidence(store,who,row,response)
    const submission=await event(store,who,{at:now,character:snapshot,response,hero:h.id,previous:row.history||null})
    row.evidenceIndex.head=submission
    Object.assign(row,{submission,submittedName:name,at:now,status:'pending',history:submission,attempt:row.attempt+1})
    await store.setJSON('submitted/'+who,{present:true},{onlyIfNew:true})
  }else if(act==='submit'||act==='propose'){
    const h=find(doc.heroes,input.hero)
    requireThat(h,'Choose your character first.')
    const task=plain(input.task,90,true)
    requireThat(known(tasks,task),'Choose an assignment in the current catalogue.')
    const source=find(doc.work,task),isUpgrade=act==='propose'
    requireThat(!source||source.group===group,'Your earlier work belongs to another class. Ask your guide to reconcile it.',409)
    const completion=task===coreId
    if(flagged(task,tasks[task]))requireThat(adult(user)&&h.edition==='teen'&&input.openStrong===true,'This task contains strong language. Choose an unflagged assignment or use an approved adult account and the Teen & Adult edition.',403)
    if(completion){
      requireThat(!isUpgrade,'Completion carries no ability rating or upgrade.',403)
      requireThat(!source?.accepted,'Completion has already earned its one point.',409)
      requireThat(input.response===declaration&&input.coreConfirmed===true,'Confirm completion of the first 30 questions. Keep all results and ratings private.')
      requireThat(!input.prior&&!input.campaign,'Submit the completion statement alone.')
    }
    const prior=reference(input.prior)
    const campaign=plain(input.campaign,72)
    requireThat(!/[\r\n@]/.test(prior+campaign),'Use a short, fictional campaign label or record code. Leave out addresses.')
    requireThat(!isUpgrade||(!prior&&!campaign),'Keep assignment details with the original record.')
    if(prior)requireThat(!doc.work.some(x=>x.kind==='task'&&x.task!==task&&sameReference(priorCode(x),prior)),'That earlier entry is already linked to work on this account. Include the distinct assignment reference.',409)
    if(source&&!isUpgrade){
      requireThat(!prior||sameReference(source.prior,prior),'This assignment already has a record. Keep its original reference.',409)
      requireThat(!campaign||source.campaign===campaign,'This assignment already belongs to a different campaign.',409)
    }

    let row=source
    if(isUpgrade){
      requireThat(source?.hero===h.id&&validSupport(source,group),'Choose confirmed work for this character.')
      await checkSourceSupport(store,who,source)
      requireThat(doc.work.filter(x=>x.kind==='upgrade'&&x.hero===h.id&&x.status!=='returned').length<80,'Please ask your guide to review existing upgrades.')
      row=input.id?current:undefined
      requireThat(!input.id||(row?.kind==='upgrade'&&row.group===group&&row.task===task&&!row.accepted),'Choose an open proposal.')
      requireThat(!doc.work.some(x=>x.kind==='upgrade'&&x.task===task&&x.status==='pending'&&x!==row),'An upgrade for this work is already awaiting review.',409)
    }
    if(row){
      requireThat(row.hero===h.id,'This assignment belongs to another character on your shelf. It can earn XP once.',409)
      requireThat(row.status!=='pending','Already awaiting review. No duplicate was added.',409)
    }else{
      row={group,id:isUpgrade?'change-'+randomUUID():task,kind:isUpgrade?'upgrade':'task',hero:h.id,task,attempt:0}
      doc.work.push(row)
    }
    const photos=selection(doc,input,revision,requireThat)
    if(photos.length){
      requireThat(approved(user)&&!completion&&!isUpgrade,'This submission cannot include notebook photos.',403)
      requireThat(!photos.some(p=>row.earlierPhotos?.includes(p.hash)),'Use a new page for a different class.',409)
      requireThat(new Set(photos.map(p=>p.hash)).size===photos.length,'Choose each photograph only once.')
      await verifySelection(store,who,photos,requireThat)
    }
    const caption=plain(input.response,12000,!photos.length)
    const response=caption||'Notebook photos for '+task+' ('+photos.length+')'
    const proposal=isUpgrade?plain(input.proposal,220,true):''
    if(isUpgrade)requireThat(!doc.work.some(r=>r!==row&&r.kind==='upgrade'&&r.task===task&&r.accepted&&r.proposal===proposal),'This proposal has already been approved.',409)
    if(row.submission){
      const last=await getEvent(store,who,row.submission)
      if(row.registerMovedTo&&row.registerSubmission===row.submission){
        requireThat(responseKey(who,response)!==responseKey(who,last.response),
          'That register entry was corrected. Supply your own work for this assignment.',409)
      }
      const changedPages=photos.length&&(!row.photoRefs?.length||photos.length!==row.photoHashes?.length||photos.some(p=>!row.photoHashes.includes(p.hash)))
      requireThat(changedPages||(completion||row.feedback?.withdrawn)&&row.status==='returned'||responseKey(who,response)!==responseKey(who,last.response)||!sameReference(proposal,last.proposal),'Change your response before sending a revision.',409)
    }
    // The assignment ID stays constant across editions, paper registers, campaigns and characters.
    if(!source?.transferred&&(campaign||source?.campaign))row.campaign=source?.campaign||campaign
    if(prior&&!row.prior)row.prior=prior
    if(isUpgrade){
      // Creating a new proposal ID must not bypass the transfer boundary.
      const key=responseKey(who,response)
      for(const prior of doc.work){
        if(prior.kind!=='upgrade'||prior.task!==task||prior===row)continue
        const index=await evidenceIndex(store,who,prior)
        requireThat(!index.earlier.includes(key)&&(prior.group===group||!index.current.includes(key)),
          'Enter fresh evidence for the new guide.',409)
      }
    }
    if(!completion)await newEvidence(store,who,row,response)
    const priorPhotos=submittedHashes(row)
    setShared(row,photos,revision)
    if(priorPhotos.length||photos.length)row.pastPhotos=[...new Set([...priorPhotos,...(row.photoHashes||[])])]
    const {name,role,moves,limits}=h
    const disclosed=completion?{name}:{name,role,moves,limits}
    const submission=await event(store,who,{...resourceRecord(row,input,response),...challengeRecord(input,row),at:now,response,proposal,task,hero:h.id,disclosed,previous:row.history||null,
      ...(row.prior?{prior:row.prior}:{}),...(!row.transferred&&row.campaign?{campaign:row.campaign}:{})})
    if(!completion)row.evidenceIndex.head=submission
    Object.assign(row,{submission,submittedName:name,proposal,at:now,status:'pending',history:submission,attempt:row.attempt+1})
    // An index entry holds no answers and never grants credit.
    await store.setJSON('submitted/'+who,{present:true},{onlyIfNew:true})
  }else if(act==='reconcileReading'){
    // A guide may restore ONE identifiable Grade 6 application against an existing
    // submission. The student record supplies the recipient, never a typed name.
    requireThat(who!==me,'A different guide must review your own work.',403)
    requireThat(current&&current.submission===input.submission,stale,409)
    requireThat(current.task!==coreId,'Use a submitted Grade 6 assignment or a character record to match this register.',403)
    const task=plain(input.task,90,true)
    requireThat(/^bb-read-a(?:0[1-9]|1[0-9]|2[0-3])$/.test(task)&&known(tasks,task),'Choose A01 through A23 in the current Grade 6 catalogue.')
    requireThat(!find(doc.work,task),'This assignment already has a record. Open that record instead.',409)
    requireThat(input.sawRegister===true&&input.confirmedTask===true,'Verify the student, the original assignment, individual completion and register entry.')
    requireThat(input.extra===undefined&&input.band===undefined,'Restoration does not import scores or extra points.')
    const code=reference(input.prior,true)
    // Correct the mission only from the withdrawn register row itself. Never
    // relabel a student's own submission or unblock a pending/active credit.
    const moving=current.kind==='task'&&current.registerSubmission===current.submission&&
      current.status==='returned'&&current.feedback?.withdrawn&&!current.accepted&&sameReference(current.prior,code)
    const prior=moving?current.prior:code
    requireThat(!doc.work.some(x=>x.kind==='task'&&sameReference(priorCode(x),prior)&&!(moving&&x===current)),
      'That earlier entry is already linked to this account.',409)
    const evidence=plain(input.evidence,1600,true),initials=plain(input.initials,30,true)
    const checkedDate=plain(input.completedOn,10,true)
    requireThat(/^\d{4}-\d{2}-\d{2}$/.test(checkedDate)&&Number.isFinite(Date.parse(checkedDate))&&new Date(checkedDate).toISOString().slice(0,10)===checkedDate&&checkedDate<=now.slice(0,10),'Use the date of the original decision.')
    const registerTablet=reviewedTask({...input,band:input.tablet?.rows?.[0]?.rating},who,doc,task,current.hero,
      {hero:current.hero,task,response:evidence},me)
    checkAward(doc.work,null,0)
    const name=submittedName(current)
    if(moving){
      // Preserve the original register code in the immutable submission and
      // its on-record withdrawal. Only the corrected task retains an active link.
      delete current.prior
      current.registerMovedTo=task
    }
    const storedWork=await event(store,who,{at:now,task,hero:current.hero,disclosed:{name},prior,proposal:'',previous:null,
      ...(moving?{correctedFrom:current.task,withdrawal:current.history}:{}),
      response:'Earlier Grade 6 work confirmed against the original register. Original decision dated '+checkedDate+'.'})
    const entry={guide:me,at:now,initials,submission:storedWork,band:registerTablet.rows[0].rating,tablet:registerTablet,reviewVersion:2,extra:0,why:'',evidence,
      correction:'',strength:'',next:'',upgrade:'',sawRegister:true,completedOn:checkedDate}
    const history=await event(store,who,{...entry,previous:storedWork,decision:'confirm'})
    doc.work.push({id:task,group,kind:'task',task,hero:current.hero,submittedName:name,prior,status:'confirmed',at:now,registerSubmission:storedWork,
      submission:storedWork,history,attempt:1,accepted:entry,feedback:entry})
  }else if(act==='review'){
    requireThat(who!==me,'A different guide must review your own work.',403)
    requireThat(current&&current.submission===input.submission,stale,409)
    if(input.decision==='withdraw'){
      await withdraw(store,who,doc,current,input,me,now)
    }else{
      const correcting=current.status==='confirmed',upgrade=current.kind==='upgrade'
      requireThat(current.status==='pending'||correcting,stale,409)
      requireThat(['confirm','return'].includes(input.decision),'Choose a review decision.')
      const ok=input.decision==='confirm'
      if(ok&&current.photoRefs?.length){
        requireThat(input.checkedPhotos===true,'Open and check the notebook photos before confirming.')
        const photos=await submittedPages(store,who,doc,current,revision,group,requireThat)
        requireThat(photos.length===current.photoCount,stale,409)
      }
      if(ok&&current.photoHashes?.length&&!current.accepted){
        requireThat(current.photoRefs?.length===current.photoHashes.length,'A submitted page was removed. Return the work for a new submission.',409)
      }
      requireThat(!correcting||ok,'Correct the existing review without deleting it.')
      if(ok&&current.transferred&&current.task!==coreId){
        const index=await evidenceIndex(store,who,current)
        const submitted=await getEvent(store,who,current.submission)
        const key=responseKey(who,submitted.response)
        requireThat(!index.earlier.includes(key)&&!index.notes.includes(key),'This response repeats earlier work. Return it for fresh evidence.',409)
      }
      let verifiedSource
      if(ok&&current.task===resourceTask&&!upgrade){
        const submitted=await getEvent(store,who,current.submission)
        const resource=checkResource(current,submitted)
        requireThat(input.checkedSource===resource.id,'Check the submitted source and its conditions before confirming.')
        if(resource.attemptFirst)requireThat(input.checkedAttempt===true,'Check the learner’s first attempt and the order of release.')
        verifiedSource={checkedSource:resource.id,...(resource.attemptFirst?{checkedAttempt:true}:{})}
      }
      const isSheet=current.kind==='sheet'
      const band=input.band??null,extra=input.extra??0
      if(current.task===coreId){
        requireThat(band===null&&extra===0&&!input.upgrade,'One base point only. Keep personality separate from ability judgments.')
        requireThat(!ok||input.sawCompletion===true,'Check the 30-question completion screen or observe completion before confirming.')
      }
      if(ok&&upgrade)requireThat(validSupport(find(doc.work,current.task),group),'Check the supporting assignment in this class before approving an ability.',409)
      if(ok&&upgrade)await checkSourceSupport(store,who,find(doc.work,current.task))
      if(ok&&current.prior)requireThat(input.sawRegister===true,'Compare this record with your original register and confirm the player and assignment.')

      requireThat(band===null||!isSheet&&Number.isInteger(band)&&band>=0&&band<=4,'Select an eligible assignment band or leave it unassessed.')
      requireThat(Number.isSafeInteger(extra)&&extra>=0&&(!extra||ok&&current.kind==='task'),'Additional XP requires a completed assignment.')
      let grading={}
      if(isSheet&&ok){
        try{grading=grade(input)}catch(error){throw new Problem(400,error.message)}
      }
      let contribution='',verifiedTier,tabletDecision
      if(ok&&current.kind==='task'){
        const submitted=await getEvent(store,who,current.submission)
        if(submitted.rainbow)verifiedTier=verifyTier(input,current,submitted.rainbow,extra)
        else requireThat(!input.authorizedTier&&!input.tierChecked,'This assignment follows its original award conditions.')
        if(novelTask(current.task)&&!submitted.rainbow)requireThat(extra===0,
          'Use the registered question or signed paper route to request a different challenge.')
        tabletDecision=reviewedTask(input,who,doc,current.task,current.hero,submitted,me)
        if(current.task!==coreId){
          requireThat(neat(plain(input.strength,480,true))&&neat(plain(input.next,480,true)),
            'Give a strength and a next step the player can use.')
        }
        checkAward(doc.work,current,extra)
        if(current.task!==coreId&&!autoNote(current,current)){
          const key=responseKey(who,submitted.response)
          for(const other of doc.work){
            if(!other.accepted||other.kind!=='task'||other===current||
              !(sameLesson(other.task,current.task)||readerPracticePair(other.task,current.task)))continue
            const earlier=await evidenceIndex(store,who,other)
            requireThat(!earlier.current.includes(key)&&!earlier.earlier.includes(key),
              'These linked assignments repeat the same answer. Return for an independently assigned contribution.',409)
          }
          const submission=await getEvent(store,who,current.submission)
          const match=await duplicateEvidence(store,who,doc.work,current,submission.response)
          if(match.privateMatch||match.duplicateEvidence.length){
            contribution=plain(input.contribution,400)
            requireThat([...graphemes.segment(neat(contribution))].length>=12,'Explain the separate contribution in 12 to 400 characters before confirming matching work.')
          }
        }
      }
      const entry={guide:me,at:now,initials:plain(input.initials,30,true),submission:current.submission,
        band:upgrade?null:band,evidence:plain(input.evidence,1600,true),extra,why:plain(input.why,400,extra>0),
        correction:plain(input.correction,400,correcting||!!(ok&&current.kind==='task'&&current.priorAward)),strength:plain(input.strength,480,ok&&(isSheet||!upgrade&&band!==null)),
        next:plain(input.next,480,!ok||isSheet||(!upgrade&&band!==null)),upgrade:upgrade&&ok?plain(input.upgrade,220,true):''}
      if(tabletDecision){entry.tablet=tabletDecision;entry.reviewVersion=2}
      if(verifiedTier)Object.assign(entry,verifiedTier)
      if(current.photoHashes?.length)entry.photoAward=true
      if(verifiedSource)Object.assign(entry,verifiedSource)
      if(contribution)entry.contribution=contribution
      if(ok&&current.task===coreId)entry.sawCompletion=true
      if(ok&&current.prior)entry.sawRegister=true
      if(ok&&current.responseKey)entry.responseKey=current.responseKey
      current.history=await event(store,who,{...entry,...grading,decision:input.decision,previous:current.history})
      if(grading.profile)Object.assign(entry,{profile:grading.profile,ref:current.history})
      current.at=now
      current.feedback=entry
      current.status=ok?'confirmed':'returned'
      if(ok){current.accepted=entry;delete current.priorAward}
    }
  }else throw new Problem(400,'Unknown action.')
  doc.version++
  checkPlayer(doc,who)
  const view=sheet(doc,who,admin,adult(user),group,revision)
  requireThat(view.heroes.every(x=>Number.isSafeInteger(x.xp)),'Check the additional XP value.')
  const stored=await store.setJSON(path(who),doc,etag?{onlyIfMatch:etag}:{onlyIfNew:true})
  requireThat(stored.modified,stale,409)
  return guide?{ok:true,version:doc.version}:{...view,canSubmit:!!group}
}

// Generated from the same pet-rules.js as the guest game.
function createBBPetRules() {
  const options = Object.freeze(Object.fromEntries(Object.entries({
    body: 'bear frog horse ghost dragon cat phoenix rabbit',
    ears: 'round fins horns long tufts antlers none',
    wings: 'phoenix pegasus dragon moth crystal none',
    tail: 'plume ghost horse dragon fish ring none',
    element: 'rainbow ice fire storm forest shadow water light',
    pattern: 'stars stripes freckles moons runes none',
    eyes: 'round fierce star slit heart',
    accessory: 'scarf crown collar glasses flower none'
  }).map(([key, list]) => [key, Object.freeze(list.split(' '))])))
  const defaults = Object.freeze({
    name: 'Mochi', body: 'frog', ears: 'fins', wings: 'phoenix', tail: 'ghost',
    element: 'rainbow', pattern: 'stars', eyes: 'round', accessory: 'scarf',
    coat: '#65e6b8', accent: '#ff8071', pupil: '#372557'
  })
  const meters = ['food', 'clean', 'energy', 'joy']
  const period = 12 * 60 * 60 * 1000
  const safeInt = (n, fallback = 0) => Number.isSafeInteger(n) && n >= 0 ? n : fallback
  const object = v => !!v && typeof v === 'object' && !Array.isArray(v)
  const label = (v, cap) => typeof v === 'string'
    ? Array.from(v.replace(/[<>\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, cap).join('') : ''
  const code = v => typeof v === 'string' && /^[A-Za-z0-9_.:/-]{1,80}$/.test(v) ? v : ''
  const clamp = n => Math.max(10, Math.min(n, 100))
  function sanitizeLook(source) {
    const look = { ...defaults }
    if (!object(source)) return look
    look.name = label(source.name, 32) || defaults.name
    for (const [key, choices] of Object.entries(options)) {
      if (choices.includes(source[key])) look[key] = source[key]
    }
    for (const key of ['coat', 'accent', 'pupil']) {
      if (typeof source[key] === 'string' && /^#[\da-f]{6}$/i.test(source[key])) look[key] = source[key]
    }
    return look
  }
  // The next care visit runs from the first qualifying action, not from
  // a calendar boundary. More play in the meantime never delays a visit.
  function nextVisit(p, now = Date.now()) {
    if (!p?.visits || !Number.isSafeInteger(p.lastVisit)) return 0
    return Math.max(0, period - Math.max(0, now - p.lastVisit))
  }
  function grow(p) {
    const progress = Math.min(p.meals, p.claims.length)
    const care = Math.min(p.washes, p.rests, p.plays)
    p.stage = progress >= 6 && care >= 2 && p.visits >= 3 ? 3
      : progress >= 3 && care >= 1 && p.visits >= 2 ? 2 : progress >= 1 ? 1 : 0
    return p
  }
  function priorVisits(p, originalCount) {
    if (Number.isSafeInteger(p.visits) && p.visits >= 0) return p.visits
    // Legacy saves do not record individual care dates. Honour their
    // existing stage from the original counters, before adding new credit.
    const progress = Math.min(safeInt(p.meals), originalCount)
    const care = Math.min(safeInt(p.washes), safeInt(p.rests), safeInt(p.plays))
    if (progress >= 6 && care >= 2) return 3
    if (progress >= 3 && care >= 1) return 2
    return ['meals', 'washes', 'rests', 'plays'].some(key => safeInt(p[key])) ? 1 : 0
  }
  function rebuild(p, additions, now) {
    if (!object(p) || !object(p.look)) return null
    const last = Math.min(now, safeInt(p.last, now))
    const elapsed = Math.floor((now - last) / period)
    const claims = new Map()
    let originalCount = 0
    for (const list of [p.claims, additions]) {
      if (!Array.isArray(list)) continue
      for (const c of list) {
        if (!object(c) || (c.units !== 1 && c.units !== 5)) continue
        const task = code(c.task || c.id)
        if (!task || (claims.get(task)?.units || 0) >= c.units) continue
        claims.set(task, { task, skill: label(c.skill, 64), subject: label(c.subject, 96), units: c.units })
      }
      if (list === p.claims) originalCount = claims.size
    }
    const earned = [...claims.values()].reduce((n, c) => n + c.units, 0)
    const meals = Math.min(safeInt(p.meals), earned + 2)
    const active = code(p.active)
    const visits = priorVisits(p, originalCount)
    const lastVisit = visits ? Math.min(now, safeInt(p.lastVisit, last)) : null
    const oldStage = /\.S([0-3])\.P[0-3]$/i.exec(active)
    const level = oldStage ? +oldStage[1] : Math.min(3, safeInt(p.stage))
    const result = {
      look: sanitizeLook(p.look), last: last + elapsed * period, earned, points: earned + 2 - meals,
      meals, washes: safeInt(p.washes), plays: safeInt(p.plays), rests: safeInt(p.rests),
      visits, lastVisit,
      active, spent: !!active || p.spent === true, claims: [...claims.values()],
      battleLook: active ? sanitizeLook(object(p.battleLook) ? p.battleLook : p.look) : null,
      battleStage: active ? Math.min(3, safeInt(p.battleStage, level)) : null
    }
    for (const key of meters) result[key] = clamp(clamp(safeInt(p[key], 10)) - 12 * elapsed)
    return grow(result)
  }
  // Client recovery and preview only. Account services never accept a pet snapshot from the client.
  const restore = (pet, now = Date.now()) => rebuild(pet, [], now)
  const healthy = p => !!p && meters.every(k => Number.isInteger(p[k]) && p[k] >= 35)
  function creditMany(p, claims, now = Date.now()) {
    const next = rebuild(p, claims, now)
    if (!next) throw Error('Create your pet first.')
    return next
  }
  const credit = (p, claim, now = Date.now()) => creditMany(p, [claim], now)
  function act(pet, input, now = Date.now()) {
    const p = restore(pet, now)
    const op = input?.op
    if (op === 'adopt') {
      if (p) throw Error('Your pet is already here. You can still change its look.')
      return restore({ look: sanitizeLook(input.look), food: 54, clean: 62, energy: 68, joy: 58, last: now }, now)
    }
    if (!p) throw Error('Create your pet first.')
    switch (op) {
      case 'edit':
        if (!object(input.look)) throw Error('Choose a look for your pet.')
        p.look = sanitizeLook({ ...p.look, ...input.look })
        break
      case 'feed':
        if (!p.points) throw Error('Finish a new module to earn another meal.')
        if (p.food === 100) throw Error('Your pet is full. Play together before the next meal.')
        p.food = clamp(p.food + 32)
        p.points--
        p.meals++
        break
      case 'wash':
        p.clean = clamp(p.clean + 44)
        p.washes++
        break
      case 'rest':
        p.energy = clamp(p.energy + 44)
        p.rests++
        break
      case 'play':
        p.joy = clamp(p.joy + 44)
        for (const k of ['food', 'clean', 'energy']) p[k] = clamp(p[k] - 8)
        p.plays++
        break
      case 'summon':
        if (p.spent) throw Error('This Rainbowball has already been used.')
        if (!code(input.battle)) throw Error('Choose a battle first.')
        {
          const snapshot = /\.S(\d+)\.P\d+$/i.exec(input.battle)
          if (snapshot && snapshot[1] !== String(p.stage)) throw Error('Your pet grew. Confirm this battle again.')
          const tier = /\.P(\d+)$/i.exec(input.battle)?.[1] || '0'
          if (!/^[0-3]$/.test(tier) || p.claims.length < [0, 1, 3, 6][Number(tier)])
            throw Error('Finish more modules to unlock this power.')
        }
        if (!healthy(p)) throw Error('Bring all four care meters to 35 or more before calling your pet.')
        p.active = input.battle
        p.battleLook = { ...p.look }
        p.battleStage = p.stage
        p.spent = true
        break
      case 'return':
        if (!p.active || p.active !== input.battle) throw Error('Your pet is not in this battle.')
        p.active = ''
        p.battleLook = p.battleStage = null
        break
      default: throw Error('Choose a pet action.')
    }
    if (['feed', 'wash', 'play', 'rest'].includes(op) && nextVisit(p, now) === 0) {
      p.visits++
      p.lastVisit = now
    }
    return grow(p)
  }
  return Object.freeze({ options, defaults, sanitizeLook, restore, credit, creditMany, healthy, nextVisit, act })
}
// Private game save. A single per-owner CAS covers every character and all
// redemptions. No academic account, evaluation, roster or evidence is written.
const petRules = createBBPetRules()
const petActions = ['petLoad', 'petAct']
const petConflict = 'Your pet changed on another page. Reopen the pet before trying again.'
const petDenied = 'Choose a saved character from your account.'
const petPending = 'No new guide confirmation was found for that activity and character.'
const petSubjectNames = {"MAT":"Mathematics","ENG":"English and literacy","SCI":"Science","GEO":"Geography and mapping","HIS":"History and social studies","CMP":"Computing","PHI":"Philosophy and ethics","CIV":"Politics and civics","ART":"Arts and music","MED":"Media studies","LAN":"World languages","ESL":"English as a second language","BUS":"Business and economics","HPE":"Health and physical education","LAW":"Law","SOC":"Sociology","CAR":"Careers and study skills","RES":"Research studio","XCU":"Cross-curricular","MUS":"Music","DES":"Design"}
const petSubjects = {"MV-MAT-01":"MAT","MV-ENG-01":"ENG","MV-SCI-01":"SCI","MV-GEO-01":"GEO","MV-HIS-01":"HIS","MV-CMP-01":"CMP","MV-PHI-01":"PHI","MV-CIV-01":"CIV","MV-ART-01":"ART","MV-MED-01":"MED","MV-LAN-01":"LAN","MV-ESL-01":"ESL","MV-BUS-01":"BUS","MV-HPE-01":"HPE","MV-LAW-01":"LAW","MV-SOC-01":"SOC","MV-CAR-01":"CAR","MV-RES-01":"RES","MV-XCU-01":"XCU","MV-MAT-02":"MAT","MV-ENG-02":"ENG","MV-SCI-02":"SCI","MV-GEO-02":"GEO","MV-HIS-02":"HIS","MV-CMP-02":"CMP","MV-PHI-02":"PHI","MV-CIV-02":"CIV","MV-ART-02":"ART","MV-MED-02":"MED","MV-LAN-02":"LAN","MV-ESL-02":"ESL","MV-BUS-02":"BUS","MV-HPE-02":"HPE","MV-LAW-02":"LAW","MV-SOC-02":"SOC","MV-CAR-02":"CAR","MV-RES-02":"RES","MV-XCU-02":"XCU","MV-MAT-03":"MAT","MV-ENG-03":"ENG","MV-SCI-03":"SCI","MV-GEO-03":"GEO","MV-HIS-03":"HIS","MV-CMP-03":"CMP","MV-PHI-03":"PHI","MV-CIV-03":"CIV","MV-ART-03":"ART","MV-MED-03":"MED","MV-LAN-03":"LAN","MV-ESL-03":"ESL","MV-BUS-03":"BUS","MV-HPE-03":"HPE","MV-LAW-03":"LAW","MV-SOC-03":"SOC","MV-CAR-03":"CAR","MV-RES-03":"RES","MV-XCU-03":"XCU","MV-MAT-04":"MAT","MV-ENG-04":"ENG","MV-SCI-04":"SCI","MV-GEO-04":"GEO","MV-HIS-04":"HIS","MV-CMP-04":"CMP","MV-PHI-04":"PHI","MV-CIV-04":"CIV","MV-ART-04":"ART","MV-MED-04":"MED","MV-LAN-04":"LAN","MV-ESL-04":"ESL","MV-BUS-04":"BUS","MV-HPE-04":"HPE","MV-LAW-04":"LAW","MV-SOC-04":"SOC","MV-CAR-04":"CAR","MV-RES-04":"RES","MV-XCU-04":"XCU","MV-MAT-05":"MAT","MV-ENG-05":"ENG","MV-SCI-05":"SCI","MV-GEO-05":"GEO","MV-HIS-05":"HIS","MV-CMP-05":"CMP","MV-PHI-05":"PHI","MV-CIV-05":"CIV","MV-ART-05":"ART","MV-MED-05":"MED","MV-LAN-05":"LAN","MV-ESL-05":"ESL","MV-BUS-05":"BUS","MV-HPE-05":"HPE","MV-LAW-05":"LAW","MV-SOC-05":"SOC","MV-CAR-05":"CAR","MV-RES-05":"RES","MV-XCU-05":"XCU","MV-MAT-06":"MAT","MV-ENG-06":"ENG","MV-SCI-06":"SCI","MV-GEO-06":"GEO","MV-HIS-06":"HIS","MV-CMP-06":"CMP","MV-PHI-06":"PHI","MV-CIV-06":"CIV","MV-ART-06":"ART","MV-MED-06":"MED","MV-LAN-06":"LAN","MV-ESL-06":"ESL","MV-BUS-06":"BUS","MV-HPE-06":"HPE","MV-LAW-06":"LAW","MV-SOC-06":"SOC","MV-CAR-06":"CAR","MV-RES-06":"RES","MV-XCU-06":"XCU","MV-MAT-07":"MAT","MV-ENG-07":"ENG","MV-SCI-07":"SCI","MV-GEO-07":"GEO","MV-HIS-07":"HIS","MV-CMP-07":"CMP","MV-PHI-07":"PHI","MV-CIV-07":"CIV","MV-ART-07":"ART","MV-MED-07":"MED","MV-LAN-07":"LAN","MV-ESL-07":"ESL","MV-BUS-07":"BUS","MV-HPE-07":"HPE","MV-LAW-07":"LAW","MV-SOC-07":"SOC","MV-CAR-07":"CAR","MV-RES-07":"RES","MV-XCU-07":"XCU","MV-MAT-08":"MAT","MV-ENG-08":"ENG","MV-SCI-08":"SCI","MV-GEO-08":"GEO","MV-HIS-08":"HIS","MV-CMP-08":"CMP","MV-PHI-08":"PHI","MV-CIV-08":"CIV","MV-ART-08":"ART","MV-MED-08":"MED","MV-LAN-08":"LAN","MV-ESL-08":"ESL","MV-BUS-08":"BUS","MV-HPE-08":"HPE","MV-LAW-08":"LAW","MV-SOC-08":"SOC","MV-CAR-08":"CAR","MV-RES-08":"RES","MV-XCU-08":"XCU","MV-MAT-09":"MAT","MV-ENG-09":"ENG","MV-SCI-09":"SCI","MV-GEO-09":"GEO","MV-HIS-09":"HIS","MV-CMP-09":"CMP","MV-PHI-09":"PHI","MV-CIV-09":"CIV","MV-ART-09":"ART","MV-MED-09":"MED","MV-LAN-09":"LAN","MV-ESL-09":"ESL","MV-BUS-09":"BUS","MV-HPE-09":"HPE","MV-LAW-09":"LAW","MV-SOC-09":"SOC","MV-CAR-09":"CAR","MV-RES-09":"RES","MV-XCU-09":"XCU","MV-MAT-10":"MAT","MV-ENG-10":"ENG","MV-SCI-10":"SCI","MV-GEO-10":"GEO","MV-HIS-10":"HIS","MV-CMP-10":"CMP","MV-PHI-10":"PHI","MV-CIV-10":"CIV","MV-ART-10":"ART","MV-MED-10":"MED","MV-LAN-10":"LAN","MV-ESL-10":"ESL","MV-BUS-10":"BUS","MV-HPE-10":"HPE","MV-LAW-10":"LAW","MV-SOC-10":"SOC","MV-CAR-10":"CAR","MV-RES-10":"RES","MV-XCU-10":"XCU","MV-MAT-11":"MAT","MV-ENG-11":"ENG","MV-SCI-11":"SCI","MV-GEO-11":"GEO","MV-HIS-11":"HIS","MV-CMP-11":"CMP","MV-PHI-11":"PHI","MV-CIV-11":"CIV","MV-ART-11":"ART","MV-MED-11":"MED","MV-LAN-11":"LAN","MV-ESL-11":"ESL","MV-BUS-11":"BUS","MV-HPE-11":"HPE","MV-LAW-11":"LAW","MV-SOC-11":"SOC","MV-CAR-11":"CAR","MV-RES-11":"RES","MV-XCU-11":"XCU","MV-MAT-12":"MAT","MV-ENG-12":"ENG","MV-SCI-12":"SCI","MV-GEO-12":"GEO","MV-HIS-12":"HIS","MV-CMP-12":"CMP","MV-PHI-12":"PHI","MV-CIV-12":"CIV","MV-ART-12":"ART","MV-MED-12":"MED","MV-LAN-12":"LAN","MV-ESL-12":"ESL","MV-BUS-12":"BUS","MV-HPE-12":"HPE","MV-LAW-12":"LAW","MV-SOC-12":"SOC","MV-CAR-12":"CAR","MV-RES-12":"RES","MV-XCU-12":"XCU","CL-004":"MAT","CL-005":"ENG","CL-006":"MAT","CL-007":"ENG","CL-008":"MAT","CL-009":"ENG","CL-010":"PHI","CL-011":"ENG","CL-012":"GEO","CL-013":"LAN","CL-014":"ENG","CL-015":"XCU","CL-016":"CMP","CL-017":"MAT","CL-098":"MAT","CL-099":"ENG","CL-100":"ENG","CL-101":"ENG","CL-102":"MAT","CL-103":"MAT","CL-104":"GEO","CL-105":"GEO","CL-106":"MAT","CL-107":"MAT","CL-108":"MAT","CL-109":"MAT","CL-110":"SCI","CL-111":"SCI","CL-112":"GEO","CL-113":"HIS","CL-114":"MAT","CL-115":"MAT","CL-116":"MAT","CL-117":"MAT","CL-118":"XCU","CL-119":"HIS","CL-120":"PHI","CL-121":"XCU","CL-174":"MAT","CL-175":"MAT","CL-176":"MAT","CL-177":"MAT","CL-178":"MAT","CL-179":"MAT","CL-180":"MAT","CL-181":"MAT","CL-182":"MAT","CL-183":"MAT","CL-184":"MAT","CL-185":"MAT","CL-186":"MAT","CL-187":"MAT","CL-188":"MAT","CL-189":"MAT","CL-190":"MAT","CL-191":"MAT","CL-192":"MAT","CL-193":"MAT","CL-194":"MAT","CL-195":"MAT","CL-196":"MAT","CL-197":"MAT","CL-198":"MAT","CL-199":"MAT","CL-200":"MAT","CL-201":"MAT","CL-202":"MAT","CL-203":"MAT","CL-204":"MAT","CL-205":"MAT","CL-206":"MAT","CL-207":"MAT","CL-208":"MAT","CL-209":"MAT","CL-210":"MAT","CL-211":"ENG","CL-212":"ENG","CL-213":"ENG","CL-214":"ENG","CL-215":"ENG","CL-216":"ENG","CL-217":"ENG","CL-218":"ENG","CL-219":"LAN","CL-220":"LAN","CL-221":"LAN","CL-222":"LAN","CL-223":"LAN","CL-224":"LAN","CL-225":"LAN","CL-226":"LAN","CL-227":"ENG","CL-228":"ENG","CL-229":"ART","CL-230":"ART","CL-231":"ART","CL-232":"ART","CL-233":"ART","CL-234":"ART","CL-235":"ART","CL-236":"ART","CL-237":"ART","CL-238":"ART","CL-239":"ART","CL-240":"ART","CL-241":"ART","CL-242":"ART","CL-243":"HIS","CL-244":"GEO","CL-245":"HIS","CL-246":"HIS","CL-247":"GEO","CL-248":"GEO","CL-249":"HIS","CL-250":"HIS","CL-251":"HIS","CL-252":"HIS","CL-253":"HIS","CL-254":"HIS","CL-255":"BUS","CL-256":"BUS","CL-257":"PHI","CL-258":"PHI","CL-259":"PHI","CL-260":"PHI","CL-261":"HIS","CL-262":"PHI","CL-263":"ENG","CL-264":"ENG","CL-265":"HIS","CL-266":"HIS","CL-267":"HIS","CL-268":"HIS","CL-269":"HIS","CL-270":"HIS","CL-271":"GEO","CL-272":"GEO","CL-273":"PHI","CL-274":"GEO","CL-275":"SCI","CL-276":"SCI","CL-277":"SCI","CL-278":"SCI","CL-279":"SCI","CL-280":"SCI","CL-281":"SCI","CL-282":"SCI","CL-283":"SCI","CL-284":"SCI","CL-285":"SCI","CL-286":"SCI","CL-287":"SCI","CL-288":"SCI","CL-289":"SCI","CL-290":"SCI","CL-291":"GEO","CL-292":"SCI","CL-293":"SCI","CL-294":"SCI","CL-295":"SCI","CL-296":"SCI","CL-297":"CMP","CL-298":"CMP","CL-299":"CMP","CL-300":"CMP","CL-301":"CMP","CL-302":"CMP","CL-303":"CMP","CL-304":"CMP","CL-305":"SCI","CL-306":"SCI","CL-307":"HPE","CL-308":"HPE","CL-309":"HPE","CL-310":"HPE","CL-311":"HPE","CL-312":"HPE","CL-313":"CAR","CL-314":"CAR","CL-315":"CAR","CL-316":"CAR","CL-317":"XCU","CL-318":"BUS","CL-319":"HPE","CL-320":"HPE","CL-321":"BUS","CL-322":"BUS","CL-323":"BUS","CL-324":"BUS","CL-325":"BUS","CL-326":"BUS","CL-327":"CAR","CL-328":"CAR","CL-329":"ART","CL-330":"ART","CL-331":"CAR","CL-332":"MAT","CL-333":"CAR","CL-334":"CAR","CL-335":"CAR","CL-336":"CAR","CL-337":"CAR","CL-338":"CAR","L-1":"MED","L-2":"MED","L-3":"ENG","L-4":"ENG","L-5":"MED","L-6":"HIS","L-7":"PHI","L-8":"HIS","L-9":"LAW","L-10":"HIS","L-11":"HIS","L-12":"HIS","L-13":"ENG","L-14":"ENG","L-15":"HIS","L-17":"ENG","L-18":"MED","L-19":"MED","L-20":"MED","L-21":"ENG","L-22":"HIS","L-24":"MED","L-25":"PHI","L-26":"ENG","L-27":"PHI","L-28":"PHI","L-29":"SOC","L-30":"LAW","L-31":"BUS","L-32":"MED","L-33":"ENG","L-34":"ENG","L-35":"PHI","L-36":"ENG","L-37":"MED","L-38":"MED","L-39":"ENG","L-40":"MED","L-41":"PHI","L-42":"HIS","L-43":"ART","L-44":"ENG","L-45":"SCI","L-46":"ART","L-47":"ENG","L-48":"HIS","L-49":"MED","L-50":"HIS","L-51":"ENG","L-52":"MED","L-53":"MED","L-54":"HIS","L-55":"MED","L-56":"ENG","L-57":"PHI","L-58":"MED","L-59":"MED","L-60":"MED","L-61":"MED","L-62":"MED","L-63":"MED","L-64":"HIS","L-65":"MED","L-66":"MED","L-67":"MED","L-68":"ENG","L-69":"ART","L-70":"MED","L-71":"ENG","L-72":"ENG","L-73":"CIV","L-74":"PHI","L-75":"ENG","L-76":"PHI","L-77":"LAW","L-78":"SCI","L-79":"SOC","L-80":"MED","L-81":"PHI","L-82":"PHI","L-83":"LAW","L-84":"PHI","L-85":"CIV","L-86":"SOC","L-88":"BUS","L-89":"ENG","L-90":"SOC","L-91":"MED","L-92":"MED","L-93":"ENG","L-94":"ENG","L-95":"ENG","L-96":"PHI","L-97":"LAW","L-98":"MED","L-99":"ENG","L-100":"ENG","L-101":"ENG","L-102":"MED","L-103":"MED","L-104":"GEO","L-105":"CIV","L-106":"PHI","L-107":"HIS","L-108":"SOC","L-109":"ENG","L-110":"ENG","L-111":"ENG","L-112":"MED","L-113":"HIS","L-114":"MED","L-115":"ENG","L-116":"ENG","L-117":"ENG","L-118":"ENG","L-119":"PHI","L-120":"MED","L-121":"MED","L-122":"LAW","L-123":"HIS","L-124":"HIS","L-125":"ART","L-126":"ENG","L-127":"ENG","L-128":"MED","L-129":"PHI","L-130":"ENG","L-131":"LAW","L-132":"ENG","L-133":"SCI","L-134":"ENG","L-135":"HIS","L-136":"ESL","L-137":"ESL","L-138":"ESL","L-139":"ESL","L-140":"ESL","L-141":"ESL","L-142":"ESL","L-143":"ESL","L-144":"ESL","L-145":"ESL","L-146":"ESL","L-147":"ESL","L-148":"ESL","L-149":"ESL","L-150":"ESL","L-151":"ESL","L-152":"ESL","L-153":"ESL","L-154":"ESL","L-155":"ESL","L-156":"ESL","L-157":"ESL","L-158":"ESL","L-160":"ESL","L-161":"ESL","L-162":"ESL","L-163":"ESL","L-164":"ESL","L-165":"ESL","L-166":"ESL","L-167":"ESL","L-168":"ESL","L-169":"ESL","L-170":"ESL","L-171":"ESL","L-172":"ESL","L-173":"ESL","L-174":"ESL","L-175":"ESL","L-176":"ESL","L-177":"ESL","L-178":"ESL","L-179":"ESL","L-180":"ESL","L-181":"ESL","L-182":"ESL","L-183":"ESL","L-184":"ESL","L-185":"ESL","L-186":"ESL","L-187":"ESL","L-188":"ESL","L-189":"ESL","L-190":"ESL","L-191":"ESL","L-192":"ESL","L-193":"ESL","L-194":"ESL","L-195":"ESL","L-196":"ESL","L-197":"ESL","L-198":"ESL","L-199":"ESL","L-200":"ESL","L-201":"ESL","L-202":"ESL","L-203":"ESL","L-204":"ESL","L-205":"ESL","L-206":"ESL","L-207":"ESL","L-208":"ESL","L-209":"ESL","L-210":"ESL","L-211":"ESL","L-212":"ESL","L-213":"ESL","L-214":"ESL","L-215":"ESL","L-216":"ESL","L-217":"ESL","L-218":"ESL","L-219":"ESL","L-220":"ESL","L-221":"ESL","L-222":"ESL","L-223":"ESL","L-224":"ESL","L-225":"HIS","L-226":"ESL","L-227":"ESL","L-228":"ESL","L-229":"ESL","L-230":"ESL","L-231":"ESL","L-232":"ESL","L-233":"ESL","L-234":"ESL","L-235":"ESL","L-236":"ESL","L-237":"ESL","L-238":"ESL","L-239":"ESL","L-240":"ESL","L-241":"ESL","L-242":"ESL","L-243":"ESL","L-244":"ESL","L-245":"ESL","L-246":"ESL","L-247":"ESL","L-248":"ESL","L-249":"ESL","L-250":"ESL","L-251":"ESL","L-252":"ESL","L-253":"ESL","L-254":"ESL","L-255":"ESL","L-256":"ESL","L-257":"ESL","L-258":"ESL","L-259":"ESL","L-260":"ESL","L-261":"ESL","L-262":"ESL","L-263":"ESL","L-264":"ESL","L-265":"ESL","L-266":"ESL","L-267":"ESL","L-268":"ESL","L-269":"ESL","L-270":"ESL","L-271":"ESL","L-272":"ESL","L-273":"ESL","L-274":"HIS","L-275":"HIS","L-276":"HIS","L-277":"HIS","L-278":"HIS","L-279":"HIS","L-280":"HIS","L-281":"HIS","L-282":"HIS","L-283":"HIS","L-284":"HIS","L-285":"HIS","L-286":"HIS","L-287":"HIS","L-288":"HIS","L-289":"HIS","L-290":"HIS","L-291":"HIS","L-292":"ENG","L-CGC1W-001":"GEO","L-CGC1W-002":"GEO","L-CGC1W-003":"GEO","L-CGC1W-004":"GEO","L-CGC1W-005":"GEO","L-CGC1W-006":"GEO","L-CGC1W-007":"GEO","L-CGC1W-008":"GEO","L-CGC1W-009":"GEO","L-CGC1W-010":"GEO","L-CGC1W-011":"GEO","L-CGC1W-012":"GEO","L-CGC1W-013":"GEO","L-CGC1W-014":"GEO","L-CGC1W-015":"GEO","L-CGC1W-016":"GEO","L-CGC1W-017":"GEO","L-CGC1W-018":"GEO","L-CGC1W-019":"GEO","L-CGC1W-020":"GEO","L-CGC1W-021":"GEO","L-CGC1W-022":"GEO","L-CGC1W-023":"GEO","L-CGC1W-024":"GEO","L-CGC1W-025":"GEO","L-CGC1W-026":"GEO","L-CGC1W-027":"GEO","L-CGC1W-028":"GEO","L-CGC1W-029":"GEO","L-CGC1W-030":"GEO","L-CGC1W-031":"GEO","L-CGC1W-032":"GEO","L-CGC1W-033":"GEO","L-CGC1W-034":"GEO","L-CGC1W-035":"GEO","L-CGC1W-036":"GEO","L-CGC1W-037":"GEO","L-CGC1W-038":"GEO","L-CGC1W-039":"GEO","L-CGC1W-040":"GEO","L-CGC1W-041":"GEO","L-CGC1W-042":"GEO","L-CGC1W-043":"GEO","L-CGC1W-044":"GEO","L-CGC1W-045":"GEO","L-CGC1W-046":"GEO","L-CGC1W-047":"GEO","L-CGC1W-048":"GEO","L-CGC1W-049":"GEO","L-CGC1W-050":"GEO","L-CGC1W-051":"GEO","L-CGC1W-052":"GEO","L-CGC1W-053":"GEO","L-CGC1W-054":"GEO","L-CGC1W-055":"GEO","L-CGC1W-056":"GEO","L-CGC1W-057":"GEO","L-CGC1W-058":"GEO","L-CGC1W-059":"GEO","L-CGC1W-060":"GEO","L-CGC1W-061":"GEO","L-CGC1W-062":"GEO","L-CGC1W-063":"GEO","L-CGC1W-064":"GEO","L-CGC1W-065":"GEO","L-CGC1W-066":"GEO","L-CGC1W-067":"GEO","L-CGC1W-068":"GEO","L-CGC1W-069":"GEO","L-CGC1W-070":"GEO","L-CGC1W-071":"GEO","L-CGC1W-072":"GEO","L-CGC1W-073":"GEO","L-CGC1W-074":"GEO","L-CGC1W-075":"GEO","L-CGC1W-076":"GEO","L-CGC1W-077":"GEO","L-CGC1W-078":"GEO","L-HUGHES":"ENG","EX-GEO-01":"GEO","EX-GEO-02":"GEO","EX-CMP-01":"CMP","EX-CMP-02":"CMP","EX-CMP-03":"CMP","EX-PHI-01":"PHI","EX-PHI-02":"PHI","EX-PHI-03":"PHI","EX-CIV-01":"CIV","EX-CIV-02":"CIV","EX-CIV-03":"CIV","EX-CIV-04":"CIV","EX-CIV-05":"CIV","EX-CIV-06":"CIV","EX-CIV-07":"CIV","EX-MED-01":"MED","EX-MED-02":"MED","EX-MED-03":"MED","EX-LAN-01":"LAN","EX-BUS-01":"BUS","EX-LAW-01":"LAW","EX-LAW-02":"LAW","EX-LAW-03":"LAW","EX-LAW-04":"LAW","EX-LAW-05":"LAW","EX-LAW-06":"LAW","EX-LAW-07":"LAW","EX-SOC-01":"SOC","EX-SOC-02":"SOC","EX-SOC-03":"SOC","EX-SOC-04":"SOC","EX-SOC-05":"SOC","EX-SOC-06":"SOC","EX-CAR-01":"CAR","EX-CAR-02":"CAR","EX-RES-01":"RES","EX-RES-02":"RES","EX-RES-03":"RES","EX-RES-04":"RES","EX-RES-05":"RES","EX-RES-06":"RES","EX-RES-07":"RES","EX-RES-08":"RES","EX-RES-09":"RES","EX-RES-10":"RES","EX-RES-11":"RES","EX-RES-12":"RES","EX-XCU-01":"XCU","EX-XCU-02":"XCU","EX-XCU-03":"XCU","EX-XCU-04":"XCU","ss-001-practice":"MED","ss-001-adventure":"MED","ss-002-practice":"MED","ss-002-adventure":"MED","ss-002-inquiry":"MED","ss-003-practice":"ENG","ss-003-adventure":"ENG","ss-004-practice":"ENG","ss-004-adventure":"ENG","ss-005-practice":"MED","ss-005-adventure":"MED","ss-006-practice":"HIS","ss-006-adventure":"HIS","ss-007-practice":"PHI","ss-007-adventure":"PHI","ss-008-practice":"HIS","ss-008-adventure":"HIS","ss-009-practice":"LAW","ss-009-adventure":"LAW","ss-010-practice":"HIS","ss-010-adventure":"HIS","ss-011-practice":"HIS","ss-011-adventure":"HIS","ss-012-practice":"HIS","ss-012-adventure":"HIS","ss-013-practice":"ENG","ss-013-adventure":"ENG","ss-014-practice":"ENG","ss-014-adventure":"ENG","ss-015-practice":"HIS","ss-015-adventure":"HIS","ss-017-practice":"ENG","ss-017-adventure":"ENG","ss-018-practice":"MED","ss-018-adventure":"MED","ss-019-practice":"MED","ss-019-adventure":"MED","ss-020-practice":"MED","ss-020-adventure":"MED","ss-021-practice":"ENG","ss-021-adventure":"ENG","ss-022-practice":"HIS","ss-022-adventure":"HIS","ss-024-practice":"MED","ss-024-adventure":"MED","ss-025-practice":"PHI","ss-025-adventure":"PHI","ss-026-practice":"ENG","ss-026-adventure":"ENG","ss-027-practice":"PHI","ss-027-adventure":"PHI","ss-028-practice":"PHI","ss-028-adventure":"PHI","ss-029-practice":"SOC","ss-029-adventure":"SOC","ss-030-practice":"LAW","ss-030-adventure":"LAW","ss-031-practice":"BUS","ss-031-adventure":"BUS","ss-032-practice":"MED","ss-032-adventure":"MED","ss-033-practice":"ENG","ss-033-adventure":"ENG","ss-034-practice":"ENG","ss-034-adventure":"ENG","ss-035-practice":"PHI","ss-035-adventure":"PHI","ss-036-practice":"ENG","ss-036-adventure":"ENG","ss-037-practice":"MED","ss-037-adventure":"MED","ss-038-practice":"MED","ss-038-adventure":"MED","ss-039-practice":"ENG","ss-039-adventure":"ENG","ss-040-practice":"MED","ss-040-adventure":"MED","ss-041-practice":"PHI","ss-041-adventure":"PHI","ss-042-practice":"HIS","ss-042-adventure":"HIS","ss-043-practice":"ART","ss-043-adventure":"ART","ss-044-practice":"ENG","ss-044-adventure":"ENG","ss-045-practice":"SCI","ss-045-adventure":"SCI","ss-046-practice":"ART","ss-046-adventure":"ART","ss-047-practice":"ENG","ss-047-adventure":"ENG","ss-048-practice":"HIS","ss-048-adventure":"HIS","ss-049-practice":"MED","ss-049-adventure":"MED","ss-050-practice":"HIS","ss-050-adventure":"HIS","ss-051-practice":"ENG","ss-051-adventure":"ENG","ss-052-practice":"MED","ss-052-adventure":"MED","ss-053-practice":"MED","ss-053-adventure":"MED","ss-054-practice":"HIS","ss-054-adventure":"HIS","ss-055-practice":"MED","ss-055-adventure":"MED","ss-056-practice":"ENG","ss-056-adventure":"ENG","ss-057-practice":"PHI","ss-057-adventure":"PHI","ss-058-practice":"MED","ss-058-adventure":"MED","ss-059-practice":"MED","ss-059-adventure":"MED","ss-060-practice":"MED","ss-060-adventure":"MED","ss-061-practice":"MED","ss-061-adventure":"MED","ss-062-practice":"MED","ss-062-adventure":"MED","ss-063-practice":"MED","ss-063-adventure":"MED","ss-064-practice":"HIS","ss-064-adventure":"HIS","ss-065-practice":"MED","ss-065-adventure":"MED","ss-066-practice":"MED","ss-066-adventure":"MED","ss-067-practice":"MED","ss-067-adventure":"MED","ss-068-practice":"ENG","ss-068-adventure":"ENG","ss-069-practice":"ART","ss-069-adventure":"ART","ss-070-practice":"MED","ss-070-adventure":"MED","ss-071-practice":"ENG","ss-071-adventure":"ENG","ss-072-practice":"ENG","ss-072-adventure":"ENG","ss-073-practice":"CIV","ss-073-adventure":"CIV","ss-074-practice":"PHI","ss-074-adventure":"PHI","ss-075-practice":"ENG","ss-075-adventure":"ENG","ss-076-practice":"PHI","ss-076-adventure":"PHI","ss-077-practice":"LAW","ss-077-adventure":"LAW","ss-078-practice":"SCI","ss-078-adventure":"SCI","ss-079-practice":"SOC","ss-079-adventure":"SOC","ss-080-practice":"MED","ss-080-adventure":"MED","ss-081-practice":"PHI","ss-081-adventure":"PHI","ss-082-practice":"PHI","ss-082-adventure":"PHI","ss-083-practice":"LAW","ss-083-adventure":"LAW","ss-084-practice":"PHI","ss-084-adventure":"PHI","ss-085-practice":"CIV","ss-085-adventure":"CIV","ss-086-practice":"SOC","ss-086-adventure":"SOC","ss-088-practice":"BUS","ss-088-adventure":"BUS","ss-089-practice":"ENG","ss-089-adventure":"ENG","ss-090-practice":"SOC","ss-090-adventure":"SOC","ss-091-practice":"MED","ss-091-adventure":"MED","ss-092-practice":"MED","ss-092-adventure":"MED","ss-093-practice":"ENG","ss-093-adventure":"ENG","ss-094-practice":"ENG","ss-094-adventure":"ENG","ss-095-practice":"ENG","ss-095-adventure":"ENG","ss-096-practice":"PHI","ss-096-adventure":"PHI","ss-097-practice":"LAW","ss-097-adventure":"LAW","ss-098-practice":"MED","ss-098-adventure":"MED","ss-099-practice":"ENG","ss-099-adventure":"ENG","ss-100-practice":"ENG","ss-100-adventure":"ENG","ss-101-practice":"ENG","ss-101-adventure":"ENG","ss-102-practice":"MED","ss-102-adventure":"MED","ss-103-practice":"MED","ss-103-adventure":"MED","ss-104-practice":"GEO","ss-104-adventure":"GEO","ss-105-practice":"CIV","ss-105-adventure":"CIV","ss-106-practice":"PHI","ss-106-adventure":"PHI","ss-107-practice":"HIS","ss-107-adventure":"HIS","ss-108-practice":"SOC","ss-108-adventure":"SOC","ss-109-practice":"ENG","ss-109-adventure":"ENG","ss-110-practice":"ENG","ss-110-adventure":"ENG","ss-111-practice":"ENG","ss-111-adventure":"ENG","ss-112-practice":"MED","ss-112-adventure":"MED","ss-113-practice":"HIS","ss-113-adventure":"HIS","ss-114-practice":"MED","ss-114-adventure":"MED","ss-115-practice":"ENG","ss-115-adventure":"ENG","ss-116-practice":"ENG","ss-116-adventure":"ENG","ss-117-practice":"ENG","ss-117-adventure":"ENG","ss-118-practice":"ENG","ss-118-adventure":"ENG","ss-119-practice":"PHI","ss-119-adventure":"PHI","ss-120-practice":"MED","ss-120-adventure":"MED","ss-121-practice":"MED","ss-121-adventure":"MED","ss-122-practice":"LAW","ss-122-adventure":"LAW","ss-123-practice":"HIS","ss-123-adventure":"HIS","ss-124-practice":"HIS","ss-124-adventure":"HIS","ss-125-practice":"ART","ss-125-adventure":"ART","ss-126-practice":"ENG","ss-126-adventure":"ENG","ss-127-practice":"ENG","ss-127-adventure":"ENG","ss-128-practice":"MED","ss-128-adventure":"MED","ss-129-practice":"PHI","ss-129-adventure":"PHI","ss-130-practice":"ENG","ss-130-adventure":"ENG","ss-131-practice":"LAW","ss-131-adventure":"LAW","ss-132-practice":"ENG","ss-132-adventure":"ENG","ss-133-practice":"SCI","ss-133-adventure":"SCI","ss-134-practice":"ENG","ss-134-adventure":"ENG","ss-135-practice":"HIS","ss-135-adventure":"HIS","ss-136-practice":"ESL","ss-136-adventure":"ESL","ss-137-practice":"ESL","ss-137-adventure":"ESL","ss-138-practice":"ESL","ss-138-adventure":"ESL","ss-139-practice":"ESL","ss-139-adventure":"ESL","ss-140-practice":"ESL","ss-140-adventure":"ESL","ss-141-practice":"ESL","ss-141-adventure":"ESL","ss-142-practice":"ESL","ss-142-adventure":"ESL","ss-143-practice":"ESL","ss-143-adventure":"ESL","ss-144-practice":"ESL","ss-144-adventure":"ESL","ss-145-practice":"ESL","ss-145-adventure":"ESL","ss-146-practice":"ESL","ss-146-adventure":"ESL","ss-147-practice":"ESL","ss-147-adventure":"ESL","ss-148-practice":"ESL","ss-148-adventure":"ESL","ss-149-practice":"ESL","ss-149-adventure":"ESL","ss-150-practice":"ESL","ss-150-adventure":"ESL","ss-151-practice":"ESL","ss-151-adventure":"ESL","ss-152-practice":"ESL","ss-152-adventure":"ESL","ss-153-practice":"ESL","ss-153-adventure":"ESL","ss-154-practice":"ESL","ss-154-adventure":"ESL","ss-155-practice":"ESL","ss-155-adventure":"ESL","ss-156-practice":"ESL","ss-156-adventure":"ESL","ss-157-practice":"ESL","ss-157-adventure":"ESL","ss-158-practice":"ESL","ss-158-adventure":"ESL","ss-160-practice":"ESL","ss-160-adventure":"ESL","ss-161-practice":"ESL","ss-161-adventure":"ESL","ss-162-practice":"ESL","ss-162-adventure":"ESL","ss-163-practice":"ESL","ss-163-adventure":"ESL","ss-164-practice":"ESL","ss-164-adventure":"ESL","ss-165-practice":"ESL","ss-165-adventure":"ESL","ss-166-practice":"ESL","ss-166-adventure":"ESL","ss-167-practice":"ESL","ss-167-adventure":"ESL","ss-168-practice":"ESL","ss-168-adventure":"ESL","ss-169-practice":"ESL","ss-169-adventure":"ESL","ss-170-practice":"ESL","ss-170-adventure":"ESL","ss-171-practice":"ESL","ss-171-adventure":"ESL","ss-172-practice":"ESL","ss-172-adventure":"ESL","ss-173-practice":"ESL","ss-173-adventure":"ESL","ss-174-practice":"ESL","ss-174-adventure":"ESL","ss-175-practice":"ESL","ss-175-adventure":"ESL","ss-176-practice":"ESL","ss-176-adventure":"ESL","ss-177-practice":"ESL","ss-177-adventure":"ESL","ss-178-practice":"ESL","ss-178-adventure":"ESL","ss-179-practice":"ESL","ss-179-adventure":"ESL","ss-180-practice":"ESL","ss-180-adventure":"ESL","ss-181-practice":"ESL","ss-181-adventure":"ESL","ss-182-practice":"ESL","ss-182-adventure":"ESL","ss-183-practice":"ESL","ss-183-adventure":"ESL","ss-184-practice":"ESL","ss-184-adventure":"ESL","ss-185-practice":"ESL","ss-185-adventure":"ESL","ss-186-practice":"ESL","ss-186-adventure":"ESL","ss-187-practice":"ESL","ss-187-adventure":"ESL","ss-188-practice":"ESL","ss-188-adventure":"ESL","ss-189-practice":"ESL","ss-189-adventure":"ESL","ss-190-practice":"ESL","ss-190-adventure":"ESL","ss-191-practice":"ESL","ss-191-adventure":"ESL","ss-192-practice":"ESL","ss-192-adventure":"ESL","ss-193-practice":"ESL","ss-193-adventure":"ESL","ss-194-practice":"ESL","ss-194-adventure":"ESL","ss-195-practice":"ESL","ss-195-adventure":"ESL","ss-196-practice":"ESL","ss-196-adventure":"ESL","ss-197-practice":"ESL","ss-197-adventure":"ESL","ss-198-practice":"ESL","ss-198-adventure":"ESL","ss-199-practice":"ESL","ss-199-adventure":"ESL","ss-200-practice":"ESL","ss-200-adventure":"ESL","ss-201-practice":"ESL","ss-201-adventure":"ESL","ss-202-practice":"ESL","ss-202-adventure":"ESL","ss-203-practice":"ESL","ss-203-adventure":"ESL","ss-204-practice":"ESL","ss-204-adventure":"ESL","ss-205-practice":"ESL","ss-205-adventure":"ESL","ss-206-practice":"ESL","ss-206-adventure":"ESL","ss-207-practice":"ESL","ss-207-adventure":"ESL","ss-208-practice":"ESL","ss-208-adventure":"ESL","ss-209-practice":"ESL","ss-209-adventure":"ESL","ss-210-practice":"ESL","ss-210-adventure":"ESL","ss-211-practice":"ESL","ss-211-adventure":"ESL","ss-212-practice":"ESL","ss-212-adventure":"ESL","ss-213-practice":"ESL","ss-213-adventure":"ESL","ss-213-inquiry":"ESL","ss-214-practice":"ESL","ss-214-adventure":"ESL","ss-215-practice":"ESL","ss-215-adventure":"ESL","ss-216-practice":"ESL","ss-216-adventure":"ESL","ss-217-practice":"ESL","ss-217-adventure":"ESL","ss-218-practice":"ESL","ss-218-adventure":"ESL","ss-219-practice":"ESL","ss-219-adventure":"ESL","ss-220-practice":"ESL","ss-220-adventure":"ESL","ss-221-practice":"ESL","ss-221-adventure":"ESL","ss-222-practice":"ESL","ss-222-adventure":"ESL","ss-223-practice":"ESL","ss-223-adventure":"ESL","ss-224-practice":"ESL","ss-224-adventure":"ESL","ss-225-practice":"HIS","ss-225-adventure":"HIS","ss-225-inquiry":"HIS","ss-226-practice":"ESL","ss-226-adventure":"ESL","ss-227-practice":"ESL","ss-227-adventure":"ESL","ss-228-practice":"ESL","ss-228-adventure":"ESL","ss-229-practice":"ESL","ss-229-adventure":"ESL","ss-230-practice":"ESL","ss-230-adventure":"ESL","ss-231-practice":"ESL","ss-231-adventure":"ESL","ss-232-practice":"ESL","ss-232-adventure":"ESL","ss-233-practice":"ESL","ss-233-adventure":"ESL","ss-234-practice":"ESL","ss-234-adventure":"ESL","ss-235-practice":"ESL","ss-235-adventure":"ESL","ss-236-practice":"ESL","ss-236-adventure":"ESL","ss-237-practice":"ESL","ss-237-adventure":"ESL","ss-238-practice":"ESL","ss-238-adventure":"ESL","ss-239-practice":"ESL","ss-239-adventure":"ESL","ss-240-practice":"ESL","ss-240-adventure":"ESL","ss-241-practice":"ESL","ss-241-adventure":"ESL","ss-242-practice":"ESL","ss-242-adventure":"ESL","ss-243-practice":"ESL","ss-243-adventure":"ESL","ss-244-practice":"ESL","ss-244-adventure":"ESL","ss-245-practice":"ESL","ss-245-adventure":"ESL","ss-246-practice":"ESL","ss-246-adventure":"ESL","ss-247-practice":"ESL","ss-247-adventure":"ESL","ss-248-practice":"ESL","ss-248-adventure":"ESL","ss-249-practice":"ESL","ss-249-adventure":"ESL","ss-250-practice":"ESL","ss-250-adventure":"ESL","ss-251-practice":"ESL","ss-251-adventure":"ESL","ss-252-practice":"ESL","ss-252-adventure":"ESL","ss-253-practice":"ESL","ss-253-adventure":"ESL","ss-254-practice":"ESL","ss-254-adventure":"ESL","ss-255-practice":"ESL","ss-255-adventure":"ESL","ss-256-practice":"ESL","ss-256-adventure":"ESL","ss-257-practice":"ESL","ss-257-adventure":"ESL","ss-258-practice":"ESL","ss-258-adventure":"ESL","ss-259-practice":"ESL","ss-259-adventure":"ESL","ss-260-practice":"ESL","ss-260-adventure":"ESL","ss-261-practice":"ESL","ss-261-adventure":"ESL","ss-262-practice":"ESL","ss-262-adventure":"ESL","ss-263-practice":"ESL","ss-263-adventure":"ESL","ss-264-practice":"ESL","ss-264-adventure":"ESL","ss-265-practice":"ESL","ss-265-adventure":"ESL","ss-266-practice":"ESL","ss-266-adventure":"ESL","ss-267-practice":"ESL","ss-267-adventure":"ESL","ss-268-practice":"ESL","ss-268-adventure":"ESL","ss-269-practice":"ESL","ss-269-adventure":"ESL","ss-270-practice":"ESL","ss-270-adventure":"ESL","ss-271-practice":"ESL","ss-271-adventure":"ESL","ss-272-practice":"ESL","ss-272-adventure":"ESL","ss-273-practice":"ESL","ss-273-adventure":"ESL","ss-274-practice":"HIS","ss-274-adventure":"HIS","ss-275-practice":"HIS","ss-275-adventure":"HIS","ss-276-practice":"HIS","ss-276-adventure":"HIS","ss-277-practice":"HIS","ss-277-adventure":"HIS","ss-278-practice":"HIS","ss-278-adventure":"HIS","ss-279-practice":"HIS","ss-279-adventure":"HIS","ss-280-practice":"HIS","ss-280-adventure":"HIS","ss-281-practice":"HIS","ss-281-adventure":"HIS","ss-282-practice":"HIS","ss-282-adventure":"HIS","ss-283-practice":"HIS","ss-283-adventure":"HIS","ss-284-practice":"HIS","ss-284-adventure":"HIS","ss-285-practice":"HIS","ss-285-adventure":"HIS","ss-286-practice":"HIS","ss-286-adventure":"HIS","ss-287-practice":"HIS","ss-287-adventure":"HIS","ss-288-practice":"HIS","ss-288-adventure":"HIS","ss-289-practice":"HIS","ss-289-adventure":"HIS","ss-290-practice":"HIS","ss-290-adventure":"HIS","ss-291-practice":"HIS","ss-291-adventure":"HIS","ss-292-practice":"ENG","ss-292-adventure":"ENG","ss-292-inquiry":"ENG","ss-cgc1w-001-practice":"GEO","ss-cgc1w-001-adventure":"GEO","ss-cgc1w-002-practice":"GEO","ss-cgc1w-002-adventure":"GEO","ss-cgc1w-003-practice":"GEO","ss-cgc1w-003-adventure":"GEO","ss-cgc1w-004-practice":"GEO","ss-cgc1w-004-adventure":"GEO","ss-cgc1w-005-practice":"GEO","ss-cgc1w-005-adventure":"GEO","ss-cgc1w-006-practice":"GEO","ss-cgc1w-006-adventure":"GEO","ss-cgc1w-007-practice":"GEO","ss-cgc1w-007-adventure":"GEO","ss-cgc1w-008-practice":"GEO","ss-cgc1w-008-adventure":"GEO","ss-cgc1w-009-practice":"GEO","ss-cgc1w-009-adventure":"GEO","ss-cgc1w-010-practice":"GEO","ss-cgc1w-010-adventure":"GEO","ss-cgc1w-011-practice":"GEO","ss-cgc1w-011-adventure":"GEO","ss-cgc1w-012-practice":"GEO","ss-cgc1w-012-adventure":"GEO","ss-cgc1w-013-practice":"GEO","ss-cgc1w-013-adventure":"GEO","ss-cgc1w-014-practice":"GEO","ss-cgc1w-014-adventure":"GEO","ss-cgc1w-015-practice":"GEO","ss-cgc1w-015-adventure":"GEO","ss-cgc1w-016-practice":"GEO","ss-cgc1w-016-adventure":"GEO","ss-cgc1w-017-practice":"GEO","ss-cgc1w-017-adventure":"GEO","ss-cgc1w-018-practice":"GEO","ss-cgc1w-018-adventure":"GEO","ss-cgc1w-019-practice":"GEO","ss-cgc1w-019-adventure":"GEO","ss-cgc1w-020-practice":"GEO","ss-cgc1w-020-adventure":"GEO","ss-cgc1w-021-practice":"GEO","ss-cgc1w-021-adventure":"GEO","ss-cgc1w-022-practice":"GEO","ss-cgc1w-022-adventure":"GEO","ss-cgc1w-023-practice":"GEO","ss-cgc1w-023-adventure":"GEO","ss-cgc1w-024-practice":"GEO","ss-cgc1w-024-adventure":"GEO","ss-cgc1w-025-practice":"GEO","ss-cgc1w-025-adventure":"GEO","ss-cgc1w-026-practice":"GEO","ss-cgc1w-026-adventure":"GEO","ss-cgc1w-027-practice":"GEO","ss-cgc1w-027-adventure":"GEO","ss-cgc1w-028-practice":"GEO","ss-cgc1w-028-adventure":"GEO","ss-cgc1w-029-practice":"GEO","ss-cgc1w-029-adventure":"GEO","ss-cgc1w-030-practice":"GEO","ss-cgc1w-030-adventure":"GEO","ss-cgc1w-031-practice":"GEO","ss-cgc1w-031-adventure":"GEO","ss-cgc1w-032-practice":"GEO","ss-cgc1w-032-adventure":"GEO","ss-cgc1w-033-practice":"GEO","ss-cgc1w-033-adventure":"GEO","ss-cgc1w-034-practice":"GEO","ss-cgc1w-034-adventure":"GEO","ss-cgc1w-035-practice":"GEO","ss-cgc1w-035-adventure":"GEO","ss-cgc1w-036-practice":"GEO","ss-cgc1w-036-adventure":"GEO","ss-cgc1w-037-practice":"GEO","ss-cgc1w-037-adventure":"GEO","ss-cgc1w-038-practice":"GEO","ss-cgc1w-038-adventure":"GEO","ss-cgc1w-039-practice":"GEO","ss-cgc1w-039-adventure":"GEO","ss-cgc1w-040-practice":"GEO","ss-cgc1w-040-adventure":"GEO","ss-cgc1w-041-practice":"GEO","ss-cgc1w-041-adventure":"GEO","ss-cgc1w-042-practice":"GEO","ss-cgc1w-042-adventure":"GEO","ss-cgc1w-043-practice":"GEO","ss-cgc1w-043-adventure":"GEO","ss-cgc1w-044-practice":"GEO","ss-cgc1w-044-adventure":"GEO","ss-cgc1w-045-practice":"GEO","ss-cgc1w-045-adventure":"GEO","ss-cgc1w-046-practice":"GEO","ss-cgc1w-046-adventure":"GEO","ss-cgc1w-047-practice":"GEO","ss-cgc1w-047-adventure":"GEO","ss-cgc1w-048-practice":"GEO","ss-cgc1w-048-adventure":"GEO","ss-cgc1w-049-practice":"GEO","ss-cgc1w-049-adventure":"GEO","ss-cgc1w-050-practice":"GEO","ss-cgc1w-050-adventure":"GEO","ss-cgc1w-051-practice":"GEO","ss-cgc1w-051-adventure":"GEO","ss-cgc1w-052-practice":"GEO","ss-cgc1w-052-adventure":"GEO","ss-cgc1w-053-practice":"GEO","ss-cgc1w-053-adventure":"GEO","ss-cgc1w-054-practice":"GEO","ss-cgc1w-054-adventure":"GEO","ss-cgc1w-055-practice":"GEO","ss-cgc1w-055-adventure":"GEO","ss-cgc1w-056-practice":"GEO","ss-cgc1w-056-adventure":"GEO","ss-cgc1w-057-practice":"GEO","ss-cgc1w-057-adventure":"GEO","ss-cgc1w-058-practice":"GEO","ss-cgc1w-058-adventure":"GEO","ss-cgc1w-059-practice":"GEO","ss-cgc1w-059-adventure":"GEO","ss-cgc1w-060-practice":"GEO","ss-cgc1w-060-adventure":"GEO","ss-cgc1w-061-practice":"GEO","ss-cgc1w-061-adventure":"GEO","ss-cgc1w-062-practice":"GEO","ss-cgc1w-062-adventure":"GEO","ss-cgc1w-063-practice":"GEO","ss-cgc1w-063-adventure":"GEO","ss-cgc1w-063-inquiry":"GEO","ss-cgc1w-064-practice":"GEO","ss-cgc1w-064-adventure":"GEO","ss-cgc1w-065-practice":"GEO","ss-cgc1w-065-adventure":"GEO","ss-cgc1w-066-practice":"GEO","ss-cgc1w-066-adventure":"GEO","ss-cgc1w-067-practice":"GEO","ss-cgc1w-067-adventure":"GEO","ss-cgc1w-068-practice":"GEO","ss-cgc1w-068-adventure":"GEO","ss-cgc1w-069-practice":"GEO","ss-cgc1w-069-adventure":"GEO","ss-cgc1w-070-practice":"GEO","ss-cgc1w-070-adventure":"GEO","ss-cgc1w-071-practice":"GEO","ss-cgc1w-071-adventure":"GEO","ss-cgc1w-072-practice":"GEO","ss-cgc1w-072-adventure":"GEO","ss-cgc1w-073-practice":"GEO","ss-cgc1w-073-adventure":"GEO","ss-cgc1w-074-practice":"GEO","ss-cgc1w-074-adventure":"GEO","ss-cgc1w-075-practice":"GEO","ss-cgc1w-075-adventure":"GEO","ss-cgc1w-076-practice":"GEO","ss-cgc1w-076-adventure":"GEO","ss-cgc1w-077-practice":"GEO","ss-cgc1w-077-adventure":"GEO","ss-cgc1w-077-inquiry":"GEO","ss-cgc1w-078-practice":"GEO","ss-cgc1w-078-adventure":"GEO","art-0001":"ART","art-0002":"ART","art-0003":"ART","art-0004":"ART","art-0005":"ART","art-0006":"ART","art-0007":"ART","art-0008":"ART","art-0009":"ART","art-0010":"ART","art-0011":"ART","art-0012":"ART","art-0013":"ART","art-0014":"ART","art-0015":"ART","art-0016":"ART","art-0017":"ART","art-0018":"ART","art-0019":"ART","art-0020":"ART","art-0021":"ART","art-0022":"ART","art-0023":"ART","art-0024":"ART","art-0025":"ART","art-0026":"ART","art-0027":"ART","art-0028":"ART","art-0029":"ART","art-0030":"ART","art-0031":"ART","art-0032":"ART","art-0033":"ART","art-0034":"ART","art-0035":"ART","art-0036":"ART","art-0037":"ART","art-0038":"ART","art-0039":"ART","art-0040":"ART","art-0041":"ART","art-0042":"ART","art-0043":"ART","art-0044":"ART","art-0045":"ART","art-0046":"ART","art-0047":"ART","art-0048":"ART","art-0049":"ART","art-0050":"ART","art-0051":"ART","art-0052":"ART","art-0053":"ART","art-0054":"ART","art-0055":"ART","art-0056":"ART","art-0057":"ART","art-0058":"ART","art-0059":"ART","art-0060":"ART","art-0061":"ART","art-0062":"ART","art-0063":"ART","art-0064":"ART","art-0065":"ART","art-0066":"ART","art-0067":"ART","art-0068":"ART","art-0069":"ART","art-0070":"ART","art-0071":"ART","art-0072":"ART","art-0073":"ART","art-0074":"ART","art-0075":"ART","art-0076":"ART","art-0077":"ART","art-0078":"ART","art-0079":"ART","art-0080":"ART","art-0081":"ART","art-0082":"ART","art-0083":"ART","art-0084":"ART","art-0085":"ART","art-0086":"ART","art-0087":"ART","art-0088":"ART","art-0089":"ART","art-0090":"ART","art-0091":"ART","art-0092":"ART","art-0093":"ART","art-0094":"ART","art-0095":"ART","art-0096":"ART","art-0097":"ART","art-0098":"ART","art-0099":"ART","art-0100":"ART","art-0101":"ART","art-0102":"ART","art-0103":"ART","art-0104":"ART","art-0105":"ART","art-0106":"ART","art-0107":"ART","art-0108":"ART","art-0109":"ART","art-0110":"ART","art-0111":"ART","art-0112":"ART","art-0113":"ART","art-0114":"ART","art-0115":"ART","art-0116":"ART","art-0117":"ART","art-0118":"ART","art-0119":"ART","art-0120":"ART","art-0121":"ART","art-0122":"ART","art-0123":"ART","art-0124":"ART","art-0125":"ART","art-0126":"ART","art-0127":"ART","art-0128":"ART","art-0129":"ART","art-0130":"ART","art-0131":"ART","art-0132":"ART","art-0133":"ART","art-0134":"ART","art-0135":"ART","art-0136":"ART","art-0137":"ART","art-0138":"ART","art-0139":"ART","art-0140":"ART","art-0141":"ART","art-0142":"ART","art-0143":"ART","art-0144":"ART","art-0145":"ART","art-0146":"ART","art-0147":"ART","art-0148":"ART","art-0149":"ART","art-0150":"ART","art-0151":"ART","art-0152":"ART","art-0153":"ART","art-0154":"ART","art-0155":"ART","art-0156":"ART","art-0157":"ART","art-0158":"ART","art-0159":"ART","art-0160":"ART","art-0161":"ART","art-0162":"ART","art-0163":"ART","art-0164":"ART","art-0165":"ART","art-0166":"ART","art-0167":"ART","art-0168":"ART","art-0169":"ART","art-0170":"ART","art-0171":"ART","art-0172":"ART","art-0173":"ART","art-0174":"ART","art-0175":"ART","art-0176":"ART","art-0177":"ART","art-0178":"ART","art-0179":"ART","art-0180":"ART","art-0181":"ART","art-0182":"ART","art-0183":"ART","art-0184":"ART","art-0185":"ART","art-0186":"ART","art-0187":"ART","art-0188":"ART","art-0189":"ART","art-0190":"ART","art-0191":"ART","art-0192":"ART","art-0193":"ART","art-0194":"ART","art-0195":"ART","art-0196":"ART","art-0197":"ART","art-0198":"ART","art-0199":"ART","art-0200":"ART","art-0201":"ART","art-0202":"ART","art-0203":"ART","art-0204":"ART","art-0205":"ART","art-0206":"ART","art-0207":"ART","art-0208":"ART","art-0209":"ART","art-0210":"ART","art-0211":"ART","art-0212":"ART","art-0213":"ART","art-0214":"ART","art-0215":"ART","art-0216":"ART","art-0217":"ART","art-0218":"ART","art-0219":"ART","art-0220":"ART","art-0221":"ART","art-0222":"ART","art-0223":"ART","art-0224":"ART","art-0225":"ART","art-0226":"ART","art-0227":"ART","art-0228":"ART","art-0229":"ART","art-0230":"ART","art-0231":"ART","art-0232":"ART","art-0233":"ART","art-0234":"ART","art-0235":"ART","art-0236":"ART","art-0237":"ART","art-0238":"ART","art-0239":"ART","art-0240":"ART","art-0241":"ART","art-0242":"ART","art-0243":"ART","art-0244":"ART","art-0245":"ART","art-0246":"ART","art-0247":"ART","art-0248":"ART","art-0249":"ART","art-0250":"ART","art-0251":"ART","art-0252":"ART","art-0253":"ART","art-0254":"ART","art-0255":"ART","art-0256":"ART","art-0257":"ART","art-0258":"ART","art-0259":"ART","art-0260":"ART","art-0261":"ART","art-0262":"ART","art-0263":"ART","art-0264":"ART","art-0265":"ART","art-0266":"ART","art-0267":"ART","art-0268":"ART","art-0269":"ART","art-0270":"ART","art-0271":"ART","art-0272":"ART","art-0273":"ART","art-0274":"ART","art-0275":"ART","art-0276":"ART","art-0277":"ART","art-0278":"ART","art-0279":"ART","art-0280":"ART","art-0281":"ART","art-0282":"ART","art-0283":"ART","art-0284":"ART","art-0285":"ART","art-0286":"ART","art-0287":"ART","art-0288":"ART","art-0289":"ART","art-0290":"ART","art-0291":"ART","art-0292":"ART","art-0293":"ART","art-0294":"ART","art-0295":"ART","art-0296":"ART","art-0297":"ART","art-0298":"ART","art-0299":"ART","art-0300":"ART","art-0301":"ART","art-0302":"ART","art-0303":"ART","art-0304":"ART","art-0305":"ART","art-0306":"ART","art-0307":"ART","art-0308":"ART","art-0309":"ART","art-0310":"ART","art-0311":"ART","art-0312":"ART","art-0313":"ART","art-0314":"ART","art-0315":"ART","art-0316":"ART","art-0317":"ART","art-0318":"ART","art-0319":"ART","art-0320":"ART","art-0321":"ART","art-0322":"ART","art-0323":"ART","art-0324":"ART","art-0325":"ART","art-0326":"ART","art-0327":"ART","art-0328":"ART","art-0329":"ART","art-0330":"ART","art-0331":"ART","art-0332":"ART","art-0333":"ART","art-0334":"ART","art-0335":"ART","art-0336":"ART","art-0337":"ART","art-0338":"ART","art-0339":"ART","art-0340":"ART","art-0341":"ART","art-0342":"ART","art-0343":"ART","art-0344":"ART","art-0345":"ART","art-0346":"ART","art-0347":"ART","art-0348":"ART","art-0349":"ART","art-0350":"ART","art-0351":"ART","art-0352":"ART","art-0353":"ART","art-0354":"ART","art-0355":"ART","art-0356":"ART","art-0357":"ART","art-0358":"ART","art-0359":"ART","art-0360":"ART","art-0361":"ART","art-0362":"ART","art-0363":"ART","art-0364":"ART","art-0365":"ART","art-0366":"ART","art-0367":"ART","art-0368":"ART","art-0369":"ART","art-0370":"ART","art-0371":"ART","art-0372":"ART","art-0373":"ART","art-0374":"ART","art-0375":"ART","art-0376":"ART","art-0377":"ART","art-0378":"ART","art-0379":"ART","art-0380":"ART","art-0381":"ART","art-0382":"ART","art-0383":"ART","art-0384":"ART","art-0385":"ART","art-0386":"ART","art-0387":"ART","art-0388":"ART","art-0389":"ART","art-0390":"ART","art-0391":"ART","art-0392":"ART","art-0393":"ART","art-0394":"ART","art-0395":"ART","art-0396":"ART","art-0397":"ART","art-0398":"ART","art-0399":"ART","art-0400":"ART","art-0401":"ART","art-0402":"ART","art-0403":"ART","art-0404":"ART","art-0405":"ART","art-0406":"ART","art-0407":"ART","art-0408":"ART","art-0409":"ART","art-0410":"ART","art-0411":"ART","art-0412":"ART","art-0413":"ART","art-0414":"ART","art-0415":"ART","art-0416":"ART","art-0417":"ART","art-0418":"ART","art-0419":"ART","art-0420":"ART","art-0421":"ART","art-0422":"ART","art-0423":"ART","art-0424":"ART","art-0425":"ART","art-0426":"ART","art-0427":"ART","art-0428":"ART","art-0429":"ART","art-0430":"ART","art-0431":"ART","art-0432":"ART","art-0433":"ART","art-0434":"ART","art-0435":"ART","art-0436":"ART","art-0437":"ART","art-0438":"ART","art-0439":"ART","art-0440":"ART","art-0441":"ART","art-0442":"ART","art-0443":"ART","art-0444":"ART","art-0445":"ART","art-0446":"ART","art-0447":"ART","art-0448":"ART","art-0449":"ART","art-0450":"ART","art-0451":"ART","art-0452":"ART","art-0453":"ART","art-0454":"ART","art-0455":"ART","art-0456":"ART","art-0457":"ART","art-0458":"ART","art-0459":"ART","art-0460":"ART","art-0461":"ART","art-0462":"ART","art-0463":"ART","art-0464":"ART","art-0465":"ART","art-0466":"ART","art-0467":"ART","art-0468":"ART","art-0469":"ART","art-0470":"ART","art-0471":"ART","art-0472":"ART","art-0473":"ART","art-0474":"ART","art-0475":"ART","art-0476":"ART","art-0477":"ART","art-0478":"ART","art-0479":"ART","art-0480":"ART","art-0481":"ART","art-0482":"ART","art-0483":"ART","art-0484":"ART","art-0485":"ART","art-0486":"ART","art-0487":"ART","art-0488":"ART","art-0489":"ART","art-0490":"ART","art-0491":"ART","art-0492":"ART","art-0493":"ART","art-0494":"ART","art-0495":"ART","art-0496":"ART","art-0497":"ART","art-0498":"ART","art-0499":"ART","art-0500":"ART","art-0501":"ART","art-0502":"ART","art-0503":"ART","art-0504":"ART","art-0505":"ART","art-0506":"ART","art-0507":"ART","art-0508":"ART","art-0509":"ART","art-0510":"ART","art-0511":"ART","art-0512":"ART","art-0513":"ART","art-0514":"ART","art-0515":"ART","art-0516":"ART","art-0517":"ART","art-0518":"ART","art-0519":"ART","art-0520":"ART","art-0521":"ART","art-0522":"ART","art-0523":"ART","art-0524":"ART","art-0525":"ART","art-0526":"ART","art-0527":"ART","art-0528":"ART","art-0529":"ART","art-0530":"ART","art-0531":"ART","art-0532":"ART","art-0533":"ART","art-0534":"ART","art-0535":"ART","art-0536":"ART","art-0537":"ART","art-0538":"ART","art-0539":"ART","art-0540":"ART","art-0541":"ART","art-0542":"ART","art-0543":"ART","art-0544":"ART","art-0545":"ART","art-0546":"ART","art-0547":"ART","art-0548":"ART","art-0549":"ART","art-0550":"ART","art-0551":"ART","art-0552":"ART","art-0553":"ART","art-0554":"ART","art-0555":"ART","art-0556":"ART","art-0557":"ART","art-0558":"ART","art-0559":"ART","art-0560":"ART","art-0561":"ART","art-0562":"ART","art-0563":"ART","art-0564":"ART","art-0565":"ART","art-0566":"ART","art-0567":"ART","art-0568":"ART","art-0569":"ART","art-0570":"ART","art-0571":"ART","art-0572":"ART","art-0573":"ART","art-0574":"ART","art-0575":"ART","art-0576":"ART","art-0577":"ART","art-0578":"ART","art-0579":"ART","art-0580":"ART","art-0581":"ART","art-0582":"ART","art-0583":"ART","art-0584":"ART","art-0585":"ART","art-0586":"ART","art-0587":"ART","art-0588":"ART","art-0589":"ART","art-0590":"ART","art-0591":"ART","art-0592":"ART","art-0593":"ART","art-0594":"ART","art-0595":"ART","art-0596":"ART","art-0597":"ART","art-0598":"ART","art-0599":"ART","art-0600":"ART","art-0601":"ART","art-0602":"ART","art-0603":"ART","art-0604":"ART","art-0605":"ART","art-0606":"ART","art-0607":"ART","art-0608":"ART","art-0609":"ART","art-0610":"ART","art-0611":"ART","art-0612":"ART","art-0613":"ART","art-0614":"ART","art-0615":"ART","art-0616":"ART","art-0617":"ART","art-0618":"ART","art-0619":"ART","art-0620":"ART","art-0621":"ART","art-0622":"ART","art-0623":"ART","art-0624":"ART","art-0625":"ART","art-0626":"ART","art-0627":"ART","art-0628":"ART","art-0629":"ART","art-0630":"ART","art-0631":"ART","art-0632":"ART","art-0633":"ART","art-0634":"ART","art-0635":"ART","art-0636":"ART","art-0637":"ART","art-0638":"ART","art-0639":"ART","art-0640":"ART","art-0641":"ART","art-0642":"ART","art-0643":"ART","art-0644":"ART","art-0645":"ART","art-0646":"ART","art-0647":"ART","art-0648":"ART","art-0649":"ART","art-0650":"ART","art-0651":"ART","art-0652":"ART","art-0653":"ART","art-0654":"ART","art-0655":"ART","art-0656":"ART","art-0657":"ART","art-0658":"ART","art-0659":"ART","art-0660":"ART","art-0661":"ART","art-0662":"ART","art-0663":"ART","art-0664":"ART","art-0665":"ART","art-0666":"ART","art-0667":"ART","art-0668":"ART","art-0669":"ART","art-0670":"ART","art-0671":"ART","art-0672":"ART","art-0673":"ART","art-0674":"ART","art-0675":"ART","art-0676":"ART","art-0677":"ART","art-0678":"ART","art-0679":"ART","art-0680":"ART","art-0681":"ART","art-0682":"ART","art-0683":"ART","art-0684":"ART","art-0685":"ART","art-0686":"ART","art-0687":"ART","art-0688":"ART","art-0689":"ART","art-0690":"ART","art-0691":"ART","art-0692":"ART","art-0693":"ART","art-0694":"ART","art-0695":"ART","art-0696":"ART","art-0697":"ART","art-0698":"ART","art-0699":"ART","art-0700":"ART","art-0701":"ART","art-0702":"ART","art-0703":"ART","art-0704":"ART","art-0705":"ART","art-0706":"ART","art-0707":"ART","art-0708":"ART","art-0709":"ART","art-0710":"ART","art-0711":"ART","art-0712":"ART","art-0713":"ART","art-0714":"ART","art-0715":"ART","art-0716":"ART","art-0717":"ART","art-0718":"ART","art-0719":"ART","art-0720":"ART","art-0721":"ART","art-0722":"ART","art-0723":"ART","art-0724":"ART","art-0725":"ART","art-0726":"ART","art-0727":"ART","art-0728":"ART","art-0729":"ART","art-0730":"ART","art-0731":"ART","art-0732":"ART","art-0733":"ART","art-0734":"ART","art-0735":"ART","art-0736":"ART","art-0737":"ART","art-0738":"ART","art-0739":"ART","art-0740":"ART","art-0741":"ART","art-0742":"ART","art-0743":"ART","art-0744":"ART","art-0745":"ART","art-0746":"ART","art-0747":"ART","art-0748":"ART","art-0749":"ART","art-0750":"ART","art-0751":"ART","art-0752":"ART","art-0753":"ART","art-0754":"ART","art-0755":"ART","art-0756":"ART","art-0757":"ART","art-0758":"ART","art-0759":"ART","art-0760":"ART","art-0761":"ART","art-0762":"ART","art-0763":"ART","art-0764":"ART","art-0765":"ART","art-0766":"ART","art-0767":"ART","art-0768":"ART","art-0769":"ART","art-0770":"ART","art-0771":"ART","art-0772":"ART","art-0773":"ART","art-0774":"ART","art-0775":"ART","art-0776":"ART","art-0777":"ART","art-0778":"ART","art-0779":"ART","art-0780":"ART","art-0781":"ART","art-0782":"ART","art-0783":"ART","art-0784":"ART","art-0785":"ART","art-0786":"ART","art-0787":"ART","art-0788":"ART","art-0789":"ART","art-0790":"ART","art-0791":"ART","art-0792":"ART","art-0793":"ART","art-0794":"ART","art-0795":"ART","art-0796":"ART","art-0797":"ART","art-0798":"ART","art-0799":"ART","art-0800":"ART","art-0801":"ART","art-0802":"ART","art-0803":"ART","art-0804":"ART","art-0805":"ART","art-0806":"ART","art-0807":"ART","art-0808":"ART","art-0809":"ART","art-0810":"ART","art-0811":"ART","art-0812":"ART","art-0813":"ART","art-0814":"ART","art-0815":"ART","art-0816":"ART","art-0817":"ART","art-0818":"ART","art-0819":"ART","art-0820":"ART","art-0821":"ART","art-0822":"ART","art-0823":"ART","art-0824":"ART","art-0825":"ART","art-0826":"ART","art-0827":"ART","art-0828":"ART","art-0829":"ART","art-0830":"ART","art-0831":"ART","art-0832":"ART","art-0833":"ART","art-0834":"ART","art-0835":"ART","art-0836":"ART","art-0837":"ART","art-0838":"ART","art-0839":"ART","art-0840":"ART","art-0841":"ART","art-0842":"ART","art-0843":"ART","art-0844":"ART","art-0845":"ART","art-0846":"ART","art-0847":"ART","art-0848":"ART","art-0849":"ART","art-0850":"ART","art-0851":"ART","art-0852":"ART","art-0853":"ART","art-0854":"ART","art-0855":"ART","art-0856":"ART","art-0857":"ART","art-0858":"ART","art-0859":"ART","art-0860":"ART","art-0861":"ART","art-0862":"ART","art-0863":"ART","art-0864":"ART","art-0865":"ART","art-0866":"ART","art-0867":"ART","art-0868":"ART","art-0869":"ART","art-0870":"ART","art-0871":"ART","art-0872":"ART","art-0873":"ART","art-0874":"ART","art-0875":"ART","art-0876":"ART","art-0877":"ART","art-0878":"ART","art-0879":"ART","art-0880":"ART","art-0881":"ART","art-0882":"ART","art-0883":"ART","art-0884":"ART","art-0885":"ART","art-0886":"ART","art-0887":"ART","art-0888":"ART","art-0889":"ART","art-0890":"ART","art-0891":"ART","art-0892":"ART","art-0893":"ART","art-0894":"ART","art-0895":"ART","art-0896":"ART","art-0897":"ART","art-0898":"ART","art-0899":"ART","art-0900":"ART","art-0901":"ART","art-0902":"ART","art-0903":"ART","art-0904":"ART","art-0905":"ART","art-0906":"ART","art-0907":"ART","art-0908":"ART","art-0909":"ART","art-0910":"ART","art-0911":"ART","art-0912":"ART","art-0913":"ART","art-0914":"ART","art-0915":"ART","art-0916":"ART","art-0917":"ART","art-0918":"ART","art-0919":"ART","art-0920":"ART","art-0921":"ART","art-0922":"ART","art-0923":"ART","art-0924":"ART","art-0925":"ART","art-0926":"ART","art-0927":"ART","art-0928":"ART","art-0929":"ART","art-0930":"ART","art-0931":"ART","art-0932":"ART","art-0933":"ART","art-0934":"ART","art-0935":"ART","art-0936":"ART","art-0937":"ART","art-0938":"ART","art-0939":"ART","art-0940":"ART","art-0941":"ART","art-0942":"ART","art-0943":"ART","art-0944":"ART","art-0945":"ART","art-0946":"ART","art-0947":"ART","art-0948":"ART","art-0949":"ART","art-0950":"ART","art-0951":"ART","art-0952":"ART","art-0953":"ART","art-0954":"ART","art-0955":"ART","art-0956":"ART","art-0957":"ART","art-0958":"ART","art-0959":"ART","art-0960":"ART","art-0961":"ART","art-0962":"ART","art-0963":"ART","art-0964":"ART","art-0965":"ART","art-0966":"ART","art-0967":"ART","art-0968":"ART","art-0969":"ART","art-0970":"ART","art-0971":"ART","art-0972":"ART","art-0973":"ART","art-0974":"ART","art-0975":"ART","art-0976":"ART","art-0977":"ART","art-0978":"ART","art-0979":"ART","art-0980":"ART","art-0981":"ART","art-0982":"ART","art-0983":"ART","art-0984":"ART","art-0985":"ART","art-0986":"ART","art-0987":"ART","art-0988":"ART","art-0989":"ART","art-0990":"ART","art-0991":"ART","art-0992":"ART","art-0993":"ART","art-0994":"ART","art-0995":"ART","art-0996":"ART","art-0997":"ART","art-0998":"ART","art-0999":"ART","art-1000":"ART","art-1001":"ART","art-1002":"ART","art-1003":"ART","art-1004":"ART","art-1005":"ART","art-1006":"ART","art-1007":"ART","art-1008":"ART","art-1009":"ART","art-1010":"ART","art-1011":"ART","art-1012":"ART","art-1013":"ART","art-1014":"ART","art-1015":"ART","art-1016":"ART","art-1017":"ART","art-1018":"ART","art-1019":"ART","art-1020":"ART","art-1021":"ART","art-1022":"ART","art-1023":"ART","art-1024":"ART","art-1025":"ART","art-1026":"ART","art-1027":"ART","art-1028":"ART","art-1029":"ART","art-1030":"ART","art-1031":"ART","art-1032":"ART","art-1033":"ART","art-1034":"ART","art-1035":"ART","art-1036":"ART","art-1037":"ART","art-1038":"ART","art-1039":"ART","art-1040":"ART","art-1041":"ART","art-1042":"ART","art-1043":"ART","art-1044":"ART","art-1045":"ART","art-1046":"ART","art-1047":"ART","art-1048":"ART","art-1049":"ART","art-1050":"ART","bb-read-a01":"ENG","bb-read-a02":"ENG","bb-read-a03":"ENG","bb-read-a04":"ENG","bb-read-a05":"ENG","bb-read-a06":"ENG","bb-read-a07":"ENG","bb-read-a08":"ENG","bb-read-a09":"ENG","bb-read-a10":"ENG","bb-read-a11":"ENG","bb-read-a12":"ENG","bb-read-a13":"ENG","bb-read-a14":"ENG","bb-read-a15":"ENG","bb-read-a16":"ENG","bb-read-a17":"ENG","bb-read-a18":"ENG","bb-read-a19":"ENG","bb-read-a20":"ENG","bb-read-a21":"ENG","bb-read-a22":"ENG","bb-read-a23":"ENG","novel-shop":"ENG","novel-copy":"ENG","novel-faith":"ENG","novel-creation":"ENG","novel-shelley":"ENG","bb-study-ma-01":"MAT","bb-study-ma-02":"MAT","bb-study-ma-03":"MAT","bb-study-ma-04":"MAT","bb-study-ma-05":"MAT","bb-study-ma-06":"MAT","bb-study-ma-07":"MAT","bb-study-ma-08":"MAT","bb-study-ma-09":"MAT","bb-study-ma-10":"MAT","bb-study-ma-11":"MAT","bb-study-ma-12":"MAT","bb-study-en-01":"ENG","bb-study-en-02":"ENG","bb-study-en-03":"ENG","bb-study-en-04":"ENG","bb-study-en-05":"ENG","bb-study-en-06":"ENG","bb-study-en-07":"ENG","bb-study-en-08":"ENG","bb-study-en-09":"ENG","bb-study-en-10":"ENG","bb-study-en-11":"ENG","bb-study-en-12":"ENG","bb-study-es-01":"ESL","bb-study-es-02":"ESL","bb-study-es-03":"ESL","bb-study-es-04":"ESL","bb-study-es-05":"ESL","bb-study-es-06":"ESL","bb-study-es-07":"ESL","bb-study-es-08":"ESL","bb-study-es-09":"ESL","bb-study-es-10":"ESL","bb-study-es-11":"ESL","bb-study-es-12":"ESL","bb-study-ge-01":"GEO","bb-study-ge-02":"GEO","bb-study-ge-03":"GEO","bb-study-ge-04":"GEO","bb-study-ge-05":"GEO","bb-study-ge-06":"GEO","bb-study-ge-07":"GEO","bb-study-ge-08":"GEO","bb-study-ge-09":"GEO","bb-study-ge-10":"GEO","bb-study-ge-11":"GEO","bb-study-ge-12":"GEO","bb-study-sc-01":"SCI","bb-study-sc-02":"SCI","bb-study-sc-03":"SCI","bb-study-sc-04":"SCI","bb-study-sc-05":"SCI","bb-study-sc-06":"SCI","bb-study-sc-07":"SCI","bb-study-sc-08":"SCI","bb-study-sc-09":"SCI","bb-study-sc-10":"SCI","bb-study-sc-11":"SCI","bb-study-sc-12":"SCI","bb-study-hi-01":"HIS","bb-study-hi-02":"HIS","bb-study-hi-03":"HIS","bb-study-hi-04":"HIS","bb-study-hi-05":"HIS","bb-study-hi-06":"HIS","bb-study-hi-07":"HIS","bb-study-hi-08":"HIS","bb-study-hi-09":"HIS","bb-study-hi-10":"HIS","bb-study-hi-11":"HIS","bb-study-hi-12":"HIS","bb-study-ms-01":"MED","bb-study-ms-02":"MED","bb-study-ms-03":"MED","bb-study-ms-04":"MED","bb-study-ms-05":"MED","bb-study-ms-06":"MED","bb-study-ms-07":"MED","bb-study-ms-08":"MED","bb-study-ms-09":"MED","bb-study-ms-10":"MED","bb-study-ms-11":"MED","bb-study-ms-12":"MED","bb-study-ph-01":"PHI","bb-study-ph-02":"PHI","bb-study-ph-03":"PHI","bb-study-ph-04":"PHI","bb-study-ph-05":"PHI","bb-study-ph-06":"PHI","bb-study-ph-07":"PHI","bb-study-ph-08":"PHI","bb-study-ph-09":"PHI","bb-study-ph-10":"PHI","bb-study-ph-11":"PHI","bb-study-ph-12":"PHI","bb-study-la-01":"LAW","bb-study-la-02":"LAW","bb-study-la-03":"LAW","bb-study-la-04":"LAW","bb-study-la-05":"LAW","bb-study-la-06":"LAW","bb-study-la-07":"LAW","bb-study-la-08":"LAW","bb-study-la-09":"LAW","bb-study-la-10":"LAW","bb-study-la-11":"LAW","bb-study-la-12":"LAW","bb-study-so-01":"SOC","bb-study-so-02":"SOC","bb-study-so-03":"SOC","bb-study-so-04":"SOC","bb-study-so-05":"SOC","bb-study-so-06":"SOC","bb-study-so-07":"SOC","bb-study-so-08":"SOC","bb-study-so-09":"SOC","bb-study-so-10":"SOC","bb-study-so-11":"SOC","bb-study-so-12":"SOC","bb-study-ec-01":"BUS","bb-study-ec-02":"BUS","bb-study-ec-03":"BUS","bb-study-ec-04":"BUS","bb-study-ec-05":"BUS","bb-study-ec-06":"BUS","bb-study-ec-07":"BUS","bb-study-ec-08":"BUS","bb-study-ec-09":"BUS","bb-study-ec-10":"BUS","bb-study-ec-11":"BUS","bb-study-ec-12":"BUS","bb-study-ci-01":"CIV","bb-study-ci-02":"CIV","bb-study-ci-03":"CIV","bb-study-ci-04":"CIV","bb-study-ci-05":"CIV","bb-study-ci-06":"CIV","bb-study-ci-07":"CIV","bb-study-ci-08":"CIV","bb-study-ci-09":"CIV","bb-study-ci-10":"CIV","bb-study-ci-11":"CIV","bb-study-ci-12":"CIV","bb-study-ar-01":"ART","bb-study-ar-02":"ART","bb-study-ar-03":"ART","bb-study-ar-04":"ART","bb-study-ar-05":"ART","bb-study-ar-06":"ART","bb-study-ar-07":"ART","bb-study-ar-08":"ART","bb-study-ar-09":"ART","bb-study-ar-10":"ART","bb-study-ar-11":"ART","bb-study-ar-12":"ART","bb-study-co-01":"CMP","bb-study-co-02":"CMP","bb-study-co-03":"CMP","bb-study-co-04":"CMP","bb-study-co-05":"CMP","bb-study-co-06":"CMP","bb-study-co-07":"CMP","bb-study-co-08":"CMP","bb-study-co-09":"CMP","bb-study-co-10":"CMP","bb-study-co-11":"CMP","bb-study-co-12":"CMP","bb-study-mu-01":"MUS","bb-study-mu-02":"MUS","bb-study-mu-03":"MUS","bb-study-mu-04":"MUS","bb-study-mu-05":"MUS","bb-study-mu-06":"MUS","bb-study-mu-07":"MUS","bb-study-mu-08":"MUS","bb-study-mu-09":"MUS","bb-study-mu-10":"MUS","bb-study-mu-11":"MUS","bb-study-mu-12":"MUS","bb-study-de-01":"DES","bb-study-de-02":"DES","bb-study-de-03":"DES","bb-study-de-04":"DES","bb-study-de-05":"DES","bb-study-de-06":"DES","bb-study-de-07":"DES","bb-study-de-08":"DES","bb-study-de-09":"DES","bb-study-de-10":"DES","bb-study-de-11":"DES","bb-study-de-12":"DES"}
const petObject = x => !!x && typeof x === 'object' && !Array.isArray(x)
const petHeroKey = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(id)
async function petAccount(store, who, hero, input, grants, save) {
  if (!hero || !petHeroKey(hero.id) || input.actor !== who ||
      (input.who !== undefined && input.who !== who)) throw petError(403, petDenied)
  const key = 'bb-pet-v1-' + who
  const saved = await store.getWithMetadata(key, { type: 'json', consistency: 'strong' })
  const bank = saved ? saved.data : { schema: 1, heroes: {} }
  if ((saved && !saved.etag) || bank?.schema !== 1 || !petObject(bank.heroes)) throw Error('Unavailable pets')
  const redeemed = new Set()
  for (const [id, item] of Object.entries(bank.heroes)) {
    if (!petHeroKey(id) || !Number.isSafeInteger(item?.rev) || item.rev < 1 ||
        !petObject(item.pet?.look) || !Array.isArray(item.pet.claims) ||
        typeof item.pet.spent !== 'boolean' || !Number.isSafeInteger(item.pet.meals) ||
        item.pet.meals < 0 || item.pet.meals > 2 + item.pet.claims.length * 5) throw Error('Unavailable pet')
    for (const c of item.pet.claims) {
      if (!c || typeof c.task !== 'string' || c.units !== 5 || redeemed.has(c.task)) throw Error('Unavailable rewards')
      redeemed.add(c.task)
    }
  }
  for(const task of store.otherRewards||[])redeemed.add(task)
  const entry = Object.hasOwn(bank.heroes, hero.id) ? bank.heroes[hero.id] : null
  const rev = entry?.rev ?? 0
  const now = Date.now()
  const change = input.action === 'petAct'
  const op = change ? input.op : ''
  if (change && input.rev !== rev) throw petError(409, petConflict)
  let pet = petRules.restore(entry?.pet, now)
  let offset = entry?.offset || 0
  if (change && op !== 'claim') {
    // Deliberately no user-supplied balances, history, clocks or snapshots.
    try {
      pet = petRules.act(pet, { op, look: input.look, battle: input.battle }, now)
    } catch (error) { throw petError(400, error.message) }
  }
  if (op === 'claim' && (!pet || typeof input.task !== 'string' || !input.task || input.task.length > 80))
    throw petError(400, petPending)
  let dirty = change && op !== 'claim'
  if (pet && (!change || op === 'adopt' || op === 'claim')) {
    const task = op === 'claim' ? input.task : ''
    if (task && redeemed.has(task) && !pet.claims.some(c => c.task === task)) throw petError(400, petPending)
    const fresh = await grants({ task, redeemed, offset })
    if (task && !redeemed.has(task) && !fresh.claims.some(c => c.task === task)) throw petError(400, petPending)
    if (fresh.claims.length) {
      pet = petRules.creditMany(pet, fresh.claims, now)
      dirty = true
    }
    offset = fresh.offset ?? offset
  }
  const nextRev = rev + (dirty ? 1 : 0)
  if (dirty || offset !== (entry?.offset || 0)) {
    if (!Number.isSafeInteger(nextRev) || !pet) throw Error('Unavailable pet revision')
    bank.heroes[hero.id] = { rev: nextRev, pet, offset }
    const guard = saved ? { onlyIfMatch: saved.etag } : { onlyIfNew: true }
    const receipt = await save(key, bank, guard)
    if (!receipt.modified) throw petError(409, petConflict)
    if (!receipt.etag) throw Error('Missing pet receipt')
  }
  return { who, hero: hero.id, rev: nextRev, pet, ...(offset ? { moreRewardsToCheck: true } : {}) }
}
const petError = (status, message) => new Problem(status, message)
function ledgerGrants(doc, hero, user, { task, redeemed }) {
  const claims = []
  for (const row of doc.work) {
    if (row.hero !== hero.id || row.kind !== 'task' || !row.accepted?.tablet?.checked ||
        row.priorAward || row.accepted.withdrawn ||
        !known(tasks, row.id) || (task && task !== row.id) || redeemed.has(row.id)) continue
    if (flagged(row.id, tasks[row.id]) && !(adult(user) && hero.edition === 'teen')) continue
    claims.push({ task: row.id, subject: petSubjectNames[petSubjects[row.id]] || tasks[row.id].subject || '',
      skill: tasks[row.id].targets, units: 5 })
  }
  return { claims }
}
