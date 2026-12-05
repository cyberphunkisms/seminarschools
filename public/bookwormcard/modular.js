(function(){
'use strict';
const el=id=>document.getElementById(id),make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;},option=(text,v)=>{const n=make('option',text);n.value=v;return n;};
let app,flow,content,state,ready=false,origins=[],wrappers=new Map(),panels=new Map(),legacy=false;
const pageIds=['start','details','past','choices','influences','play'];
function cleanState(v){return {view:['pages','workbook','library','free','all','review','guided'].includes(v?.view)?v.view:'pages',page:pageIds.includes(v?.page)?v.page:'start'};}
function value(v){if(v===undefined||v===null)return '';if(typeof v==='string')return v;if(Array.isArray(v)&&v.every(q=>q&&typeof q.question==='string'))return v.map(q=>q.question+'\n'+q.answer).join('\n\n');return JSON.stringify(v,null,2);}
function button(label,id,fn){const b=make('button',label);b.type='button';if(id)b.id=id;b.addEventListener('click',fn);return b;}
function snapshot(){return app.getSnapshot();}
function persist(){app.saveModularView(state);}
function go(view,page=state.page,focus=true){state=cleanState({view,page});legacy=view==='guided';if(legacy){restore();document.body.dataset.workView='guided';el('modular-panels').hidden=true;el('core-fields').hidden=false;el('core-title').hidden=false;flow.showGuided(0);}else{flow.showAll();place();paint();}persist();if(focus){const target=legacy?el('core-title'):view==='review'?el('review-title'):el('module-view-title');target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});}app.notifyLayout();}
function restore(){for(const item of origins){const next=item.next&&item.next.parentNode===item.parent?item.next:null;item.parent.insertBefore(item.node,next);}el('route-choice').hidden=false;}
function place(){
 const quick=state.view==='pages'&&state.page==='start';
 const optional=el('quick-optional-fields');
 optional.hidden=!quick;
 for(const module of content.modules){
  const body=panels.get(module.id).querySelector('.module-answers');
  const fields=quick&&module.id==='start'?['characterName','motivation','abilities','concept','fear','carriedObject','ideal']:module.fields;
  for(const id of fields){
   const node=wrappers.get(id);
   if(!node)continue;
   const isOptional=quick&&module.id==='start'&&!['characterName','motivation','abilities'].includes(id);
   (isOptional?optional:body).append(node);
  }
 }
 el('module-route-slot').append(el('route-choice'));
}
function evidence(module){const d=make('details',undefined,'module-purpose'),s=make('summary','What this page helps with');d.append(s,make('p',module.purpose));const a=make('a','Research and guide notes');a.href='/bookwormcard/guide/#evidence-'+module.id;d.append(a);return d;}
function buildPanels(){
 const host=el('modular-panels');const title=make('h2','Start here');title.id='module-view-title';title.tabIndex=-1;host.append(title);
 for(const module of content.modules){const panel=make('section',undefined,'module-panel');panel.id='module-'+module.id;panel.setAttribute('aria-label',module.title);panel.append(make('h3',module.title),make('p',module.intro,'module-intro'));const answers=make('div',undefined,'module-answers');panel.append(answers,evidence(module));host.append(panel);panels.set(module.id,panel);}
 const optional=make('details');optional.id='quick-optional-fields';optional.append(make('summary','Add a fear, an object or other details'));panels.get('start').querySelector('.module-answers').after(optional);
 const routes=make('div');routes.id='module-route-slot';panels.get('influences').append(routes);
 const workshop=make('details');workshop.append(make('summary','Story Workshop'),make('p','Save this card, then open it in the workshop to explore animal forms and fictional calendar readings.'));const a=make('a','Open the Story Workshop');a.href='/bookwormcard/workshop/';workshop.append(a);panels.get('influences').append(workshop);
 const reading=panels.get('play');const routine=make('details');routine.append(make('summary','A short reading check'),make('p','After reading, recall one detail. Check it against the book and correct it if needed. Ask your guide for a cue when recalling it is difficult. Keep the party’s invented actions separate from the source text.'));reading.insertBefore(routine,reading.querySelector('.module-answers'));
 for(const f of content.extraFields){if(['portrait','customQuestions','freeCharacter','workbookTraits'].includes(f.id))continue;const parent=f.id==='portraitDescription'?panels.get('details').querySelector('.module-answers'):panels.get('play').querySelector('.module-answers');if(!el('field-'+f.id))app.addTextField(f,parent);}
 buildMatrixChoices();buildDrawing();buildLibrary();buildFree();
 const actions=make('div',undefined,'module-end');actions.id='module-end';actions.append(make('p','You can stop here and save. The other pages are optional.'),button('Review and save','module-save',()=>go('review')),button('Next optional page','module-next',()=>{const i=pageIds.indexOf(state.page);go('pages',pageIds[(i+1)%pageIds.length]);}));host.append(actions);
}
function buildMatrixChoices(){
 const catalog=content.matrixChoices;
 if(!catalog)return;
 const host=make('details',undefined,'matrix-choice');
 host.id='matrix-choices';host.open=true;
 host.append(make('summary','Choose classes, forms and traits'),make('p','Choose as many as fit. You can also type your own in the character fields.'));
 const selectors=[
  ['Classes and jobs','characterClass',catalog.classes],
  ['Forms','species',catalog.forms],
  ['Traits','workbookTraits',[{title:'What are they like?',items:catalog.traits}]]
 ];
 const controls=[];
 function choices(field){return String(snapshot().data[field]??'').split(', ').filter(Boolean);}
 function syncChoices(){
  const data=snapshot().data;
  for(const control of controls){
   const values=String(data[control.field]??'').split(', ');
   control.button.setAttribute('aria-pressed',String(values.includes(control.label)));
  }
 }
 for(const [title,field,groups] of selectors){
  const panel=make('details');
  panel.append(make('summary',title));
  for(const group of groups){
   const row=make('fieldset'),actions=make('div',undefined,'matrix-choice-buttons');
   row.append(make('legend',group.title),actions);
   for(const label of group.items){
    const choice=button(label,null,()=>{
     const values=choices(field);
     const next=values.includes(label)?values.filter(value=>value!==label):[...values,label];
     app.setAnswer(field,next.join(', '));
     syncChoices();
    });
    controls.push({button:choice,field,label});
    actions.append(choice);
   }
   panel.append(row);
  }
  if(field==='workbookTraits')app.addTextField(app.getFields().find(item=>item.id===field),panel);
  host.append(panel);
 }
 const container=el('modular-panels');
 container.insertBefore(host,panels.get('start'));
 document.addEventListener('bookwormcard:render',syncChoices);
 el('character-form').addEventListener('input',syncChoices);
 syncChoices();
}
function buildControls(){
 const controls=el('modular-controls');controls.hidden=false;const nav=make('nav',undefined,'module-nav');nav.setAttribute('aria-label','Character pages');
 for(const m of content.modules){const b=button(m.id==='play'?'During play':m.title.replace(/\. /,'. '),'page-'+m.id,()=>{go('pages',m.id);el('work-views').open=false;});b.dataset.page=m.id;nav.append(b);}
 const ways=make('details',undefined,'work-views');ways.id='work-views';ways.append(make('summary','More pages and questions'),nav);const row=make('div',undefined,'actions');row.append(button('One question at a time','view-guided',()=>go('guided')),button('Browse more questions','view-library',()=>go('library')),button('Write in your own words','view-free',()=>go('free')));row.append(el('all-questions'));ways.append(row,make('p','Choose the amount of help and detail you want. Every view uses this same card.'));controls.append(ways);
}
function customQuestions(){const q=snapshot().data.customQuestions;return Array.isArray(q)?q:[];}
function setCustom(q){app.setAnswer('customQuestions',q);renderCustom();}
function addQuestion(q){const list=customQuestions();if(q.bankId&&list.some(x=>x.bankId===q.bankId)){const row=el('custom-'+list.find(x=>x.bankId===q.bankId).id);row?.scrollIntoView();row?.querySelector('textarea')?.focus();return;}const entry={id:'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),question:q.question,answer:'',shared:true,...(q.bankId?{bankId:q.bankId}:{}),...(q.evidence?{evidence:q.evidence}:{})};setCustom([...list,entry]);const row=el('custom-'+entry.id);row?.querySelector('textarea')?.focus();}
function renderCustom(){const host=el('chosen-questions');if(!host)return;host.replaceChildren();const list=customQuestions();if(!list.length)host.append(make('p','Chosen questions will appear here. You can add your own question too.'));
 list.forEach((q,index)=>{if(!q||typeof q.question!=='string')return;const row=make('section',undefined,'chosen-question');row.id='custom-'+q.id;const label=make('label',q.question);label.htmlFor='answer-'+q.id;const input=make('textarea');input.id='answer-'+q.id;input.value=q.answer;input.addEventListener('input',()=>{const current=customQuestions().slice();current[index]={...current[index],answer:input.value};app.setAnswer('customQuestions',current);});row.append(label,input);const share=make('label',undefined,'check-row'),check=make('input');check.type='checkbox';check.checked=q.shared!==false;check.addEventListener('change',()=>{const current=customQuestions().slice();current[index]={...current[index],shared:check.checked};app.setAnswer('customQuestions',current);});share.append(check,make('span','Include this question and answer in saved copies'));row.append(share,button('Remove this question',null,()=>{if((q.answer||'').trim()&&!window.confirm('Remove this question and its answer? Save a copy first if you want to keep it.'))return;setCustom(customQuestions().filter((_,i)=>i!==index));}));host.append(row);});
}
function buildLibrary(){const host=make('section',undefined,'question-library');host.id='question-library';host.hidden=true;host.append(make('h3','Choose a question to explore'),make('p','Pick any topic or add a question of your own. Write about your invented character. A question can stay unanswered.'));
 const filters=make('div',undefined,'library-filters');const search=make('input');search.id='question-search';search.type='search';const sl=make('label','Find a question');sl.htmlFor=search.id;filters.append(sl,search);
 const topic=make('select');topic.id='question-topic';topic.append(option('Every topic',''));for(const t of content.questionTopics)topic.append(option(t.title,t.id));const tl=make('label','Topic');tl.htmlFor=topic.id;filters.append(tl,topic);
 const depth=make('select');depth.id='question-depth';for(const [v,t]of [['','Any depth'],['brief','Start with a detail'],['detail','Develop the idea'],['explore','Explore a difficult question']])depth.append(option(t,v));const dl=make('label','How far to explore');dl.htmlFor=depth.id;filters.append(dl,depth);host.append(filters);
 const count=make('p');count.id='question-results';count.setAttribute('role','status');const results=make('div',undefined,'question-results');results.id='question-results-list';host.append(count,results);
 const own=make('div',undefined,'own-question');const prompt=make('input');prompt.id='own-question';prompt.type='text';const label=make('label','Write your own question');label.htmlFor=prompt.id;own.append(label,prompt,button('Add my question','add-own-question',()=>{if(!prompt.value.trim()){prompt.focus();return;}addQuestion({question:prompt.value.trim()});prompt.value='';}));host.append(own);
 const worksheets=make('section');worksheets.id='topic-worksheets';worksheets.append(make('h3','Topic worksheet answers'),make('p','Use these boxes with the printable topic pages. You can continue typed PDF answers here before saving or printing the full card.'));
 for(const t of content.questionTopics){const details=make('details'),summary=make('summary',t.title),questions=make('ol');for(const q of content.questionBank.filter(q=>q.topic===t.id))questions.append(make('li',q.prompt));details.append(summary,questions);app.addTextField(app.getFields().find(f=>f.id==='questionTopic_'+t.id),details);worksheets.append(details);}host.append(worksheets,make('h3','Your chosen questions'));const chosen=make('div');chosen.id='chosen-questions';host.append(chosen);el('modular-panels').append(host);
 const filter=()=>{results.replaceChildren();const needle=search.value.toLocaleLowerCase().trim(),qs=content.questionBank.filter(q=>(!topic.value||q.topic===topic.value)&&(!depth.value||q.depth===depth.value)&&(!needle||q.prompt.toLocaleLowerCase().includes(needle)));count.textContent=qs.length+' questions shown';for(const q of qs){const row=make('div',undefined,'question-result');row.append(make('p',q.prompt),button('Choose this question',null,()=>addQuestion({question:q.prompt,bankId:q.id,evidence:q.evidence})));results.append(row);}if(!qs.length)results.append(make('p','No matching questions. Try another word or write your own question below.'));app.notifyLayout();};[search,topic,depth].forEach(n=>n.addEventListener(n===search?'input':'change',filter));filter();renderCustom();
}
function buildFree(){const host=make('section');host.id='free-character';host.hidden=true;host.append(make('h3','Write in your own words'),make('p','Write a description, dialogue or scene in any order. Your other answers stay on the card. You can also dictate an answer to someone who writes it down for you.'));app.addTextField(content.extraFields.find(f=>f.id==='freeCharacter'),host);el('modular-panels').append(host);}
function buildDrawing(){const host=make('details',undefined,'drawing-tool');host.id='drawing-tool';host.append(make('summary','Draw your character'),make('p','Draw with a mouse, touch or pen, or use paper. A written description is another way to show your idea.'));
 const canvas=make('canvas');canvas.id='character-drawing';canvas.width=720;canvas.height=360;canvas.setAttribute('aria-label','Optional drawing area. Use the description field if drawing is not convenient.');const ctx=canvas.getContext?.('2d');if(!ctx){host.append(make('p','Drawing on screen is unavailable here. Use paper or the description field.'));panels.get('details').append(host);return;}let down=false,dirty=false;
 function fill(){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);}
 function load(){fill();const raw=snapshot().data.portrait;if(typeof raw==='string'&&raw.startsWith('data:image/png;base64,')){const img=new Image();img.onload=()=>{if(snapshot().data.portrait!==raw)return;fill();ctx.drawImage(img,0,0,canvas.width,canvas.height);};img.src=raw;}}
 const point=e=>{const r=canvas.getBoundingClientRect();return[(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();down=true;dirty=false;canvas.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e));ctx.strokeStyle='#20352e';ctx.lineWidth=4;ctx.lineCap='round';});canvas.addEventListener('pointermove',e=>{if(!down)return;dirty=true;ctx.lineTo(...point(e));ctx.stroke();});function finish(){if(!down)return;down=false;if(dirty)app.setAnswer('portrait',canvas.toDataURL('image/png'));}canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
 host.append(canvas,button('Clear drawing','clear-drawing',()=>{if(snapshot().data.portrait&&!window.confirm('Remove the drawing from this card?'))return;fill();app.setAnswer('portrait','');}));panels.get('details').append(host);document.addEventListener('bookwormcard:render',load);load();
}
function reviewExtras(){let host=el('modular-review-details');if(!host){host=make('section');host.id='modular-review-details';el('review-panel').append(host);}host.replaceChildren();const s=snapshot(),shared=new Set(s.included),core=new Set(content.core.map(f=>f.id));for(const f of [...content.groups.flatMap(g=>g.fields.map(x=>({id:x[0],label:x[1]}))),...content.extraFields,...app.getFields().filter(f=>f.topic)]){if(core.has(f.id)||!value(s.data[f.id]).trim())continue;const row=make('div',undefined,'review-answer');row.append(make('h3',f.label));if(f.topic)row.append(button('Edit these answers',null,()=>{go('library');const input=el('field-'+f.id);input.closest('details').open=true;input.focus();input.scrollIntoView({block:'center'});}));else if(f.id==='workbookTraits')row.append(button('Edit these traits',null,()=>{go('workbook');const input=el('field-workbookTraits');input.closest('details').open=true;input.focus();input.scrollIntoView({block:'center'});}));if(!shared.has(f.id))row.append(make('p','Kept off saved copies'));else if(f.id==='portrait'){const img=make('img');img.src=s.data.portrait;img.alt=value(s.data.portraitDescription)||'Character drawing';img.className='review-drawing';row.append(img);}else row.append(make('p',f.id==='customQuestions'?value(s.data.customQuestions.filter(q=>q.shared!==false)):value(s.data[f.id]),'answer-text'));host.append(row);}}
function refreshExtraPreview(){const s=snapshot(),shared=new Set(s.included),list=el('live-card-values');if(!list)return;for(const n of list.querySelectorAll('[data-modular-live]'))n.remove();let added=0;for(const f of [...content.groups.flatMap(g=>g.fields.map(x=>({id:x[0],label:x[1]}))),...content.extraFields,...app.getFields().filter(f=>f.topic)]){const raw=s.data[f.id];if(!value(raw).trim())continue;const dt=make('dt',f.label),dd=make('dd');dt.dataset.modularLive='true';dd.dataset.modularLive='true';if(!shared.has(f.id))dd.textContent='Kept off saved copies';else if(f.id==='portrait'){const img=make('img');img.src=raw;img.alt=value(s.data.portraitDescription)||'Character drawing';img.className='review-drawing';dd.append(img);}else{const text=f.id==='customQuestions'?value(raw.filter(q=>q.shared!==false)):value(raw);if(!text.trim())continue;dd.textContent=text.length>300?text.slice(0,300)+'…':text;}list.append(dt,dd);added++;}el('live-card-empty').hidden=!!(value(s.data.characterName)||el('live-card-kind').textContent.trim()||list.childNodes.length);}
function paint(){
 document.body.dataset.workView=state.view;document.body.dataset.workPage=state.page;
 const full=state.view==='all'||state.view==='workbook';
 el('modular-entry').hidden=state.view==='review';el('begin-actions').hidden=true;el('core-fields').hidden=true;el('modular-panels').hidden=state.view==='review';el('core-panel').hidden=state.view==='review';el('core-title').hidden=true;el('core-intro').hidden=true;el('question-position').hidden=true;el('step-controls').hidden=true;el('game-progress').hidden=true;el('optional-material').hidden=true;el('route-choice').hidden=!(full||state.view==='pages'&&state.page==='influences');el('review-panel').hidden=state.view!=='review';el('review-anytime').hidden=state.view==='review';
 el('core-fields').querySelectorAll('.question').forEach(n=>n.hidden=false);for(const n of wrappers.values())n.hidden=false;
 for(const [id,p]of panels)p.hidden=!(full||state.view==='pages'&&state.page===id);
 const matrixChoices=el('matrix-choices');
 if(matrixChoices)matrixChoices.hidden=state.view!=='workbook';
 el('question-library').hidden=state.view!=='library';el('free-character').hidden=state.view!=='free';el('module-end').hidden=state.view==='review';el('module-next').hidden=state.view!=='pages'||state.page==='play';
 const titles={library:'More questions',free:'Your own words',all:'All character pages',workbook:'Character & Class Workbook'};el('module-view-title').textContent=titles[state.view]||content.modules.find(m=>m.id===state.page)?.title||'Your character';
 el('all-questions').textContent=state.view==='all'?'Return to pages':'See all questions';for(const b of document.querySelectorAll('[data-page]')){const on=state.view==='pages'&&b.dataset.page===state.page;b.setAttribute('aria-current',on?'page':'false');}
 el('save-controls').hidden=false;el('all-save-slot').append(el('save-controls'));el('save-controls').append(el('share-options'),el('older-details'));el('share-options').hidden=false;el('older-details').hidden=!el('legacy-fields').childNodes.length;
 if(state.view==='review'){el('review-save-slot').append(el('save-controls'));reviewExtras();}el('card-preview-panel').hidden=state.view==='review';el('toggle-live-card').hidden=state.view==='review';refreshExtraPreview();app.notifyLayout();
}
function sync(){if(!ready)return;state=cleanState(app.getModularView());renderCustom();if(state.view==='guided'){legacy=true;document.body.dataset.workView='guided';el('core-fields').hidden=false;el('core-title').hidden=false;return;}legacy=false;flow.showAll();place();paint();}
function init(){if(ready||!el('modular-panels')||!window.BookwormCreation?.getSnapshot)return;ready=true;app=window.BookwormCreation;flow=window.BookwormGameFlow;content=app.getContent();
 for(const f of [...content.core,...content.identity,...content.groups.flatMap(g=>g.fields.map(x=>({id:x[0]})))]){const input=el('field-'+f.id),n=input?.closest('.question');if(n){wrappers.set(f.id,n);origins.push({node:n,parent:n.parentNode,next:n.nextSibling});}}
 buildPanels();buildControls();
 el('review-anytime').addEventListener('click',()=>{if(!legacy){state={...state,view:'review'};persist();place();paint();el('review-title').focus();}});
 el('all-questions').addEventListener('click',()=>go(state.view==='all'?'pages':'all'));
 el('review-answers').addEventListener('click',e=>{const b=e.target.closest('[data-edit-step]');if(!b)return;restore();legacy=true;state={...state,view:'guided'};persist();document.body.dataset.workView='guided';el('core-fields').hidden=false;el('core-title').hidden=false;el('modular-panels').hidden=true;flow.showGuided(Number(b.dataset.editStep));});
 el('character-form').addEventListener('input',()=>{refreshExtraPreview();if(state.view==='review')reviewExtras();});el('character-form').addEventListener('change',refreshExtraPreview);
 const links=document.querySelectorAll('[data-bb-matrix]');
 let activeCreator;
 function openCreator(route,focus,resume=false){
  activeCreator=route;
  if(resume)go(state.view,state.page,false);
  else go({quick:'pages',workbook:'workbook',guided:'guided'}[route],'start',false);
  for(const link of links){
   if(link.dataset.bbMatrix===route)link.setAttribute('aria-current','true');
   else link.removeAttribute('aria-current');
  }
  if(focus){
   const heading=el(legacy?'core-title':'module-view-title');
   heading.focus({preventScroll:true});
   heading.scrollIntoView({block:'start'});
  }
 }
 function creatorFromUrl(){
  const params=new URLSearchParams(location.search);
  if(params.get('view')==='guided')return 'guided';
  const route=params.get('matrix');
  return route==='quick'||route==='workbook'?route:null;
 }
 for(const link of links){
  link.addEventListener('click',event=>{
   if(event.button>0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   event.preventDefault();
   if(link.href!==location.href)history.pushState({bookwormCreator:link.dataset.bbMatrix},'',link.href);
   openCreator(link.dataset.bbMatrix,true);
  });
 }
 window.addEventListener('popstate',()=>{
  const route=creatorFromUrl();
  if(route&&route!==activeCreator)openCreator(route,false);
  if(!route){
   activeCreator=null;
   for(const link of links)link.removeAttribute('aria-current');
  }
 });
 const materials=el('matrix-materials');
 if(location.hash==='#matrix-materials'&&materials)materials.open=true;
 document.querySelector('[data-open-materials]')?.addEventListener('click',()=>{materials.open=true;});
 state=cleanState(app.getModularView());
 const requested=creatorFromUrl();
 if(requested){
  const resume=window.history?.state?.bookwormCreator===requested;
  openCreator(requested,!resume&&location.hash==='#builder',resume);
  if(!resume)window.history?.replaceState({...window.history.state,bookwormCreator:requested},'');
 }
 else go(state.view,state.page,false);
}
document.addEventListener('bookwormcard:ready',init);document.addEventListener('bookwormcard:render',sync);document.addEventListener('bookwormcard:change',()=>{if(!ready)return;refreshExtraPreview();if(state?.view==='review')reviewExtras();app.notifyLayout();});
})();
