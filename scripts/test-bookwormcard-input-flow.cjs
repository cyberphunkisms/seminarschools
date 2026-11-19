'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const domPath=process.env.BB_INPUT_DOM_MODULE;
if(!domPath)throw Error('Set BB_INPUT_DOM_MODULE to an installed linkedom module for this integration test.');
const {parseHTML}=require(domPath),root=path.resolve(__dirname,'..');
const content=JSON.parse(fs.readFileSync(path.join(root,'bookwormcard/creation-content.json')));
const flow=require('../bookwormcard/game-flow');
assert.deepEqual(flow.viewState({step:900,mode:'invalid'},7,false),{mode:'guided',step:7});
assert.deepEqual(flow.viewState(null,7,false),{mode:'guided',step:-1});assert.equal(flow.nextStep(6,7),7);assert.equal(flow.previousStep(0,7),-1);
function storage(){const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
async function page(saved=storage()){
 const {window}=parseHTML(fs.readFileSync(path.join(root,'bookwormcard/index.html'),'utf8')),document=window.document;
 window.scrollY=0;window.HTMLElement.prototype.getBoundingClientRect=function(){return {top:0,height:0}};window.HTMLElement.prototype.focus=function(){};window.HTMLElement.prototype.scrollIntoView=function(){};window.scrollTo=()=>{};window.confirm=()=>true;
 const context=vm.createContext({window,document,console,fetch:async()=>({ok:true,json:async()=>content}),localStorage:saved,sessionStorage:storage(),CustomEvent:window.CustomEvent,TextEncoder,TextDecoder,Uint8Array,atob,btoa,URL,URLSearchParams,Blob,setTimeout,clearTimeout,navigator:{clipboard:{writeText:async()=>{}}}});
 for(const file of ['bookwormcard/game-flow.js','bookwormcard/save-reader.js','bookwormcard/creation.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
 for(let i=0;i<6;i++)await Promise.resolve();
 assert(!document.getElementById('builder').hidden,document.getElementById('load-error').textContent);
 const el=id=>document.getElementById(id),event=(type,target,props={})=>{const e=new window.Event(type,{bubbles:true});Object.assign(e,props);target.dispatchEvent(e);};
 const input=(id,text)=>{el('field-'+id).value=text;event('input',el('field-'+id));};
 const click=id=>el(id).click();
 return{window,document,saved,el,input,click,event};
}
(async()=>{
 const checks=[],pass=s=>{checks.push(s);console.log('PASS '+s);};let p=await page();
 assert.equal(p.document.body.dataset.creationMode,'start');assert(!p.el('route-choice').hidden);assert(p.el('core-panel').hidden);
 for(const id of ['dnd','original']){const n=p.el('route-'+id);n.checked=true;n.setAttribute('checked','');p.event('change',n);}
 p.click('begin-game');assert.equal(p.document.body.dataset.creationMode,'question');assert.equal(p.el('question-position').textContent,'Question 1 of 7');
 assert.equal([...p.el('core-fields').children].filter(x=>!x.hidden).length,1);assert(p.el('identity-options').open);
 p.input('characterName','Mira');p.input('characterClass','Wizard');assert.equal(p.el('live-card-name').textContent,'Mira');assert(p.el('live-card-kind').textContent.includes('Wizard'));
 pass('compatible starting choices lead into one question with a live character card');
 p.click('next-question');assert.equal(p.el('question-position').textContent,'Question 2 of 7');p.input('abilities','Reads maps.');p.click('next-question');p.input('motivation','Find my sister.');
 assert(p.el('live-card-values').textContent.includes('Find my sister.'));const before=JSON.parse(p.saved.getItem('bb_wormcard_checkpoint_v3'));assert(!('hp'in before.data));
 p=await page(p.saved);assert.equal(p.el('question-position').textContent,'Question 3 of 7');assert.equal(p.el('field-motivation').value,'Find my sister.');
 pass('short answers and the exact question resume from the browser draft');
 p.click('later-question');assert.equal(p.el('question-position').textContent,'Question 4 of 7');p.click('later-question');assert.equal(p.el('question-position').textContent,'Question 5 of 7');p.click('previous-question');assert.equal(p.el('question-position').textContent,'Question 4 of 7');assert.equal(p.el('field-motivation').value,'Find my sister.');
 pass('leaving an answer open and moving backward preserve entered information');
 p.click('review-anytime');assert.equal(p.document.body.dataset.creationMode,'review');assert(!p.el('optional-material').hidden);assert(!p.el('save-controls').hidden);assert.equal(p.el('review-answers').children.length,7);
 p.el('review-answers').querySelector('[data-edit-step="2"]').click();assert.equal(p.el('question-position').textContent,'Question 3 of 7');p.input('motivation','Find a missing map.');p.event('keydown',p.el('field-motivation'),{key:'Enter',ctrlKey:false,isComposing:false});assert.equal(p.el('question-position').textContent,'Question 3 of 7');p.event('keydown',p.el('field-motivation'),{key:'Enter',ctrlKey:true,isComposing:false});assert.equal(p.el('question-position').textContent,'Question 4 of 7');
 pass('review, direct editing and keyboard continuation work without requiring every answer');
 p.click('all-questions');assert.equal(p.document.body.dataset.creationMode,'all');assert([...p.el('core-fields').children].every(x=>!x.hidden));p.click('all-questions');assert.equal(p.el('question-position').textContent,'Question 4 of 7');
 p.click('review-anytime');const check=p.document.querySelector('[data-copy-key="motivation"]');check.checked=false;p.event('change',check);assert(p.el('review-answers').textContent.includes('Kept off saved copies'));assert(!p.el('live-card-values').textContent.includes('Find a missing map.'));
 pass('all-questions view and selective sharing remain available within the game');
 p.click('new-card');assert.equal(p.document.body.dataset.creationMode,'start');assert.equal(p.el('field-characterName').value,'');assert(!p.el('undo-load').hidden);p.click('undo-load');assert.equal(p.document.body.dataset.creationMode,'review');assert.equal(p.el('field-characterName').value,'Mira');
 pass('starting another character and restoring the previous one preserve the game view');
 const report={schema:'bb-input-flow-dom-integration-v1',scope:'production HTML and JavaScript in a DOM implementation; browser layout is tested separately',checks};const out=process.env.BB_INPUT_QA_DIR||path.join(root,'scripts/reports');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'bb-input-flow-dom.json'),JSON.stringify(report,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
