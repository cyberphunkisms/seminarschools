// One server identity, two existing storage namespaces. Only the player ledger
// scores assignments. Never infer common work from text, name, time or grade.
import {adult} from './access.mjs'
import {participantKey} from './review-scope.mjs'
import {schoolKey,readSchool,schoolRun,earlierPages} from './school.mjs'
import {Problem,operate,readPlayer} from './ledger.mjs'
import {petStores} from './pet-bank.mjs'

const stale=()=>{throw new Problem(409,'Your account or earlier work changed. Keep a copy and reopen it.')}
const token=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(x)
const receive=async response=>{
 const data=await response.json()
 if(!response.ok)throw new Problem(response.status,data.error)
 return data
}
const ok=data=>Response.json(data,{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
const pet=act=>act==='petLoad'||act==='petAct'
const old=act=>['earlierWork','earlierJourney','linkHero'].includes(act)
const teacher=act=>['inspect','inbox','review','guideHistory','reconcileReading'].includes(act)
export function validateView(view,user,input){
 if(view!=='ledger'&&view!=='school')throw new Problem(409,'This page needs the current account connection. Keep a copy of any draft and reopen the page.')
 if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw new Problem(400,'Check the account request.')
 const expected=view==='school'?schoolKey(user.id):participantKey(user.id)
 if((input.action!=='load'||input.actor!==undefined)&&input.actor!==expected)stale()
 if(input.who!==undefined&&!teacher(input.action)&&input.who!==expected){
   if(pet(input.action))throw new Problem(403,'Choose your own saved character.')
   stale()
 }
}
// No request can supply server stores, trusted rosters or a source snapshot.
// Returns a Response for either interface so review conflict codes survive.
export async function runAccount(ledger,school,user,input,admission,view){
 validateView(view,user,input)
 const member=participantKey(user.id),owner=schoolKey(user.id),act=input.action
 let source,conflicts
 if(pet(act)||old(act)){
  if(old(act)&&(view!=='ledger'||input.who!==member))stale()
  const {doc}=await readPlayer(ledger,member)
  const links=doc.previousHeroes||[]
  if(pet(act)){
   const pair=await petStores(ledger,school,member,owner,links,input.hero)
   ledger=pair.ledger
   school=pair.school
   if(pair.conflicts.duplicateTasks||pair.conflicts.pairedPets)conflicts=pair.conflicts
  }else{
   const {book}=await readSchool(school,owner)
   if(links.some(l=>!book.heroes.some(h=>h.id===l.from)))throw new Problem(503,'The earlier character list could not be verified.')
   if(act==='earlierWork')return ok({who:member,previous:earlierPages(book,adult(user)),links:links.map(({from,to})=>({from,to}))})
   const original=book.heroes.find(h=>h.id===input.hero)
   if(!original||!token(original.id))throw new Problem(404,'Choose a character from your earlier notebook.')
   if(act==='earlierJourney'){
    const {hero,revision,practice,at}=await receive(await schoolRun(school,user,{action:'journeyLoad',actor:owner,version:book.version,hero:original.id}))
    return ok({who:member,hero,revision,practice,at})
   }
   if(input.sourceVersion!==book.version)stale()
   source={hero:original,version:book.version}
  }
 }
 if(view==='school'){
  const response=await schoolRun(school,user,input)
  if(conflicts&&response.ok)return ok({...await response.json(),petConflicts:conflicts})
  return response
 }
 const result=await operate(ledger,user,input,admission.groups,admission.revision,source)
 return ok(conflicts?{...result,petConflicts:conflicts}:result)
}
