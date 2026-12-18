(()=>{
'use strict';
const $=sel=>document.querySelector(sel),v=$('#view'),status=$('#status'),session=$('#session');
const auth=window.BBAuth,own=(a,k)=>typeof k==='string'&&Object.hasOwn(a,k);
const esc=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(op,t,key='',cl='light')=>'<button type="button" class="'+cl+'" data-op="'+op+'" data-id="'+esc(key)+'">'+esc(t)+'</button>';
const option=(value,caption,active)=>'<option value="'+esc(value)+'"'+(String(value)===String(active)?' selected':'')+'>'+esc(caption)+'</option>';
const input=(name,title,x='',max=160,req=false)=>'<label>'+esc(title)+'<input name="'+name+'" maxlength="'+max+'" value="'+esc(x)+'" '+(req?'required':'')+'></label>';
const editions={kids:'Kids',studio:'Studio',teen:'Teen-Adult'};
const notesKey='bb.pending.v1',fromCreator='bb.hero.out.v1',toCreator='bb.hero.in.v1',bound='bb.bound.who',last='bb.active.hero',signal='bb.privacy.v1';
function read(k){try{return sessionStorage.getItem(k)||''}catch{return ''}}
function unpack(k){try{return JSON.parse(read(k))}catch{return null}}
function clear(...keys){try{for(let k of keys)sessionStorage.removeItem(k)}catch{}}
function set(k,a){try{sessionStorage.setItem(k,a);return true}catch{return false}}

// Return only to a site path. Only a known reader page can carry a fragment.
const multiverse='/modules/multiverse/'
const intent=location.hash.split('?')[0]
function readerPage(id){
 if(id==='home'||id==='L-HUGHES')return true
 if(/^CL-[0-9]{3}$/.test(id))return +id.slice(3)>=1&&+id.slice(3)<=450
 if(/^L-CGC1W-[0-9]{3}$/.test(id))return +id.slice(-3)>=1&&+id.slice(-3)<=78
 if(/^L-[1-9][0-9]{0,2}$/.test(id))return +id.slice(2)<=292&&![16,23,87,159].includes(+id.slice(2))
 const m=/^(MV|EX)-([A-Z]{3})-(0[1-9]|1[0-2])$/.exec(id)
 if(!m)return false
 if(m[1]==='MV')return 'ART BUS CAR CIV CMP ENG ESL GEO HIS HPE LAN LAW MAT MED PHI RES SCI SOC XCU'.split(' ').includes(m[2])
 const extra={GEO:2,CMP:3,PHI:3,CIV:7,MED:3,LAN:1,BUS:1,LAW:7,SOC:6,CAR:2,RES:12,XCU:4}
 return own(extra,m[2])&&+m[3]<=extra[m[2]]
}
function fromPage(){
 if(!['#signup','#login'].includes(intent))return ''
 const params=new URLSearchParams(location.hash.slice(intent.length+1))
 if(params.getAll('from').length!==1)return ''
 const path=params.get('from')
 if(path.startsWith(multiverse+'#')&&readerPage(path.slice(multiverse.length+1)))return path
 if(!/^\/(?!\/)[A-Za-z0-9._~/-]{0,350}$/.test(path)||path.split('/').some(k=>k==='.'||k==='..')||/^\/bb\/play\/account(?:\/|$)/i.test(path))return ''
 return path
}
const back=fromPage()
const returnLink=()=>back?'<a class="return-link" href="'+esc(back)+'">Return to the page I came from</a>':''
function useInReader(){
 if(!hero)return
 if(!set('bb.multiverse.selected',JSON.stringify({who:state.who,id:hero})))throw Error('Allow tab storage to carry a character into this quest.')
 location.assign(back.startsWith(multiverse+'#')?back:multiverse)
}

let requested=new URLSearchParams(location.hash.slice(1)).get('task');
let state=null,hero='',task='',pending=unpack(notesKey),incoming=unpack(fromCreator),mode='login',invite='',busy=false,epoch=0,group=0;

const mark='bb.account.handoff.v1',accountEpoch='bb.account.epoch.v1';
let rescue=null;
function verifiedTransfer(raw){
 if(!raw&&read(mark)){clear(mark);return null}
 if(!raw)return null;
 if(raw.hero&&typeof raw.hero==='object'){clear(mark);return raw}
 try{
  const who=read(bound),stamp=localStorage.getItem(signal),scope=JSON.stringify([who,stamp]);
  const limits={name:80,role:160,purpose:512,moves:1024,limits:512,signature:350};
  if(unpack(mark)?.event!==stamp||raw.who!==who||raw.scope!==scope||
     (who?read(accountEpoch)!==scope:read(accountEpoch)!=='')||
     !Number.isSafeInteger(raw.at)||raw.at>Date.now()||Date.now()-raw.at>28800000||
     !own(editions,raw.edition)||!Array.isArray(raw.items)||raw.items.length>6||
     raw.items.some(x=>typeof x!=='string'||x.length>100)||
     Object.entries(limits).some(([k,n])=>typeof raw[k]!=='string'||raw[k].length>n||/[\r\n]/.test(raw[k]))||
     !raw.name.trim())throw Error();
  // Staged BB transfers always start a new character unless the player
  // deliberately selects a saved one and confirms the replacement.
  return {who,id:'',hero:Object.fromEntries(['edition',...Object.keys(limits),'items'].map(k=>[k,raw[k]])),fromBook:true};
 }catch{clear(mark,fromCreator);return null}
}
incoming=verifiedTransfer(incoming);
function syncEpoch(){
 try{set(accountEpoch,JSON.stringify([state.who,localStorage.getItem(signal)]))}catch{clear(accountEpoch)}
}
let page=location.hash==='#progress'?'progress':'home',query='',scratch=null;
let tasks={},google=false;
const offline=location.protocol==='file:', el=$,view=v,account=session,s=esc;
const show=html=>{v.innerHTML=html},link=(op,name,id='')=>btn(op,name,id,'text');
const guestLinks=()=>'<a href="../Apps/Bookworm-Burrows-Studio.html">Little Kids</a><a href="../Apps/Bookworm-Burrows-Kids.html">Kids</a><a href="../Apps/Bookworm-Burrows-Teen-Adult.html">Teen and Adult</a>';
let turn=0, signingOut=false
const activeRequests=new Set()
const exitKey='bb.signout.pending'
// Keep a non-identifying flag across BB tabs until the browser session closes.
// If shared storage is blocked, still guard reloads in this tab.
function exitPending(){
 try{if(localStorage.getItem(exitKey)==='1')return true}catch{}
 try{return sessionStorage.getItem(exitKey)==='1'}catch{return false}
}
function guardExit(){
 try{localStorage.setItem(exitKey,'1');return}catch{}
 try{sessionStorage.setItem(exitKey,'1')}catch{}
}
function releaseExit(){
 try{localStorage.removeItem(exitKey)}catch{}
 try{sessionStorage.removeItem(exitKey)}catch{}
}
const loads=new Map()
// The default sign-in path needs neither the lesson catalogue nor the source list.
// Reuse in-flight loads, but let Try again request a previously unavailable file.
function loadResource(path,ready){
 if(ready())return Promise.resolve()
 if(loads.has(path))return loads.get(path)
 const promise=new Promise((resolve,reject)=>{
  const js=document.createElement('script')
  const stop=()=>{clearTimeout(timer);js.onload=js.onerror=null;js.remove()}
  const fail=()=>{stop();reject(Error('Could not open the lesson materials.'))}
  const timer=setTimeout(fail,12000)
  js.src=path;js.onerror=fail
  js.onload=()=>{if(!ready())return fail();stop();resolve()}
  document.head.append(js)
 }).finally(()=>loads.delete(path))
 loads.set(path,promise)
 return promise
}
const taskAllowed=id=>own(tasks,id)&&!tasks[id].flagged;
const isLab=id=>id?.startsWith('ss-lab-')&&taskAllowed(id);
function tell(msg){status.textContent=msg}
function reset(){
 epoch++;
 for(const request of activeRequests)request.abort();
 state=null;privateReset();session.textContent='';mode='login';invite='';page='home';query='';group=0;
}
function privateReset(){
 currentReview=null
 rescue=null;
 clear(mark,accountEpoch,'bb.multiverse.selected',bound,last,notesKey,fromCreator,toCreator,'bb.route.v1','bb.account.editor.v1');
 hero=task='';selectedEntry='';incoming=pending=scratch=null
}
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>'
const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3l18 18"/></svg>'

const gateModes={
 login:['Sign in','Return to a saved character or create a new one.'],
 closing:['Signing out','This page is clear. Wait for sign-out to finish before leaving this device.'],
 locked:['Finish signing out','We couldn’t confirm sign-out. Try again before handing this device to anyone else.'],
 opening:['Opening your characters','You’re signed in. Your character list is loading.'],
 signup:['Create an account','Adults can request an account. Confirm your email, then ask your guide for school approval to save online.'],
 forgot:['Reset password','Enter the email you use for Bookworm Burrows. We’ll send a link if it matches an account.'],
 reset:['Choose a new password','Set a password for your Bookworm Burrows account.'],
 invite:['Accept invitation','Choose a password to open the account your school invited you to use.'],
 approval:['School approval needed','You’re signed in. Ask your guide to approve online saves. If you’re under 18, ask your parent or guardian to speak with your guide.'],
 retry:['Can’t open your characters','You’re signed in, but we couldn’t load your characters. Check your connection and try again.'],
 offline:['Playing offline','The school website is needed for online saves. Keep your guest copy and its full backup.'],
 missing:['Sign-in unavailable','Reload this page to try again. You can still play as a guest.']
}
function sign(email=''){
 account.replaceChildren()
 document.body.classList.add('at-door')
 const kind=offline?'offline':!auth?'missing':mode
 const [title,intro]=gateModes[kind]
 document.title=title+' · Bookworm Burrows'
 const login=kind==='login',register=kind==='signup',recover=kind==='forgot'
 const form=login||register||recover||kind==='reset'||kind==='invite'
 const access=kind==='approval'||kind==='retry'
 const locked=kind==='locked'||kind==='closing'||kind==='opening'
 const drop=(rescue||incoming?.hero||pending?.id||requested)&&!access&&!locked&&kind!=='reset'&&kind!=='invite'
 const arrival=drop?'<div class="context">Work is ready in this tab. Sign in to review it before saving.</div>':''
 const submitText=recover?'Email a reset link':title
 const authFields=`<form id="identity" data-form="auth" method="post">
   ${login||register||recover?`<div class="field"><label for="bb-email">Email</label>
   <input id="bb-email" type="email" name="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required placeholder="you@example.com" value="${s(email)}"></div>`:''}
   ${recover?'':`<div class="field"><div class="pair"><label for="bb-pass">Password</label>${login?link('auth','Forgot password?','forgot'):''}</div>
   <div class="pw"><input id="bb-pass" name="password" type="password" minlength="${login?1:10}" maxlength="256" required autocomplete="${login?'current-password':'new-password'}" spellcheck="false" autocapitalize="none" ${login?'':'aria-describedby="bb-minimum"'}>
   <button class="reveal" type="button" data-op="showPassword" aria-label="Show password" aria-controls="bb-pass" aria-pressed="false">${eye}</button></div>
   ${login?'':'<p id="bb-minimum" class="hint">Use at least 10 characters.</p>'}</div>`}
   ${register?`<label class="bb-check"><input type="checkbox" id="signupAdult" name="signupAdult" required> I am 18 or older and requesting my own account.</label><p class="hint">Under 18? Play as a guest while your guardian and guide arrange access.</p>`:''}
   <button type="submit" class="advance">${submitText}${arrow}</button>
  </form>
  ${login?`<button type="button" data-op="google" ${google?'':'hidden'}>Continue with Google</button>`:''}
  <div class="lower">${login?'New here? '+link('auth','Create an account','signup'):kind==='reset'?link('logout','Cancel and sign out'):link('auth','Back to sign in','login')}</div>`
 const again=access?`<button type="button" class="advance" data-op="retryAccount">${kind==='approval'?'Check approval':'Try again'}${arrow}</button><div class="lower">${link('logout','Sign out')}</div>`:''
 const exit=kind==='locked'?btn('logout','Try signing out again','','advance'):kind==='opening'?link('logout','Sign out'):''
 const heading=login?' <span class="glyph">Sign in</span>':s(title)
 const entry=`<div class="signin">
 <div class="gate-scene" aria-hidden="true"><div class="gate-ash"></div><div class="gate-rift"></div></div>
 <section class="gate-side" aria-labelledby="gate-title"><div class="gate-content">
 <p class="gate-copy"><span>My characters</span></p>
 <h1 id="gate-title" class="${login?'':'compact'}" tabindex="-1">${heading}</h1><p class="gate-intro">${intro}</p><div id="gate-status"></div>
 ${access||locked?'':arrival}
 ${drop?'<div class="arrival-action">'+link('discardArrival','Leave this work out of sign-in')+'</div>':''}
 ${form?authFields:again+exit}
 ${locked?'':`<details class="guest" ${form?'':'open'}><summary>Play as a guest</summary>
 <p>Make a character on this device. Save a PDF to bring it back next time.</p>
 <div class="row">${guestLinks()}</div>
 <p class="hint">Guest work stays in this browser. Your guide can review it here. School approval is required to save responses online.</p>
 <a href="../START.html">Open the guest guide</a>
 </details>${returnLink()||'<a class="return-link" href="/modules/">Back to modules</a>'}`}</div></section></div>`
 show(entry)
 el('#gate-status').append(status)
 if(kind==='locked'||kind==='closing')document.querySelector('header').inert=true
 else document.querySelector('header').inert=false
}
function finishGate(){
 document.querySelector('header').inert=false
 document.body.classList.remove('at-door')
 document.title='My characters · Bookworm Burrows'
 if(status.parentNode!==view.parentNode)view.before(status)
}
function revealPassword(b){
 const field=el('#bb-pass')
 if(!field)return
 const reveal=field.type==='password'
 field.type=reveal?'text':'password'
 b.setAttribute('aria-pressed',String(reveal))
 b.setAttribute('aria-label',reveal?'Hide password':'Show password')
}
function signOptions(){
 // Provider discovery must never replace a partly filled form or delay email sign-in.
 if(!auth?.getSettings||offline)return
 Promise.resolve().then(()=>auth.getSettings()).then(settings=>{
   google=settings?.providers?.google===true
   const option=el('.signin [data-op=google]')
   if(option)option.hidden=!google
 }).catch(()=>{})
}
async function api(action,body={}){
 const before=epoch;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
 activeRequests.add(ctrl);
 let result,next;
 try{
  result=await fetch('/api/bb-account',{method:'POST',signal:ctrl.signal,credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-BB-Client':'account-v1'},body:JSON.stringify({action,actor:state?.who,version:state?.version,...body})});
  next=await result.json().catch(()=>null);
 }catch{throw Error('Could not verify the notebook. Keep a copy of any writing before retrying.')}
 finally{clearTimeout(timer);activeRequests.delete(ctrl)}
 if(epoch!==before)throw Error('The active session changed. Please sign in again.');
 if(action==='reviewStatus'||action==='reviewDecide'){
  if(result.status===401||result.status===403&&next?.code!=='review'){
   reset();mode='login';sign();throw Error('Sign in again to check your guide access.')
  }
  if(!result.ok||!next?.review)throw Error(next?.error||'Reopen the current review.')
  if(state?.who!==next.who||!state.canReview){
   reset();mode='login';sign();throw Error('The signed-in account changed.')
  }
  return next.review
 }
 if(!result.ok||!next?.who||!Array.isArray(next.heroes)||!Array.isArray(next.entries)){
  if(result.status===401||result.status===403){
   let waiting=null;
   if(state&&result.status===401&&action==='submit'){
    waiting={who:state.who,task,hero:body.hero,response:body.response,sourceId:body.sourceId,sourceStep:body.sourceStep,campaign:body.campaign};
   }
   if(state)reset();
   rescue=waiting;
   mode=next?.code==='unapproved'?'approval':result.status===401?'login':'retry';sign();
  }
  throw Error(next?.code==='unapproved'?'Please wait for school approval. You can keep playing as a guest.':result.status===409?'An earlier save changed. Copy your writing before reloading the account.':result.status===401?(rescue?'Sign in again in this tab to restore the unsaved answer.':'Sign in to continue.'):next?.error||'Could not verify the save. Copy your writing and try again.');
 }
 if([state?.who,read(bound),incoming?.who,pending?.who].some(id=>id&&id!==next.who))privateReset();
 state=next;set(bound,next.who);syncEpoch();
 if(incoming?.fromBook){
  incoming.who=next.who;
  if(set(fromCreator,JSON.stringify(incoming)))clear(mark)
 }
 if(rescue&&rescue.who!==next.who)rescue=null;

 if(!state.heroes.some(x=>x.id===hero))hero=state.heroes.find(x=>x.id===read(last))?.id||state.heroes[0]?.id||'';
}
async function loadSignedIn(){
 const start=epoch;
 mode='opening';sign();
 try{
  await api('load');
  if(start!==epoch)return;
  await loadResource('assignments.js',()=>!!window.BB_DATA?.tasks);
  if(start!==epoch)return;
  tasks=withReaderTitles(window.BB_DATA.tasks);
  if(rescue&&taskAllowed(rescue.task)){
   task=rescue.task;scratch=rescue;rescue=null;tell('Your unsaved response is back. Check it before saving.')
  } else if(own(tasks,requested))task=requested;
  else if(own(tasks,pending?.id)&&page!=='progress')task=pending.id;
  requested=null;
  mode='login';
  if(['#login','#signup'].includes(intent))history.replaceState(null,'',location.pathname);
  if(incoming?.hero)page='import';
  else if(task)page='work';
  draw()
 }catch(error){
  if(start!==epoch)return;
  if(mode==='opening'){state=null;mode='retry';sign()}
  throw error
 }
}
async function authenticate(f){
 const email=(f.email||'').trim(),password=f.password,start=epoch,kind=mode
 if(!auth||offline)throw Error('Open the school website to sign in.')
 const field=el('#bb-pass')
 if(field){field.value='';field.type='password';const eyeButton=el('[data-op=showPassword]');eyeButton.setAttribute('aria-label','Show password');eyeButton.setAttribute('aria-pressed','false')}
 try{
  if(kind==='forgot'){
   await auth.requestPasswordRecovery(email)
   if(start!==epoch)return
   mode='login';sign(email)
   tell('Check your inbox for a reset link if this email belongs to an account.');return
  }
  if(kind==='signup'){
   if(!f.signupAdult)throw Error()
   await auth.signup(email,password)
   if(start!==epoch)return
   // This site requires email confirmation. An older session proves nothing
   // about a new registration and must never be used as its owner.
   mode='login';sign(email)
   tell('Check your email to confirm the account. Keep this tab open if you brought work. School approval is required for online saves.');return
  }else if(kind==='reset')await auth.updateUser({password})
  else if(kind==='invite'){
   const invited=await auth.acceptInvite(invite,password)
   if(start!==epoch)return
   // The pinned browser SDK accepts an invitation without establishing
   // the function session. Sign in explicitly as that invited account.
   invite='';mode='login'
   try{await auth.login(invited.email,password)}
   catch{
    if(start!==epoch)return
    sign(invited.email)
    tell('Invitation accepted. Sign in with the password you just chose.');return
   }
  }else await auth.login(email,password)
  if(start!==epoch)return
  const loggedIn=await auth.getUser()
  if(start!==epoch)return
  if(!loggedIn)throw Error()

 }catch(error){
  if(start!==epoch)return
  if(!navigator.onLine)throw Error('You appear to be offline. Check your connection and try again.')
  if(error?.status===429)throw Error('Too many attempts. Wait a few minutes before trying again.')
  if(kind==='forgot'&&[400,404,422].includes(error?.status)){
    mode='login';sign(email);tell('Check your inbox for a reset link if this email belongs to an account.');return
  }
  throw Error(kind==='login'?'Sign-in failed. Check your email, password and confirmation link.':kind==='signup'?'Could not create your account. Check your email address or sign in if you already have an account.':kind==='forgot'?'Could not send a reset link. Please try again.':'The request failed. Check your email and use the latest link.')
 }
 mode='login';invite=''
 await loadSignedIn()
}

function heroForm(h={},id=''){
 const edition=own(editions,h.edition)?h.edition:'kids';
 return '<section class="panel"><h2>'+(id?'Edit your character':'Save a character')+'</h2><p>Choose an invented name. Leave out personal details.</p><form id="hero" autocomplete="off">'+(page==='import'&&incoming?.fromBook?'<label>Save this copy as<select name="id"><option value="">A new character</option>'+state.heroes.map(h=>option(h.id,'Replace '+h.name,'')).join('')+'</select></label>':'<input type="hidden" name="id" value="'+esc(id)+'">')+
 input('name','Character name',h.name,80,true)+'<label>Edition<select name="edition">'+Object.keys(editions).map(k=>option(k,k==='studio'?'Little Kids':k==='kids'?'Kids':'Teen and Adult',edition)).join('')+'</select></label>'+
 input('role','Who are they?',h.role)+input('purpose','What do they want?',h.purpose,512)+input('signature','What makes them easy to recognise?',h.signature,350)+input('moves','What can they try?',h.moves,1024)+input('limits','What can stop them?',h.limits,512)+
 '<label>What do they carry? One item per line, up to six.<textarea name="items" rows="3" maxlength="610">'+esc(Array.isArray(h.items)?h.items.join('\n'):'')+'</textarea></label><div class="row"><button>Save character</button>'+btn('cancel','Cancel')+'</div></form></section>'
}
function shelf(){
 const h=state.heroes.find(h=>h.id===hero);
 return '<div class="layout"><section class="feature"><p class="eyebrow">My character</p>'+(h?'<h2>'+esc(h.name)+'</h2><p>'+esc(h.purpose||h.role||'Ready to enter a book.')+'</p><div class="row">'+btn('edit','Edit here')+btn('creator','Open character creator')+btn('journey','Enter Module Multiverse')+'</div>':'<h2>Who will enter the story?</h2><p>Create a character here or start with a drawing.</p><div class="row">'+btn('new','Create here')+'<a href="/bb/portal/">Open the creators</a></div>')+
 '</section><aside class="panel"><h2>My bookshelf</h2>'+state.heroes.map(h=>'<div class="entry">'+btn('choose',h.name,h.id,h.id===hero?'':'light')+'</div>').join('')+(h?btn('new','Create another'):'')+
 '<p class="note">'+state.entries.length+' saved responses</p><a href="/modules/practice/">Find a worksheet</a></aside></div>'
}
let currentReview=null
async function reviewRequest(action,body){
 currentReview=null
 try{
  const row=await api(action,body)
  if(!state?.canReview||!row)throw Error('Check your guide access.')
  currentReview=row
  page='guide'
  draw()
 }catch(error){
  if(state&&page==='guide')draw()
  throw error
 }
}
function guideDesk(){
 const intro='<section class="panel"><h2>Open a class submission</h2><p>Ask the player to show you their private review code. Check their identity in class. You can read only the text that they chose to share.</p>'+
 '<form id="guide-lookup" method="post" autocomplete="off"><label>Private review code<input name="code" minlength="32" maxlength="32" autocapitalize="off" spellcheck="false" required></label><button type="submit">Open submission</button></form></section>'
 const r=currentReview
 if(!r)return intro
 const actions='<form id="guide-feedback" method="post" autocomplete="off"><label>Exact words or numbers from the work<textarea name="quote" maxlength="600" required></textarea></label>'+
 '<label>What did this show? What should the player try next?<textarea name="feedback" maxlength="1800" required></textarea></label>'+
 '<label>Tablet criterion level<select name="rating" required><option value="">Choose a level</option>'+[0,1,2,3,4].map(n=>option(n,n+' / 4','')).join('')+'</select></label>'+
 '<label>Did the player supply the agreed work?<select name="verdict" required><option value="">Choose a decision</option><option value="revise">Ask for a revision</option><option value="complete">Confirm the contribution</option></select></label>'+
 '<p>A complete attempt may have a low level. Record the agreed contribution separately from skill growth.</p>'+
 '<button type="submit">Record class feedback</button></form>'
 return intro+'<section class="panel" id="submitted-work" style="overflow-wrap:anywhere"><h2>'+esc(r.lesson[0])+'</h2><p>'+esc(r.task)+' · '+esc(r.lesson[1])+'</p>'+
 '<p>'+esc(r.lesson[2])+'</p><a target="_blank" rel="noopener noreferrer" href="'+multiverse+'#'+esc(r.task)+'">Read the activity</a>'+
 '<h3>Shared evidence</h3>'+(r.field==='proofNote'?'<p>Observation of spoken, drawn or performed work.</p>':r.field==='relay'?'<p>Explanation written in the next scene.</p>':'')+
 '<blockquote style="white-space:pre-wrap">'+esc(r.evidence)+'</blockquote>'+
 '<p>Only the player and their assigned guides may see this feedback. School XP stays in the separate guide ledger. This form does not change any balance.</p>'+
 (r.state==='waiting'?actions:'<h3>'+(r.state==='complete'?'Contribution confirmed':'Revision requested')+'</h3><p>'+esc(r.decision.rating)+' / 4 · '+esc(r.decision.feedback)+'</p>')+
 btn('closeReview','Close submission')+'</section>'
}

function header(text){return '<h1>'+esc(text)+'</h1><div class="tabs">'+[['home','Characters'],['work','Assignments'],['progress','My progress'],...(state.canReview?[['guide','Guide review']]:[])].map(([k,t])=>btn('page',t,k,page===k?'active':'')).join('')+'</div>'}
function separated(t,raw){
 const h=/^\[Grade (1[0-2]|[1-9])(?: \| ([^\[\]@\p{Cc}\p{Cf}]{1,48}))?\]\r?\n/u.exec(raw);
 return h&&+h[1]>=t.low&&+h[1]<=t.high?{grade:+h[1],term:h[2]||'',body:raw.slice(h[0].length)}:{grade:t.low,term:'',body:raw}
}
function route(t){
 if(t.route&&/^\/(?!\/)/.test(t.route)&&!t.route.includes('\\'))return t.route;
 return t.page&&/^modules\/(?!\/)/.test(t.page)?'/'+t.page:'/modules/'
}
function work(){
 if(!taskAllowed(task))return '<section class="panel"><h2>Find an assignment</h2>'+(task?'<p>Open the everyday-language worksheet from the lesson instead.</p>':'')+input('query','Search by assignment code, title or topic',query)+'<div id="matches"></div></section>';
 const t=tasks[task],old=state.entries.find(x=>x.task===task&&x.id===selectedEntry)||state.entries.filter(x=>x.task===task&&x.hero===hero).sort((a,b)=>String(b.at).localeCompare(String(a.at)))[0],received=pending?.id===task?pending:null,d=scratch?.task===task?scratch:received||old||{};
 const {grade,term,body}=separated(t,String(d.response||''));
 const fields=isLab(task)?'<div class="layout"><label>Grade<select name="grade">'+Array.from({length:t.high-t.low+1},(_,i)=>option(i+t.low,i+t.low,grade)).join('')+'</select></label>'+input('term','Course or term, optional',term,48)+'</div>':'';
 const note=task==='bb-reflection-30'?'<label><input type="checkbox" name="completed" required> I completed the first 30 questions. Save only that statement.</label>':'<label>My response<textarea rows="8" maxlength="'+(isLab(task)?11935:12000)+'" name="response" required>'+esc(body)+'</textarea></label>';
 const sources=task==='bb-study-resource'?input('sourceId','Source catalogue code, such as TR-0001',d.sourceId,7,true)+input('sourceStep','Source note or first attempt',d.sourceStep,1200):'';
 return '<div class="layout"><section class="panel"><p class="eyebrow">'+esc(t.subject)+' · '+esc(t.code)+'</p><h2>'+esc(taskLabel(t))+'</h2><p>'+esc(t.task)+'</p><p>'+esc(t.proof)+'</p><a href="'+esc(route(t))+'">Open the activity</a><div>'+btn('another','Find another assignment','','text')+'</div></section>'+
 '<section class="panel"><h2>'+(!state.heroes.length?'Choose your character':'Save this work')+'</h2>'+(state.heroes.length?'<form id="work"><label>Character<select name="hero">'+state.heroes.map(h=>option(h.id,h.name,d.hero||hero)).join('')+'</select></label>'+fields+sources+note+
 '<p class="note">'+(old?'Saving updates the response for this character, course and source. ':'')+'Leave out personal details. Saving a response does not award XP.</p><button>Save response</button></form>':'<p>Choose a character before saving this response. The worksheet you brought here will stay in this tab.</p>'+btn('new','Create a character'))+'</section></div>'
}
// Preserve original search names while keeping assignment IDs stable.
function withReaderTitles(source){
 const titles={"ss-001":["What does Hidetora want the arrows to teach his sons?","Can a son break his father’s analogy?","Ran"],"ss-002":["What does “It’s Toasted” let you assume about other cigarettes?","The unspoken “only” in “It’s Toasted”","Mad Men"],"ss-003":["What is Ali feeling at the finish line?","Whose idea of victory fits the photograph?","Children of Heaven"],"ss-004":["Why does Jenny’s list of differences get a laugh?","Whose opinion looks like a fact on Jenny’s board?","Derry Girls"],"ss-005":["When do the passengers start saving Spider-Man?","A hero in the hands of the people he saves","Spider-Man 2"],"ss-006":["Can you tell a gift from a robbery with the sound off?","Would you call it a gift with the sound off?","Vikings"],"ss-007":["Who wrote the laws Moses carries down the mountain?","Can stone tablets speak for God?","The Ten Commandments and History of the World, Part I"],"ss-008":["What should the museum label say about a stolen object?","Two meanings of “from” on a museum label","Black Panther"],"ss-009":["What is missing from Denuto’s plea to the judge?","A courtroom plea that might work better next door","The Castle"],"ss-010":["Who is “Rome’s enemy” in the prophecy?","The ambiguity that lets both rivals claim the prophecy","Battle of the Milvian Bridge"],"ss-011":["Does a sign change its meaning when it turns sideways?","A quarter turn away from a new meaning?","The History of Writing"],"ss-012":["What does a map of the Middle Passage leave out?","What the map of the Middle Passage leaves out","The Atlantic slave trade"],"ss-013":["Is the murder weapon really one of a kind?","A unique knife with a twin?","12 Angry Men"],"ss-014":["Does Troy ever answer Cory’s question?","Could a pause tell Cory more than his father’s reply?","Fences"],"ss-015":["What choice did Aline’s parents have?","Can a signature under threat mean consent?","Bones of Crows"],"ss-017":["When does a costume make fun of someone?","Can an accent be a costume?","Kim’s Convenience"],"ss-018":["What happens to Don’s Carousel pitch when you reverse the slides?","Which way does time turn on Don’s Carousel?","Mad Men"],"ss-019":["How does the moon landing sell a burger?","A moon landing at a table without a TV","Mad Men"],"ss-020":["What does “a cure for the common breakfast” promise?","When does a cereal slogan sound like a prescription?","Mad Men"],"ss-021":["Who made the commercial that won Don’s award?","Peggy’s idea, Don’s award","Mad Men"],"ss-022":["Can the girl in Beans see what the camera shows us?","Whose point of view follows the cut to the road?","Beans"],"ss-024":["How does a missing door get a laugh in PlayTime?","The door handle that delivers the punchline","PlayTime"],"ss-025":["What does the cut to Katharine’s face suggest?","Can a cut to Katharine’s face make an accusation?","Official Secrets"],"ss-026":["Is David still talking about wine?","Does David’s taste in wine need a label?","Schitt’s Creek"],"ss-027":["Can Homer clear his friends with one rocket?","Can one landing tell us a rocket’s limit?","October Sky"],"ss-028":["How does Jacob decide where to dig?","How should Jacob choose a site for a well?","Minari"],"ss-029":["Why is the cut to the employees funny?","The punchline in a pair of folded arms","Superstore"],"ss-030":["What does the marshal mean by “I don’t care”?","Can you hear disbelief in “I don’t care”?","The Fugitive"],"ss-031":["What is everyone betting on at Selena Gomez’s table?","How many bets can one hand lose?","The Big Short"],"ss-032":["Whose words are the people at the windows shouting?","A spontaneous outburst on cue?","Network"],"ss-033":["Who is Akeelah talking to when she reads the wall?","The pause that turns a question back on Akeelah","Akeelah and the Bee"],"ss-034":["What did the wedding guests think Paula said?","When does a star sign become the punchline?","Bend It Like Beckham"],"ss-035":["Did Chidi choose, or did he run out of time?","Does hesitation count as choosing a track?","The Good Place"],"ss-036":["Who is Pai’s speech for?","A speech addressed to an empty seat","Whale Rider"],"ss-037":["What is this picture of fries selling?","An ad for what’s missing from the fries","Mad Men"],"ss-038":["Which childhood story would you use to sell Hershey’s?","Which version of Don’s childhood sells chocolate?","Mad Men"],"ss-039":["How did cerulean get into Andy’s closet?","How much choice is there in cerulean?","The Devil Wears Prada"],"ss-040":["Who is Meryl’s cocoa speech really for?","Is the cocoa for Truman or the camera?","The Truman Show"],"ss-041":["Should the Athletics sign Scott Hatteberg?","A bargain at bat, a liability in the field?","Moneyball"],"ss-042":["Why is Katherine Johnson away from her desk so long?","The half mile missing from the supervisor’s question","Hidden Figures"],"ss-043":["Why does Millet put the harvest so far away?","Why does Millet put abundance in the background?","Jean-François Millet’s The Gleaners"],"ss-044":["What does Louise know that Josephine doesn’t?","The door the narrator opens only to us","The Story of an Hour"],"ss-045":["What did Feynman’s ice water test show?","A headline too big for a glass of ice water?","Challenger hearing"],"ss-046":["Why did Gordon Parks put a flag behind Ella Watson?","A portrait of Ella Watson or of America?","A Gordon Parks photograph"],"ss-047":["What is wrong with the school clock?","Where the clock outruns the metaphor","A school clock case study"],"ss-048":["How would you refuse Rome’s demand?","The price of peace according to Rome","Barbarians"],"ss-049":["What are the rules of the paper hole?","A paper hole you can reach through","The Black Hole"],"ss-050":["Are the girls where Mr Neville thinks they are?","Can a cut put Molly on Neville’s map?","Rabbit-Proof Fence"],"ss-051":["What do the police know in The Tell-Tale Heart?","Dramatic irony beneath the narrator’s chair","The Tell-Tale Heart"],"ss-052":["Whose cookies are they?","His last cookie or hers?","Snack Attack"],"ss-053":["When can you call him a thief?","Can a camera angle turn a runner into a thief?","Points of View (The Guardian)"],"ss-054":["What does the flag mean in each Wavin’ Flag?","Can a new verse change what a flag stands for?","Wavin’ Flag"],"ss-055":["Does the line sound like an invitation or a demand?","The reaction shot that could turn a demand into an invitation","Voice, framing and Denice Frohman’s Accents"],"ss-056":["Is one of Frost’s roads really less travelled?","Two roads equally worn until the retelling","The Road Not Taken"],"ss-057":["Did the new rule or the extra hours help the robotics club?","Two more students at the bench, four extra hours","School admissions case study"],"ss-058":["Which shot of the kettle builds more suspense?","More suspense with the kettle in view?","The Wonderful Tea-Kettle"],"ss-059":["How can Parvana feed her family?","The family that depends on a girl who can’t go out alone","The Breadwinner"],"ss-060":["What connects dancers who never share a shot?","A duet in separate shots","Pachinko"],"ss-061":["How do you know when the mouse’s story has started?","Where does the knitting end and the story begin?","The Mountain of SGaana"],"ss-062":["What makes these people a family?","Can a caption make a family?","Shoplifters"],"ss-063":["How does a new band look as if it has played for years?","Can a band rehearse looking effortless?","Sing Street"],"ss-064":["What can a receipt for Guernica prove?","Did Guernica change hands or just addresses?","El Ministerio del Tiempo"],"ss-065":["Who gets Wadjda her bicycle?","The two people behind Wadjda’s solo ride","Wadjda"],"ss-066":["Whose name goes first in the credits?","One superhero, a village in the credits","Supa Modo"],"ss-067":["Can old footage tell a new story?","Whose story does a borrowed newsreel tell?","Three Thousand"],"ss-068":["Is Don still trying to keep Peggy?","Is Don still bargaining in silence?","Mad Men"],"ss-069":["Does a rumoured price change what people see?","Can a rumour colour a Rothko?","Mad Men"],"ss-070":["Why do the clients hate a perfect copy?","What a perfect imitation can miss","Mad Men"],"ss-071":["Who quit whom in Don’s letter about tobacco?","Can a headline change who quit?","Mad Men"],"ss-072":["Who is performing while Megan sings?","Megan’s song, Don’s performance?","Mad Men"],"ss-073":["How does Bernard agree with both sides of one poll?","Can a poll make Bernard disagree with himself?","Yes, Prime Minister"],"ss-074":["What happens to the pawns in D’Angelo’s chess lesson?","How far can a pawn go in D’Angelo’s metaphor?","The Wire"],"ss-075":["Why does the owner peel her own mushrooms?","Why give a mushroom so much screen time?","The Bear"],"ss-076":["Can Helly refuse a decision she can’t remember making?","Does yesterday’s Helly speak for today’s?","Severance"],"ss-077":["Can Data say no?","Can a piece of equipment object?","Star Trek: The Next Generation"],"ss-078":["Is Jimmy’s phone test fair to Chuck?","What can Jimmy’s phone prove about Chuck’s pain?","Better Call Saul"],"ss-079":["Do the students want harder work or the “gifted” label?","Would you want the work without the label “gifted”?","Abbott Elementary"],"ss-080":["What size is a “child size” soda?","How many ounces in “child size”?","Parks and Recreation"],"ss-081":["What makes an argument more than contradiction?","Does the price of an argument include reasons?","Monty Python’s Flying Circus"],"ss-082":["Does Luthen’s speech answer Lonni’s question?","Luthen’s sacrifice, Lonni’s debt?","Andor"],"ss-083":["What do Simin and Nader really disagree about?","Whose memory makes Nader a son?","A Separation"],"ss-084":["Should Gondo still pay the ransom?","A father’s duty on a stranger’s word","High and Low"],"ss-085":["Why does nobody drain the pool?","A montage of busy people and standing water","Ikiru"],"ss-086":["Where does the rainwater go in Parasite?","What a long walk downhill can foreshadow","Parasite"],"ss-088":["Who decides how fast the worker eats?","The machine that eats your lunch break","Modern Times"],"ss-089":["Where should the bookshop put Monk’s novels?","Is the bookshop shelving Monk or his novels?","American Fiction"],"ss-090":["What can a customer know from Cassius’s voice?","Can Cassius borrow the sound of money?","Sorry to Bother You"],"ss-091":["What can a jury know from a recording?","Can you hear a raised hand?","Anatomy of a Fall"],"ss-092":["Who is the girl leaving food for?","A trail of food for someone outside the frame","The Zone of Interest"],"ss-093":["Can a critic use his own childhood in a review?","A child’s memory in a critic’s verdict","Ratatouille"],"ss-094":["What helps Bing Bong get up?","Can Sadness save time by stopping?","Inside Out"],"ss-095":["Who in the family actually saw what Bruno did?","How reliable is a chorus of witnesses?","Encanto"],"ss-096":["Should Truman trust Christof at the door?","A warning about the world from the man who built the sky","The Truman Show"],"ss-097":["Should More arrest Rich before he commits a crime?","Would Roper risk arrest under his own rule?","A Man for All Seasons"],"ss-098":["Did Faye steer the women toward marriage?","A leading question on Faye’s ring finger?","Mad Men"],"ss-099":["What do the marks tell strangers about Don’s father?","Does the warning on the fence belong on Don’s door?","Mad Men"],"ss-100":["Should Cooper fire Don for lying about his name?","How Pete could prove a lie and lose his case","Mad Men"],"ss-101":["Why is Joan angry that Peggy helped her?","Peggy’s decision, Joan’s reputation","Mad Men"],"ss-102":["Who deserves credit for the Burger Chef idea?","“My Way” for two","Mad Men"],"ss-103":["Did Don write the Coke ad?","Can a cut put an ad in Don’s head?","Mad Men"],"ss-104":["Why does Greenland look as big as Africa on some maps?","Equal areas on an unequal map","The West Wing"],"ss-105":["Can a board vote freely while Logan watches?","How many votes does Logan’s glance carry?","Succession"],"ss-106":["Why does the second bouquet lose points?","Two gifts of roses, two moral scores","The Good Place"],"ss-107":["What does the girl hear when the nun speaks?","Can subtitles turn a pause into disobedience?","Reservation Dogs"],"ss-108":["Should a low rating cost Lacie her seat?","When a rating outranks a passenger","Black Mirror"],"ss-109":["Why does Bluey want the bird to die in the game?","How true must a game of vet be?","Bluey"],"ss-110":["How does Picard learn what Dathon means?","An allusion Picard recognizes but can’t explain","Star Trek: The Next Generation"],"ss-111":["Did Springfield really vote for the monorail?","Can Springfield count a chorus as a vote?","The Simpsons"],"ss-112":["Who decides what a normal face looks like?","Whose idea of normal stays out of frame?","The Twilight Zone"],"ss-113":["Who explained Chernobyl at the real trial?","Can a drama get the science right and the trial wrong?","Chernobyl"],"ss-114":["Should the newsroom report that Giffords has died?","Several newscasts, one source?","The Newsroom"],"ss-115":["How should Iroh answer Zuko’s apology?","Can a hug finish Zuko’s sentence?","Avatar: The Last Airbender"],"ss-116":["Should Louise correct her kangaroo story?","Does the kangaroo story end when the officer leaves?","Arrival"],"ss-117":["Why can’t you take back a rumour?","Can a feather take back a rumour?","Doubt"],"ss-118":["What does Mrs. Miller fear more than the school?","Which side of the school gates is safer?","Doubt"],"ss-119":["Should someone tell Nai Nai that she is ill?","Nai Nai’s diagnosis, everyone else’s decision","The Farewell"],"ss-120":["Does the music make you forget that Wiesler is spying?","A sonata for an uninvited listener","The Lives of Others"],"ss-121":["How many meanings fit in “She left it here”?","How many corrections fit in “She left it here”?","The Conversation"],"ss-122":["Why do the jurors turn their backs on Juror Ten?","What are the jurors turning their backs on?","12 Angry Men"],"ss-123":["Who really shot Liberty Valance?","The hero who contradicts his own legend","The Man Who Shot Liberty Valance"],"ss-124":["Does wanting France to stay mean accepting torture?","The colonel’s question that puts reporters on the defensive","The Battle of Algiers"],"ss-125":["How does the drawing change when Kaguya runs?","Can the lines of a sleeve show more than speed?","The Tale of the Princess Kaguya"],"ss-126":["What is making the bathhouse guest smell?","Whose mess can Chihiro smell?","Spirited Away"],"ss-127":["What does the hug on the beach leave out?","How much of Cleo’s work fits in a hug?","Roma"],"ss-128":["What do we stop hearing when Ruben takes off his hearing devices?","Whose silence fills the square?","Sound of Metal"],"ss-129":["Does Colm owe Pádraic a reason?","Is there room for a reply in Colm’s goodbye?","The Banshees of Inisherin"],"ss-130":["Can a teacher order you to think for yourself?","Free thought by order of Mr. Keating","Dead Poets Society"],"ss-131":["Why does Vito refuse to answer the lawyer?","The false premise under the hood","My Cousin Vinny"],"ss-132":["Can you criticize a city you love?","Can Jimmie hear love in a complaint about his city?","The Last Black Man in San Francisco"],"ss-133":["How do you test a repair you can’t touch?","A working repair the crew can’t build?","Apollo 13"],"ss-134":["Who still says it that way?","The right verb in the wrong company?","The Class (Entre les murs)"],"ss-135":["Can one prisoner prove the teacher wrong?","Marji’s uncle against a count of zero","Persepolis"],"ss-136":["What comes in threes?","A timeline you can sing backwards","Three Is a Magic Number"],"ss-137":["How can zero make a number bigger?","A hero worth nothing?","My Hero, Zero"],"ss-138":["How do you count by twos when one is left over?","The odd passenger on an ark full of pairs","Elementary, My Dear"],"ss-139":["Does every zoo head mean four legs?","A bird in a zoo that counts by fours","The Four-Legged Zoo"],"ss-140":["Can you count by fives to fifty?","How much hiding time fits in a pause?","Ready or Not, Here I Come"],"ss-141":["How many ways can you draw six?","Two pictures that sound exactly alike","I Got Six"],"ss-142":["Is seven really Sampson’s lucky number?","Seven takes credit for Sampson’s luck","Lucky Seven Sampson"],"ss-143":["How many beats are in five figure eights?","Can you hear a figure eight?","Figure Eight"],"ss-144":["Can you predict the next score in nines?","The mouse’s move or the cat’s plan?","Naughty Number Nine"],"ss-145":["How do you multiply by eleven in your head?","How do you make ten stand out in a crowd of eleven?","The Good Eleven"],"ss-146":["How would you count if you had twelve fingers?","Do two hands always make ten?","Little Twelvetoes"],"ss-147":["Which noun can a witness be sure of?","When does a noun say more than the witness saw?","A Noun is a Person, Place or Thing"],"ss-148":["Can you draw a verb you can’t see?","How do you draw a verb like “worry”?","Verb: That’s What’s Happening"],"ss-149":["What does “but” make you expect?","The surprise in the railcar after “but”","Conjunction Junction"],"ss-150":["What feeling is in an “Oh!”?","An “Oh!” that changes meaning with a shrug","Interjections!"],"ss-151":["Which adjective would help your friend see the campsite?","Can a muddy campsite be lovely?","Unpack Your Adjectives"],"ss-152":["Which adverb makes a promise you can check?","Is the adverb “soon” worth paying extra for?","Lolly, Lolly, Lolly, Get Your Adverbs Here"],"ss-153":["Who does “he” mean in this sentence?","Rufus waved to his friend as he left. Who left?","Rufus Xavier Sarsaparilla"],"ss-154":["How far can one preposition send an ant?","A preposition sends an ant off course","Busy Prepositions"],"ss-155":["Where does the subject end and the predicate begin?","Is Mr. Morton still the subject of his own story?","The Tale of Mr. Morton"],"ss-156":["What would the king sing back?","Could the king sing “No More Kings”?","No More Kings"],"ss-157":["Did one shot cause the American Revolution?","A revolution after one shot or because of it?","The Shot Heard 'Round the World"],"ss-158":["Who is “we” in “We the People”?","Who belongs in the Preamble’s “we”?","The Preamble"],"ss-160":["Who can still stop the bill?","A talking bill asks who can still say no","I’m Just a Bill"],"ss-161":["What does the melting pot leave out?","An ingredient with a say in the recipe","The Great American Melting Pot"],"ss-162":["Who already lived in the “elbow room”?","Whose fields count as “elbow room”?","Elbow Room"],"ss-163":["How does Fireworks make history sound like a party?","Who still cheers for independence when the music stops?","Fireworks"],"ss-164":["What problem does the machine solve?","Can a machine tell its own origin story?","Mother Necessity"],"ss-165":["What do the three branches of government do?","Which circus ring decides what “quiet” means?","Three-Ring Government"],"ss-166":["How does your vote get to the Electoral College?","A college where nobody goes to class?","I’m Gonna Send Your Vote to College"],"ss-167":["What can you do if you are too young to vote?","A call to action for someone too young to vote","Presidential Minute"],"ss-168":["Can you see the fall coming?","Who sees the fall coming first?","A Victim of Gravity"],"ss-169":["What should Janet say about Pluto now?","What would Pluto have to change in its introduction?","Interplanet Janet"],"ss-170":["Which machine works like your body?","Where does the body stop behaving like a machine?","The Body Machine"],"ss-171":["Which way does blood travel through your body?","A heart in rhythm, a dance in the wrong direction","Do the Circulation"],"ss-172":["What is Earth complaining about?","Can a reporter quote a singing planet?","The Energy Blues"],"ss-173":["Which bones are connected?","Do neighbouring bones in a song meet in the body?","Them Not-So-Dry Bones"],"ss-174":["What turns a generator?","Can a beat turn a generator?","Electricity, Electricity"],"ss-175":["How does your body send a message?","Who sent the telegram inside your body?","Telegraph Line"],"ss-176":["What does the weather show leave out of the forecast?","What time is the storm’s grand entrance?","The Greatest Show on Earth (The Weather Show)"],"ss-177":["Does Mr. Chips understand Scooter?","Would Mr. Chips notice a different question?","Scooter Computer and Mr. Chips · Introduction"],"ss-178":["What does each part of a computer do?","Two computer parts competing for the same verb","Scooter Computer and Mr. Chips · Hardware"],"ss-179":["Can you give a computer perfect instructions?","One command, two ways to obey","Scooter Computer and Mr. Chips · Software"],"ss-180":["What does a batting average need to know?","When do two hits beat two hits?","Scooter Computer and Mr. Chips · Number Cruncher"],"ss-181":["Who pays interest and who earns it?","If I borrow, who earns the interest?","Dollars and Sense"],"ss-182":["How does Max make taxes sound good?","Can a tune sell a tax?","Tax Man Max"],"ss-183":["Why does the family say no?","Do the bills add up to a no?","Where the Money Goes"],"ss-184":["Can $7.50 last all week?","What Monday’s purchase costs you on Friday","$7.50 Once a Week"],"ss-185":["How big was the debt behind the dinosaur?","A dinosaur twice as tall, a debt twice as big?","Tyrannosaurus Debt"],"ss-186":["What makes someone say yes to a trade?","Twice the offer and still no deal","This for That"],"ss-187":["What do you own when you buy a share?","A confident pigeon and an uncertain profit","Walkin' on Wall Street"],"ss-188":["When has a cheque actually been paid?","Does “sent” mean “paid”?","The Check’s in the Mail"],"ss-189":["What can one reporter see at the North Pole?","How much of the Arctic fits in one report?","Report from the North Pole"],"ss-190":["How often does one small habit save water or power?","If the chorus repeats, does the chore?","The Little Things We Do"],"ss-191":["What instrument could you make from rubbish?","Clink, clank, can I join the band?","The Trash Can Band"],"ss-192":["How do you ask someone to save water?","When does “ought to” sound like “must”?","You Oughta Be Savin' Water"],"ss-193":["What lives outside the picture in the rainforest?","A rainforest that sounds bigger than it looks","The Rainforest"],"ss-194":["Who is the beach sign talking to?","Who is “you” on a beach sign?","Save the Ocean"],"ss-195":["Where did this litter come from?","Where the litter trail turns into a guess","Fat Cat Blue: The Clean Rivers Song"],"ss-196":["What animals live in a city garden?","A whole zoo you could step over","A Tiny Urban Zoo"],"ss-197":["How does sunlight run a machine?","Can three pictures explain how sunlight powers a machine?","Solar Power to the People"],"ss-198":["How can you tell that the wind is blowing?","Must it have been the wind?","Windy and the Windmills"],"ss-199":["What makes a carbon footprint bigger?","A smaller carbon footprint in the same shoes","Don’t Be a Carbon Sasquatch"],"ss-200":["Which of the three R’s comes first?","Three verbs for a cup we might never need","The 3 R’s"],"ss-201":["What turns a notice into a poem?","Where should a line about a late bus stop?","What makes a poem … a poem?"],"ss-202":["Why do two people miss each other at “the field”?","Two teammates at opposite ends of “by the field”","How miscommunication happens (and how to avoid it)"],"ss-203":["Which kind of persuasion is this?","When a trusted speaker still needs proof","How to use rhetoric to get what you want"],"ss-204":["What can a metaphor add by accident?","Can a metaphor give a queue teeth?","The art of the metaphor"],"ss-205":["When does “Lovely weather!” mean the opposite?","“Lovely weather” in a downpour","What is verbal irony?"],"ss-206":["Can you describe a place without naming it?","A setting you can smell before you see it","How to write descriptively"],"ss-207":["When does repeated speech turn into music?","The beat you can hear before it happens","Why we love repetition in music"],"ss-208":["How do four people cross the bridge in time?","Can the fastest walker cost everyone time?","Can you solve the bridge riddle?"],"ss-209":["How can one word save a line of prisoners?","How the wrong hat colour can send the right signal","Can you solve the prisoner hat riddle?"],"ss-210":["What makes a situation Kafkaesque?","You need permission to get the permission form","What makes something “Kafkaesque”?"],"ss-211":["Can a story change what you would do?","A fictional wallet and a real change of mind?","How fiction can change reality"],"ss-212":["Which small word must an interpreter never drop?","A Friday meeting that depends on “only”","How interpreters juggle two languages at once"],"ss-213":["Why is there a “b” in “doubt”?","The history you can’t hear in “doubt”","Why is there a “b” in doubt?"],"ss-214":["What does the audience know that the character doesn’t?","Dramatic irony in an empty envelope","In on a secret? That’s dramatic irony"],"ss-215":["When can a semicolon join two sentences?","A cat and a bus one semicolon apart","How to use a semicolon"],"ss-216":["How do you know a rhyme is coming?","A rhyme with room for a surprise","The pleasure of poetic pattern"],"ss-217":["When does admiring a flower become claiming it?","How does a neighbour say “mine” without a word?","Neighbours"],"ss-218":["What happens outside while the couple fight?","One cut that changes the tone of a quarrel","The Big Snit"],"ss-219":["Why is it funny every time the cat comes back?","Can the cat come back a panel too soon?","The Cat Came Back"],"ss-220":["Why can’t he wear that hockey sweater?","A flash of colour that could cost a place on the ice","The Sweater"],"ss-221":["Can you build a sandcastle in the wrong order?","A sandcastle built out of order","The Sand Castle"],"ss-222":["Can you see jazz?","Can a splash of colour miss a beat?","Begone Dull Care"],"ss-223":["What does log driving have to do with waltzing?","A waltz lesson on a rolling log","Log Driver’s Waltz"],"ss-224":["How does a complaint about flies get funnier?","The same chorus with a bigger bite","Blackfly"],"ss-225":["When is it too late to object?","When is an objection too late to change a vote or an order?","Rome and Zulu"],"ss-226":["Why can’t you hear the B in “debt”?","Which B can you hear in “obvious debt”?","ISMO · Silent B"],"ss-227":["If the K in “know” is silent, can the 7 in 75 be silent too?","If the K in “know” is silent, can the 7 in 75 be silent too?","ISMO · Silent K and W"],"ss-228":["Why do “one” and “won” sound the same?","Why can you hear a W in “one” and lose it in “two”?","ISMO · One, won and two"],"ss-229":["Can you hear the difference between Sean, Shaun and Shawn?","Can you hear the difference between Sean, Shaun and Shawn?","ISMO · Spelling names"],"ss-230":["Can you sell a shell without mixing up S and SH?","Can you sell a shell without mixing up S and SH?","ISMO · S and SH"],"ss-231":["Do the two TH sounds in “this Thursday” match?","Do the two TH sounds in “this Thursday” match?","ISMO · The two TH sounds"],"ss-232":["How many R sounds can you hear in “car park”?","How many R sounds can you hear in “car park”?","ISMO · R across accents"],"ss-233":["How do you say “squirrel”?","Where is the vowel hiding in ‘squirrel’?","ISMO · Consonant groups and stress"],"ss-234":["How can you answer “What’s up?” with “What’s up?”","How can you answer “What’s up?” with “What’s up?”","ISMO · Greetings"],"ss-235":["How much can you ask for with one word?","How much can you ask for with one word?","ISMO · Polite requests"],"ss-236":["When does “dude” sound too friendly?","When does “dude” sound too friendly?","ISMO · Forms of address"],"ss-237":["How do you start small talk with a neighbour?","Five hours in an elevator and still no small talk?","ISMO · Starting a conversation"],"ss-238":["When someone pours a drink, how do you answer “Say when”?","When someone pours a drink, how do you answer “Say when”?","ISMO · Food and drink"],"ss-239":["How can “I’m down” mean yes and “I’m good” mean no?","How can “I’m down” mean yes and “I’m good” mean no?","ISMO · Casual replies"],"ss-240":["Is “Can I help you?” always an offer?","Is “Can I help you?” always an offer?","ISMO · Tone and context"],"ss-241":["Why is a “restroom” the wrong place for a nap?","Which door would you choose in an unfamiliar building?","ISMO · Asking for directions"],"ss-242":["How do you order a drink when the word escapes you?","How do you order a drink when the word escapes you?","ISMO · Describing a missing word"],"ss-243":["Why say “I’m not gonna lie” before giving directions?","Why say ‘I’m not gonna lie’ before giving directions?","ISMO · Softening an opinion"],"ss-244":["How can “Language!” tell someone to stop?","How can “Language!” tell someone to stop?","ISMO · One-word warnings"],"ss-245":["Why am I in a car and on a bus?","Two passengers inside, two different prepositions?","ISMO · Travel prepositions"],"ss-246":["Why say “at the theatre” and then just “here”?","Where does the extra word come from?","ISMO · Location words"],"ss-247":["Can you sit on the bed while someone is in bed?","Who has gone to sleep?","ISMO · In bed and on the bed"],"ss-248":["Are you excited, or are you exciting?","Are you excited, or are you exciting?","ISMO · Adjective endings"],"ss-249":["When do you say “quiet” and when do you say “quietly”?","How quiet is a mouse in the ceiling?","ISMO · Quiet and quietly"],"ss-250":["Why can’t a sentence end in “I’ll”?","Why can “I will” end a reply when “I’ll” can’t?","ISMO · Short answers"],"ss-251":["Did you work hard or hardly work?","Did you work hard or hardly work?","ISMO · Hard and hardly"],"ss-252":["What are you supposed to say if you see “something”?","What are you supposed to say if you see “something”?","ISMO · Something and anything"],"ss-253":["Did they move in, move on or move into?","When paper cheques disappeared, did people move on or move in?","ISMO · Phrasal verbs"],"ss-254":["Who is “they” in this sentence?","If “they” put a man on the moon, who made my leaf blower?","ISMO · Clear pronoun references"],"ss-255":["How can two pounds of potatoes be three pounds?","How can two pounds of potatoes be three pounds?","ISMO · Prices and weights"],"ss-256":["What goes in a box marked DOB?","What goes in a box marked DOB?","ISMO · Forms and abbreviations"],"ss-257":["Why do we spell out FBI but say NASA?","Why do we spell out FBI and say NASA as a word?","ISMO · Initialisms and acronyms"],"ss-258":["If someone gives you a tip, do you get paid?","If someone gives you a tip, do you get paid?","ISMO · Words with several meanings"],"ss-259":["Why would a suitcase fit in a boot?","Why would a suitcase fit in a boot?","ISMO · Regional vocabulary"],"ss-260":["Does a computer need a shoe to boot up?","Does a computer need a shoe to boot up?","ISMO · Nouns and verbs"],"ss-261":["What does “hit the spot” mean?","If lunch hit the spot, where is the spot?","ISMO · Food idioms"],"ss-262":["Can you call a film “finger-licking good”?","Can a movie be finger-licking good?","ISMO · Choosing a compliment"],"ss-263":["Does “I can’t wait” mean you’re in a hurry?","Does “I can’t wait” mean you’re in a hurry?","ISMO · Can’t wait"],"ss-264":["Does “slept like a baby” mean you slept well?","If you slept like a baby, were you up all night?","ISMO · Describing sleep"],"ss-265":["When do you feel like a fish out of water?","Can a fish out of water still enjoy the party?","ISMO · Feeling out of place"],"ss-266":["How can someone who “literally died” tell you about it?","How can someone who ‘literally died’ tell you about it?","ISMO · Exaggeration"],"ss-267":["What does “head over heels” mean?","If my head is above my heels, am I in love?","ISMO · Falling and being in love"],"ss-268":["When would you use a ten-foot pole to say no?","Why would you need a ten-foot pole to say no?","ISMO · Strong refusals"],"ss-269":["What is the difference between “shit” and “the shit”?","When does an article turn an insult into praise?","ISMO · Articles in slang"],"ss-270":["How can slang tell you who knows the job?","Does ‘she knows her shit’ mean she needs help?","ISMO · Knowledge and negation"],"ss-271":["Is it criticism or a sign that someone cares?","Does giving someone shit mean you care?","ISMO · Caring and criticism"],"ss-272":["What did the speaker leave off the list?","How much does ‘and shit’ add to a list?","ISMO · Vague lists"],"ss-273":["How can the same ending praise one person and insult another?","Why can ‘badass’ be a compliment and ‘dumbass’ an insult?","ISMO · Emphasis and insults"],"ss-274":["Did Ramesses II build everything with his name on it?","Two royal names on one gate. Who built it?","History vs. Ramesses II"],"ss-275":["Why did another king put Alexander on his coins?","Whose power does a dead king’s portrait advertise?","History vs. Alexander the Great"],"ss-276":["Was Cleopatra a charmer or a diplomat?","Can a biographer turn diplomacy into charm?","History vs. Cleopatra"],"ss-277":["Did Augustus really give Rome back its republic?","Did Rome’s first emperor give the republic back?","History vs. Augustus"],"ss-278":["Does Genghis Khan deserve credit for the Mongol mail?","How far can a letter carry a conqueror’s reputation?","History vs. Genghis Khan"],"ss-279":["Who built Tamerlane’s beautiful city?","Can one city’s building boom explain another city’s loss?","History vs. Tamerlane"],"ss-280":["Did Columbus discover an island that people already lived on?","Can you discover an island that already has a name?","History vs. Christopher Columbus"],"ss-281":["Why did Henry VIII break with the Pope?","Why did a marriage dispute need a law for future kings?","History vs. Henry VIII"],"ss-282":["Did Russia need an empress with total power?","Does a longer journey justify a more powerful ruler?","History vs. Catherine the Great"],"ss-283":["Did Marie Antoinette buy the diamond necklace?","How could a necklace the queen refused cost her so much?","History vs. Marie Antoinette"],"ss-284":["How did Jefferson answer Benjamin Banneker?","Did praise for an almanac answer a challenge about liberty?","History vs. Thomas Jefferson"],"ss-285":["Did Napoleon save the French Revolution or end it?","How could a republic have a hereditary emperor?","History vs. Napoleon Bonaparte"],"ss-286":["Was Andrew Jackson responsible for the Trail of Tears?","Who is responsible when the next president enforces the policy?","History vs. Andrew Jackson"],"ss-287":["Did the people of India want Victoria as Empress?","What can a cheering crowd prove about an absent queen?","History vs. Queen Victoria"],"ss-288":["Was Freud right about dreams?","How much can one thirsty dreamer prove?","History vs. Sigmund Freud"],"ss-289":["Did Lenin overthrow the tsar?","Two revolutions, one misleading verb?","History vs. Vladimir Lenin"],"ss-290":["Why is Che Guevara’s face everywhere?","Can a portrait turn defeat into victory?","History vs. Che Guevara"],"ss-291":["Did Nixon admit that he did anything wrong?","What does a resignation speech admit?","History vs. Richard Nixon"],"ss-292":["The Lottery Ticket","The Lottery Ticket · Why would Ivan rather wait?","Anton Chekhov"],"ss-cgc1w-001":["Draw Canada from memory","A Great Lake in the wrong neighbourhood","Explore Canada"],"ss-cgc1w-002":["Use a compass rose to give directions","A crooked walk due north","Explore Canada"],"ss-cgc1w-003":["What makes a location a place?","How far can a poem narrow the search on a map?","Explore Canada"],"ss-cgc1w-004":["Label a map of Canada so that anyone can read it","When a capital’s name crowds an island off the map","Explore Canada"],"ss-cgc1w-005":["Choose symbols and labels for a map","A trail the colour of water","Explore Canada"],"ss-cgc1w-006":["Find any point with latitude and longitude","One missing letter, two possible longitudes","Explore Canada"],"ss-cgc1w-007":["Work out the time across Canada","A phone call from Friday to Saturday","Explore Canada"],"ss-cgc1w-008":["Where does your neighbourhood’s water and power come from?","How far beyond your neighbourhood does your tap reach?","Explore Canada"],"ss-cgc1w-009":["What is the difference between a neighbourhood and a community?","Where does a community end when the last streetcar leaves?","Explore Canada"],"ss-cgc1w-010":["How do six people see one photograph of Kensington Market?","Which view of Kensington Market breaks the pattern?","Explore Canada"],"ss-cgc1w-011":["Who gets heard in a group discussion?","Can a pie chart tell you who felt heard?","Explore Canada"],"ss-cgc1w-012":["Read and convert map scales","Which map scale survives the photocopier?","Explore Canada"],"ss-cgc1w-013":["What makes it rain?","How does air climb without a mountain?","Explore Canada"],"ss-cgc1w-014":["Why do two places in Canada have different climates?","How far uphill does a lake’s influence reach?","Explore Canada"],"ss-cgc1w-015":["Map Canada’s natural hazards","Does a blank on a hazard map mean safety?","Explore Canada"],"ss-cgc1w-016":["Why do people leave home and why do they choose Canada?","The push and pull behind two arrivals at Pier 21","Explore Canada"],"ss-cgc1w-017":["Which country suits this family best?","When higher rent is worth the move","Explore Canada"],"ss-cgc1w-018":["Where does your food come from?","How many places can one jar of jam come from?","Explore Canada"],"ss-cgc1w-019":["Plan a neighbourhood that still works when a street closes","A longer walk from the closer house","Explore Canada"],"ss-cgc1w-020":["Describe a lake in fifteen words","Can fifteen words put a lake on the map?","Explore Canada"],"ss-cgc1w-021":["Put a news story on the map","The journey a map adds to a news story","Explore Canada"],"ss-cgc1w-022":["Compare two places with field notes","Birdsong outside the frame at Point Pelee","Explore Canada"],"ss-cgc1w-023":["How would five people see this landscape?","What grows in the shadow of the Brick Works?","Explore Canada"],"ss-cgc1w-024":["How do ads show immigrants?","How a soundtrack can change the country you expect to find","Explore Canada"],"ss-cgc1w-025":["What can a documentary show you about belonging?","Can a camera show who belongs?","Explore Canada"],"ss-cgc1w-026":["Who earns the money from a chocolate bar?","Equal shares of a chocolate bar, unequal profits?","Explore Canada"],"ss-cgc1w-027":["Build it with fewer resources than your rivals","Can a team with fewer supplies finish first?","Explore Canada"],"ss-cgc1w-028":["How much water does one person use in a day?","A day’s share of a week’s laundry","Explore Canada"],"ss-cgc1w-029":["Survey your class about water","Does a blank count as zero litres?","Explore Canada"],"ss-cgc1w-030":["How fast is a country’s population growing?","More new residents at a slower growth rate?","Explore Canada"],"ss-cgc1w-031":["Why did people move to Canada?","How much of a family’s move can a pie chart explain?","Explore Canada"],"ss-cgc1w-032":["Draw Canada’s population pyramid","How old is the bulge in Canada’s population pyramid?","Explore Canada"],"ss-cgc1w-033":["Read a climate graph","Can January put a weather station on the map?","Explore Canada"],"ss-cgc1w-034":["Where does Canada’s electricity come from?","How much electricity does a megawatt promise?","Explore Canada"],"ss-cgc1w-035":["Draw hills on a flat map","Finding the steepest climb on a flat map","Explore Canada"],"ss-cgc1w-036":["What helped newcomers settle and what didn’t?","Would both newcomers recommend the same welcome?","Explore Canada"],"ss-cgc1w-037":["What connects the Downey/Collins family to Nova Scotia?","Can two dates prove a family stayed in Nova Scotia?","Explore Canada"],"ss-cgc1w-038":["What do refugees need when they arrive and later?","Whose idea of help fits a refugee’s needs?","Explore Canada"],"ss-cgc1w-039":["How does a separated family find each other?","Three routes to the same place and a missed meeting","Explore Canada"],"ss-cgc1w-040":["What happens to the forest when demand grows?","How many trees does a Thneed cost?","Explore Canada"],"ss-cgc1w-041":["How do people use the land on your street?","Closed for the day or gone for good?","Explore Canada"],"ss-cgc1w-042":["Who should be asked about a change to public space?","Does using a public space give you a say in its design?","Explore Canada"],"ss-cgc1w-043":["Design a public consultation that reaches everyone","Three times the replies, the same missing voices","Explore Canada"],"ss-cgc1w-044":["How do planners share space on Queens Quay?","What would give way for a wider sidewalk on Queens Quay?","Explore Canada"],"ss-cgc1w-045":["How does one change affect a whole lake?","What could rain carry from a trail into George Lake?","Explore Canada"],"ss-cgc1w-046":["Which country has the most young people?","When 10% means more teenagers than 15%","Explore Canada"],"ss-cgc1w-047":["Write questions for a census","Counting one student once in two homes","Explore Canada"],"ss-cgc1w-048":["What did the 1998 ice storm do?","How many people are hidden in one electricity account?","Explore Canada"],"ss-cgc1w-049":["How long did it take to recover from the 1998 ice storm?","A shop with power and a locked door","Explore Canada"],"ss-cgc1w-050":["What services does a newcomer need to reach?","A long trip to an office five minutes away","Explore Canada"],"ss-cgc1w-051":["What can someone do when their own country puts them in danger?","Who can offer protection when music is a crime?","Explore Canada"],"ss-cgc1w-052":["Write a welcome that a new student can say no to","A school welcome that lets you keep your story private","Explore Canada"],"ss-cgc1w-053":["Should a company own a city’s water?","Cheaper tap water for a family without a tap?","Explore Canada"],"ss-cgc1w-054":["Where does a plastic water bottle go?","Does a shorter delivery route mean fewer discarded bottles?","Explore Canada"],"ss-cgc1w-055":["How did Canadian farming change from 2016 to 2021?","Five percentage points without an extra hectare?","Explore Canada"],"ss-cgc1w-056":["What changes when a worker moves between Montréal and Fort McMurray?","How far does a paycheque travel after a move?","Explore Canada"],"ss-cgc1w-057":["What did Chinese railway workers build after the railway?","Can a railway crew list explain a settlement?","Explore Canada"],"ss-cgc1w-058":["How did Japanese Canadian families build communities on the coast?","Did fishing bring the family to the coast?","Explore Canada"],"ss-cgc1w-059":["Why did Canada turn the Komagata Maru away?","When the route to Canada decided who could land","Explore Canada"],"ss-cgc1w-060":["What counts as local food?","A nearby farm on the far side of a border","Explore Canada"],"ss-cgc1w-061":["Should Markham build homes on farmland?","How much farmland would Markham trade for housing?","Explore Canada"],"ss-cgc1w-062":["Design a town you can walk across","A long detour to the school across the tracks","Explore Canada"],"ss-cgc1w-063":["Who gets the curb?","Who gets the curb at delivery time?","Explore Canada"],"ss-cgc1w-064":["Write a survey people can answer","A voice at the park meeting from someone who can’t attend","Explore Canada"],"ss-cgc1w-065":["Did the street redesign work?","A busier street or a busier hour?","Explore Canada"],"ss-cgc1w-066":["Can everyone use this route?","A stroller route that ends one step short","Explore Canada"],"ss-cgc1w-067":["How does Canada decide a refugee claim?","Does a witness’s silence contradict Ms. H?","Explore Canada"],"ss-cgc1w-068":["Why did workers move from India and China to Malaya?","How much choice came with a job offer in Malaya?","Explore Canada"],"ss-cgc1w-069":["Compare three national parks","Fewer visitors on a busier park trail?","Explore Canada"],"ss-cgc1w-070":["Where do refugees come from?","Can a cluster on a map explain why people fled?","Explore Canada"],"ss-cgc1w-071":["Which immigration program fits this person?","Which missing detail could rule out an immigration program?","Explore Canada"],"ss-cgc1w-072":["Where should Canada build its next power station?","More power at the source, less at home","Explore Canada"],"ss-cgc1w-073":["How did one community shape the place it lives in?","Did the population grow or did the census question change?","Explore Canada"],"ss-cgc1w-074":["Tell a resource story as a comic","The missing link between a factory and a changing landscape","Explore Canada"],"ss-cgc1w-075":["Is Canada’s immigration policy working?","Whose success counts in an immigration policy?","Explore Canada"],"ss-cgc1w-076":["Improve one place near you","Who loses room when the neighbourhood gains a bench?","Explore Canada"],"ss-cgc1w-077":["Draw the site before and after","How far must an entrance move to settle an objection?","Explore Canada"],"ss-cgc1w-078":["Present your plan to council","How much can one family’s walk prove to council?","Explore Canada"]};
 return Object.fromEntries(Object.entries(source).map(([id,t])=>{
  const entry=titles[id.replace(/-(practice|adventure|inquiry)$/,'')];
  return [id,entry?{...t,title:entry[0],aliases:[t.title,entry[1],entry[2]]}:t]
 }))
}
function taskLabel(t){return (t.kind?t.kind+' · ':'')+t.title}
function wordForm(q){return String(q||'').toLowerCase().replace(/[’‘]/g,"'").trim()}
function fieldSummary(){
 const done=new Map(),studies=new Set();
 for(const row of state.entries){
  if(!taskAllowed(row.task)||!row.task.startsWith('bb-study-'))continue;
  const t=tasks[row.task];
  if(t.kind==='Source study'){studies.add(JSON.stringify([row.task,row.sourceId||'']));continue}
  if(t.kind!=='Worksheet')continue;
  done.set(row.task,t)
 }
 const rows=Array.from(done.values()).sort((a,b)=>a.tags[0].localeCompare(b.tags[0],'en',{numeric:true})||a.subject.localeCompare(b.subject));
 return '<section class="panel" id="field-progress"><h2>Field Book</h2>'+
 (rows.length?'<p>'+rows.length+' different '+(rows.length===1?'worksheet':'worksheets')+' tried.</p><ul>'+rows.map(t=>'<li>'+esc(t.subject)+' · '+esc(t.tags[0])+' · '+esc(t.title)+'</li>').join('')+'</ul>':'<p>No Field Book worksheets saved yet.</p>')+
 (studies.size?'<p>Source studies tried · '+studies.size+'</p>':'')+'</section>'
}
let shown=15,selectedEntry='';
function matches(){
 const rows=[],term=wordForm(query),q=term.split(/\s+/)
 for(let id of Object.keys(tasks)){
  if(!taskAllowed(id))continue;
  let t=tasks[id],keys=[id,t.code,t.title,...(t.tags||[]),...(t.aliases||[])].map(wordForm)
  const text=keys.concat(wordForm(t.subject),wordForm(t.kind)).join(' ')
  if(q.every(w=>text.includes(w)))rows.push({id,t,exact:!!term&&keys.includes(term)})
 }
 rows.sort((a,b)=>Number(b.exact)-Number(a.exact))
 $('#matches').innerHTML=rows.length?('<p>Showing '+Math.min(shown,rows.length)+' of '+rows.length+'</p>'+rows.slice(0,shown).map(({id,t})=>'<div class="entry"><small>'+esc(t.code)+' · '+esc(t.subject)+'</small><br>'+btn('open',taskLabel(t),id,'text')+'<p>'+esc(t.proof||t.task)+'</p></div>').join('')+(rows.length>shown?btn('more','Show more assignments') : '')):'<p>Try a different code or title.</p>'
}
function progress(){
 const groups=new Map();
 for(const entry of state.entries){
  if(!isLab(entry.task))continue;
  const t=tasks[entry.task],{grade,term}=separated(t,String(entry.response||'')),key=JSON.stringify([t.subject,grade,term]);
  if(!groups.has(key))groups.set(key,{subject:t.subject,grade,term,done:new Set()});
  groups.get(key).done.add(t.tags[0])
 }
 const list=Array.from(groups.values());group=list[group]?group:0;
 let summary='<p>No Module Multiverse worksheets saved yet.</p>';
 if(list.length){
  const {subject,grade,term,done}=list[group],types=new Map();
  for(let [id,t] of Object.entries(tasks))if(isLab(id)&&t.subject===subject&&t.low<=grade&&grade<=t.high&&!types.has(t.tags[0]))types.set(t.tags[0],id);
  const next=[...types.keys()].find(k=>!done.has(k));
  summary='<label>Course<select id="group">'+list.map((x,i)=>option(i,x.subject+' · Grade '+x.grade+' · '+(x.term||'Independent study'),group)).join('')+'</select></label>'+
  '<h3>'+done.size+' of '+types.size+' available problem types tried</h3><p class="note">Counts the work saved here across your characters. These counts show practice, not mastery.</p>'+
  (next?'<p>Next untried type</p>'+btn('next',next,types.get(next)):'<p>Every available type in this group has a saved response.</p>')
 }
 const recent=[...state.entries].sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 return fieldSummary()+'<section class="panel" id="worksheet-progress"><h2>Module Multiverse worksheets</h2>'+summary+'</section><section class="panel"><div class="between"><h2>Saved responses</h2>'+btn('export','Download my work')+'</div>'+recent.filter(d=>taskAllowed(d.task)).map(d=>'<div class="entry"><small>'+esc(tasks[d.task].code)+' · '+esc(state.heroes.find(h=>h.id===d.hero)?.name)+' · '+esc(String(d.at).slice(0,10))+'</small><br>'+esc(d.task==='bb-study-resource'?d.sourceId||'':isLab(d.task)?separated(tasks[d.task],d.response).term:'')+' '+btn('saved',taskLabel(tasks[d.task]),d.id,'text')+'</div>').join('')+'</section>'
}
function draw(){
 if(!state)return sign();
 finishGate();
 session.innerHTML=btn('logout','Sign out','','text');
 if(page!=='guide')currentReview=null
 const section=page==='guide'&&state.canReview?guideDesk():page==='work'?work():page==='progress'?progress():page==='new'?heroForm():page==='edit'?heroForm(state.heroes.find(h=>h.id===hero),hero):page==='import'&&incoming?.hero?heroForm(incoming.hero,state.heroes.some(h=>h.id===incoming.id)?incoming.id:''):shelf();
 v.innerHTML=returnLink()+header({work:'Assignments',progress:'My progress',guide:'Guide review',home:'My characters'}[page]||'My character')+section;
 if($('#matches'))matches();
}
function stash(){
 const form=$('#work');
 if(!form)return;
 const f=Object.fromEntries(new FormData(form));
 scratch={task,hero:f.hero,response:(isLab(task)?'[Grade '+f.grade+(f.term?.trim()?' | '+f.term.trim():'')+']\n':'')+(f.response||''),sourceId:f.sourceId,sourceStep:f.sourceStep};
}
async function action(op,id){
 if(op==='privacy')return $('#notice').showModal();
 if(op==='auth'&&['signup','login','forgot'].includes(id)){
  invite='';mode=id;
  if(!requested&&!location.hash.startsWith('#task=')&&location.hash!=='#progress')history.replaceState(null,'',location.pathname+'#'+(mode==='forgot'?'login':mode)+(back?'?from='+encodeURIComponent(back):''));
  sign($('#bb-email')?.value||'');$('#gate-title').focus();return
 }
 if(op==='retryAccount')return loadSignedIn();
 if(op==='google'&&google){
  try{await auth.oauthLogin('google')}catch(e){if(!String(e.message).startsWith('Redirecting'))throw Error('Google sign-in is unavailable. Use email instead.')}
  return
 }
 if(op==='discardArrival'){
  clear(notesKey,mark,fromCreator);rescue=null;pending=incoming=requested=null;task='';
  history.replaceState(null,'',location.pathname);
  sign($('#bb-email')?.value||'');tell('This work will stay out of your account. Guest saves are unchanged.');return
 }
 if(op==='logout'){
  requested=null;
  history.replaceState(null,'',location.pathname+'#login');
  try{localStorage.setItem(signal,String(Date.now()))}catch{}
   signingOut=true
   guardExit()
   reset();mode='closing';sign()
   const exitEpoch=epoch
   let timeout
   try{
    const finish=async()=>{await auth.logout();if(await auth.getUser())throw Error()}
    await Promise.race([finish(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error()),12000)})])
    if(exitEpoch!==epoch)return
    releaseExit()
    mode='login';sign()
    tell('Signed out on this browser. Local lesson and game saves remain on this device.')
   }catch{
    if(exitEpoch===epoch){mode='locked';sign();tell('')}
   }finally{clearTimeout(timeout);signingOut=false}
   return
 }
 if(!state)return;
 if(op==='more'){shown+=15;matches();$('#matches .entry:nth-child('+(shown-13)+') button')?.focus();return}
 stash();
 if(op==='page')page=id;
 if(op==='closeReview')currentReview=null;
 if(op==='new'||op==='edit')page=op;
 if(op==='cancel'){if(page==='import'){incoming=null;clear(mark,fromCreator)}page=task?'work':'home'}
 if(op==='choose'){hero=id;set(last,id);page=task?'work':'home'}
 if(op==='another'){task='';page='work';query=''}
 if(op==='saved'){
  const entry=state.entries.find(row=>row.id===id);
  if(!entry||!taskAllowed(entry.task))return;
  selectedEntry=entry.id;hero=entry.hero;task=entry.task;scratch={...entry};page='work'
 }
 if(op==='open'||op==='next'){
  selectedEntry='';
  if(!taskAllowed(id))return;
  task=id;page='work';
  if(op==='next'){
   const g=Object.values(state.entries).filter(e=>isLab(e.task)).map(e=>{const t=tasks[e.task],h=separated(t,e.response);return JSON.stringify([t.subject,h.grade,h.term])});
   const [subject,grade,term]=JSON.parse([...new Set(g)][group]);scratch={task,response:'[Grade '+grade+(term?' | '+term:'')+']\n'};
  }
 }
 if(op==='journey')return useInReader();
 if(op==='creator'){
  const h=state.heroes.find(h=>h.id===hero);if(!h||!own(editions,h.edition))return;
  if(!set(toCreator,JSON.stringify({who:state.who,id:hero,hero:h})))throw Error('Allow tab storage to open the creator.');
  location.assign('../Apps/Bookworm-Burrows-'+editions[h.edition]+'.html');return
 }
 if(op==='export'){
  const url=URL.createObjectURL(new Blob([JSON.stringify({heroes:state.heroes,entries:state.entries},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.download='Bookworm-Burrows-My-Work.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);return
 }
 draw()
}
async function save(id,f){
 if(id==='identity')return authenticate(f);
 if(!state)return;
 if(id==='guide-lookup'&&state.canReview){
  return reviewRequest('reviewStatus',{code:f.code.trim().toLowerCase()})
 }
 if(id==='guide-feedback'&&state.canReview&&currentReview?.state==='waiting'){
  if(!confirm('Record this decision and show the feedback to the player?'))return
  const r=currentReview
  await reviewRequest('reviewDecide',{code:r.code,head:r.head,quote:f.quote,feedback:f.feedback,verdict:f.verdict,rating:Number(f.rating)})
  tell('Class feedback recorded. School XP remains separate.')
  return
 }
 if(id==='hero'){
  const items=f.items.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(items.length>6||items.some(x=>x.length>100))throw Error('Write up to six items of 100 characters each.');
  if(page==='import'&&f.id&&!confirm('Replace the saved details for '+state.heroes.find(h=>h.id===f.id)?.name+'? Any details you left out will be cleared.'))return;
  const prior=state.heroes.map(h=>h.id);
  if(!f.name.trim())throw Error('Choose an invented name.');
  await api('hero',{id:f.id,hero:{name:f.name.trim(),edition:f.edition,role:f.role,purpose:f.purpose,signature:f.signature,moves:f.moves,limits:f.limits,items,portrait:''}});
  hero=f.id||state.heroes.find(h=>!prior.includes(h.id))?.id||hero;set(last,hero);
  if(page==='import'){incoming=null;clear(mark,fromCreator)}
  page=task?'work':'home';draw();tell('Character saved.')
 }
 if(id==='work'&&taskAllowed(task)){
  if(/[\[\]@\p{Cc}\p{Cf}]/u.test(f.term||''))throw Error('Use a short course name without brackets, @ or personal details.');
  const answer=task==='bb-reflection-30'?'I completed all 30 core questions in Polymyth 5.6. Please confirm this assignment once.':f.response.trim();
  if(!answer)throw Error('Write your response before saving.');
  const response=(isLab(task)?'[Grade '+f.grade+(f.term?.trim()?' | '+f.term.trim():'')+']\n':'')+answer;
  if(response.length>12000)throw Error('Please shorten this response to fit within 12,000 characters.');
  const body={hero:f.hero,task,response,campaign:scratch?.campaign||pending?.campaign||''};
  if(task==='bb-study-resource'){
   body.sourceId=f.sourceId.trim().toUpperCase();body.sourceStep=f.sourceStep.trim();
   const start=epoch;
   try{await loadResource('/bb/sources.js',()=>!!window.BB_SOURCE_POLICY)}
   catch{throw Error('The source list could not load. Keep a copy of your writing and try again.')}
   if(start!==epoch)return;
   const source=window.BB_SOURCE_POLICY?.[body.sourceId];
   if(!source?.eligible)throw Error('Choose an available catalogue code.');
   if(source.step&&!body.sourceStep)throw Error('Add your own source note or first attempt.');
  }
  await api('submit',body);
  hero=f.hero;set(last,hero);
  if(task===pending?.id){clear(notesKey);pending=null}
  scratch=null;selectedEntry='';page='progress';group=0;draw();tell('Response saved. You can reopen it under My progress.')
 }
}
async function run(job,exit=false){
 if(signingOut||busy&&!exit)return;
 const ticket=++turn;
 busy=true;tell('');
 const blocked=Array.from(document.querySelectorAll('button:not([disabled]):not([data-op=logout]):not([data-op=nav])'));
 blocked.forEach(b=>b.disabled=true);
 v.setAttribute('aria-busy','true');
 try{await job()}
 catch(error){if(ticket===turn)tell(error?.message||'Could not verify the request. Please try again.')}
 finally{
  blocked.forEach(b=>b.disabled=false);
  if(ticket===turn){
   busy=false;v.removeAttribute('aria-busy');
   if(status.textContent&&document.body.classList.contains('at-door'))status.scrollIntoView({block:'nearest'})
  }
 }
}
document.addEventListener('submit',ev=>{
 if(!v.contains(ev.target))return;ev.preventDefault();
 const form=ev.target,f=Object.fromEntries(new FormData(form));run(()=>save(form.getAttribute('id'),f))
});
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-op]');
 if(!b)return;
 if(b.dataset.op==='nav'){b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));return}
 if(b.dataset.op==='showPassword')return revealPassword(b);
 run(()=>action(b.dataset.op,b.dataset.id),b.dataset.op==='logout')
});
v.addEventListener('input',e=>{if(e.target.name==='query'){query=e.target.value;shown=15;matches()}});
v.addEventListener('change',e=>{if(e.target.id==='group'){group=Number(e.target.value);draw()}});
window.addEventListener('storage',e=>{
 if(signingOut)return;
 if(!e.key||[signal,exitKey,'gotrue.user','netlify-auth-user'].includes(e.key)){
  turn++;busy=false;v.removeAttribute('aria-busy');requested=null;
  reset();mode=exitPending()?'locked':'login';sign();
  tell(mode==='locked'?'':'The active session changed. Sign in again.')
 }
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
window.addEventListener('hashchange',()=>{if(['#progress','#signup','#login'].includes(location.hash.split('?')[0])||location.hash.startsWith('#task='))location.reload()});
async function boot(){
 const start=epoch;
 const callback=/(?:^#|&)(?:access|recovery|invite|confirmation|email_change)_token=/.test(location.hash);
 if(!auth||offline||exitPending()){
  if(callback)history.replaceState(null,'',location.pathname);
  if(exitPending()){reset();mode='locked'}
  return sign()
 }
 signOptions();
 if(callback){
  try{
   const result=await auth.handleAuthCallback();
   history.replaceState(null,'',location.pathname);
   if(start!==epoch)return;
   if(!result)throw Error();
   if(result.type==='recovery'){mode='reset';return sign()}
   if(result.type==='invite'){mode='invite';invite=result.token;return sign()}
  }catch{
   history.replaceState(null,'',location.pathname);
   if(start===epoch){sign();tell('This link could not be verified. Use the latest email link.')}
   return
  }
 }
 const user=await auth.getUser().catch(()=>null);
 if(start!==epoch)return;
 if(user)return loadSignedIn();
 if(read(bound)||incoming?.who||pending?.who)reset();
 mode=intent==='#signup'?'signup':'login';
 sign()
}
run(boot)
})();

