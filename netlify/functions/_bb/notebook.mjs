// Private image data stays outside the account sheet and review history. Only
// active references in the conditional player record grant retrieval rights.
import {createHash,randomUUID} from 'node:crypto'
import decode from './vendor/jpeg-decoder.cjs'
const marker='data:image/jpeg;base64,'
const maxImage=640*1024,maxBytes=3*1024*1024,maxPages=10
const key=(who,id)=>'notebook/'+who+'/'+id
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const strong={type:'json',consistency:'strong'}

// Keep a single baseline canvas JPEG, stripping EXIF/GPS, comments and other
// application metadata. Refuse non-image bytes, oversized or malformed frames.
export function cleanPage(photo,check){
  const bad='Choose a readable photo of the page and try again.'
  check(typeof photo==='string'&&photo.startsWith(marker)&&photo.length<=marker.length+4*Math.ceil(maxImage/3),bad)
  const encoded=photo.slice(marker.length)
  const b=Buffer.from(encoded,'base64')
  check(b.length>20&&b.length<=maxImage&&b.toString('base64')===encoded&&b.readUInt16BE(0)===0xffd8,bad)
  let width=0,height=0,seen=false,pos=2
  const parts=[b.subarray(0,2)]
  while(pos+3<b.length){
    check(b[pos]===255,bad)
    const code=b[pos+1],length=b.readUInt16BE(pos+2),end=pos+2+length
    check(length>=2&&end<=b.length,bad)
    if(code===0xc0){
      check(!width&&length>=11&&b[pos+4]===8,bad)
      height=b.readUInt16BE(pos+5);width=b.readUInt16BE(pos+7)
      const components=b[pos+9]
      check((components===1||components===3)&&length===8+components*3&&width&&height&&width<=2400&&height<=2400,bad)
      for(let j=0;j<components;j++)check([17,18,33,34].includes(b[pos+11+j*3]),bad)
    }else if(code===0xda){
      check(width&&height&&length>=8&&end<b.length-2,bad)
      for(let i=end;i<b.length-2;i++)if(b[i]===255){
        const n=b[++i];check(n===0||(n>=208&&n<=215),bad)
      }
      check(b.readUInt16BE(b.length-2)===0xffd9,bad)
      parts.push(b.subarray(pos));seen=true;break
    }else if((code>=224&&code<=239)||code===254){pos=end;continue}
    else check([0xc4,0xdb,0xdd].includes(code),bad)
    parts.push(b.subarray(pos,end));pos=end
  }
  check(seen,bad)
  const data=Buffer.concat(parts)
  try{
    const result=decode(data,{tolerantDecoding:false,maxResolutionInMP:6,maxMemoryUsageInMB:128,useTArray:true,formatAsRGBA:false})
    check(result.width===width&&result.height===height,bad)
  }catch{check(false,bad)}
  return {photo:marker+data.toString('base64'),bytes:data.length,hash:digest(data),width,height}
}
const pages=(doc,hero,task)=>(doc.notebook||[]).filter(p=>p.hero===hero&&p.task===task)
const work=(doc,hero,task)=>doc.work.find(r=>r.kind==='task'&&r.hero===hero&&r.task===task)
const matches=(row,revision,group)=>!!(row&&revision&&group&&row.group===group&&row.photoRoster===revision)
export function canOpenPages(row,revision,group){
  return !row.photoWithdrawn&&(!row.photoRefs?.length||matches(row,revision,group))
}
async function fetchPage(store,who,p,shared,check){
  const value=await store.get(key(who,p.id),strong)
  // The player index is the committed record. Verify the actual JPEG against
  // that record even when the blob still carries the expected metadata.
  const missing='This notebook page could not be verified. Refresh the notebook before continuing.'
  check(value&&['id','hero','task','slot','bytes','width','height','hash'].every(k=>value[k]===p[k])&&
    Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=maxImage&&
    typeof value.photo==='string'&&value.photo.startsWith(marker)&&
    value.photo.length===marker.length+4*Math.ceil(p.bytes/3),missing,503)
  const encoded=value.photo.slice(marker.length)
  const bytes=Buffer.from(encoded,'base64')
  check(bytes.length===p.bytes&&bytes.toString('base64')===encoded&&digest(bytes)===p.hash,missing,503)
  return {slot:p.slot,id:p.id,label:p.label,at:p.at,photo:value.photo,shared}
}
export async function verifySelection(store,who,photos,check){
  await Promise.all(photos.map(p=>fetchPage(store,who,p,false,check)))
}
export async function submittedPages(store,who,doc,row,revision,group,check){
  if(!row.photoRefs?.length||!canOpenPages(row,revision,group))return []
  const owned=pages(doc,row.hero,row.task)
  const shared=row.photoRefs.map(id=>owned.find(p=>p.id===id))
  const changed='A shared page changed. Refresh the review.'
  // Returned or assessed work can have fewer pages after an owner deletion.
  // The remaining pages must still be among the originally disclosed images.
  check(shared.length===row.photoCount&&shared.length<=maxPages&&new Set(row.photoRefs).size===shared.length&&
    Array.isArray(row.photoHashes)&&shared.every(p=>p&&row.photoHashes.includes(p.hash))&&
    new Set(shared.map(p=>p.hash)).size===shared.length&&
    (row.status!=='pending'||row.photoHashes.length===shared.length),changed,409)
  const result=await Promise.all(shared.map(p=>fetchPage(store,who,p,true,check)))
  // A withdrawal can commit while a guide is waiting for the image data.
  const latest=await store.getWithMetadata('players/'+who,strong)
  check(latest?.etag&&latest.data?.version===doc.version,changed,409)
  return result
}
export function selection(doc,input,revision,check){
  const ids=input.photoIds
  if(ids===undefined)return []
  check(input.action==='submit'&&revision,'Your guide needs to confirm the class roster before you can share notebook photos.',403)
  check(Array.isArray(ids)&&ids.length>0&&ids.length<=maxPages&&new Set(ids).size===ids.length,'Select your saved photos first.')
  const owned=pages(doc,input.hero,input.task)
  const selected=ids.map(id=>owned.find(p=>p.id===id))
  check(selected.every(Boolean),'A selected photo is no longer saved here. Refresh the notebook.',409)
  return selected
}
export function clearShared(row){
  for(const k of ['photoRefs','photoCount','photoRoster','photoWithdrawn','photoHashes'])delete row[k]
}
export function setShared(row,selected,revision){
  clearShared(row)
  if(!selected.length)return
  row.photoRefs=selected.map(p=>p.id);row.photoCount=selected.length
  row.photoHashes=selected.map(p=>p.hash)
  row.photoRoster=revision
}
export function notebookIndex(doc,who,tasks,allow){
  const byTask=new Map()
  for(const p of doc.notebook||[]){
    if(!allow(p.task,p.hero))continue
    const k=p.hero+'|'+p.task
    let item=byTask.get(k)
    if(!item){
      item={task:p.task,hero:p.hero,title:tasks[p.task].task,count:0,at:p.at,status:work(doc,p.hero,p.task)?.status||'private'}
      byTask.set(k,item)
    }
    if(p.at>item.at)item.at=p.at
    item.count++
  }
  return {who,version:doc.version,notebooks:[...byTask.values()].sort((a,b)=>b.at.localeCompare(a.at))}
}
export async function notebookAction({store,doc,who,input,etag,revision,group,check,plain,stale,event,canRead}){
  const {task,hero,action,slot}=input
  const row=work(doc,hero,task)
  const listing=()=>pages(doc,hero,task)
  async function result(){
    const photos=await Promise.all((canRead?listing():[]).map(p=>fetchPage(store,who,p,
      matches(row,revision,group)&&row.photoRefs?.includes(p.id)===true,check)))
    return {who,version:doc.version,hero,task,status:row?.status||'private',canWithdraw:!!row?.photoRefs?.length,photos}
  }
  if(action==='notebookList')return result()
  check(input.version===doc.version&&etag,stale,409)
  const at=new Date().toISOString()
  let discard=null,added=null
  const owner='players/'+who
  // Only this request can introduce its random page ID. Treat a malformed
  // owner record or an outstanding guide reference as a reason to keep it.
  function unreferenced(latest,id){
    const current=latest?.data
    return latest?.etag&&Number.isSafeInteger(current?.version)&&Array.isArray(current.heroes)&&
      Array.isArray(current.work)&&current.work.every(r=>r&&(r.photoRefs===undefined||
        Array.isArray(r.photoRefs)&&!r.photoRefs.includes(id)))&&
      (current.notebook===undefined||Array.isArray(current.notebook)&&
        current.notebook.every(p=>p&&typeof p.id==='string'&&p.id!==id))
  }
  async function abandon(p){
    // A missing upload acknowledgement is ambiguous. Confirm the exact
    // staged bytes before removing a blob whose receipt we never saw.
    await verifySelection(store,who,[p],check)
    const latest=await store.getWithMetadata(owner,strong)
    if(unreferenced(latest,p.id))await store.delete(key(who,p.id))
  }
  if(action==='notebookWithdraw'){
    check(row&&row.photoRefs?.length,'There are no shared photos for this assignment.',409)
    if(row.status==='pending'){
      row.status='returned';row.at=at
      row.history=await event(store,who,{at,decision:'unshare',previous:row.history,submission:row.submission})
      row.photoWithdrawn=true
    }
    delete row.photoRefs;delete row.photoRoster;delete row.photoCount
  }else{
    check(typeof slot==='string'&&/^[a-zA-Z0-9_.:-]{1,84}$/.test(slot),'Choose a notebook space on this page.')
    const all=listing(),old=all.find(p=>p.slot===slot)
    if(input.expectedPageId!==undefined)check(input.expectedPageId===(old?.id||null),stale,409)
    const shared=old&&row?.photoRefs?.includes(old.id)
    check(!(shared&&row.status==='pending'),'Withdraw the shared photos before changing a page under review.',409)
    if(old){
      // Refuse ambiguous replacements. A duplicate ID can otherwise remove a
      // different assignment's image, or leave another slot pointing nowhere.
      check(all.filter(p=>p.slot===slot).length===1&&doc.notebook.filter(p=>p.id===old.id).length===1,
        'The saved page references need to be checked before editing this slot.',503)
      discard=old.id
      doc.notebook=doc.notebook.filter(p=>p!==old)
      if(shared){
        row.photoRefs=row.photoRefs.filter(id=>id!==old.id);row.photoCount=row.photoRefs.length
      }
    }
    if(action==='notebookSave'){
      const label=plain(input.label,100)||'Notebook page'
      const {photo,...meta}=cleanPage(input.photo,check)
      const kept=listing()
      check(kept.length<maxPages,'This assignment holds ten photos. Replace or remove a page first.',413)
      check(kept.reduce((n,p)=>n+p.bytes,meta.bytes)<=maxBytes,'These photos together exceed 3 MiB. Choose a smaller photo or remove a page.',413)
      doc.notebook??=[]
      check(doc.notebook.length<5000,'The notebook is full. Remove unused pages before adding another.',413)
      const p={id:randomUUID(),hero,task,slot,label,at,...meta}
      let saved
      try{
        saved=await store.setJSON(key(who,p.id),{...p,photo},{onlyIfNew:true})
        check(saved?.modified===true&&saved.etag,'Could not verify this photo save. Refresh the notebook.',503)
      }catch(error){
        if(saved?.modified!==false)await abandon(p).catch(()=>{})
        throw error
      }
      // Read the staged upload before making a replacement visible. The old
      // photo is still live if the new bytes are missing or unreadable.
      try{await verifySelection(store,who,[p],check)}
      catch(error){await store.delete(key(who,p.id));throw error}
      doc.notebook.push(p);added=p
    }else check(action==='notebookDelete'&&old,'That notebook page was not found.',404)
  }
  // The conditional owner write commits the new set of page references.
  doc.version++
  // A successful write can lose its acknowledgement or look like a stale
  // retry. Bind retirement of the former page to *this* committed change.
  if(discard)doc.lastNotebookChange=randomUUID()
  async function retire(latest){
    const current=latest?.data
    if(!discard||!unreferenced(latest,discard)||!Array.isArray(current.notebook)||
       latest.etag===etag||current.version!==doc.version||
       current.lastNotebookChange!==doc.lastNotebookChange)return false
    if(added){
      const replacement=current.notebook.find(p=>p.id===added.id)
      if(!replacement||!['hero','task','slot','hash','bytes','width','height'].every(k=>replacement[k]===added[k]))return false
      await verifySelection(store,who,[replacement],check)
    }
    await store.delete(key(who,discard))
    return true
  }
  let saved
  try{
    saved=await store.setJSON(owner,doc,{onlyIfMatch:etag})
    check(saved?.modified!==false,stale,409)
    check(saved?.modified===true&&saved.etag,'Could not verify the save. Refresh your notebook.',503)
  }catch(error){
    // Reconcile only decisive outcomes. A timed-out write might still commit
    // later, so never reclaim its staged page on a timeout alone.
    try{
      const latest=await store.getWithMetadata(owner,strong)
      if(discard)await retire(latest)
      if(saved?.modified===false&&added&&unreferenced(latest,added.id))
        await store.delete(key(who,added.id))
    }catch{/* Preserve the original error and keep unverified pages. */}
    throw error
  }
  if(discard)check(await retire(await store.getWithMetadata(owner,strong)),
    'Could not verify the page change. Refresh your notebook.',503)
  return result()
}
