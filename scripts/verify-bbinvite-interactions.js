/* Logic regressions run the actual browser script with a small DOM adapter.
   This verifies data and events, not browser layout or image decoding. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const script=fs.readFileSync(path.join(root,'bbinvite/experience.js'),'utf8');
const letters=JSON.parse(fs.readFileSync(path.join(root,'bbinvite/letters.json'),'utf8'));
const STORAGE='seminarschools.bbinvite.character.v2',HISTORY='seminarschools.bbinvite.earlier.v2',LEGACY='seminarschools.bbinvite.character.v1';
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGM8UqX3n4GBgYGJAQoAJX4Cb+QpVbYAAAAASUVORK5CYII=';
const base=()=>({schema:'seminarschools-bbinvite-v1',characterId:'fictional-worm',updatedAt:'2026-11-06',mode:'create',answers:{'character-name':{value:' Moss  ',include:true},'combined-character':{value:'PRIVATE DRAWING DESCRIPTION',include:false},'letter-20-reply-3':{value:'My question remains open.',include:true}},heroes:[{id:'a',name:'A reader',why:'They ask, “why?”',part:'A pocket for notes.',include:true},{id:'b',name:'A boat maker',why:'They mend what breaks.',part:'A paper sail.',include:true},{id:'c',name:'PRIVATE HERO',why:'PRIVATE REASON',part:'PRIVATE PART',include:false}]});
function start({initial={},failWrite=()=>false,mount='invite',canvas=false,gptUrl=null,failClipboard=false}={}){
  const data=new Map(Object.entries(initial)),writes=[],downloads=[],clipboard=[];
  const nodes=new Map(),listeners=new Map(),answerFields=[],checks=[];
  let document;
  class Element{
    constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.id=id;this.dataset={};this.children=[];this.listeners={};this.attributes={};this.value='';this.textContent='';this.hidden=false;this.checked=true;this.open=false;this.returnValue='';this.disabled=false;this.isConnected=true;this.classList={add(){},remove(){},toggle(){}};}
    addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
    async emit(type,event={}){const e={target:this,currentTarget:this,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},...event};for(const fn of this.listeners[type]||[])await fn(e);return e;}
    append(...items){for(const item of items){this.children.push(item);if(item&&typeof item==='object')item.parentElement=this;}}
    replaceChildren(...items){this.children=[];this.append(...items);}
    remove(){}
    after(){}
    focus(){document.activeElement=this;}
    select(){this.selected=true;}
    click(){this.clicked=true;return this.emit('click');}
    setAttribute(name,value){this.attributes[name]=String(value);}
    removeAttribute(name){delete this.attributes[name];delete this[name];}
    getAttribute(name){return this.attributes[name]??null;}
    hasAttribute(name){return name in this.attributes;}
    querySelector(selector){
      if(selector==='img')return this.children.flatMap(child=>child.children||[]).find(child=>child.tagName==='IMG')||null;
      return null;
    }
    querySelectorAll(){return[];}
    decode(){return Promise.resolve();}
    closest(){return null;}
    contains(element){return this.children.includes(element);}
    showModal(){this.open=true;}
    scrollIntoView(){}
    getBoundingClientRect(){return{left:0,top:0,width:1000,height:650};}
    setPointerCapture(){}
    getContext(){return{clearRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){}};}
    toDataURL(){return png;}
  }
  const add=(id,tag='div')=>{const e=new Element(tag,id);nodes.set(id,e);return e;};
  add('letter-data','script').textContent=JSON.stringify(letters);
  for(const id of ['save-status','handoff-status','sketch-status','import-description'])add(id);
  for(const id of ['handoff-preview','import-file','own-art-file'])add(id,'input');
  for(const id of ['save-copy','save-private-copy','copy-bb','download-text','fresh-character','sketch-undo','sketch-clear','open-own-art','download-sketch'])add(id,'button');
  add('printed-work','article');
  add('print','button');
  const chosenPrint=add('chosen-print','button');chosenPrint.dataset.printWork='chosen';
  add('open-gpt','a').hidden=true;
  for(const id of ['fresh-dialog','import-dialog'])add(id,'dialog');
  if(canvas){const e=add('sketch','canvas');e.width=1000;e.height=650;}
  const ids=mount==='invite'?['character-name','combined-character','first-action']:letters.slice(1).flatMap(l=>l.prompts.map((p,i)=>`${l.id}-reply-${i+1}`));
  for(const id of ids){const e=add(id,'textarea');e.dataset.answer=id;answerFields.push(e);const check=new Element('input');check.type='checkbox';check.dataset.include=id;checks.push(check);}
  document={activeElement:null,documentElement:{lang:'en'},body:new Element('body'),addEventListener(type,fn){(listeners.get(type)||listeners.set(type,[]).get(type)).push(fn);},createElement(tag){return new Element(tag);},createTextNode(text){return{textContent:text};},getElementById(id){return nodes.get(id)||null;},querySelector(selector){
    if(selector.startsWith('#'))return nodes.get(selector.slice(1))||null;
    const include=selector.match(/^\[data-include="(.+)"\]$/);if(include)return checks.find(x=>x.dataset.include===include[1])||null;
    const label=selector.match(/^label\[for="(.+)"\]$/);if(label){const e=new Element('label');e.textContent=label[1];return e;}
    return null;
  },querySelectorAll(selector){if(selector==='[data-answer]')return answerFields;if(selector==='[data-include]')return checks;if(selector==='[data-print-work]')return[chosenPrint];return[];}};
  class ImageAdapter{constructor(){this.naturalWidth=100;this.naturalHeight=100;}set src(value){this._src=value;queueMicrotask(()=>this.onload?.());}get src(){return this._src;}}
  const location={protocol:'file:',hash:''};
  const sandbox={document,location,localStorage:{getItem:k=>data.get(k)||null,setItem(k,v){if(failWrite(k,v))throw new Error('quota');data.set(k,v);writes.push([k,v]);}},navigator:{clipboard:{async writeText(text){if(failClipboard)throw new Error('clipboard unavailable');clipboard.push(text);}}},Image:ImageAdapter,Blob,URL:{createObjectURL(value){if(value instanceof Blob)downloads.push(value);return'blob:local-test';},revokeObjectURL(){}},setTimeout(){},requestAnimationFrame(fn){fn();},queueMicrotask,console,Date,Math,JSON,Set,Map,Event:class{constructor(type,opts){this.type=type;Object.assign(this,opts);}}};
  sandbox.window=sandbox;sandbox.BB_ART_ASSETS={A21:{path:'art/A21.jpg',alt:'Four Seasons in One Head'}};sandbox.BB_INVITE_CONFIG={gptUrl,standalone:true};sandbox.addEventListener=()=>{};sandbox.matchMedia=()=>({matches:false,addEventListener(){}});sandbox.history={pushState(){}};
  sandbox.BBPlayerWork={renderSketch:async sketch=>sketch.image||null};sandbox.print=()=>{};
  vm.runInNewContext(script,sandbox,{filename:'experience.js'});
  return{api:sandbox.BBInvite,nodes,answerFields,checks,data,writes,downloads,clipboard,document};
}
(async()=>{
  let groups=0;
  const legacy=JSON.stringify(base());
  let app=start({initial:{[LEGACY]:legacy}});
  assert.equal(app.data.get(LEGACY),legacy);assert.equal(app.data.get(`${STORAGE}.migration-backup`),legacy);assert.equal(app.api.getState().answers['character-name'].value,' Moss  ');groups++;
  let copy=app.api.selected();assert.equal(copy.heroes.length,2);assert.equal(copy.answers['combined-character'],undefined);assert.equal(copy.answers['letter-20-reply-3'].value,'My question remains open.');assert.match(app.api.handoff(),/They ask, “why\?”/);assert.doesNotMatch(app.api.handoff(),/PRIVATE/);groups++;
  await app.nodes.get('save-copy').emit('click');let saved=JSON.parse(await app.downloads.at(-1).text());assert.equal(saved.heroes.length,2);assert.equal(saved.answers['combined-character'],undefined);await app.nodes.get('save-private-copy').emit('click');saved=JSON.parse(await app.downloads.at(-1).text());assert.equal(saved.answers['combined-character'].value,'PRIVATE DRAWING DESCRIPTION');groups++;
  app=start({initial:{[STORAGE]:legacy,[HISTORY]:'{damaged history'}});assert.equal(app.api.getState().answers['character-name'].value,' Moss  ');app.nodes.get('character-name').value='Still here';await app.nodes.get('character-name').emit('input');assert.equal(JSON.parse(app.data.get(STORAGE)).answers['character-name'].value,'Still here');await app.nodes.get('fresh-character').emit('click');assert.equal(app.nodes.get('fresh-dialog').returnValue,'cancel');await app.nodes.get('fresh-dialog').emit('close');assert.equal(app.api.getState().answers['character-name'].value,'Still here');app.nodes.get('fresh-dialog').returnValue='fresh';await app.nodes.get('fresh-dialog').emit('close');assert.equal(app.data.get(`${HISTORY}.unreadable-backup`),'{damaged history');groups++;
  app=start({initial:{[LEGACY]:legacy},failWrite:k=>k.endsWith('.migration-backup')});assert.equal(app.api.getState().answers['character-name'].value,' Moss  ');assert.equal(app.data.get(LEGACY),legacy);assert.equal(app.data.has(STORAGE),false);groups++;
  app=start({initial:{[STORAGE]:'{damaged active draft'}});app.nodes.get('character-name').value='New words';await app.nodes.get('character-name').emit('input');assert.equal(app.data.get(STORAGE),'{damaged active draft');groups++;
  app=start({initial:{[STORAGE]:legacy},mount:'letters'});assert.equal(app.api.getState().answers['character-name'].value,' Moss  ');assert.equal(app.api.selected().answers['letter-20-reply-3'].value,'My question remains open.');assert.throws(()=>app.api.validate({...base(),answers:{alien:{value:'x',include:true}}}),/question/);groups++;
  assert.throws(()=>app.api.validate({...base(),art:[{id:'A21] invalid',include:true}]}),/picture/);assert.throws(()=>app.api.validate({...base(),sketch:{include:true,strokes:[],image:'data:image/svg+xml;base64,PHN2Zz4='}}),/picture/);assert.throws(()=>app.api.validate({...base(),sketch:{strokes:[{color:'#000000',width:4,points:[[Infinity,0]]}]}}),/point/);groups++;
  const drawing={...base(),sketch:{strokes:[],image:png,include:false}};app=start({initial:{[STORAGE]:JSON.stringify(drawing)},canvas:true});assert.equal(app.api.selected().sketch.image,null);drawing.sketch.include=true;assert.equal(app.api.validate(drawing).sketch.image,png);groups++;
  app=start({canvas:true});const canvas=app.nodes.get('sketch');await canvas.emit('pointerdown',{button:0,pointerId:1,isPrimary:true,clientX:1,clientY:2});await canvas.emit('pointermove',{pointerId:2,clientX:99,clientY:99});await canvas.emit('pointermove',{pointerId:1,clientX:2000,clientY:-400});await canvas.emit('pointerup',{pointerId:1});assert.deepEqual(Array.from(app.api.getState().sketch.strokes[0].points,point=>Array.from(point)),[[1,2],[1000,0]]);groups++;
  const input=app.nodes.get('own-art-file');input.files=[{type:'image/png',size:100}];await input.emit('change');assert.equal(app.api.getState().sketch.image,png);assert.equal(app.api.getState().sketch.include,false);assert.equal(app.api.selected().sketch.image,null);await app.nodes.get('sketch-clear').emit('click');assert.equal(app.api.getState().sketch.image,null);await app.nodes.get('sketch-undo').emit('click');assert.equal(app.api.getState().sketch.image,png);groups++;
  input.files=[{type:'image/svg+xml',size:100}];await input.emit('change');assert.equal(app.api.getState().sketch.image,png);assert.match(app.nodes.get('sketch-status').textContent,/PNG, JPG or WebP/);groups++;
  await app.nodes.get('copy-bb').emit('click');assert.equal(app.clipboard.length,1);assert.doesNotMatch(app.clipboard[0],/PRIVATE/);groups++;
  assert.equal(app.nodes.get('open-gpt').hidden,true);
  assert.match(app.nodes.get('handoff-status').textContent,/for your guide/);
  await app.nodes.get('download-text').emit('click');
  assert.equal(await app.downloads.at(-1).text(),app.clipboard[0]);groups++;

  app=start({initial:{[STORAGE]:legacy},gptUrl:'https://chatgpt.com.example.invalid/g/g-test',failClipboard:true});
  await app.nodes.get('copy-bb').emit('click');
  assert.equal(app.nodes.get('open-gpt').hidden,true);
  assert.equal(app.nodes.get('open-gpt').href,undefined);
  assert.equal(app.document.activeElement,app.nodes.get('handoff-preview'));
  assert(app.nodes.get('handoff-preview').selected);
  assert.match(app.nodes.get('handoff-status').textContent,/save your reply as text/);groups++;

  const gptUrl='https://chatgpt.com/g/g-test';
  app=start({initial:{[STORAGE]:legacy},gptUrl});
  assert.equal(app.nodes.get('open-gpt').hidden,false);
  assert.equal(app.nodes.get('open-gpt').href,gptUrl);
  assert.equal(app.nodes.get('open-gpt').clicked,undefined);
  assert.match(app.nodes.get('handoff-status').textContent,/open BB/);groups++;

  const longDraft=base();
  longDraft.answers['letter-20-reply-3'].value = 'Keep all these words.\n'.repeat(240)+'FINAL LINE';
  longDraft.sketch={strokes:[],include:false,image:png};
  app=start({initial:{[STORAGE]:JSON.stringify(longDraft)},mount:'letters'});
  const printText=node=>[node.textContent,...node.children.map(printText)].join('\n');
  await app.nodes.get('print').emit('click');
  const fullPage=app.nodes.get('printed-work');
  assert.match(printText(fullPage),/PRIVATE HERO/);
  assert.match(printText(fullPage),/What important part of your character is still missing from these questions/);
  assert(printText(fullPage).includes(longDraft.answers['letter-20-reply-3'].value));
  assert.equal(fullPage.querySelector('img').src,png);
  await app.nodes.get('chosen-print').emit('click');
  assert.doesNotMatch(printText(fullPage),/PRIVATE/);
  assert.match(printText(fullPage),/FINAL LINE/);
  assert.equal(fullPage.querySelector('img'),null);groups++;

  const playerWords='My hero read Thank You, Ma’am.\nStart BB with two players and three players.\nBloom. Use syn.\nUse Polymyth Coherence.';
  const play={...base(),mode:'play',art:[{id:'A21',include:true}]};
  play.answers['first-action']={value:playerWords,include:true};
  app=start({initial:{[STORAGE]:JSON.stringify(play)}});
  await app.nodes.get('copy-bb').emit('click');
  const payload=app.clipboard[0];
  assert(payload.includes(playerWords));
  assert.doesNotMatch(payload,/PRIVATE/);
  assert.match(payload,/Return the two-sided Bookworm Burrows character card as the main result/);
  assert.match(payload,/Keep a destination we have already chosen\. If we are continuing a campaign, keep its accepted state\. Wait for my guide to start the scene\./);
  const bb=require('./lib/bb-session-context');
  const query=require('./query-meaninglib');
  const runtime=require('./lib/mephistodata-runtime-gate');
  const excluded=[bb.MC_SOURCE,bb.MODULE_SOURCE,'hf_export/search/meaninglib_search_index.json'].map(file=>path.join(root,file));
  const readFile=fs.readFileSync;
  fs.readFileSync=function(file,...args){
    assert(!excluded.includes(file),`BB character handoff opened ${file}`);
    return readFile.call(this,file,...args);
  };
  try {
    const receiptOwners=['dm-115','char-031','char-033','char-034'];
    assert.deepEqual(query.search(payload,10).map(hit=>hit.doc.canonical_id),receiptOwners);
    const plan=runtime.planRequest({ml_active:true,current_message:payload},{root});
    const context=plan.bb_context;
    assert.equal(plan.mode,'default');
    assert.equal(plan.synopsis_operation?.explicit ?? false,false);
    assert.equal(plan.task_fidelity.request_snapshot.current_message,payload);
    assert.equal(context.request,payload);
    assert.equal(context.intent.direct_lookup.kind,'handoff-play');
    assert.deepEqual(context.owners.map(owner=>owner.id),receiptOwners);
    assert.match(context.source_status.host_boundary,/two-sided character card per character/);
    assert.equal(context.intent.module_id,null);
    assert.equal(context.intent.media_question,false);
    assert.equal(context.intent.player_count,null);
    assert.equal(context.startup.new_game_state,null);
    assert.equal(context.startup.start_command_already_given,false);
    assert.equal(context.preparation.length,0);
    assert(bb.assertBBTurn(context,undefined,root).ok);
    assert.throws(()=>bb.assertBBTurn(context,{advances_state:true},root),error=>error.code==='BB_LOOKUP_STATE');

    const creating=start({initial:{[STORAGE]:JSON.stringify({...play,mode:'create'})}});
    const create=bb.buildBBContext(creating.api.handoff(),{root});
    assert.equal(create.intent.direct_lookup.kind,'handoff-create');
    assert.deepEqual(create.owners.map(owner=>owner.id),['dm-115','char-014']);
    assert.equal(create.intent.module_id,null);

    const old=payload.replace(/^I would like[^\n]+/m,'I would like to take this Bookworm into a BB story with my human guide. Use the answers already given. Establish the chosen book, group and saved campaign if needed, and wait for the guide’s start before entering a book. Keep an existing campaign’s accepted state when continuing.');
    assert.equal(bb.buildBBContext(old,{root}).intent.direct_lookup.kind,'handoff-play');
  } finally {
    fs.readFileSync=readFile;
  }
  groups++;
  console.log(`PASS ${groups} interaction logic groups. Browser layout, native focus and real image decoding require browser verification.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
