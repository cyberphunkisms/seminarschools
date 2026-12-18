// Optional same-origin bridge for the hosted Module Multiverse.
// A school notebook holds practice. It cannot authorize XP or grade changes.
;(() => {
 'use strict'
 if (window.self !== window.top || !/^\/modules\/multiverse\/(?:index\.html)?$/.test(location.pathname) ||
     !window.isSecureContext || typeof render !== 'function' || !document.getElementById('head')) return
 const account='/bb/play/account/'
 const ticket='bb.multiverse.selected', lock='bb.signout.pending'
 const wrapper=document.createElement('aside')
 wrapper.id='mm-save'
 wrapper.setAttribute('aria-label','Saved characters and practice')
 wrapper.className='box noprint'
 wrapper.style.cssText='max-width:72rem;margin:.45rem auto;padding:.65rem 1rem;overflow-wrap:anywhere'
 wrapper.innerHTML='<details><summary>My BB character · Save or continue</summary><div class="row" id="mm-tools"></div><p role="status" id="mm-message" aria-live="polite"></p><small>Sign in, then choose Connect here. Saving copies your journey, including notes and local feedback, to the chosen character. Leave out private details. Only a guide can approve school XP.</small></details>'
 const head=document.getElementById('head')
 head.after(wrapper)
 const panel=wrapper.querySelector('details'), summary=wrapper.querySelector('summary')
 const tools=wrapper.querySelector('#mm-tools'), message=wrapper.querySelector('#mm-message')
 let book=null, hero=null, remote=null, active='', epoch=0, pending=false, controller, selected='', checkpoint='', paused=null
 const blankFilters=()=>({q:'',s:'',g:'',k:'',adult:false,pg:0})
 const say=s=>{message.textContent=s}
 const describe=h=>h.name+(h.role?' · '+h.role:'')
 const compactText=()=>JSON.stringify(S)
 const changedSinceSave=()=>active && checkpoint!==compactText()
 function guarded(){
  try{if(localStorage.getItem(lock)==='1')return true}catch{}
  try{return sessionStorage.getItem(lock)==='1'}catch{return false}
 }
 function readTicket(){
  try{
   const h=JSON.parse(sessionStorage.getItem(ticket))
   sessionStorage.removeItem(ticket)
   return h
  }catch{return null}
 }
 function inform(text){
  decisions.clear()
  markDecision()
  paused=null
  epoch++
  controller?.abort()
  pending=false
  if(active){
   keep=false
   S=empty()
   filter=blankFilters()
   if('speechSynthesis' in window)window.speechSynthesis.cancel()
   history.replaceState(null,'',location.pathname)
   render()
   document.querySelector('#announce').textContent=''
   document.querySelector('#pop').textContent=''
  }
  book=hero=remote=null
  active=selected=checkpoint=''
  draw()
  say(text)
 }
 function button(label,onClick){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  b.addEventListener('click',()=>run(onClick))
  tools.append(b)
 }
 function link(label,path){
  const a=document.createElement('a')
  a.href=path
  a.rel='noopener noreferrer'
  a.target='_blank'
  a.textContent=label+' ↗'
  tools.append(a)
 }
 // Sharing is independent of saving. Only the selected saved work goes to
 // the class. Advice and confirmations never alter the local XP calculation.
 const reviewPane=document.createElement('section')
 reviewPane.id='mm-review'
 panel.append(reviewPane)
 const clearReview=()=>reviewPane.replaceChildren()
 const put=(tag,text,parent=reviewPane)=>{
  const n=document.createElement(tag)
  n.textContent=text
  n.style.overflowWrap='anywhere'
  parent.append(n)
  return n
 }
 const control=(label,cb)=>{
  const el=put('button',label)
  el.type='button'
  el.addEventListener('click',()=>run(cb))
 }
 // Only a last-checked class state lives in memory. Do not store guide
 // comments, review codes or class judgements in the portable practice file.
 const decisions=new Map()
 function markDecision(){
  document.getElementById('mm-class-state')?.remove()
  if(!active||!book?.canSubmitReview||!decisions.size)return
  const main=document.getElementById('main')
  const anchor=now?main.querySelector('#credit'):['bag','tablet'].includes(host)?main.querySelector('h1'):null
  if(!anchor)return
  const rows=[...decisions].filter(([k])=>(!now||k===now)&&valid(k)&&allow(I[k]))
  if(!rows.length)return
  const section=document.createElement('section')
  section.className='box noprint'
  section.id='mm-class-state'
  put('strong','Class review · Last checked in this tab',section)
  for(const [k,decision] of rows){
   const row=put('p','',section)
   if(!now)put('a',I[k].title+' · ',row).href='#'+k
   row.append(decision)
  }
  put('small','This concerns the copy you shared. Your local practice stays separate. School XP is recorded separately. Open Review with my guide on the activity to check again.',section)
  const position=now?anchor:anchor.closest('.spread')||anchor
  position.after(section)
 }
 // Redraw after a route change, including a return from the Tablet.
 new MutationObserver(markDecision).observe(document.getElementById('main'),{childList:true})
 const turnCode=/[012]\/[\w-]+\/[a-z0-9]+\|(?:bare|gift|crew)\|(?:win|lost|wait)/i
 function relayTo(candidate,id){
  if(![0,1,2].includes(candidate?.way)||candidate.way!==get(id).way||typeof nextWorld!=='function')return ''
  const to=nextWorld(I[id])
  return valid(to)&&allow(I[to])&&(candidate.way!==2||!candidate.arrival||candidate.arrival===to)?to:''
 }
 const draftText=(candidate,id,field,relays)=>{
  if(field==='proofNote'&&!['oral','paper','performance'].includes(candidate?.evidenceMode))return ''
  const trim=s=>typeof s==='string'?s.trim():''
  const t=trim(field==='relay'?relays?.[id+'|'+candidate?.way+'|'+relayTo(candidate,id)]:candidate?.[field])
  if(turnCode.test(t))return ''
  if(id==='L-HUGHES'&&field==='response'){
   const first=trim(candidate?.beforeInk)
   return first&&t&&!turnCode.test(first)?'Before the illustration\n'+first+'\n\nAfter the illustration\n'+t:''
  }
  return t
 }
 async function openReview(){
  clearReview()
  const task=now
  if(!task||!valid(task))throw Error('Open the activity you want to review first.')
  const q=await request('reviewStatus',{task})
  if(now!==task)return
  displayReview(q.review,task)
 }
 function displayReview(r,task){
  clearReview()
  put('h3','Class review · '+I[task].title)
  const status={unshared:'No active submission.',waiting:'Waiting for your guide.',revise:'Your guide has asked for a revision.',complete:'Your guide confirmed this contribution.'}
  if(r.state==='unshared')decisions.delete(task)
  else decisions.set(task,status[r.state]+(r.decision?' Criterion level '+r.decision.rating+' / 4.':''))
  markDecision()
  put('p',status[r.state]+' Your guide records school XP separately. A review here cannot issue points.')
  if(r.state!=='unshared'){
   put('strong','Private review code')
   put('p','Give this to your assigned guide in class. Keep it off public pages.')
   put('code',r.code).style.userSelect='all'
   put('p','Shared text')
   put('blockquote',r.evidence).style.whiteSpace='pre-wrap'
   if(r.decision){
    put('strong','Guide feedback · '+r.lesson[1]+' · '+r.decision.rating+' / 4')
    put('p','“'+r.decision.quote+'”')
    put('p',r.decision.feedback)
   }
   control('Stop sharing this submission',async()=>{
    if(now!==task||!confirm('Close your guide’s access to this submission? The private school review history stays on record.'))return
    const answer=await request('reviewWithdraw',{task,head:r.head})
    if(now===task)displayReview(answer.review,task)
   })
  }
  const draft=remote?.practice?.work?.[task]
  const relays=remote?.practice?.relays
  const to=relayTo(draft,task)
  const methods={oral:'spoken explanation',paper:'drawing, model or paper',performance:'action or performance'}
  const fields={response:'My answer',reason:'My reason',apply:'My changed case',revise:'My revision',act:'My move',proofNote:'Observation of my '+methods[draft?.evidenceMode],relay:to?'My explanation in '+I[to].title:''}
  const options=(task==='L-HUGHES'?['response']:Object.keys(fields)).filter(k=>fields[k]&&draftText(draft,task,k,relays))
  if(!options.length){
   put('p','Write an answer or explanation and save the journey to your account. You can also show your work to your guide in person.')
   return
  }
  put('p','Choose one piece from your saved copy. It replaces the current class submission for this activity, even if you change characters. Earlier versions stay in the private review history.')
  const label=put('label','Evidence to share')
  const select=put('select','',label)
  for(const k of options)select.add(new Option(task==='L-HUGHES'&&k==='response'?'My first reading and comparison':fields[k],k))
  const preview=put('blockquote','')
  preview.style.whiteSpace='pre-wrap'
  const see=()=>preview.textContent=draftText(draft,task,select.value,relays)
  select.onchange=see
  see()
  put('p','The class guide will see this text, the activity and its learning goal. Remove personal information first. Erasing your journey will leave the submitted copy in the private school record.')
  control('Share this evidence with my guide',async()=>{
   if(now!==task||!active||!book?.canSubmitReview)return
   const field=select.value,text=preview.textContent
   if(!text||text!==draftText(get(task),task,field,S.relays)||(field==='relay'&&relayTo(get(task),task)!==to))throw Error('Your answer changed. Save on your account and reopen the review before sharing.')
   if(!confirm('Share this exact text for private class review?'))return
   const answer=await request('reviewSubmit',{task,field,to:field==='relay'?to:undefined,preview:text,hero:active,revision:remote.revision,agree:true,head:r.head})
   if(now===task){displayReview(answer.review,task);say('Class submission checked. Keep your review code private.')}
  })
 }
 function makeRoom(){
  if(active&&now&&I[now].kind==='quest'&&I[now].g<=3&&matchMedia('(max-width:760px)').matches)panel.open=false
 }
 window.addEventListener('hashchange',()=>{clearReview();makeRoom()})

 function draw(){
  clearReview()
  tools.replaceChildren()
  summary.textContent=active&&hero?'Playing as '+hero.name+' · Save or continue':'My BB character · Save or continue'
  if(!book){
   button('Connect',()=>connect())
   link('Sign in',account+'#login?from=%2Fmodules%2Fmultiverse%2F'+(valid(now)?'%23'+encodeURIComponent(now):''))
   link('Create account',account+'#signup?from=%2Fmodules%2Fmultiverse%2F'+(valid(now)?'%23'+encodeURIComponent(now):''))
   return
  }
  if(book.heroes.length){
   const select=document.createElement('select')
   select.setAttribute('aria-label','Choose a saved character')
   select.style.maxWidth='100%'
   book.heroes.forEach((h,i)=>{
    const label=(i+1)+'. '+describe(h)
    select.add(new Option(label,h.id,false,h.id===selected))
   })
   selected=select.value
   select.addEventListener('change',()=>{selected=select.value;say('Choose Open character to check their saved practice.')})
   tools.append(select)
   button('Open character',()=>choose(selected))
  }
  if(!active)button('Save guest character',create)
  if(!active&&paused)button('Recover my unsaved work',recover)
  if(hero&&remote){
   if(!active)button('Take my work into this character',()=>adopt(false))
   if(remote.practice)button('Resume saved journey',()=>adopt(true))
   if(active)button('Save on my account',saveHere)
   if(active&&book.canSubmitReview)button('Review with my guide',openReview)
   if(remote.practice)button('Erase online journey',erase)
  }
  if(active)button('Leave this character',leave)
  link('Account and sign out',account)
 }
 function freeze(){
  tools.querySelectorAll('button,select').forEach(el=>el.disabled=pending)
  tools.setAttribute('aria-busy',String(pending))
 }
 async function run(job){
  if(pending)return
  const turn=epoch
  pending=true
  freeze()
  try{await job()}catch(error){
   if(turn===epoch)say(error.message||'Please reconnect to your notebook.')
  }finally{if(turn===epoch){pending=false;freeze()}}
 }
 async function request(action,args={}){
  if(guarded()){inform('Please finish signing out from your account.');throw Error()}
  const turn=epoch
  controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),15000)
  let r,x
  try{
   r=await fetch('/api/bb-account',{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/json','X-BB-Client':'account-v1'},
     signal:controller.signal,body:JSON.stringify({action,actor:book?.who,version:book?.version,...args})})
   x=await r.json()
  }catch{throw Error('Save or connection unconfirmed. Export your journey in My work, then reconnect.')}
  finally{clearTimeout(timeout)}
  if(turn!==epoch)throw Error()
  if(!r.ok&&['review','reviewChanged'].includes(x?.code)){clearReview();decisions.clear();markDecision();throw Error(x.error)}
  if(r.status===401||r.status===403||r.ok&&book&&book.who!==x.who||guarded()){
   if(r.status===401&&active&&!guarded()){
    const rescue={owner:book.who,id:active,snapshot:compactText(),revision:remote.revision}
    inform('Sign in to the same account in another tab and choose Connect here. Unsaved work stays hidden until you reconnect.')
    paused=rescue
    return Promise.reject(Error())
   }
   inform(r.status===403?'School approval is required for online saves.':'Sign in and choose Connect to open your characters.')
   throw Error()
  }
  if(r.status===409)throw Error('A newer copy may exist. Export your work before reconnecting. Your local changes have not replaced the other copy.')
  if(!r.ok||!x?.who)throw Error(x?.error||'Could not verify your save. Keep a private copy.')
  return x
 }
 async function connect(handoff){
  const data=await request('load')
  if(paused?.owner!==data.who)paused=null
  book={who:data.who,version:data.version,heroes:data.heroes,canSubmitReview:data.canSubmitReview===true}
  draw()
  say(book.heroes.length?'Choose a character to open.':'Save the character in this tab or create one in your account.')
  if(paused){say('Your unsaved practice can be recovered in this tab.');return}
  if(handoff?.who===book.who && book.heroes.some(h=>h.id===handoff.id)){
   selected=handoff.id
   await choose(selected)
   if(!keep&&!Object.keys(S.work).length&&!S.last)adopt(!!remote.practice,true)
  }
 }
 async function recover(){
  if(!paused||paused.owner!==book?.who)return
  if(!confirm('Restore the unsaved work from your previous session in this tab? Export any newer work first.'))return
  selected=paused.id
  await choose(selected)
  if(!hero||!paused||hero.id!==paused.id)return
  const different=remote.revision!==paused.revision
  S=clean(JSON.parse(paused.snapshot))
  paused=null
  adopt(false,true,true)
  if(different)say('A different journey is already saved. Export your recovered work before saving over the newer copy.')
  else say('Your work is back. Choose Save on my account to keep it.')
 }
 async function choose(id){
  const next=book.heroes.find(h=>h.id===id)
  if(!next)return
  if(active&&active!==id){say('Leave your current character first. Save or export any changes you want to keep.');return}
  const incoming=await request('journeyLoad',{hero:id})
  if(incoming.hero!==id||!Number.isSafeInteger(incoming.revision))throw Error('Could not confirm the character.')
  hero=next
  remote=incoming
  draw()
  say(describe(hero)+(remote.practice?' · Saved on '+new Date(remote.at).toLocaleString()+'. Resume to read it.':' · No online journey yet.'))
 }
 async function create(){
  if(!S.hero?.trim()||S.hero.length>80||S.move.length>1024||S.limit.length>512)throw Error('Choose a name up to 80 characters, moves up to 1,024 and limits up to 512. Export your file before shortening them.')
  if(!confirm('Create a new character named '+S.hero+'? This saves the name, moves and limits. The journey is saved separately.'))return
  const data=await request('hero',{id:'',hero:{name:S.hero,moves:S.move,limits:S.limit,edition:S.grade<=3?'studio':S.grade<=8?'kids':'teen'}})
  const fresh=data.heroes.find(h=>!book.heroes.some(old=>old.id===h.id))
  book={who:data.who,version:data.version,heroes:data.heroes,canSubmitReview:data.canSubmitReview===true}
  if(!fresh)throw Error('Check your account before trying again.')
  selected=fresh.id
  await choose(selected)
  adopt(false,true)
 }
 function adopt(resume,automatic=false,recovering=false){
  if(!automatic&&!confirm(resume?'Replace work in this tab with the saved journey for '+hero.name+'? Export any unsaved work first.':'Use '+hero.name+' and their moves in this tab? Your work will stay here until you choose Save on my account.'))return
  paused=null
  const next=resume?clean(remote.practice):S
  keep=false
  S=next
  S.hero=hero.name
  // Journey edits, including explicit blanks, are part of a scene's identity.
  // Profile defaults apply only when first adopting that profile or importing an older save.
  if(!recovering){
   if(!resume||typeof remote.practice.move!=='string')S.move=hero.moves||''
   if(!resume||typeof remote.practice.limit!=='string')S.limit=hero.limits||''
  }
  active=hero.id
  filter=blankFilters()
  if(resume&&!(automatic&&valid(location.hash.slice(1))))history.replaceState(null,'',location.pathname+'#'+(valid(S.last)?S.last:'home'))
  render()
  checkpoint=resume?compactText():''
  draw()
  if(automatic&&!recovering)makeRoom()
  say(resume?'Journey restored for '+hero.name+'.':'Playing as '+hero.name+'. Use Save on my account before you leave.')
 }
 async function saveHere(){
  if(S.hero!==hero.name)throw Error('This name does not match the selected character. Export your work before switching characters.')
  if(!confirm('Save this practice journey for '+hero.name+'? This includes your responses, plans and local feedback. Changes to your gift and limit stay with this journey. Your original character profile stays the same.'+(remote.practice?' It replaces this character’s prior online journey.':'')))return
  const snapshot=compactText()
  const practice=clean(JSON.parse(snapshot))
  const result=await request('journeySave',{hero:active,practice,revision:remote.revision})
  if(result.hero!==active||result.revision!==remote.revision+1||JSON.stringify(clean(result.practice))!==JSON.stringify(practice))throw Error('Receipt mismatch. Export your work and check your account before retrying.')
  checkpoint=snapshot
  remote=result
  draw()
  say(changedSinceSave()?'Earlier changes saved. Save again for your latest edits.':'Journey saved on your account for '+hero.name+'. Your guide reviews school credit separately.')
 }
 async function erase(){
  if(!confirm('Erase only the saved online journey for '+hero.name+'? Download a copy first. Your character, submitted reviews and notebook assignments stay saved.'))return
  const result=await request('journeyErase',{hero:hero.id,revision:remote.revision})
  if(result.hero!==hero.id||result.practice!==null)throw Error('Could not verify erasure.')
  remote=result
  checkpoint=''
  draw()
  say('Online journey erased. Any work already open in this tab stays here.')
 }
 function leave(){
  if(changedSinceSave()&&!confirm('Leave this character and clear work from this tab? Save or export changes first.'))return
  inform('Character closed in this tab. Use your account to sign out of this browser.')
 }
 document.addEventListener('change',event=>{
  if(!active||event.target.id!=='keep')return
  event.preventDefault()
  event.stopImmediatePropagation()
  keep=false
  event.target.checked=false
  notice('Use Save on my account to keep this journey private.')
 },true)
 window.addEventListener('storage',event=>{
  if(event.key==='gotrue.user'&&event.newValue&&event.oldValue&&book){
   try{if(JSON.parse(event.newValue).id!==JSON.parse(event.oldValue).id)inform('The signed-in account changed.')}catch{inform('The signed-in account changed.')}
  }
  if(!event.key||event.key==='bb.privacy.v1'||event.key===lock&&event.newValue==='1'||event.key==='gotrue.user'&&!event.newValue)inform('Account closed in this tab.')
 })
 window.addEventListener('pagehide',()=>{if(active||book)inform('Reconnect to open a saved character.')})
 window.addEventListener('pageshow',event=>{if(event.persisted)inform('Reconnect to open a saved character.')})
 draw()
 const handoff=readTicket()
 if(handoff){
  panel.open=true
  run(()=>connect(handoff))
 }
})()

