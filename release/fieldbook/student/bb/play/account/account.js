(()=>{
'use strict';
const $=sel=>document.querySelector(sel),v=$('#view'),status=$('#status'),session=$('#session');
const auth=window.BBAuth,tasks=window.BB_DATA?.tasks||{},own=(a,k)=>typeof k==='string'&&Object.hasOwn(a,k);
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
const requested=new URLSearchParams(location.hash.slice(1)).get('task');
let state=null,hero='',task='',pending=unpack(notesKey),incoming=unpack(fromCreator),mode='login',invite='',busy=false,epoch=0,group=0;
let page=location.hash==='#progress'?'progress':'home',query='',scratch=null;
if(own(tasks,requested))task=requested;
else if(own(tasks,pending?.id)&&page!=='progress')task=pending.id;
const taskAllowed=id=>own(tasks,id)&&!tasks[id].flagged;
const isLab=id=>id?.startsWith('ss-lab-')&&taskAllowed(id);
function tell(msg){status.textContent=msg}
function reset(){
 epoch++;state=null;privateReset();session.textContent='';mode='login';invite='';page='home';query='';group=0;
}
function privateReset(){
 clear(bound,last,notesKey,fromCreator,toCreator,'bb.route.v1','bb.account.editor.v1');
 hero=task='';incoming=pending=scratch=null
}
function sign(){
 const title={login:'Sign in',reset:'Choose a new password',forgot:'Reset password',signup:'Request an account',invite:'Accept invitation'}[mode];
 v.innerHTML='<div class="layout"><section class="panel"><p class="eyebrow">Bookworm Burrows</p><h1>'+title+'</h1>'+
 '<form id="identity">'+(mode==='signup'?'<label><input type="checkbox" required> I am 18 or older and requesting my own account.</label>':'')+
 (!['reset','invite'].includes(mode)?'<label>Email<input type="email" autocomplete="username" name="email" required maxlength="254"></label>':'')+
 (mode==='forgot'?'':'<label>Password'+(mode==='login'?'':' · 10 characters or more')+'<input type="password" name="password" minlength="'+(mode==='login'?1:10)+'" autocomplete="'+(mode==='login'?'current-password':'new-password')+'" required maxlength="256"></label>')+
 '<div class="row"><button>'+(mode==='forgot'?'Email a reset link':title)+'</button>'+
 (mode==='login'?btn('mode','Forgot password?','forgot','text'):'')+
 '</div></form><hr><div class="row">'+(mode==='login'?btn('mode','Request an account','signup','text'):btn('mode','Back to sign in','login','text'))+'</div>'+
 '<p class="note">Online saves need school approval. If you’re under 18, ask your guardian to arrange access with your guide.</p></section>'+
 '<aside class="feature"><p class="eyebrow">Your bookshelf</p><h2>'+(taskAllowed(task)?esc(tasks[task].title):incoming?.hero?'Bring your character into a book':'A hero who travels from book to book')+'</h2>'+
 '<p>Keep your characters and responses together. Return to a course and find a kind of problem you haven’t tried yet.</p><div class="row"><a class="button" href="/bb/portal/">Play as a guest</a><a href="/modules/practice/">Find a worksheet</a></div></aside></div>';
}
async function api(action,body={}){
 const before=epoch;
 const result=await fetch('/api/bb-account',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-BB-Client':'account-v1'},body:JSON.stringify({action,actor:state?.who,version:state?.version,...body})});
 const next=await result.json().catch(()=>null);
 if(epoch!==before)throw Error('The active session changed. Please sign in again.');
 if(!result.ok||!next?.who||!Array.isArray(next.heroes)||!Array.isArray(next.entries)){
  if(result.status===401||result.status===403){reset();sign();session.innerHTML=btn('logout','Sign out','','text')}
  throw Error(next?.code==='unapproved'?'Please wait for school approval. You can keep playing as a guest.':result.status===409?'An earlier save changed. Copy your writing before reloading the account.':result.status===401?'Sign in to continue.':next?.error||'Could not verify the save. Copy your writing and try again.');
 }
 if([state?.who,read(bound),incoming?.who,pending?.who].some(id=>id&&id!==next.who))privateReset();
 state=next;set(bound,next.who);session.innerHTML=btn('logout','Sign out','','text');
 if(!state.heroes.some(x=>x.id===hero))hero=state.heroes.find(x=>x.id===read(last))?.id||state.heroes[0]?.id||'';
}
function loginDone(){
 if(incoming?.hero)page='import';
 else if(task)page='work';
 draw()
}
async function authenticate(f){
 if(!auth)throw Error('The sign-in service is unavailable.');
 try{
  if(mode==='forgot'){await auth.requestPasswordRecovery(f.email);mode='login';sign();tell('Check your inbox for the reset link.');return}
  if(mode==='signup'){await auth.signup(f.email,f.password);if(!await auth.getUser()){mode='login';sign();tell('Check your inbox to confirm your email. School approval is also required.');return}}
  else if(mode==='reset')await auth.updateUser({password:f.password});
  else if(mode==='invite')await auth.acceptInvite(invite,f.password);
  else await auth.login(f.email,f.password);
 }catch{throw Error(mode==='login'?'Sign-in failed. Check the email and password and confirm your address.':'This account request could not be completed. Check your email or use the latest invitation.')}
 invite='';mode='login';session.innerHTML=btn('logout','Sign out','','text');
 await api('load');loginDone()
}
function heroForm(h={},id=''){
 const edition=own(editions,h.edition)?h.edition:'kids';
 return '<section class="panel"><h2>'+(id?'Edit your character':'Save a character')+'</h2><p>Choose an invented name. Leave out personal details.</p><form id="hero" autocomplete="off"><input type="hidden" name="id" value="'+esc(id)+'">'+
 input('name','Character name',h.name,80,true)+'<label>Edition<select name="edition">'+Object.keys(editions).map(k=>option(k,k==='studio'?'Little Kids':k==='kids'?'Kids':'Teen and Adult',edition)).join('')+'</select></label>'+
 input('role','Who are they?',h.role)+input('purpose','What do they want?',h.purpose,512)+input('signature','What makes them easy to recognise?',h.signature,350)+input('moves','What can they try?',h.moves,1024)+input('limits','What can stop them?',h.limits,512)+
 '<label>What do they carry? One item per line, up to six.<textarea name="items" rows="3" maxlength="610">'+esc(Array.isArray(h.items)?h.items.join('\n'):'')+'</textarea></label><div class="row"><button>Save character</button>'+btn('cancel','Cancel')+'</div></form></section>'
}
function shelf(){
 const h=state.heroes.find(h=>h.id===hero);
 return '<div class="layout"><section class="feature"><p class="eyebrow">My character</p>'+(h?'<h2>'+esc(h.name)+'</h2><p>'+esc(h.purpose||h.role||'Ready to enter a book.')+'</p><div class="row">'+btn('edit','Edit here')+btn('creator','Open character creator')+'</div>':'<h2>Who will enter the story?</h2><p>Create a character here or start with a drawing.</p><div class="row">'+btn('new','Create here')+'<a href="/bb/portal/">Open the creators</a></div>')+
 '</section><aside class="panel"><h2>My bookshelf</h2>'+state.heroes.map(h=>'<div class="entry">'+btn('choose',h.name,h.id,h.id===hero?'':'light')+'</div>').join('')+(h?btn('new','Create another'):'')+
 '<p class="note">'+state.entries.length+' saved responses</p><a href="/modules/practice/">Find a worksheet</a></aside></div>'
}
function header(text){return '<h1>'+esc(text)+'</h1><div class="tabs">'+[['home','Characters'],['work','Assignments'],['progress','My progress']].map(([k,t])=>btn('page',t,k,page===k?'active':'')).join('')+'</div>'}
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
 const t=tasks[task],old=state.entries.find(x=>x.task===task),received=pending?.id===task?pending:null,d=scratch?.task===task?scratch:received||old||{};
 const {grade,term,body}=separated(t,String(d.response||''));
 const fields=isLab(task)?'<div class="layout"><label>Grade<select name="grade">'+Array.from({length:t.high-t.low+1},(_,i)=>option(i+t.low,i+t.low,grade)).join('')+'</select></label>'+input('term','Course or term, optional',term,48)+'</div>':'';
 const note=task==='bb-reflection-30'?'<label><input type="checkbox" name="completed" required> I completed the first 30 questions. Save only that statement.</label>':'<label>My response<textarea rows="8" maxlength="'+(isLab(task)?11935:12000)+'" name="response" required>'+esc(body)+'</textarea></label>';
 const sources=task==='bb-study-resource'?input('sourceId','Source catalogue code, such as TR-0001',d.sourceId,7,true)+input('sourceStep','Source note or first attempt',d.sourceStep,1200):'';
 return '<div class="layout"><section class="panel"><p class="eyebrow">'+esc(t.subject)+' · '+esc(t.code)+'</p><h2>'+esc(t.title)+'</h2><p>'+esc(t.task)+'</p><p>'+esc(t.proof)+'</p><a href="'+esc(route(t))+'">Open the activity</a><div>'+btn('another','Find another assignment','','text')+'</div></section>'+
 '<section class="panel"><h2>'+(!state.heroes.length?'Choose your character':'Save this work')+'</h2>'+(state.heroes.length?'<form id="work"><label>Character<select name="hero">'+state.heroes.map(h=>option(h.id,h.name,old?.hero||hero)).join('')+'</select></label>'+fields+sources+note+
 '<p class="note">'+(old?'Saving replaces the earlier response to this assignment. ':'')+'Leave out personal details. Saving a response does not award XP.</p><button>Save response</button></form>':'<p>Choose a character before saving this response. The worksheet you brought here will stay in this tab.</p>'+btn('new','Create a character'))+'</section></div>'
}
function matches(){
 let rows=[],q=query.trim().toLowerCase().split(/\s+/);
 for(let id of Object.keys(tasks)){
  if(!taskAllowed(id))continue;
  let t=tasks[id],text=[id,t.code,t.title,t.subject,...(t.tags||[])].join(' ').toLowerCase();
  if(q.every(w=>text.includes(w)))rows.push('<div class="entry"><small>'+esc(t.code)+' · '+esc(t.subject)+'</small><br>'+btn('open',t.title,id,'text')+'</div>');
  if(rows.length===15)break
 }
 $('#matches').innerHTML=rows.join('')||'<p>Try a different code or title.</p>'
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
 let summary='<p>Save your first worksheet to see what to try next.</p>';
 if(list.length){
  const {subject,grade,term,done}=list[group],types=new Map();
  for(let [id,t] of Object.entries(tasks))if(isLab(id)&&t.subject===subject&&t.low<=grade&&grade<=t.high&&!types.has(t.tags[0]))types.set(t.tags[0],id);
  const next=[...types.keys()].find(k=>!done.has(k));
  summary='<label>Course<select id="group">'+list.map((x,i)=>option(i,x.subject+' · Grade '+x.grade+' · '+(x.term||'Independent study'),group)).join('')+'</select></label>'+
  '<h3>'+done.size+' of '+types.size+' available problem types tried</h3><p class="note">Counts the work saved here across your characters. These counts show practice, not mastery.</p>'+
  (next?'<p>Next untried type</p>'+btn('next',next,types.get(next)):'<p>Every available type in this group has a saved response.</p>')
 }
 const recent=[...state.entries].sort((a,b)=>String(b.at).localeCompare(String(a.at)));
 return '<section class="panel"><h2>My practice</h2>'+summary+'</section><section class="panel"><div class="between"><h2>Saved responses</h2>'+btn('export','Download my work')+'</div>'+recent.filter(d=>taskAllowed(d.task)).map(d=>'<div class="entry"><small>'+esc(tasks[d.task].code)+' · '+esc(state.heroes.find(h=>h.id===d.hero)?.name)+' · '+esc(String(d.at).slice(0,10))+'</small><br>'+btn('open',tasks[d.task].title,d.task,'text')+'</div>').join('')+'</section>'
}
function draw(){
 if(!state)return sign();
 const section=page==='work'?work():page==='progress'?progress():page==='new'?heroForm():page==='edit'?heroForm(state.heroes.find(h=>h.id===hero),hero):page==='import'&&incoming?.hero?heroForm(incoming.hero,state.heroes.some(h=>h.id===incoming.id)?incoming.id:''):shelf();
 v.innerHTML=header({work:'Assignments',progress:'My progress',home:'My characters'}[page]||'My character')+section;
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
 if(op==='mode'){mode=id;return sign()}
 if(op==='logout'){
  reset();sign();
  try{localStorage.setItem(signal,String(Date.now()))}catch{}
  try{await auth.logout()}catch{session.innerHTML=btn('logout','Retry sign out','','text');throw Error('Sign-out could not be verified. Try again before leaving.')}
  tell('Signed out. Local guest drafts may still be on this device.');return
 }
 if(!state)return;
 stash();
 if(op==='page')page=id;
 if(op==='new'||op==='edit')page=op;
 if(op==='cancel'){if(page==='import'){incoming=null;clear(fromCreator)}page=task?'work':'home'}
 if(op==='choose'){hero=id;set(last,id);page=task?'work':'home'}
 if(op==='another'){task='';page='work';query=''}
 if(op==='open'||op==='next'){
  if(!taskAllowed(id))return;
  task=id;page='work';
  if(op==='next'){
   const g=Object.values(state.entries).filter(e=>isLab(e.task)).map(e=>{const t=tasks[e.task],h=separated(t,e.response);return JSON.stringify([t.subject,h.grade,h.term])});
   const [subject,grade,term]=JSON.parse([...new Set(g)][group]);scratch={task,response:'[Grade '+grade+(term?' | '+term:'')+']\n'};
  }
 }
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
 if(id==='hero'){
  const items=f.items.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(items.length>6||items.some(x=>x.length>100))throw Error('Write up to six items of 100 characters each.');
  const prior=state.heroes.map(h=>h.id);
  if(!f.name.trim())throw Error('Choose an invented name.');
  await api('hero',{id:f.id,hero:{name:f.name.trim(),edition:f.edition,role:f.role,purpose:f.purpose,signature:f.signature,moves:f.moves,limits:f.limits,items,portrait:''}});
  hero=f.id||state.heroes.find(h=>!prior.includes(h.id))?.id||hero;set(last,hero);
  if(page==='import'){incoming=null;clear(fromCreator)}
  page=task?'work':'home';draw();tell('Character saved.')
 }
 if(id==='work'&&taskAllowed(task)){
  if(/[\[\]@\p{Cc}\p{Cf}]/u.test(f.term||''))throw Error('Use a short course name without brackets, @ or personal details.');
  const answer=task==='bb-reflection-30'?'I completed all 30 core questions in Polymyth 5.6. Please confirm this assignment once.':f.response.trim();
  if(!answer)throw Error('Write your response before saving.');
  const response=(isLab(task)?'[Grade '+f.grade+(f.term?.trim()?' | '+f.term.trim():'')+']\n':'')+answer;
  if(response.length>12000)throw Error('Please shorten this response to fit within 12,000 characters.');
  const body={hero:f.hero,task,response};
  if(task==='bb-study-resource'){
   body.sourceId=f.sourceId.trim().toUpperCase();body.sourceStep=f.sourceStep.trim();
   const source=window.BB_SOURCE_POLICY?.[body.sourceId];
   if(!source?.eligible)throw Error('Choose an available catalogue code.');
   if(source.step&&!body.sourceStep)throw Error('Add your own source note or first attempt.');
  }
  await api('submit',body);
  hero=f.hero;set(last,hero);
  if(task===pending?.id){clear(notesKey);pending=null}
  scratch=null;page='progress';group=0;draw();tell('Response saved. You can reopen it under My progress.')
 }
}
async function run(job){
 if(busy)return;busy=true;const n=epoch;tell('');
 const blocked=Array.from(document.querySelectorAll('button:not([disabled])'));blocked.forEach(b=>b.disabled=true);
 try{await job()}catch(error){tell(error?.message||'Could not verify the request. Please try again.');if(!v.querySelector('form')&&!state)sign()}
 finally{busy=false;blocked.forEach(b=>b.disabled=false)}
}
document.addEventListener('submit',ev=>{
 if(!v.contains(ev.target))return;ev.preventDefault();
 const form=ev.target,f=Object.fromEntries(new FormData(form));run(()=>save(form.id,f))
});
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-op]');if(b)run(()=>action(b.dataset.op,b.dataset.id))});
v.addEventListener('input',e=>{if(e.target.name==='query'){query=e.target.value;matches()}});
v.addEventListener('change',e=>{if(e.target.id==='group'){group=Number(e.target.value);draw()}});
window.addEventListener('storage',e=>{if(!e.key||e.key===signal||e.key==='gotrue.user'||e.key==='netlify-auth-user'){reset();sign();tell('The active session changed. Sign in again.')}});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
window.addEventListener('hashchange',()=>{if(location.hash==='#progress'||location.hash.startsWith('#task='))location.reload()});
async function boot(){
 if(!auth||location.protocol==='file:'){sign();tell('Open the online account page to sign in.');return}
 if(/(?:^#|&)(?:access|recovery|invite|confirmation|email_change)_token=/.test(location.hash)){
  try{
   const result=await auth.handleAuthCallback();
   history.replaceState(null,'',location.pathname+location.search);
   if(result?.type==='recovery'){mode='reset';return sign()}
   if(result?.type==='invite'){mode='invite';invite=result.token;return sign()}
  }catch{history.replaceState(null,'',location.pathname);sign();tell('This link could not be verified. Use the latest email link.');return}
 }
 const user=await auth.getUser().catch(()=>null);
 if(user){session.innerHTML=btn('logout','Sign out','','text');await api('load');loginDone()}
 else{if(read(bound)||incoming?.who||pending?.who)reset();sign()}
}
run(boot)
})();

