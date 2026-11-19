/* The verified GPT share URL belongs here when supplied by the owner. */
window.BB_INVITE_CONFIG = window.BB_INVITE_CONFIG || { gptUrl: null };
(() => {
  'use strict';
  const STORAGE = 'seminarschools.bbinvite.character.v1';
  const HISTORY = 'seminarschools.bbinvite.earlier.v1';
  const SCHEMA = 'seminarschools-bbinvite-v1';
  const $ = s => document.querySelector(s);
  const letters = JSON.parse($('#letter-data').textContent);
  const answerElements = [...document.querySelectorAll('[data-answer]')];
  const answerIds = new Set(answerElements.map(el => el.dataset.answer));
  const labels = Object.fromEntries(answerElements.map(el => [el.dataset.answer, document.querySelector(`label[for="${el.id}"]`).textContent]));
  let state, pendingImport, earlier = [], storageWorks = true;
  const makeId = () => globalThis.crypto?.randomUUID?.() || `bookworm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const blank = () => ({schema:SCHEMA, characterId:makeId(), updatedAt:new Date().toISOString(), answers:{}, heroes:[{id:makeId(),name:'',why:'',part:'',include:true},{id:makeId(),name:'',why:'',part:'',include:true}], mode:'create'});
  const hasWords = v => typeof v === 'string' && v.trim().length > 0;
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.schema !== SCHEMA) throw new Error('This file is not a saved First Letters character.');
    if (!value.answers || typeof value.answers !== 'object' || Array.isArray(value.answers) || !Array.isArray(value.heroes)) throw new Error('This saved copy is missing its answers.');
    const checked = blank();
    checked.characterId = typeof value.characterId === 'string' ? value.characterId : makeId();
    checked.mode = value.mode === 'play' ? 'play' : 'create';
    checked.updatedAt = typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString();
    for (const [id,a] of Object.entries(value.answers)) {
      if (!answerIds.has(id)) throw new Error('This copy contains a question this version cannot open. Keep the file and use its matching version.');
      if (!a || typeof a !== 'object' || typeof a.value !== 'string' || typeof a.include !== 'boolean') throw new Error('An answer in this file has an unreadable format.');
      checked.answers[id] = {value:a.value,include:a.include};
    }
    const heroIds = new Set();
    checked.heroes = value.heroes.map(hero => {
      if (!hero || typeof hero !== 'object' || ['name','why','part'].some(k => typeof hero[k] !== 'string') || typeof hero.include !== 'boolean') throw new Error('A person in this saved copy has an unreadable format.');
      const id = typeof hero.id === 'string' && !heroIds.has(hero.id) ? hero.id : makeId();
      heroIds.add(id);
      return {id,name:hero.name,why:hero.why,part:hero.part,include:hero.include};
    });
    return checked;
  }
  try {
    const saved = localStorage.getItem(STORAGE);
    state = saved ? validate(JSON.parse(saved)) : blank();
    const history = JSON.parse(localStorage.getItem(HISTORY) || '[]');
    earlier = Array.isArray(history) ? history.filter(x => x && x.character) : [];
  } catch (error) {
    state = blank();
    storageWorks = false;
    $('#save-status').textContent = 'The earlier browser copy could not be opened. It has been kept. Save a copy of new answers to keep them.';
  }
  function persist() {
    state.updatedAt = new Date().toISOString();
    if (storageWorks) {
      try { localStorage.setItem(STORAGE, JSON.stringify(state)); $('#save-status').textContent = 'Your answers are saved in this browser.'; }
      catch (_) { storageWorks = false; $('#save-status').textContent = 'This browser cannot save more answers. Use Save a copy to keep them.'; }
    }
    updatePreview();
  }
  function snapshot(reason) {
    const entry = {id:makeId(),savedAt:new Date().toISOString(),reason,character:JSON.parse(JSON.stringify(state))};
    earlier.push(entry);
    try {localStorage.setItem(HISTORY,JSON.stringify(earlier));}
    catch (_) { earlier.pop(); throw new Error('This browser cannot keep your earlier character. Save a copy before opening a different one.'); }
    renderEarlier();
  }
  function addLabel(parent, text, kind, key, value) {
    const label = document.createElement('label'); label.textContent = text;
    const field = document.createElement(kind); field.dataset.heroKey = key;
    if (kind === 'textarea') field.rows = 3;
    else {field.type='text';field.autocomplete='off';}
    field.value = value; label.append(field); parent.append(label);
  }
  function heroElement(hero) {
    const el = document.createElement('fieldset');el.className='hero';el.dataset.heroId=hero.id;
    const legend=document.createElement('legend');legend.textContent='Someone I admire';el.append(legend);
    addLabel(el,'Their name','input','name',hero.name);
    addLabel(el,'Why do you admire them?','textarea','why',hero.why);
    addLabel(el,'What part of your Bookworm could show that, and how would it work?','textarea','part',hero.part);
    const label=document.createElement('label');label.className='include';
    const check=document.createElement('input');check.type='checkbox';check.dataset.heroKey='include';check.checked=hero.include;
    label.append(check,document.createTextNode(' Include this person and my answers when I share'));el.append(label);
    const remove=document.createElement('button');remove.type='button';remove.className='remove-hero';remove.textContent='Remove this person';el.append(remove);
    return el;
  }
  function render() {
    for (const el of answerElements) {const answer=state.answers[el.dataset.answer];el.value=answer?.value||'';document.querySelector(`[data-include="${el.dataset.answer}"]`).checked=answer?.include!==false;}
    $('#heroes').replaceChildren(...state.heroes.map(heroElement));
    document.querySelector(`input[name="handoff-mode"][value="${state.mode}"]`).checked=true;
    updatePreview();renderEarlier();
  }
  function titleOf(character) {return hasWords(character.answers?.['character-name']?.value) ? character.answers['character-name'].value : 'Unnamed Bookworm';}
  function renderEarlier() {
    const root=$('#earlier-copies');root.replaceChildren();
    if(!earlier.length){const p=document.createElement('p');p.textContent='Earlier characters will appear here when you open a saved copy or begin another.';root.append(p);return;}
    [...earlier].reverse().forEach(entry=>{
      const p=document.createElement('p');const name=document.createElement('span');name.textContent=titleOf(entry.character)+' · '+new Date(entry.savedAt).toLocaleString();
      const open=document.createElement('button');open.type='button';open.textContent='Open this earlier copy';
      open.addEventListener('click',()=>offerImport(entry.character));p.append(name,document.createTextNode(' '),open);root.append(p);
    });
  }
  function selected() {
    const copy={schema:SCHEMA,characterId:state.characterId,updatedAt:state.updatedAt,answers:{},heroes:[],mode:state.mode};
    for(const [id,a] of Object.entries(state.answers)) if(a.include && hasWords(a.value)) copy.answers[id]={value:a.value,include:true};
    copy.heroes=state.heroes.filter(h=>h.include && [h.name,h.why,h.part].some(hasWords)).map(h=>({...h}));
    return copy;
  }
  function handoff() {
    const copy=selected();
    const request=copy.mode==='play'
      ? 'I would like to take this Bookworm into a BB story with my human guide. Use the answers already given. Establish the chosen book, group and saved campaign if needed, and wait for the guide’s start before entering a book. Keep an existing campaign’s accepted state when continuing.'
      : 'Help me keep making this same Bookworm through the Rainbow Spirit’s letters. Respond to the answers already given and invite a relevant next choice. I am still creating my character.';
    const lines=['BOOKWORM BURROWS',request,'','These are the player’s own answers. Preserve their wording and their links between each admired person, reason and chosen part. Leave unanswered details open. Keep any AI proposal separate from the player’s answers.',''];
    const add=(id)=>{if(copy.answers[id]) lines.push(labels[id],copy.answers[id].value,'');};
    add('character-name');
    if(copy.heroes.length) {lines.push('People and characters I admire');copy.heroes.forEach((h,i)=>{lines.push(`Person or character ${i+1}`);if(hasWords(h.name))lines.push('Their name',h.name);if(hasWords(h.why))lines.push('Why I admire them',h.why);if(hasWords(h.part))lines.push('How this shapes my Bookworm',h.part);lines.push('');});}
    add('combined-character');add('first-action');
    for(const letter of letters.slice(1)) {
      const ids=letter.prompts.map((_,i)=>`${letter.id}-reply-${i+1}`).filter(id=>copy.answers[id]);
      if(ids.length){lines.push(letter.title);ids.forEach(add);}
    }
    return lines.join('\n');
  }
  function updatePreview() {$('#handoff-preview').value=handoff();}
  function download(contents,name,type) {
    const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function fileName(ext) {return 'Bookworm_First_Letters_'+new Date().toISOString().slice(0,10)+'.'+ext;}
  answerElements.forEach(el=>el.addEventListener('input',()=>{const id=el.dataset.answer;state.answers[id]={value:el.value,include:document.querySelector(`[data-include="${id}"]`).checked};persist();}));
  document.querySelectorAll('[data-include]').forEach(check=>check.addEventListener('change',()=>{const id=check.dataset.include;state.answers[id]={value:document.getElementById(id).value,include:check.checked};persist();}));
  $('#heroes').addEventListener('input',event=>{const el=event.target;const wrapper=el.closest('[data-hero-id]');if(!wrapper||!el.dataset.heroKey)return;const h=state.heroes.find(x=>x.id===wrapper.dataset.heroId);h[el.dataset.heroKey]=el.type==='checkbox'?el.checked:el.value;persist();});
  $('#heroes').addEventListener('change',event=>{if(event.target.type==='checkbox')event.target.dispatchEvent(new Event('input',{bubbles:true}));});
  $('#heroes').addEventListener('click',event=>{
    if(!event.target.closest('.remove-hero'))return;const el=event.target.closest('[data-hero-id]');const hero=state.heroes.find(x=>x.id===el.dataset.heroId);
    try{if([hero.name,hero.why,hero.part].some(hasWords))snapshot('Before removing an admired person');state.heroes=state.heroes.filter(x=>x.id!==hero.id);el.remove();persist();$('#add-hero').focus();}
    catch(error){$('#save-status').textContent=error.message;}
  });
  $('#add-hero').addEventListener('click',()=>{const hero={id:makeId(),name:'',why:'',part:'',include:true};state.heroes.push(hero);const el=heroElement(hero);$('#heroes').append(el);persist();el.querySelector('input').focus();});
  document.querySelectorAll('[name="handoff-mode"]').forEach(el=>el.addEventListener('change',()=>{state.mode=el.value;persist();}));
  $('#save-copy').addEventListener('click',()=>{download(JSON.stringify(selected(),null,2),fileName('json'),'application/json');$('#save-status').textContent='Your chosen answers have been put in a saved copy.';});
  $('#download-text').addEventListener('click',()=>download(handoff(),fileName('txt'),'text/plain;charset=utf-8'));
  $('#copy-bb').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(handoff());$('#handoff-status').textContent='Your chosen answers are copied. Paste them into your BB chat and press Send.';}
    catch(_){const preview=$('#handoff-preview');preview.closest('details').open=true;preview.focus();preview.select();$('#handoff-status').textContent='Select and copy the text below, then paste it into your BB chat and press Send.';}
  });
  function offerImport(character) {
    try{pendingImport=validate(character);const answerCount=Object.values(pendingImport.answers).filter(a=>hasWords(a.value)).length;const heroCount=pendingImport.heroes.filter(h=>[h.name,h.why,h.part].some(hasWords)).length;$('#import-description').textContent=`${titleOf(pendingImport)} has ${answerCount} written answers and ${heroCount} admired people or characters.`;$('#import-dialog').showModal();}
    catch(error){$('#save-status').textContent=error.message;}
  }
  $('#open-copy').addEventListener('click',()=>$('#import-file').click());
  $('#import-file').addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try{if(file.size>10*1024*1024)throw new Error('This copy is too large to open here. Keep the original file.');offerImport(JSON.parse(await file.text()));}
    catch(error){$('#save-status').textContent=error instanceof SyntaxError?'This file could not be read as a saved character. Your current answers are unchanged.':error.message;}
    event.target.value='';
  });
  $('#import-dialog').addEventListener('close',()=>{if($('#import-dialog').returnValue!=='open'||!pendingImport)return;try{snapshot('Before opening a saved character');state=pendingImport;pendingImport=null;render();persist();$('#save-status').textContent='Your saved character is open. The earlier character is kept below.';}catch(error){$('#save-status').textContent=error.message;}});
  $('#fresh-character').addEventListener('click',()=>$('#fresh-dialog').showModal());
  $('#fresh-dialog').addEventListener('close',()=>{if($('#fresh-dialog').returnValue!=='fresh')return;try{snapshot('Before beginning a different character');state=blank();render();persist();$('#character-name').focus();}catch(error){$('#save-status').textContent=error.message;}});
  $('#expand-letters').addEventListener('click',()=>document.querySelectorAll('.letter-wrap').forEach(el=>el.open=true));
  $('#close-letters').addEventListener('click',()=>document.querySelectorAll('.letter-wrap').forEach(el=>el.open=false));
  $('#print').addEventListener('click',()=>window.print());
  let oldOpen=[];
  window.addEventListener('beforeprint',()=>{
    oldOpen=[...document.querySelectorAll('.letter-wrap')].map(el=>[el,el.open]);
    for(const [el] of oldOpen){el.open=!!el.querySelector('textarea')&&[...el.querySelectorAll('textarea')].some(x=>hasWords(x.value));}
    document.querySelectorAll('textarea:not(#handoff-preview),input[type=text]').forEach(el=>{
      const value=document.createElement('div');value.className='print-value';value.textContent=el.value;el.after(value);el.hidden=true;
      const container=el.closest('.reply')||el.closest('.hero');if(container&&!hasWords(el.value)&&![...container.querySelectorAll('textarea,input[type=text]')].some(x=>hasWords(x.value)))container.classList.add('print-empty');
    });
  });
  window.addEventListener('afterprint',()=>{document.querySelectorAll('.print-value').forEach(el=>el.remove());document.querySelectorAll('textarea:not(#handoff-preview),input[type=text]').forEach(el=>el.hidden=false);document.querySelectorAll('.print-empty').forEach(el=>el.classList.remove('print-empty'));oldOpen.forEach(([el,open])=>el.open=open);});
  const target=window.BB_INVITE_CONFIG.gptUrl;
  if(typeof target==='string'&&/^https:\/\/(?:chatgpt\.com|chat\.openai\.com)\/g\/[a-zA-Z0-9-]+\/?$/.test(target)) {$('#open-gpt').href=target;$('#open-gpt').hidden=false;}
  render();
  // Portable read-only testing surface for export fidelity; it sends no data.
  window.BBInvite={getState:()=>JSON.parse(JSON.stringify(state)),selected:()=>JSON.parse(JSON.stringify(selected())),handoff,validate};
  if('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(()=>{$('#offline-status').textContent='These letters are available offline on this device after their first visit.';}).catch(()=>{$('#offline-status').textContent='Your browser draft still works without an internet connection while this page stays open.';});
  }
})();
