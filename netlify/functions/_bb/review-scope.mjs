// Only trusted service code may supply rosters. Never source them from an incoming
// request, profile metadata, task fields or a previously cached authorisation.
import {createHash} from 'node:crypto'
import {adult,hasRole} from './access.mjs'
export const participantKey=id=>createHash('sha256').update('seminar-schools/bb/v1/'+id).digest('hex').slice(0,32)
export function reviewScope(user,groups){
 const assigned=new Map(),teaches=new Set()
 if(groups&&typeof groups==='object'&&!Array.isArray(groups)){
  for(const [group,members] of Object.entries(groups)){
   if(!/^bb-class-[a-z0-9][a-z0-9-]{0,47}$/.test(group)||!Array.isArray(members)||
       !members.every(x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x))){
    assigned.clear();teaches.clear();break
   }
   if(adult(user)&&hasRole(user,'bb-guide')&&hasRole(user,group))teaches.add(group)
   for(const who of new Set(members)){
    // One active review class per learner in this version. Ambiguous mappings
    // confer no rights. A move does not silently grant access to past records.
    assigned.set(who,assigned.has(who)?null:group)
   }
  }
 }
 const groupOf=who=>assigned.get(who)||null
 const canReview=who=>teaches.has(groupOf(who))
 return {isGuide:teaches.size>0,groupOf,canReview}
}
export function hostedGroups(){
 try{return JSON.parse(process.env.BB_REVIEW_GROUPS||'{}')}catch{return {}}
}
