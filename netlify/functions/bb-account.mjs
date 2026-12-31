import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'
import { accountAdmission } from './_bb/enrolment.mjs'
import { Problem } from './_bb/ledger.mjs'
import { runAccount,validateView } from './_bb/merge.mjs'
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
const maxJourney=2*1024*1024+4096
function adapter(blobs){
 return {
  get:(...a)=>blobs.get(...a),
  delete:key=>blobs.delete(key),
  async getWithMetadata(...a){
   const row=await blobs.getWithMetadata(...a)
   if(row!==null&&(!row||typeof row.etag!=='string'||!row.etag.trim()||row.etag==='*'||/[\r\n]/.test(row.etag)||!Object.hasOwn(row,'data')))throw Error('Unverified record')
   return row
  },
  list:(...a)=>blobs.list(...a),
  async set(key,raw,guards){
   if(!guards||!(guards.onlyIfNew===true||typeof guards.onlyIfMatch==='string'&&guards.onlyIfMatch.trim()&&guards.onlyIfMatch!=='*'))throw Error('Missing write condition')
   // The pinned SDK setJSON does not forward both conditions reliably.
   const saved=await blobs.set(key,raw,guards)
   if(saved?.modified!==false&&(saved?.modified!==true||typeof saved.etag!=='string'||!saved.etag.trim()||saved.etag===guards.onlyIfMatch))throw Error('No commit receipt')
   return saved
  },
  async setJSON(key,value,guards){return this.set(key,JSON.stringify(value),guards)}
 }
}
export default async function account(request,context){
 if(request.method!=='POST')return reply(405,{error:'Use POST.'})
 const headers=request.headers
 if(headers.get('origin')!==new URL(request.url).origin||headers.get('x-bb-client')!=='account-v1'||
    headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
   return reply(403,{code:'request_check',error:'The account connection could not be verified. You can still create a guest character.'})
 try{
  const user=await getUser()
  if(typeof user?.id!=='string'||!user.id.trim())return reply(401,{error:'Sign in to continue.'})
  const admission=accountAdmission(user)
  if(!admission)return reply(403,{code:'unapproved',error:'Your account still needs school approval. If you are under 18, have your parent or guardian speak to your guide. You can keep playing as a guest.'})
  const view=headers.get('x-bb-view')
  const max=view==='school'?maxJourney:900000
  const large=()=>reply(413,{error:'Keep a copy on your device. This save is too large.'})
  if(Number(headers.get('content-length'))>max)return large()
  const raw=await request.text()
  const bytes=Buffer.byteLength(raw)
  if(bytes>max)return large()
  let input
  try{input=JSON.parse(raw)}catch{return reply(400,{error:'Check the submission.'})}
  validateView(view,user,input)
  if(view==='school'?(!['journeyLoad','journeySave','journeyErase'].includes(input.action)&&bytes>130000):
      input.action!=='notebookSave'&&raw.length>300000)return large()
  const production=(context?.deploy?.context||process.env.CONTEXT)==='production'
  const id=String(context?.deploy?.id||'local')
  const open=name=>adapter(getStore({name,consistency:'strong'}))
  const ledger=open(production?'bb-players-v1':'bb-preview-'+id.slice(0,42))
  const school=open(production?'student-notebook-v1':'notebook-test-'+id.replace(/[^A-Za-z0-9-]/g,'').slice(0,48))
  return await runAccount(ledger,school,user,input,admission,view)
 }catch(e){
  if(e instanceof Problem)return reply(e.status,{error:e.message})
  return reply(503,{error:'Could not verify this save. Keep your work and refresh your account before trying again.'})
 }
}

export const config = {path:'/api/bb-account'}
