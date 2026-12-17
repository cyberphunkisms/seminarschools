/* The only data accepted from the questionnaire are explicitly selected fictional ideas.
   A route is always an entry in this fixed local directory, never a URL supplied by a player. */
(() => {
'use strict';
const copies={
 studio:['Little Kids','/bb/play/Apps/Bookworm-Burrows-Studio.html'],
 kids:['Kids','/bb/play/Apps/Bookworm-Burrows-Kids.html'],
 teen:['Teen & Adult','/bb/play/Apps/Bookworm-Burrows-Teen-Adult.html'],
 letters:['First Letters','/bbinvite/'],
 quick:['Quick Sheet & Workbook','/bookwormcard/'],
 workshop:['Story Workshop','/bookwormcard/workshop/'],
 paper:['Return a card','/bookwormcard/return/']
};
const site='/bb/portal/', test='/polymythpersonalitytest/?from=bb', account='/bb/play/account/';
const session={resume:'bb.portal.return.v1',bundle:'bb.portal.ideas.v1',incoming:'bb.inspiration.v1'};
const pick=s=>document.querySelector(s),label=(name,text,attrs={})=>Object.assign(document.createElement(name),{textContent:text},attrs);
const read=k=>{try{return sessionStorage.getItem(k)}catch{return null}};
const remove=k=>{try{sessionStorage.removeItem(k)}catch{}};
const take=k=>{const x=read(k);remove(k);return decode(x)};
const decode=x=>{try{return x&&x.length<64000?JSON.parse(x):null}catch{return null}};
const who=()=>read('bb.bound.who')||'';
const owner=who();
// A sign-out can occur while the current tab is on a different page.
const scopeNow=()=>{try{return JSON.stringify([who(),localStorage.getItem('bb.privacy.v1')])}catch{return null}};
const scope=scopeNow();
const sameVisit=()=>!!scope&&scope===scopeNow()&&owner===who();
const receive=()=>{
 const expected=read(session.incoming+'.scope'),packet=take(session.incoming);
 remove(session.incoming+'.scope');
 return sameVisit()&&scope===expected?clean(packet):[];
};
const store=(key,entry)=>{
 if(!sameVisit())return false;
 try{const raw=JSON.stringify({...entry,who:owner,scope,at:Date.now()});sessionStorage.setItem(key,raw);return read(key)===raw}catch{return false}
};
function valid(d){
 const t=Date.now()-d?.at;
 return !!(d&&typeof d.key==='string'&&Object.hasOwn(copies,d.key)&&Number.isFinite(t)&&t>=0&&t<28800000&&sameVisit()&&d.scope===scope&&d.who===who());
}
function clean(c){
 const seen=new Set(),out=[];
 if(c?.version!==1||!Array.isArray(c.figures)||c.figures.length>35)return out;
 for(const {name,idea} of c.figures.filter(f=>f&&typeof f==='object')){
  if(typeof name!=='string'||typeof idea!=='string'||!name.trim()||!idea.trim()||name.length>150||idea.length>180||seen.has(name.trim()))continue;
  seen.add(name.trim());out.push({name:name.trim(),idea:idea.trim()});
 }
 return out;
}
function ideaFields(host,figures){
 host.replaceChildren();
 const rows=figures.map(({name,idea},i)=>{
  const wrap=label('div',''),check=label('input','',{type:'checkbox',checked:true,id:'bbp-check-'+i});
  const caption=label('label','',{htmlFor:check.id});
  caption.append(check,document.createTextNode(name));
  const box=label('textarea','',{rows:3,maxLength:180,value:idea,autocomplete:'off'});
  box.setAttribute('aria-label','My idea from '+name);
  check.addEventListener('change',()=>{box.disabled=!check.checked});
  wrap.append(caption,box);host.append(wrap);return {check,name,box};
 });
 return ()=>rows.filter(x=>x.check.checked&&x.box.value.trim()).map(x=>({name:x.name,idea:x.box.value.trim()}));
}
function clearSession(){
 const pending=decode(read('bb.pending.v1'));
 if(pending?.id==='bb-reflection-30')remove('bb.pending.v1');
 [session.resume,session.bundle,session.incoming,session.incoming+'.scope','bb.pilot.v1','bb.pilot.v1.unreadable','bb.pilot.v1.scope','bb.pilot.ordinary.v1','bb.pilot.ordinary.v1.scope','bb.pilot.ordinary.v1.unreadable'].forEach(remove);
}
function portal(){
 // A legacy form stays mounted in the parent to preserve all edits, including unsaved drawings.
 if(self!==top&&window.name==='bb-portal-quiz'){
   parent.postMessage({op:'bb-portal-return'},location.origin);return;
 }
 const original=decode(read(session.resume)),resume=valid(original)?original:null;
 if(!resume)remove(session.resume);
 const received=pick('#received'),bar=pick('#return'),target=pick('#destination');
 const msg=pick('#handoff');
 const figures=receive();
 let kept=()=>[];
 if(resume){
  bar.hidden=false;
  pick('#resumeText').textContent='Return to '+copies[resume.key][0]+' in this browser.';
  pick('#resumeLink').href=copies[resume.key][1];
 }
 const unstage=()=>{
  pick('#figures').replaceChildren();kept=()=>[];received.hidden=true;
  pick('#invite').hidden=false;
 };
 if(figures.length){
  received.hidden=false;
  const order=Object.keys(copies);
  for(const key of order)target.add(new Option(copies[key][0],key));
  target.value=resume?.key||'teen';
  kept=ideaFields(pick('#figures'),figures);
  pick('#ideasTitle').focus({preventScroll:true});
 }
 pick('#takeIdeas').onclick=()=>{
  const key=target.value,figures=kept();
  if(!sameVisit()){msg.textContent='The account changed. Discard these ideas and start again.';return}
  if(!figures.length){msg.textContent='Keep at least one idea or choose Discard all ideas.';return}
  if(!Object.hasOwn(copies,key))return;
  if(!store(session.bundle,{key,version:1,figures})){msg.textContent='This browser cannot carry your choices. Copy your ideas before leaving.';return}
  if(resume&&resume.key!==key)remove(session.resume);
  location.assign(copies[key][1]);
 };
 pick('#forget').onclick=()=>{remove(session.resume);bar.hidden=true};
 pick('#clearIdeas').onclick=()=>{remove(session.bundle);unstage()};
 pick('#privacy').onclick=()=>{
  clearSession();unstage();bar.hidden=true;
  pick('#privacyNote').textContent='Cleared this tab’s questionnaire and character ideas. Remove saved drafts inside each creator and sign out of your account separately.';
 };
 addEventListener('pagehide',()=>{unstage();bar.hidden=true});
 addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
 addEventListener('storage',event=>{if(event.key==='bb.privacy.v1'||event.key===null){clearSession();unstage();bar.hidden=true}});
}
if(document.documentElement.id==='bb-gate-page'){portal();return}
const path=location.pathname.replace(/index\.html$/,'');
const key=Object.keys(copies).find(k=>copies[k][1]===path);
if(!key||pick('#bbp-actions')||location.protocol==='file:')return;
const game=['studio','kids','teen'].includes(key);
// An account PDF opened solely for printing remains a read-only preview on this device.
const preview=()=>game&&typeof h!=='undefined'&&h?.accountSnapshot&&page==='return'&&!shelf.has(h.id);
if(preview())return;
const strip=label('div','',{id:'bbp-actions'});strip.setAttribute('role','navigation');strip.setAttribute('aria-label','Bookworm choices');
const anchor=(txt,url)=>label('a',txt,{href:url});
const btn=(txt,click)=>label('button',txt,{type:'button',onclick:click});
const testLink=anchor('Do your MBTI',test),back=anchor('Creators',site),review=btn(game?'My account':'Review for account',openAccount);
const status=label('span','',{className:'bbp-note'});status.setAttribute('role','status');
strip.append(back,testLink,review,status);
const dialog=label('dialog','',{id:'bbp-dialog'});
dialog.setAttribute('aria-labelledby','bbp-title');
const title=label('h2','',{id:'bbp-title'}),closer=btn('Close',()=>dialog.close()),head=label('div','',{className:'bbp-header'}),body=label('div','',{className:'bbp-body'});
head.append(title,closer);dialog.append(head,body);
const box=pick('#student-start-card')||pick('#app > header')||pick('#card-workbench > header')||pick('.site-nav')||pick('.wrap > header');
if(box)box.after(strip);else document.body.prepend(strip);
document.body.append(dialog);
let current=[],frame=null,interrupted=false,intended='';
function open(txt){
 if(dialog.open)dialog.close();
 body.replaceChildren();title.textContent=txt;closer.textContent='Close';dialog.classList.remove('bbp-full');
 dialog.showModal();
}
dialog.addEventListener('close',()=>{
 if(dialog.open)return;
 if(frame)remove(session.resume);
 frame=null;body.replaceChildren();dialog.classList.remove('bbp-full');
});
function showError(txt){status.textContent=txt}
const gateReady=()=>!interrupted&&sameVisit();
function preserve(){
 if(preview())return true;
 if(!gateReady()){showError('The account changed. Save your local work and reopen the creator.');return false}
 const record={key};
 if(game){
  if(typeof h==='undefined'||!h||typeof saveLocal!=='function'){showError('Wait for the creator to load.');return false}
  if(page==='draw')Draw.flush?.();
  if(hasHero()){
   saveLocal();
   if(storageWarn||loadProblem||shelfConflict){showError('Use Download full backup before leaving. Your browser could not save this draft.');return false}
   record.hero=h.id;
   record.page=page;
  }
 }
 if(!store(session.resume,record)){showError('This tab cannot remember your place. Save a backup before leaving.');return false}
 return true;
}
function legacyQuiz(){
 open('Do your MBTI');closer.textContent='Return to character';dialog.classList.add('bbp-full');
 frame=label('iframe','',{name:'bb-portal-quiz',title:'Personality questionnaire',src:test,referrerPolicy:'no-referrer'});
 body.append(frame);
}
addEventListener('message',event=>{
 if(!frame||event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.op!=='bb-portal-return')return;
 let href='';
 try{href=frame.contentWindow.location.pathname}catch{return}
 if(href.replace(/index\.html$/,'')!==site)return;
 dialog.close();frame=null;remove(session.resume);
 if(!gateReady()){clearSession();return}
 const choices=receive();
 if(choices.length){current=choices;showInspirations()}
});
testLink.onclick=ev=>{
 ev.preventDefault();if(!preserve())return;
 if(!game){legacyQuiz();return}
 location.assign(test);
};
back.onclick=ev=>{if(game&&!preserve())ev.preventDefault()};
const formatIdeas=rows=>rows.map(v=>v.name+' · '+v.idea).join('\n');
function attach(rows){
 if(game){
  if(typeof h==='undefined'||!h||typeof cleanGift!=='function'||(intended&&h.id!==intended))return false;
  if(page==='draw')Draw.flush?.();
  if(loadProblem||shelfConflict||storageWarn)return false;
  changed();
  for(const f of rows){
   let gift=h.gifts.find(g=>g.who.toLocaleLowerCase()===f.name.toLocaleLowerCase());
   if(!gift){gift=cleanGift({who:f.name,code:keyOfHero(f.name)});h.gifts.push(gift)}
   if(gift.part!==f.idea&&!gift.traits.some(t=>t.text===f.idea))gift.traits.push({kind:'heart',text:f.idea});
   currentGift=gift.uid;
  }
  align(h);saveLocal();redraw();return true;
 }
 if(key==='workshop')return !!window.BBStoryIdeas?.(rows);
 if(key==='quick'&&window.BookwormCreation?.setAnswer){
  const api=window.BookwormCreation;
  const previous=api.getSnapshot()?.data?.influences;
  if(previous&&typeof previous!=='string')return false;
  try{api.setAnswer('influences',[previous,formatIdeas(rows)].filter(Boolean).join('\n'));return true}catch{return false}
 }
 const field=key==='letters'?pick('#combined-character'):key==='paper'?pick('#guide-fields [name=proposed]'):key==='quick'?pick('#character-form [name=influences], #character-form [data-key=influences], #character-form [name=freeCharacter]'):null;
 if(field&&/^(TEXTAREA|INPUT)$/.test(field.tagName)){
   const next=[field.value.trimEnd(),formatIdeas(rows)].filter(Boolean).join('\n');
   if(field.maxLength>0&&next.length>field.maxLength)return false;
   field.value=next;field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));
   field.scrollIntoView({block:'center'});return true;
 }
 return false;
}
const revisit=btn('Review ideas',showInspirations);
function showInspirations(){
 if(!current.length||!gateReady())return;
 open('Your character ideas');
 const heroName=game&&typeof h!=='undefined'&&h?.name?h.name:'the current draft';
 const scope=game?'Add these as gifts to '+heroName+' on this device. They give no XP or ability scores.':key==='paper'?'Add your ideas to the proposed change. Your guide still reviews it.':key==='letters'?'Add these details to the character description in First Letters.':key==='workshop'?'Add these ideas to the influences in your current workshop draft. Start or resume it first.':'Add these ideas to your character’s influences. Review the sharing controls before saving.';
 if(game&&intended&&typeof h!=='undefined'&&h.id!==intended){
  body.append(label('p','You left a different draft in this tab. Your ideas have stayed separate. Return to your original character or explicitly choose the one on screen.'));
  const actions=label('div','',{className:'bbp-buttons'});
  if(shelf.has(intended))actions.append(btn('Return to my original character',()=>{
   if(!gateReady()||!shelf.has(intended))return;
   dialog.close();switchHero(shelf.get(intended),'card');showInspirations();
  }));
  actions.append(btn('Review with '+heroName,()=>{intended=h.id;showInspirations()}),btn('Discard',()=>{current=[];dialog.close();revisit.remove()}));
  body.append(actions);if(!revisit.isConnected)strip.insertBefore(revisit,status);return;
 }
 const holder=label('div','',{className:'bbp-ideas'});
 const kept=ideaFields(holder,current);
 const note=label('p','');note.setAttribute('role','status');
 const reset=()=>{current=[];dialog.close();revisit.remove()};
 const apply=btn(game?'Add to this character':'Add to draft',()=>{
  const rows=kept();if(!rows.length){note.textContent='Select an idea or choose Discard.';return}
  if(!gateReady()){note.textContent='The account changed. Please close this window.';return}
  if(attach(rows)){
   reset();showError(game&&(storageWarn||loadProblem||shelfConflict)?'Your ideas are on screen. Download a backup to keep them.':'Added to your draft.');
  }else{copy.open=true;note.textContent=key==='workshop'?'Start or resume your workshop first. Then choose Review ideas to try again.':'Use the copy below to add the ideas where you want them.';}
 });
 const copyForSelf=label('textarea','',{readOnly:true,rows:4,value:formatIdeas(current)});
 copyForSelf.setAttribute('aria-label','Your selected words to copy');
 const refresh=()=>{current=kept();copyForSelf.value=formatIdeas(current)};
 holder.oninput=refresh;
 const actions=label('div','',{className:'bbp-buttons'});
 actions.append(apply,btn('Discard',()=>{reset();showError('Discarded these ideas.')}));
 const copy=label('details','');copy.append(label('summary','Copy my words by hand'),copyForSelf);
 body.append(label('p',scope),holder,actions,note,copy);
 if(!revisit.isConnected)strip.insertBefore(revisit,status);
}
function publicFields(){
 // Use only visible fictional fields chosen by the player. Exclude identity, memories,
 // guide notes, inferred values, local marks, player-authored scores and hidden reload data.
 const visible=selector=>{
  const el=pick(selector);
  return el&&el.getClientRects().length>0&&typeof el.value==='string'?el.value.trim():'';
 };
 const val=n=>visible('#guide-fields [name="'+n+'"]');
 if(key==='paper')return {name:val('character'),role:val('role'),purpose:val('purpose'),signature:val('signature'),moves:val('moves'),limits:val('limits')};
 if(key==='letters')return {name:visible('#character-name')};
 const field=n=>key==='workshop'?visible('[data-play-field="'+n+'"]'):visible('#field-'+n);
 return {name:field('characterName'),role:field('characterClass'),purpose:field('motivation'),moves:field('abilities'),limits:field('abilityLimits')};
}
function openAccount(){
 if(preview()){location.assign(account);return}
 if(!gateReady()){showError('Please reopen the creator after an account change.');return}
 if(game){
  if(typeof AccountBridge!=='undefined'&&typeof AccountBridge.handle==='function'&&typeof h!=='undefined'&&hasHero()&&h.name){
   AccountBridge.handle('acc-review');return;
  }
  if(!preserve())return;
  location.assign(account);return;
 }
 open('Choose what to save');
 const note=label('p','Only the fields you fill in below will go to your account for a second review. Use an invented character name. Keep a backup of your full work before leaving this page.');
 const editor=label('div','',{className:'bbp-editor'});
 const inputs={},fields=publicFields();
 const attrs={name:['Character name',96],role:['Form or role',256],purpose:['Goal',512],signature:['Line or gesture',512],moves:['Moves',1200],limits:['Limits',1200]};
 for(const [id,[text,limit]] of Object.entries(attrs)){
   const line=label('div',''),box=label(id==='name'?'input':'textarea','',{id:'bbp-'+id,maxLength:limit,autocomplete:'off'});
   if(id!=='name')box.rows=2;
   const caption=label('label',text,{htmlFor:box.id});
   line.append(caption,box);inputs[id]=box;
   if(fields[id]&&fields[id].length<=limit){
    line.append(btn('Use the visible '+text.toLowerCase(),()=>{box.value=fields[id];box.focus()}));
   }
   editor.append(line);
 }
 const ed=label('select','',{id:'bbp-edition'});
 for(const code of ['studio','kids','teen'])ed.add(new Option(copies[code][0],code));
 ed.value='kids';
 const msg=label('p','');msg.setAttribute('role','status');
 const send=btn('Review in my account',()=>{
  if(!gateReady()){msg.textContent='Reopen the creator after an account change.';return}
  if(!inputs.name.value.trim()){msg.textContent='Give your character an invented name.';inputs.name.focus();return}
  const hero={edition:ed.value,items:[],portrait:''};
  for(const [k,box] of Object.entries(inputs))hero[k]=box.value.trim();
  if(!store('bb.hero.out.v1',hero)){msg.textContent='This browser cannot carry your draft. Save a local backup.';return}
  location.assign(account+'#character');
 });
 const actions=label('div','',{className:'bbp-buttons'});
 actions.append(send,anchor('Open my characters without this draft',account));
 body.append(note,editor,label('label','Play edition',{htmlFor:ed.id}),ed,actions,msg);
}
function restore(){
 const destination=decode(read(session.resume));
 if(destination?.key===key){
  remove(session.resume);
  if(game&&valid(destination)&&destination.hero&&typeof h!=='undefined'&&h){
   intended=destination.hero;
   if(h.id===destination.hero){
    const pages=['who','studio','inherit','identity','name','power','draw','words','card','book','letters','save','return','play'];
    if(typeof CATALOG!=='undefined')pages.push(...Object.keys(CATALOG));
    if(pages.includes(destination.page)&&page!==destination.page)nav(destination.page,true);
   }else showError('A different draft is now open. Check your shelf before adding any ideas.');
  }
 }
 const transfer=decode(read(session.bundle));
 if(transfer?.key===key){
  remove(session.bundle);
  if(valid(transfer)){current=clean(transfer);if(current.length)showInspirations()}
 }
}
function interrupt(){
 interrupted=true;
 clearSession();current=[];frame=null;dialog.close();body.replaceChildren();revisit.remove();
 showError('Your account changed. Reopen the creator before sharing work.');
}
addEventListener('storage',e=>{if(e.key==='bb.privacy.v1'||e.key===null)interrupt()});
addEventListener('pagehide',()=>{
 if(frame)frame.remove();dialog.close();body.replaceChildren();current=[];revisit.remove();
});
addEventListener('pageshow',ev=>{if(ev.persisted&&!gateReady())interrupt()});
if(document.readyState==='complete')restore();else addEventListener('load',restore,{once:true});
})();
