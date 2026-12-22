// The school supplies these decisions outside the public account surface.
// This module checks consistency. It cannot itself establish age, consent or guide status.
import {approved} from './access.mjs'
import {createHash,randomUUID} from 'node:crypto'
import {participantKey,hostedGroups} from './review-scope.mjs'

const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const check=(ok,msg)=>{if(!ok)throw new Error(msg)}
const classRole=x=>typeof x==='string'&&/^bb-class-[a-z0-9][a-z0-9-]{0,47}$/.test(x)
const decision=x=>['verified','pending','withdrawn'].includes(x)
const kindRole=new Map([['younger','bb-guardian-approved'],['adult','bb-adult'],['guide','bb-guide']])
const whoKey=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x)
const only=(v,names)=>Object.keys(v).every(k=>names.includes(k))

// A compact plan includes no names, e-mail, guardian details, ages or birth dates.
// Keep verified accounts without a class out of the submission roster. An approved
// younger player can keep a character while the class assignment is being resolved.
export function readPlan(plan){
  check(Array.isArray(plan),'Choose a list of approved participants.')
  const roles=new Map(),groups=Object.create(null)
  for(const row of plan){
    check(Array.isArray(row)&&row.length>=2,'Check the plan format.')
    const [key,kind,...classes]=row
    check(whoKey(key)&&!roles.has(key)&&kindRole.has(kind),'Check the participant key and access type.')
    check(classes.every(classRole)&&new Set(classes).size===classes.length,'Check class assignments.')
    const guide=kind==='guide'
    check(guide?classes.length>=1:classes.length<=1,'A learner may have one review class. Assign each guide at least one class.')
    roles.set(key,[kindRole.get(kind),...(guide?classes:[])])
    if(guide)for(const c of classes)groups[c]??=[]
  }
  const waiting=[]
  for(const [key,kind,c] of plan){
    if(kind==='guide'||!c)continue
    if(groups[c])groups[c].push(key)
    else waiting.push(key)
  }
  return {roles,groups,waiting}
}

// Only called by the offline school-side preflight. No profile or request data.
export function preparePlan(list){
  check(Array.isArray(list),'Supply the school decision list.')
  const seen=new Set(),plan=[],withheld=[]
  for(const [index,row] of list.entries()){
    const at='Row '+(index+1)+'. '
    check(isRecord(row)&&only(row,['key','kind','school','guardian','classes']),at+'Use the decision fields only.')
    const {key,kind,school,guardian,classes}=row
    check(!seen.has(key)&&whoKey(key)&&kindRole.has(kind),at+'Check the key and account type.')
    seen.add(key)
    check(decision(school),at+'Record the school decision.')
    check(kind==='younger'?decision(guardian):guardian===undefined,at+'Check the guardian decision for this account type.')
    check(Array.isArray(classes)&&classes.every(classRole)&&new Set(classes).size===classes.length,at+'Check class assignments.')
    if(school!=='verified'||kind==='younger'&&guardian!=='verified'){
      withheld.push(key)
      continue
    }
    plan.push([key,kind,...classes])
  }
  const {roles,waiting}=readPlan(plan)
  return {plan,withheld,waiting,roles:Object.fromEntries(roles),revision:randomUUID()}
}

// A content hash alone cannot distinguish a class reassignment followed by
// a return to the same class. Each approved roster revision gets a fresh ID.
function admission(groups,source){
  const id=process.env.BB_ROSTER_REVISION
  const revision=typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)?
    createHash('sha256').update(JSON.stringify([id,source])).digest('hex'):null
  return {groups,revision}
}
export function accountAdmission(user){
  if(!approved(user))return null
  const source=process.env.BB_APPROVAL_PLAN
  if(source===undefined)return admission(hostedGroups(),process.env.BB_REVIEW_GROUPS) // Existing role + class configuration.
  // A configured plan is authoritative. Invalid data never restores legacy permissions.
  const {groups,roles}=readPlan(JSON.parse(source))
  const expected=roles.get(participantKey(user.id))
  const actual=new Set(user.roles.filter(role=>typeof role==='string'&&role.startsWith('bb-')))
  if(!expected||actual.size!==expected.length||!expected.every(r=>actual.has(r)))return null
  return admission(groups,source)
}
