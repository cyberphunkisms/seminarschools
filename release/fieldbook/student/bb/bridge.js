(()=>{
'use strict'
const seen=new Map()
const el=(t,s)=>{let e=document.createElement(t);e.textContent=s;return e}
const anchor=(s,url)=>{let a=el('a',s);a.href=url;return a}
const id=()=>document.querySelector('[data-assignment-id]')?.dataset.assignmentId
function panel(place,key,source=''){
 if(!place||!key||place.querySelector('[data-offer="'+key+'"]'))return
 let d=el('details','');d.className='questBridge';d.dataset.offer=key
 const url='/bb/play/account/#task='+key
 const msg=el('p','Save a copy with your character, or show your paper work in person. Online saves are private and do not award XP.')
 let summary=el('summary','Bring this assignment to your character')
 let label=el('label','What would you like to save?')
 const box=el('textarea','');box.rows=5;box.maxLength=12000;box.value=seen.get(key)||'';box.placeholder='Paste your work or tell your guide where to find it. Leave out personal details.';box.oninput=()=>seen.set(key,box.value)
 label.append(box)
 const send=el('button','Open my notebook');send.type='button'
 const status=el('span','');status.setAttribute('role','status')
 const discard=el('button','Clear my draft');discard.type='button';discard.onclick=()=>{box.value='';seen.delete(key);status.textContent='Draft cleared.'}
 send.onclick=()=>{
   if(!box.value.trim()){status.textContent='Add your work, or use the assignment link below.';box.focus();return}
   try{
    if(sessionStorage.getItem('bb.pending.v1')){status.textContent='Another answer is waiting in your account. Finish or discard that handoff first.';return}
    sessionStorage.setItem('bb.pending.v1',JSON.stringify({id:key,response:box.value.trim(),who:owner()}))
    forget();location.assign(url)
   }catch{status.textContent='Copy your work and open the assignment instead.'}
 }
 d.append(summary,msg,label,send,discard,status,el('br',''),anchor('Open assignment without sharing text',url),' · ',anchor('All BB activities','/bb/portal/'))
 const draft='bb.account.transfer.'+key
 const owner=()=>sessionStorage.getItem('bb.bound.who')||''
 const stamp=()=>localStorage.getItem('bb.privacy.v1')||''
 const keep=el('button','Keep for one return'),resume=el('button','Resume my draft')
 keep.type=resume.type='button'
 const forget=()=>{try{sessionStorage.removeItem(draft)}catch{};resume.hidden=true}
 const recover=()=>{
   try{
    const v=JSON.parse(sessionStorage.getItem(draft))
    if(v&&typeof v.text==='string'&&v.text.length<=12000&&v.owner===owner()&&v.signout===stamp()&&v.until>Date.now())return v.text
   }catch{}
   forget();return ''
 }
 resume.hidden=!recover()
 keep.onclick=()=>{
   if(!box.value.trim()){status.textContent='Type something first.';return}
   try{
    sessionStorage.setItem(draft,JSON.stringify({text:box.value,owner:owner(),signout:stamp(),until:Date.now()+3600000}))
    status.textContent='Saved for an hour in this tab. Open this activity and choose Resume my draft. Anyone using this tab can do that.'
    resume.hidden=true
   }catch{status.textContent='This browser could not save the draft. Copy your work before leaving.'}
 }
 resume.onclick=()=>{
   const v=recover()
   if(!v){status.textContent='This draft is no longer available.';return}
   if(box.value&&box.value!==v){status.textContent='Copy the current work and empty this box first.';return}
   box.value=v;seen.set(key,v);forget();status.textContent='Draft restored. Choose Keep for one return again before you leave.';box.focus()
 }
 d.insertBefore(el('p','On your own device you can keep your draft for one return in this tab. Anyone using the tab could read it.'),discard)
 d.insertBefore(keep,discard);d.insertBefore(resume,discard)
 discard.addEventListener('click',forget)
 if(source){
  const b=el('button','Copy my two mission fields here');b.type='button'
  b.onclick=()=>{const fields=[...document.querySelectorAll('textarea[data-field=move],textarea[data-field=test]')].filter(t=>!t.closest('.questBridge'));const val=fields.filter(t=>t.value.trim()).map(t=>t.value.trim()).join('\n\n');if(!val){status.textContent='Write in the mission first.';return}if(val.length>12000||box.value){status.textContent='Choose the text you want to bring and paste it here.';return}box.value=val;seen.set(key,val);box.focus()}
  d.insertBefore(b,label)
 }
 d.refreshDraft=()=>{resume.hidden=!recover()}
 place.append(d)
}
function refresh(){
 const art=document.getElementById('bb-art')
 if(art){
   const k=art.dataset.assignmentId
   if(art.dataset.last!==k){art.replaceChildren();art.dataset.last=k;panel(art,k)}
 }
 const r=location.pathname.match(/\/bb-reading\/r(\d\d)\//)
 if(r&&location.hash.startsWith('#mission')){
   const place=document.querySelector('main')||document.getElementById('app')
   if(place)panel(place,'bb-read-a'+r[1],true)
 }
 const slot=document.getElementById('bb-clip')
 if(slot)panel(slot,slot.dataset.assignmentId)
}
new MutationObserver(refresh).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-assignment-id']})
addEventListener('hashchange',refresh);refresh()
addEventListener('pagehide',()=>{seen.clear();for(let t of document.querySelectorAll('.questBridge textarea'))t.value=''})
addEventListener('pageshow',()=>{for(const d of document.querySelectorAll('.questBridge'))d.refreshDraft?.()})
addEventListener('storage',e=>{
 if(e.key!=='bb.privacy.v1'&&e.key!==null)return
 seen.clear()
 for(const d of document.querySelectorAll('.questBridge')){
  d.querySelector('textarea').value=''
  d.querySelector('[role=status]').textContent='Session ended. Draft cleared.'
  d.refreshDraft?.()
 }
 try{for(const k of Object.keys(sessionStorage))if(k.startsWith('bb.account.transfer.'))sessionStorage.removeItem(k)}catch{}
})
})()
