(function(global){
'use strict';
function viewState(value,count,hasAnswers){
 const candidate=value&&typeof value==='object'?value:{};
 return {mode:candidate.mode==='all'?'all':'guided',step:Number.isInteger(candidate.step)?Math.max(-1,Math.min(count,candidate.step)):(hasAnswers?count:-1)};
}
function nextStep(step,count){return Math.min(count,Math.max(-1,step)+1);}
function previousStep(step,count){return Math.max(-1,Math.min(count,step)-1);}
const api={viewState,nextStep,previousStep};global.BookwormGameFlow=api;
if(typeof module!=='undefined')module.exports=api;
if(typeof document==='undefined')return;
let initialized=false,app,content,state,count,questions;
const el=id=>document.getElementById(id);
function make(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function snapshot(){return app.getSnapshot();}
function hasAnswers(){const d=snapshot().data;return [...content.core,...content.identity].some(f=>answerText(d[f.id]));}
function persist(){app.saveCreationView(state);}
function setStep(step,focus=true){state={mode:'guided',step};persist();paint(focus);}
function paint(focus){
 const all=state.mode==='all',start=!all&&state.step<0,review=!all&&state.step===count;
 document.body.dataset.creationMode=all?'all':start?'start':review?'review':'question';
 if(el('draft-save-link'))el('draft-save-link').hidden=review||!el('draft-status').classList.contains('error');
 el('route-choice').hidden=!(all||start);
 el('begin-actions').hidden=!start;
 el('core-panel').hidden=start||review;
 el('core-intro').hidden=!all;
 el('question-position').hidden=all;
 el('question-position').textContent=state.step>=0&&state.step<count?'Question '+(state.step+1)+' of '+count:'';
 questions.forEach((q,i)=>{q.hidden=!all&&state.step!==i;});
 el('step-controls').hidden=all||start||review;
 el('next-question').textContent=state.step===count-1?'Review my card':'Next question';
 el('previous-question').textContent=state.step===0?'Starting choices':'Previous question';
 el('review-panel').hidden=!review;
 el('optional-material').hidden=!(all||review);
 el('share-options').hidden=!(all||review);
 el('older-details').hidden=!(all||review)||!el('legacy-fields').childNodes.length;
 el('save-controls').hidden=!(all||review);
 (review?el('review-save-slot'):el('all-save-slot')).append(el('save-controls'));
 el('save-controls').append(el('share-options'),el('older-details'));
 el('review-anytime').hidden=review||all;
 el('all-questions').textContent=all?'Use one question at a time':'See all questions';
 el('game-progress').hidden=all||start;
 el('game-progress').setAttribute('aria-label',review?'Reviewing your card':'Question '+(state.step+1)+' of '+count);
 [...el('game-progress').children].forEach((n,i)=>{n.classList.toggle('current',!review&&i===state.step);n.classList.toggle('visited',review||i<state.step);if(!review&&i===state.step)n.setAttribute('aria-current','step');else n.removeAttribute('aria-current');});
 el('begin-game').textContent=hasAnswers()?'Continue my character':'Start my character';
 el('card-preview-panel').hidden=review;
 el('toggle-live-card').hidden=review;
 refreshCard();
 if(focus){const target=review?el('review-title'):start?el('route-choice-title'):all?el('core-title'):questions[state.step].querySelector('input,textarea');if(target){target.focus({preventScroll:true});const notice=el('draft-notice').getBoundingClientRect().height;const top=(review?el('review-title'):start?el('begin-actions'):all?el('core-title'):el('core-panel')).getBoundingClientRect().top+window.scrollY-notice-16;window.scrollTo({top:Math.max(0,top),behavior:'auto'});}}
}
function answerText(value){return value===undefined||value===null?'':typeof value==='string'?value.trim():JSON.stringify(value,null,2);}
function refreshCard(){
 const s=snapshot(),data=s.data,shared=new Set(s.included),list=el('live-card-values');list.replaceChildren();
 el('live-card-name').textContent=shared.has('characterName')&&answerText(data.characterName)?answerText(data.characterName):'Your character';
 const kind=['concept','species','characterClass','background'].filter(k=>shared.has(k)).map(k=>answerText(data[k])).filter(Boolean);
 el('live-card-kind').textContent=[...new Set(kind)].join(' · ');
 for(const f of content.core.slice(1)){
  const text=answerText(data[f.id]);if(!text)continue;
  list.append(make('dt',f.short||f.label),make('dd',shared.has(f.id)?text:'Kept off saved copies'));
 }
 el('live-card-empty').hidden=!!(answerText(data.characterName)||kind.length||list.childNodes.length);
 const review=el('review-answers');review.replaceChildren();
 content.core.forEach((f,i)=>{
  const row=make('div',undefined,'review-answer'),heading=make('div',undefined,'review-heading'),edit=make('button','Edit');edit.type='button';edit.setAttribute('aria-label','Edit '+f.label);edit.dataset.editStep=String(i);edit.addEventListener('click',()=>setStep(i));heading.append(make('h3',f.label),edit);row.append(heading,make('p',answerText(data[f.id])?(shared.has(f.id)?answerText(data[f.id]):'Kept off saved copies'):'Decide later','answer-text'));if(i===0)for(const id of content.identity){if(answerText(data[id.id]))row.append(make('p',id.label+' - '+(shared.has(id.id)?answerText(data[id.id]):'Kept off saved copies'),'answer-text'));}review.append(row);
 });
 app.notifyLayout();
}
function init(){
 if(initialized||!el('game-shell')||el('builder').hidden||!global.BookwormCreation?.getSnapshot)return;
 initialized=true;app=global.BookwormCreation;content=app.getContent();count=content.core.length;
 questions=[...el('core-fields').children];
 const name=questions[0],identity=name.querySelector('.identity-grid');
 if(identity){const concept=identity.querySelector('#field-concept')?.closest('.question');if(concept)name.append(concept);const d=make('details'),s=make('summary','Add a nickname, species, class or background');d.id='identity-options';d.append(s,identity);name.append(d);d.open=Array.isArray(snapshot().data.creationRoutes)&&snapshot().data.creationRoutes.includes('dnd');}
 content.core.forEach((f,i)=>{const tick=make('li',String(i+1));tick.setAttribute('aria-label',f.short||f.label);el('game-progress').append(tick);});
 state=viewState(app.getCreationView(),count,hasAnswers());
 api.showAll=()=>{state={mode:'all',step:state.step};persist();paint(false);};api.showGuided=(step=0)=>setStep(step);api.showReview=()=>setStep(count);
 el('begin-game').addEventListener('click',()=>setStep(0));
 el('next-question').addEventListener('click',()=>setStep(nextStep(state.step,count)));
 el('previous-question').addEventListener('click',()=>setStep(previousStep(state.step,count)));
 el('later-question').addEventListener('click',()=>setStep(nextStep(state.step,count)));
 el('review-anytime').addEventListener('click',()=>setStep(count));
 el('all-questions').addEventListener('click',()=>{state={mode:state.mode==='all'?'guided':'all',step:state.step};persist();paint(true);});
 el('toggle-live-card').addEventListener('click',()=>{const open=document.body.classList.toggle('show-live-card');el('toggle-live-card').setAttribute('aria-expanded',String(open));el('toggle-live-card').textContent=open?'Hide my card':'Show my card';});
 el('character-form').addEventListener('input',refreshCard);
 el('character-form').addEventListener('change',e=>{if(e.target.name==='creationRoutes'&&el('route-dnd').checked)el('identity-options').open=true;refreshCard();});
 el('character-form').addEventListener('keydown',e=>{
  if(state.mode!=='guided'||state.step<0||state.step>=count||e.key!=='Enter'||e.isComposing)return;
  const field=e.target,textarea=field.tagName==='TEXTAREA';
  if((field.tagName==='INPUT'&&field.type==='text')||(textarea&&(e.ctrlKey||e.metaKey))){e.preventDefault();setStep(nextStep(state.step,count));}
 });
 persist();paint(false);
}
document.addEventListener('bookwormcard:ready',init);
document.addEventListener('bookwormcard:render',()=>{if(!initialized){init();return;}state=viewState(app.getCreationView(),count,hasAnswers());if(el('identity-options'))el('identity-options').open=Array.isArray(snapshot().data.creationRoutes)&&snapshot().data.creationRoutes.includes('dnd');paint(false);});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})(typeof window!=='undefined'?window:globalThis);
