/* A companion to the original lesson. Page fields, game state and award records belong to their owners. */
(()=>{
'use strict';
const sc=document.currentScript;if(!sc||document.querySelector('ss-crossing'))return;
const ids=sc.dataset.ids.split(',').filter(Boolean), route=sc.dataset.route, query=new URLSearchParams(location.search);
const main=document.querySelector('main')||document.body,host=document.createElement('ss-crossing');
const shell=host.attachShadow({mode:'open'});
const css=document.createElement('link');css.rel='stylesheet';css.href='/modules/shared/crossing.css';shell.append(css);
const pane=document.createElement('details');shell.append(pane);
function node(parent,name,value,cls){const el=document.createElement(name);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;parent.append(el);return el}
function button(parent,title,cb){let e=node(parent,'button',title);e.type='button';e.addEventListener('click',cb);return e}
function link(parent,title,url){let e=node(parent,'a',title);e.href=url;return e}
const tab=node(pane,'summary','Through the margin  ·  Related questions');
const body=node(pane,'section');const attrs=host.style;
let generation=0,manual='',target=null,done=()=>{}, drawer;
function bank(id){const sum=[...id].reduce((a,c)=>a+c.charCodeAt(0),0);
 return id.startsWith('art-')?'art-'+Math.floor(Number(id.slice(4))/100):id.startsWith('ss-')?'lessons-'+sum%10:id.startsWith('grammar-')?'grammar-'+sum%16:'other'}
function selection(){
 const frag=decodeURIComponent(location.hash.slice(1).split('?')[0]);
 const art='art-'+String(Number(new URLSearchParams(location.search).get('work'))||1).padStart(4,'0');
 return ids.includes(manual)?manual:route==='gallery'&&ids.includes(art)?art:ids.includes(frag)?frag:ids.includes(query.get('cross'))?query.get('cross'):ids[0]
}
const cache=new Map();
function load(id){let key=bank(id);if(!cache.has(key))cache.set(key,fetch('/modules/shared/group-'+key+'.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{cache.delete(key);throw e}));return cache.get(key).then(d=>d[id])}
const frames={
 'Grammar Logic':['Copy the sentence as it stands. Underline the words that have to agree or work together.','Change only the disputed form. Read both versions aloud and decide which keeps the intended meaning.','Write a second example that breaks the simplest version of your rule. Repair it and explain why the repair works.','Look for the word doing the work, even when another word sits closer to the verb.','sentence','What meaning changed when you moved the boundary?'],
 ESL:['Choose a short expression. Say it once as a question and once as a statement. What changes?','Keep the meaning. Change the listener or situation and rewrite the expression. Which word has to move?','Write two plausible replies to the same line. Change a single cue to rule one out and justify your choice.','Listen for a change in stress, register or reference. Try pointing to who each word names.','line','Read your line in a different voice. Which word now carries the emphasis?'],
 'Media Studies':['Pause at one exact moment. Write a caption limited to visible or audible evidence.','Keep the caption while changing the camera position, speaker or sound. Is one verb doing too much?','Construct a competing edit from the same evidence. Identify the exact cut that changes the inference and defend a fairer caption.','Cover the title or mute the sound. Watch what the remaining evidence can establish.','caption','Now imagine the instant just outside the frame. Which word would you defend?'],
 Art:['Choose one edge, gesture or material. Describe where it sits in relation to the whole.','Describe only a detail, then restore its surroundings. Which interpretation gains or loses support?','Argue for two different readings of the same formal choice. Use material, placement and context to decide what each can establish.','Begin with what you can locate, such as a boundary between two surfaces.','detail','The frame has hidden everything else. What can this fragment establish by itself?'],
 Geography:['Mark one place and a second point of reference. In which direction would you move?','Change the scale of the map or the time interval of the data. Which pattern survives?','Propose an alternative explanation for a spatial pattern. Name a place or measurement that would distinguish the two explanations.','Look for a unit, a date, a legend or a fixed landmark before comparing.','map label','Move to the scale of a neighbourhood or a continent. Does your label still belong?'],
 History:['Record an observation, its date and who could have made it.','Change the witness. What might another person at the same event have noticed or missed?','Reconstruct a contested event from two sources. Name a claim neither source can settle and propose evidence that would help.','Separate the date of the event from the date of the account.','witness note','Imagine the person outside the record reading your description. What detail could they dispute?'],
 Mathematics:['Show the known quantities and units with marks or a diagram. Find one step you can check.','Show the same relationship as a picture and as a calculation. Where does each number appear in both?','Change one condition. Predict the result, solve it by another method and state when your first rule fails.','Write the unit beside every number. Try a smaller case.','calculation','Read this as a diagram. Which part of the picture must change when the number changes?'],
 Science:['Choose one observation and say how it could be measured.','Change one variable and keep the others fixed. What observation would support your prediction?','Design a comparison that could distinguish two explanations. Name a result that would challenge your own.','List what changes, what stays fixed and what you can actually measure.','prediction','Imagine the result came out differently. Which assumption would you test first?'],
 English:['Find one revealing phrase. What does it tell you directly?','Give the same action a second narrator. What did you have to change in your wording?','Defend two plausible readings using distinct passages. Show where the strongest objection to your own reading comes from.','Start with a single verb. Who chose that word and who is being described?','line','Let another voice speak this line. What does the new speaker know that the first did not?'],
 Music:['Mark the instant a sound changes. Describe what you heard on either side.','Keep a rhythm or lyric fixed. Change the delivery, then identify the resulting change in emphasis.','Compare two performances at matched moments and test whether your explanation holds in another passage.','Tap the pulse or speak the phrase. Locate the change before interpreting it.','listening note','Imagine the performer taking your note literally. Which sound would change?'],
 Law:['Find the exact wording of a rule. Identify the act it covers.','Change one fact in the case. What part of the rule now matters?','Write the strongest case for each party under the same rule and identify the fact on which your ruling turns.','Separate the factual dispute from the meaning of the rule.','ruling','Read it from the other party’s position. Which fact would they challenge?'],
 Economics:['Locate a cost, benefit or measured quantity. Who bears it?','Change one assumption in the model and trace a consequence for two participants.','Compare two policies under a second set of assumptions and identify a result that reverses the ranking.','Use the same unit and time interval on both sides.','assumption','Who disappears from the calculation if this is the only assumption you use?'],
 Philosophy:['Write the claim and one reason for accepting it.','Construct a case that tests the boundary of the claim. Which premise has to hold?','Develop the strongest rival argument. Identify the premise on which the disagreement survives a shared example.','Distinguish what follows from the claim from what you already believe.','premise','Suppose your premise becomes the rule of this world. Who can challenge it from inside?'],
 Sociology:['Locate a social pattern and one directly observable example.','View the same interaction from a different social role. What becomes visible?','Test two explanations of the pattern across a second setting. Name evidence that could separate them.','Separate an individual example from a group claim.','field note','Who could describe the same scene differently?'],
 Computing:['Trace the input and the first change of state.','Test the same procedure on a boundary value. Which step determines the output?','Find a counterexample to a proposed rule, revise it and show two tests of the correction.','Record the input, rule and output separately.','instruction','Execute your instruction literally. What detail did the reader have to supply?'],
 Design:['Mark the part a person would use first.','Change the material or user. Which design choice has to change with it?','Compare two solutions against the same constraints, then test the losing design under a changed constraint.','Trace a user’s route through the object.','sketch note','Now let a different person use it. What would catch them out?']
};
frames['Politics and Civics']=frames.Law;
function questionLabel(t){let label=t.labels?.[0]?.textContent||t.getAttribute('aria-label')||t.closest('li,fieldset,article,section')?.querySelector('legend,h2,h3')?.textContent||'';return label.trim().replace(/\s+/g,' ').slice(0,420)}
// Preserve legacy positional keys while excluding read-only display/export fields
// from learner-response choices. Never relabel a prior field's saved draft.
function legacyFields(){return [...document.querySelectorAll('main textarea,article textarea,[data-answer] textarea')].filter(x=>!x.disabled&&!x.closest('form[action*="account"],[data-private],.teacher,dialog,[hidden]'))}
function fields(){return legacyFields().filter(x=>!x.readOnly&&x.getAttribute('aria-readonly')!=='true')}
function fieldKey(f){return f.id||f.name||'field-'+legacyFields().indexOf(f)}
const marginBindings=new WeakMap();
function setAnchor(){
 if(host.isConnected)return;
 const aim=document.querySelector('main>h1,main>header,.ss-title,article>h1');
 if(aim)aim.after(host);else main.prepend(host)
}
setAnchor();
function reset(){
 done();done=()=>{};generation++;target=null;manual='';body.replaceChildren();
 tab.textContent=ids.length?'Through the margin  ·  Related questions':'Open the Rainbow Universe';
 if(pane.open)render()
}
async function render(){
 const id=selection(), epoch=++generation;done();done=()=>{};body.replaceChildren();
 const top=node(body,'nav');const here=id?'&planet='+encodeURIComponent(id):'';link(top,'☄  Galaxy','/modules/?mode=galaxy'+here);link(top,'Subject list','/modules/?mode=list'+here);link(top,'My notebook','/bb/play/account/#progress');
 if(!id)return;
 let x;
 try{x=await load(id);if(!x)throw Error()}catch{if(epoch===generation)node(body,'p','The companion is unavailable. You can still work in the original lesson.');return}
 if(epoch!==generation)return;
 const a=frames[x.subject]||frames.English;
 if(ids.length>1&&ids.length<10){const modes=node(body,'nav');for(const j of ids){const b=button(modes,j.endsWith('-practice')?'Practice':j.endsWith('-adventure')?'Adventure':j.endsWith('-inquiry')?'Inquiry':j.replace('physical-',''),()=>{manual=j;target=null;render()});b.setAttribute('aria-pressed',String(id===j))}}
 node(body,'h2',x.title);
 if(x.guided||['bb-study-resource','bb-reflection-30'].includes(id)){node(body,'p','Begin with the guided source check on the original page. Your guide can open the next comparison with you.');link(body,'Continue in BB','/bb/play/account/#task='+id);return}
 node(body,'p',x.task,'task');
 const original=fields(), marked=(query.get('cross')===id&&query.get('at')||'');
 if(target&& !original.includes(target))target=false;
 let source=target===false?null:target||original.find(f=>f.value.trim());
 if(target===null&&marked)source=marked==='activity'?null:original.find(v=>fieldKey(v)===marked)||null;
 if(marked&&marked!=='activity'&&target===null&&!source)node(body,'p','The selected field is not an editable response here. Choose a question or work with the whole activity.');
 const scope=node(body,'label','Which part should cross the frame?');const sel=node(scope,'select');node(sel,'option','The whole activity').value='';
 const available=original.filter(f=>questionLabel(f));
 for(const [n,f]of available.entries()){const op=node(sel,'option',(n+1)+'. '+questionLabel(f).slice(0,106));op.value=String(n);if(f===source)sel.value=op.value}
 if(!available.length)scope.hidden=true;
 sel.onchange=()=>{target=available[sel.value]||false;render()};
 const ref=source?questionLabel(source):'', sub=source?fieldKey(source):'activity';
 if(ref)node(body,'p',ref,'ref');
 const key='rainbow.frame.1/'+id+'/'+sub;
 const memory=()=>{try{return (sessionStorage.getItem('bb.bound.who')||sessionStorage.getItem('sample-role')||localStorage.getItem('bb.bound.who')||'guest').slice(0,110)}catch{return 'guest'}};
 const who=memory(),store=key+'/'+who;
 let work={};try{work=JSON.parse(sessionStorage.getItem(store)||'{}')}catch{}
 const msg=node(body,'small','Draft stays in this tab. Save a copy before closing.');msg.setAttribute('role','status');
 const save=()=>{if(who!==memory()){reset();return}try{sessionStorage.setItem(store,JSON.stringify(work));msg.textContent='Kept in this tab. Use Print or save PDF to keep a copy.'}catch{msg.textContent='Storage unavailable. Print before leaving.'}window.RainbowStatus?.set(id,'started')};
 const field=(at,label,k,d='')=>{let l=node(at,'label',label),t=node(l,'textarea');t.value=work[k]??d;t.rows=3;t.oninput=()=>{work[k]=t.value;save()};return t};
 const first=field(body,'1   Your first reading or prediction','first',source?.value||'');
 const cue=field(body,'2   Copy a short '+a[4]+' or name the exact detail you used.','clue');
 const clue=node(body,'details');node(clue,'summary','I need a clue');node(clue,'p',a[3]);
 const reveal=node(body,'div');let move=button(body,'Send my '+a[4]+' across the frame',()=>{if(!first.value.trim()||!cue.value.trim()){msg.textContent='Give me your first thought and a detail to carry.';return}work.first=first.value;work.clue=cue.value;work.sealed={first:first.value,clue:cue.value};save();show()});
 function show(){
  if(!work.sealed)return;
  move.hidden=true;first.readOnly=true;cue.readOnly=true;reveal.replaceChildren();
  button(reveal,'Revisit my first thought',()=>{
   done();done=()=>{};
   work.earlier=[...(work.earlier||[]),work.sealed];delete work.sealed;
   first.readOnly=false;cue.readOnly=false;move.hidden=false;reveal.replaceChildren();save();first.focus()
  });
  if(work.earlier?.length){
   const history=node(reveal,'details');node(history,'summary','Earlier thoughts');
   for(const p of work.earlier)node(history,'blockquote',p.first+' · '+p.clue)
  }
  const lens=node(reveal,'div',undefined,'split');
  const near=node(lens,'article');node(near,'small','YOUR FIRST PANEL');node(near,'blockquote',work.sealed.first);
  const far=node(lens,'article');node(far,'small','FROM THE OTHER SIDE');const originalWords=work.sealed.clue;node(far,'blockquote',originalWords);node(far,'p',a[5]);
  const next=field(reveal,'3   Change one detail or frame. Keep a second version beside your first.','change');
  const preview=node(far,'blockquote',next.value);next.addEventListener('input',()=>preview.textContent=next.value);
  if(['Grammar Logic','ESL','English'].includes(x.subject)){const pair=node(reveal,'nav');
   for(const [txt,b] of [['Split the clauses','. '],['Join with a semicolon','; '],['Reverse the voices','flip']])button(pair,txt,()=>{
    const parts=originalWords.split(/(?:\s*[.;|]\s*|\s+\/\s+)/).filter(Boolean);
    if(parts.length<2){msg.textContent='Place a slash between two complete thoughts in the second version, then try again.';if(!next.value.includes(' / ')){next.focus();return}parts.splice(0,parts.length,...next.value.split(' / '))}
    next.value=b==='flip'?parts.reverse().join(' / '):parts.join(b);next.dispatchEvent(new Event('input'))})}
  const variants=node(reveal,'nav'),prompt=node(reveal,'p','','task'),out=field(reveal,'4   Defend or revise your answer with evidence.','answer'),path=field(reveal,'5   Where else could you test this idea?','transfer');
  const check=node(reveal,'details');node(check,'summary','What will my guide look for?');node(check,'p',x.proof);
  if(x.targets)link(check,'Tablet · '+x.targets,'/bookwormcard/tablet/06_tablet_two_sides/#player/'+encodeURIComponent(x.targets));
  if(x.frameworks?.length){const d=node(reveal,'details');node(d,'summary','Course references from this lesson');for(const y of x.frameworks){let p=node(d,'p');link(p,y.label,y.url);p.append(' '+y.note)}}
  const award=node(reveal,'div'),tools=node(reveal,'nav'),family=[...a.slice(0,3),'Keep the method and test a fresh example. What changed?','Choose a different subject below. What comparison survives the crossing?','Write and answer your own question about the same evidence.'];
  const btns=['Easier','Standard','Harder','Another example','Across subjects','My own question'].map((n,j)=>button(variants,n,()=>pick(j)));
  const result=()=>[x.title,ref,work.sealed.first,work.sealed.clue,next.value,prompt.textContent,out.value,path.value].filter(Boolean).join('\n\n');
  function pick(j){
   done();done=()=>{};work.variant=j;btns.forEach((e,k)=>e.setAttribute('aria-pressed',String(j===k)));prompt.textContent=family[j];
   const tier=['easy','standard','hard','standard','hard','standard'][j];
   const name='answer'+j;out.value=work[name]??(j===1?work.answer||'':'');out.oninput=()=>{work[name]=out.value;save()};
   award.replaceChildren();if(window.BBRainbow)done=window.BBRainbow.mount(award,{id,tier,course:x.course,variant:sub+'-'+j,question:ref+' '+family[j],criteria:[x.targets],response:()=>out.value.trim()&&next.value.trim()&&path.value.trim()?result():''})||(()=>{});
   else node(award,'p','Give your work to your guide for review.');save()
  }
  const requested=query.get('cross')===id&&query.get('at')===sub&&/^[0-5]$/.test(query.get('tier'))?Number(query.get('tier')):null;
  pick(requested!==null?requested:Number.isInteger(work.variant)&&work.variant>=0&&work.variant<6?work.variant:1);
  button(tools,'Print or save PDF',()=>paper(id,sub,x,ref,work.sealed,prompt.textContent,next.value,out.value,path.value,work.variant));
 }
 show();
 const more=node(body,'footer');node(more,'h3','Where does this lead?');
 for(const y of x.related||[]){const p=node(more,'p');link(p,y.title,y.url);node(p,'small',y.reason)}

 link(more,'Find a new connection in the Galaxy','/modules/?mode=galaxy&planet='+encodeURIComponent(id));
 button(body,'Print a blank companion',()=>paper(id,sub,x,ref,{first:'',clue:''},a[1],'','','',1))
}
function paper(id,key,x,ref,old,prompt,change,answer,transfer,j){
 const url=new URL(x.source,'https://seminarschools.com');url.searchParams.set('cross',id);url.searchParams.set('at',key);url.searchParams.set('tier',String(j));
 const frame=node(document.body,'iframe');frame.title='Print companion';frame.style.cssText='position:fixed;left:-11000px;width:840px;height:1000px';const doc=frame.contentDocument;
 const style=doc.createElement('style');style.textContent='@page{margin:15mm}body{font:11pt/1.35 Georgia;color:#111}h1{font-size:17pt}b{display:block}section{break-inside:avoid;margin:9pt 0;white-space:pre-wrap;overflow-wrap:anywhere}p{margin:5pt 0;overflow-wrap:anywhere}section:empty{border-bottom:1px solid #555;height:37pt}header{float:right;width:92px}svg{width:92px;height:92px}footer{break-inside:avoid;font-size:9pt}';doc.head.append(style);
 const b=doc.body,head=node(b,'header');if(window.qrcode){const qr=qrcode(0,'M');qr.addData(url.href);qr.make();head.innerHTML=qr.createSvgTag({scalable:true})}
 node(b,'h1',x.title);node(b,'p',id+' · '+x.targets+' · '+(x.course||x.subject));node(b,'p',ref||x.task);
 for(let [label,str]of [['First thought',old.first],['A detail to carry',old.clue],['Fold over the first panel. Change one condition or viewpoint.',change],[prompt,answer],['Try the same idea in another situation.',transfer]]){
   const block=node(b,'div');node(block,'b',label);node(block,'section',str)}
 const f=node(b,'footer');node(f,'p',x.proof);node(f,'p','Guide signature ___________________');link(f,url.href,url.href);
 frame.contentWindow.onafterprint=()=>frame.remove();setTimeout(()=>{frame.contentWindow.focus();frame.contentWindow.print()},150)
}
pane.ontoggle=()=>{if(pane.open)render()};
function bind(){
 setAnchor();if(!ids.length)return;
 const current=fields(),eligible=new Set(current);
 for(const f of document.querySelectorAll('textarea[data-ss-margin]')){
  if(eligible.has(f))continue;
  marginBindings.get(f)?.remove();marginBindings.delete(f);delete f.dataset.ssMargin
 }
 if(target&&!eligible.has(target)){target=false;if(pane.open)render()}
 for(const f of current){if(f.dataset.ssMargin||!questionLabel(f)||f.closest('[data-private],form[action*=account]'))continue;f.dataset.ssMargin='1';
 const b=document.createElement('button');b.type='button';b.textContent='↗ Related questions';b.setAttribute('aria-label','Related questions for '+questionLabel(f).slice(0,100));b.className='ss-margin-link';
 b.onclick=()=>{if(!fields().includes(f))return;target=f;manual=ids.find(v=>v.endsWith('-practice'))||'';if(pane.open)render();else pane.open=true;host.scrollIntoView({block:'start'});tab.focus()};marginBindings.set(f,b);f.after(b)}
}
const style=node(document.head,'style','.ss-margin-link{display:inline-flex!important;background:transparent!important;border:0!important;box-shadow:none!important;color:inherit!important;text-decoration:underline;text-underline-offset:3px;padding:.4rem!important;font:600 .86rem/1.4 system-ui!important;cursor:pointer;width:auto!important}@media print{ss-crossing,.ss-margin-link{display:none!important}}');
let bounce;const update=()=>{clearTimeout(bounce);bounce=setTimeout(bind,150)};bind();new MutationObserver(update).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['readonly','aria-readonly','disabled','hidden','data-private']});
window.addEventListener('hashchange',reset);window.addEventListener('popstate',reset);
document.addEventListener('gallery-selection',()=>{manual='art-'+String(new URLSearchParams(location.search).get('work')||1).padStart(4,'0');target=null;if(pane.open)render()});
document.addEventListener('click',e=>{if(e.target.closest('a[href*="#"]'))setTimeout(reset,60)},true);
window.addEventListener('storage',e=>{if(e.key?.includes('bb.bound')||e.key?.includes('bb.account'))reset()});
if(query.has('cross')&&ids.includes(query.get('cross')))pane.open=true;
})();
