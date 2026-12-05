/* Rainbow Spirit correspondence. No network requests or generated interpretations. */
window.BB_INVITE_CONFIG = window.BB_INVITE_CONFIG || {gptUrl:null};
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const STORAGE = 'seminarschools.bbinvite.character.v2';
  const HISTORY = 'seminarschools.bbinvite.earlier.v2';
  const LEGACY = 'seminarschools.bbinvite.character.v1';
  const LEGACY_HISTORY = 'seminarschools.bbinvite.earlier.v1';
  const SCHEMA = 'seminarschools-bbinvite-v2';
  const PROMPT_EDITION = '2026-11-26';
  const target = window.BB_INVITE_CONFIG.gptUrl;
  const hasChat = typeof target === 'string' && /^https:\/\/(?:chatgpt\.com|chat\.openai\.com)\/g\/[a-zA-Z0-9-]+\/?$/.test(target);
  const letters = JSON.parse($('#letter-data')?.textContent || '[]');
  const answerElements = $$('[data-answer]');
  // Both child pages share one character, including answers off this page.
  const labels = {'character-name':letters[0]?.prompts?.[0]||'My Bookworm’s name','combined-character':letters[0]?.prompts?.[2]||'My Bookworm','first-action':letters[0]?.prompts?.[3]||'What I would like to do first'};
  const earlierLabels = {'character-name':letters[0]?.previousPrompts?.[0],'combined-character':letters[0]?.previousPrompts?.[2],'first-action':letters[0]?.previousPrompts?.[3]};
  for(const letter of letters.slice(1))letter.prompts.forEach((prompt,index)=>{labels[`${letter.id}-reply-${index+1}`]=prompt;});
  for(const letter of letters.slice(1))letter.previousPrompts?.forEach((prompt,index)=>{earlierLabels[`${letter.id}-reply-${index+1}`]=prompt;});
  for(const element of answerElements)labels[element.dataset.answer]=$(`label[for="${element.id}"]`)?.textContent.trim()||labels[element.dataset.answer]||element.id;
  const answerIds = new Set(Object.keys(labels));
  const promptFor = (id, answer) => (!answer.promptEdition && earlierLabels[id]) || labels[id] || id;
  const assetMap = window.BB_ART_ASSETS || {};
  const artTitle=id=>($(`#source-${id} h3`)?.textContent||assetMap[id]?.alt||id).replace(/^[A-Z]\d{2}\s*[·:-]\s*/, '');
  const makeId = () => globalThis.crypto?.randomUUID?.() || `bookworm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const words = v => typeof v === 'string' && v.trim().length > 0;
  const clone = v => JSON.parse(JSON.stringify(v));
  const blank = () => ({schema:SCHEMA,characterId:makeId(),updatedAt:new Date().toISOString(),answers:{},heroes:Array.from({length:3},()=>({id:makeId(),name:'',why:'',part:'',include:true})),mode:'play',sketch:{strokes:[],include:false,image:null},art:[]});
  let state=blank(), earlier = [], pendingImport = null, storageWorks = true, historyWorks = true, unreadHistory = null, currentArt = null, artOpener = null;
  function status(text) { if($('#save-status')) $('#save-status').textContent = text; }
  function validate(value) {
    if(!value || typeof value !== 'object' || Array.isArray(value) || !['seminarschools-bbinvite-v1',SCHEMA].includes(value.schema)) throw new Error('This is not a saved First Letters character.');
    if(!value.answers || typeof value.answers !== 'object' || Array.isArray(value.answers) || !Array.isArray(value.heroes)) throw new Error('This copy is missing its answers.');
    const next = blank();
    next.characterId = typeof value.characterId === 'string' ? value.characterId : makeId();
    next.updatedAt = typeof value.updatedAt === 'string' ? value.updatedAt : next.updatedAt;
    next.mode = value.mode === 'play' ? 'play' : 'create';
    for(const [id,a] of Object.entries(value.answers)) {
      if(!answerIds.has(id)) throw new Error('This copy contains a question this version cannot open. Keep the file and open it in its matching version.');
      if(!a || typeof a !== 'object' || typeof a.value !== 'string' || typeof a.include !== 'boolean') throw new Error('An answer has an unreadable format. The current character has been kept.');
      next.answers[id] = {value:a.value,include:a.include};
      if(a.promptEdition === PROMPT_EDITION) next.answers[id].promptEdition=PROMPT_EDITION;
    }
    const heroIds = new Set();
    next.heroes = value.heroes.map(h => {
      if(!h || ['name','why','part'].some(k => typeof h[k] !== 'string') || typeof h.include !== 'boolean') throw new Error('An admired person has an unreadable format.');
      const id = typeof h.id === 'string' && !heroIds.has(h.id) ? h.id : makeId();
      heroIds.add(id); return {id,name:h.name,why:h.why,part:h.part,include:h.include};
    });
    if(value.sketch !== undefined) {
      if(!value.sketch || !Array.isArray(value.sketch.strokes) || value.sketch.strokes.length > 10000) throw new Error('The drawing in this copy cannot be opened.');
      next.sketch.include = value.sketch.include === true;
      if(value.sketch.image !== undefined && value.sketch.image !== null) {
        if(typeof value.sketch.image !== 'string' || value.sketch.image.length > 4*1024*1024 || !/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.sketch.image)) throw new Error('The picture saved with this drawing cannot be opened. Keep the original file.');
        next.sketch.image=value.sketch.image;
      }
      next.sketch.strokes = value.sketch.strokes.map(stroke => {
        if(!stroke || typeof stroke.color !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(stroke.color) || !Number.isFinite(stroke.width) || stroke.width < 1 || stroke.width > 50 || !Array.isArray(stroke.points) || stroke.points.length > 100000) throw new Error('A drawing stroke cannot be opened.');
        return {color:stroke.color,width:stroke.width,points:stroke.points.map(point => {
          if(!Array.isArray(point) || point.length !== 2 || !point.every(n => Number.isFinite(n) && n >= -100 && n <= 2000)) throw new Error('A drawing point cannot be opened.');
          return [...point];
        })};
      });
    }
    if(value.art !== undefined) {
      if(!Array.isArray(value.art))throw new Error('The pictures in this copy cannot be opened. Keep the original file.');
      next.art=value.art.map(item=>{
        if(!item || typeof item.id!=='string' || !Object.prototype.hasOwnProperty.call(assetMap,item.id) || typeof item.include!=='boolean')throw new Error('A picture in this copy is unsupported. Keep the original file and open its matching version.');
        return {id:item.id,include:item.include};
      });
    }
    return next;
  }
  // A damaged history entry must never replace a valid active character.
  try {
    const saved=localStorage.getItem(STORAGE);
    const legacy=saved?null:localStorage.getItem(LEGACY);
    if(saved||legacy) state=validate(JSON.parse(saved||legacy));
    if(legacy) {
      try {
        localStorage.setItem(`${STORAGE}.migration-backup`,legacy);
        localStorage.setItem(STORAGE,JSON.stringify(state));
        status('Your earlier character is open. Its original browser copy has been kept.');
      } catch(_) {
        storageWorks=false;
        status('Your earlier character is open. This browser cannot save more. Save a copy to keep your changes.');
      }
    }
  } catch(_) {
    storageWorks=false;
    status('The earlier browser copy has been kept. Save a copy of these new answers to keep them.');
  }
  try {
    const savedHistory=localStorage.getItem(HISTORY)||localStorage.getItem(LEGACY_HISTORY);
    if(savedHistory) {
      unreadHistory=savedHistory;
      const history=JSON.parse(savedHistory);
      if(!Array.isArray(history))throw new Error('Invalid history');
      for(const entry of history) {
        try {
          if(!entry||!entry.character)throw new Error('Invalid earlier copy');
          earlier.push({...entry,character:validate(entry.character)});
        } catch(_) {historyWorks=false;}
      }
    }
  } catch(_) {historyWorks=false;}
  if(!historyWorks&&storageWorks)status('Some earlier copies could not be opened. Their original browser copies have been kept.');
  function persist(message) {
    state.updatedAt = new Date().toISOString();
    if(storageWorks) {
      try { localStorage.setItem(STORAGE,JSON.stringify(state)); status(message || 'Saved in this browser.'); }
      catch(_) { storageWorks = false; status('This browser cannot save more. Use Save a copy to keep your character.'); }
    }
    updatePreview(); renderCharacter();
  }
  function snapshot(reason) {
    if(!historyWorks) {
      try {
        if(unreadHistory) {
          const key=`${HISTORY}.unreadable-backup`;
          const retained=localStorage.getItem(key);
          if(!retained)localStorage.setItem(key,unreadHistory);
          else if(retained!==unreadHistory)localStorage.setItem(`${key}.${Date.now()}`,unreadHistory);
        }
        historyWorks=true;
      } catch(_) {throw new Error('This browser cannot keep the earlier copies. Save your Bookworm before switching characters.');}
    }
    const next = [...earlier,{id:makeId(),savedAt:new Date().toISOString(),reason,character:clone(state)}];
    try { localStorage.setItem(HISTORY,JSON.stringify(next)); }
    catch(_) { throw new Error('Save a copy first. This browser cannot keep an earlier character.'); }
    earlier = next; renderEarlier();
  }
  function labelField(parent,text,kind,key,value) {
    const label = document.createElement('label'); label.textContent = text;
    const field = document.createElement(kind); field.dataset.heroKey = key;
    if(kind === 'textarea') field.rows = 2; else { field.type='text';field.autocomplete='off'; }
    field.value=value;label.append(field);parent.append(label);
  }
  function heroElement(hero,index) {
    const el=document.createElement('fieldset');el.className='hero';el.dataset.heroId=hero.id;
    const legend=document.createElement('legend');legend.textContent=`Someone I admire · ${index+1}`;el.append(legend);
    labelField(el,'What is this person or character called?','input','name',hero.name);
    labelField(el,'What do they do that makes you admire them? Describe one action or moment.','textarea','why',hero.why);
    labelField(el,'What will your Bookworm borrow from them? Give a feature, skill or habit that shows your reason.','textarea','part',hero.part);
    const label=document.createElement('label');label.className='include';
    const check=document.createElement('input');check.type='checkbox';check.dataset.heroKey='include';check.checked=hero.include;
    label.append(check,document.createTextNode(' Include this person and my answers when I share'));el.append(label);
    const remove=document.createElement('button');remove.type='button';remove.className='remove-hero';remove.textContent='Remove this person';el.append(remove);return el;
  }
  function titleOf(character) { return words(character.answers?.['character-name']?.value) ? character.answers['character-name'].value : 'Your Bookworm'; }
  function renderEarlier() {
    const root=$('#earlier-copies');if(!root)return;root.replaceChildren();
    if(!earlier.length) {const p=document.createElement('p');p.textContent='Earlier copies appear here when you open another character.';root.append(p);return;}
    [...earlier].reverse().forEach(entry => {
      const row=document.createElement('div');row.className='earlier-entry';
      const p=document.createElement('p');p.textContent=`${titleOf(entry.character)} · ${new Date(entry.savedAt).toLocaleString()}`;
      const button=document.createElement('button');button.type='button';button.textContent='Open this earlier copy';button.addEventListener('click',()=>offerImport(entry.character));row.append(p,button);root.append(row);
    });
  }
  function selected() {
    const result={schema:SCHEMA,characterId:state.characterId,updatedAt:state.updatedAt,answers:{},heroes:[],mode:state.mode,sketch:{strokes:[],include:false,image:null},art:[]};
    for(const [id,a] of Object.entries(state.answers)) if(a.include && words(a.value)) result.answers[id]=clone(a);
    result.heroes=state.heroes.filter(h => h.include && [h.name,h.why,h.part].some(words)).map(clone);
    if(state.sketch.include) result.sketch=clone(state.sketch);
    result.art=state.art.filter(a=>a.include).map(clone);return result;
  }
  function handoff() {
    const copy=selected();
    const request=copy.mode==='play'
      ? 'I would like to take this Bookworm into a BB story with my human guide. Return the two-sided Bookworm Burrows character card as the main result. Use the wording and evidence I supplied, review with my guide and keep the original work. Put my current abilities and limits on the front and my belongings, play notes and future changes on the back. Keep a destination we have already chosen. If we are continuing a campaign, keep its accepted state. Wait for my guide to start the scene.'
      : 'Help me keep making this same Bookworm through the Rainbow Spirit’s letters. Respond to the answers already given and invite a relevant next choice. I am still creating my character.';
    const lines=['BOOKWORM BURROWS',request,'','These are the player’s own answers. Preserve their wording and their links between each admired person, reason and chosen part. Leave unanswered details open. Keep any AI proposal separate from the player’s answers.',''];
    const add=id=>{if(copy.answers[id])lines.push(promptFor(id,copy.answers[id]),copy.answers[id].value,'');};
    add('character-name');
    if(copy.heroes.length) {
      lines.push('People and characters I admire');
      copy.heroes.forEach((h,i)=>{lines.push(`Person or character ${i+1}`);if(words(h.name))lines.push('Their name',h.name);if(words(h.why))lines.push('Why I admire them',h.why);if(words(h.part))lines.push('How this shapes my Bookworm',h.part);lines.push('');});
    }
    add('combined-character');add('first-action');
    const used=new Set(['character-name','combined-character','first-action']);
    for(const letter of letters.slice(1)) {
      const ids=letter.prompts.map((_,i)=>`${letter.id}-reply-${i+1}`).filter(id=>copy.answers[id]);
      if(ids.length){lines.push(letter.title);ids.forEach(id=>{add(id);used.add(id);});}
    }
    for(const id of Object.keys(copy.answers))if(!used.has(id))add(id);
    if(copy.art.length) {lines.push('Pictures I chose to keep beside my Bookworm');copy.art.forEach(a=>lines.push(artTitle(a.id)));lines.push('These pictures are references chosen by the player; they do not assign character traits.','');}
    if(copy.sketch.include && (copy.sketch.strokes.length||copy.sketch.image))lines.push('I have a drawing saved with this character. I can attach the picture separately from this text.','');
    return lines.join('\n');
  }
  function updatePreview() {if($('#handoff-preview'))$('#handoff-preview').value=handoff();}
  function renderCharacter() {
    if($('#char-name-preview'))$('#char-name-preview').textContent=titleOf(state);
    const description=state.answers['combined-character']?.value;
    if($('#live-character'))$('#live-character').textContent=words(description)?description:'Your own description will appear here as you write it.';
    const parts=$('#character-parts');
    if(parts){
      parts.replaceChildren();
      state.heroes.filter(h=>[h.name,h.why,h.part].some(words)).forEach(h=>{
        const article=document.createElement('article');article.className='chosen-part';
        const heading=document.createElement('h3');heading.textContent=h.name || 'Someone I admire';article.append(heading);
        if(words(h.why)){const why=document.createElement('p');why.className='chosen-why';why.textContent=h.why;article.append(why);}
        if(words(h.part)){const part=document.createElement('p');part.className='chosen-shape';part.textContent=h.part;article.append(part);}
        parts.append(article);
      });
    }
    const board=$('#character-art');
    if(board){
      const focused=document.activeElement;
      const focusId=board.contains(focused)?focused.closest('[data-kept-art]')?.dataset.keptArt:null;
      const focusControl=focusId?focused.dataset.artControl:null;
      board.replaceChildren();state.art.forEach(item=>{
      if(!assetMap[item.id])return;
      const piece=document.createElement('figure');piece.className='kept-art';piece.dataset.keptArt=item.id;
      const open=document.createElement('button');open.type='button';open.dataset.inspect=item.id;open.dataset.artControl='open';
      const image=document.createElement('img');image.src=typeof assetMap[item.id]==='string'?assetMap[item.id]:(assetMap[item.id].src||assetMap[item.id].path);image.alt=artTitle(item.id);open.append(image);
      const caption=document.createElement('figcaption');caption.textContent=artTitle(item.id);
      const include=document.createElement('label');include.className='include';const check=document.createElement('input');check.type='checkbox';check.checked=item.include;check.dataset.artControl='include';check.addEventListener('change',()=>{item.include=check.checked;persist();});include.append(check,document.createTextNode(' Include this picture title when I share'));
      const remove=document.createElement('button');remove.type='button';remove.dataset.artControl='remove';remove.textContent='Put this picture back';remove.addEventListener('click',()=>{const index=state.art.findIndex(a=>a.id===item.id);state.art=state.art.filter(a=>a.id!==item.id);persist();const remaining=board.querySelectorAll('[data-art-control="remove"]');(remaining[Math.min(index,remaining.length-1)]||$('#character-panel [data-close-panel]'))?.focus();});piece.append(open,caption,include,remove);board.append(piece);
      });
      if(focusId&&focusControl)board.querySelector(`[data-kept-art="${focusId}"] [data-art-control="${focusControl}"]`)?.focus({preventScroll:true});
    }
    $$('[data-character-count]').forEach(el=>el.textContent=String(state.heroes.filter(h=>[h.name,h.why,h.part].some(words)).length));
  }
  function render() {
    for(const el of answerElements){el.value=state.answers[el.dataset.answer]?.value||'';const check=$(`[data-include="${el.dataset.answer}"]`);if(check)check.checked=state.answers[el.dataset.answer]?.include!==false;}
    if($('#heroes'))$('#heroes').replaceChildren(...state.heroes.map(heroElement));
    const mode=$(`input[name="handoff-mode"][value="${state.mode}"]`);if(mode)mode.checked=true;
    if($('#include-sketch'))$('#include-sketch').checked=state.sketch.include;
    renderEarlier();renderCharacter();updatePreview();drawSketch();
  }
  answerElements.forEach(el=>el.addEventListener('input',()=>{state.answers[el.dataset.answer]={value:el.value,include:$(`[data-include="${el.dataset.answer}"]`)?.checked!==false,promptEdition:PROMPT_EDITION};persist();}));
  $$('[data-include]').forEach(el=>el.addEventListener('change',()=>{const id=el.dataset.include;state.answers[id]={...(state.answers[id]||{value:'',promptEdition:PROMPT_EDITION}),include:el.checked};persist();}));
  $('#heroes')?.addEventListener('input',event=>{
    const field=event.target;const hero=state.heroes.find(h=>h.id===field.closest('[data-hero-id]')?.dataset.heroId);
    if(hero&&field.dataset.heroKey){hero[field.dataset.heroKey]=field.type==='checkbox'?field.checked:field.value;persist();}
  });
  $('#heroes')?.addEventListener('change',event=>{if(event.target.type==='checkbox')event.target.dispatchEvent(new Event('input',{bubbles:true}));});
  $('#heroes')?.addEventListener('click',event=>{
    if(!event.target.closest('.remove-hero'))return;
    const hero=state.heroes.find(h=>h.id===event.target.closest('[data-hero-id]')?.dataset.heroId);if(!hero)return;
    try{if([hero.name,hero.why,hero.part].some(words))snapshot('Before removing an admired person');state.heroes=state.heroes.filter(h=>h.id!==hero.id);$('#heroes').replaceChildren(...state.heroes.map(heroElement));persist();$('#add-hero')?.focus();}catch(error){status(error.message);}
  });
  $('#add-hero')?.addEventListener('click',()=>{const hero={id:makeId(),name:'',why:'',part:'',include:true};state.heroes.push(hero);const el=heroElement(hero,state.heroes.length-1);$('#heroes').append(el);persist();el.querySelector('input')?.focus();});
  $$('[name="handoff-mode"]').forEach(el=>el.addEventListener('change',()=>{state.mode=el.value;persist();}));
  function download(contents,name,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function filename(extension){return `Bookworm_First_Letters_${new Date().toISOString().slice(0,10)}.${extension}`;}
  $('#save-copy')?.addEventListener('click',()=>{download(JSON.stringify(selected(),null,2),filename('json'),'application/json');status('Your chosen answers are in the saved copy.');});
  $('#save-private-copy')?.addEventListener('click',()=>{download(JSON.stringify(state,null,2),filename('private.json'),'application/json');status('Your private backup keeps every answer and your drawing, including answers you chose not to share.');});
  $('#download-text')?.addEventListener('click',()=>download(handoff(),filename('txt'),'text/plain;charset=utf-8'));
  $('#copy-bb')?.addEventListener('click',async()=>{
    const message = $('#handoff-status');
    try {
      await navigator.clipboard.writeText(handoff());
      if (message) message.textContent = hasChat
        ? 'Your chosen answers are copied. Open BB, paste them into the chat and press Send.'
        : 'Your chosen answers are copied. You can paste them into a message for your guide.';
    } catch (_) {
      const field = $('#handoff-preview');
      if (field) {
        const details = field.closest('details');
        if (details) details.open = true;
        field.focus();
        field.select();
      }
      if (message) message.textContent = hasChat
        ? 'Copy the selected text. Open BB, paste it into the chat and press Send.'
        : 'Copy the selected text for your guide, or save your reply as text.';
    }
  });
  function offerImport(value){
    try{pendingImport=validate(value);const count=Object.values(pendingImport.answers).filter(a=>words(a.value)).length;const heroes=pendingImport.heroes.filter(h=>[h.name,h.why,h.part].some(words)).length;if($('#import-description'))$('#import-description').textContent=`${titleOf(pendingImport)} has ${count} written answers and ${heroes} admired people or characters. Your current character will be kept as an earlier copy.`;const dialog=$('#import-dialog');if(dialog){dialog.returnValue='cancel';dialog.showModal();}}catch(error){pendingImport=null;status(error.message);}
  }
  $('#open-copy')?.addEventListener('click',()=>$('#import-file')?.click());
  $('#import-file')?.addEventListener('change',async event=>{
    const file=event.target.files[0];if(!file)return;
    try{if(file.size>20*1024*1024)throw new Error('This copy is too large to open here. Keep the original file.');offerImport(JSON.parse(await file.text()));}catch(error){status(error instanceof SyntaxError?'This saved copy could not be read. Your current answers are kept.':error.message);}event.target.value='';
  });
  $('#import-dialog')?.addEventListener('close',()=>{
    const nextImport=pendingImport;pendingImport=null;
    if($('#import-dialog').returnValue!=='open'||!nextImport)return;
    try{snapshot('Before opening a saved character');ownArtRequest++;state=nextImport;drawingUndo=[];render();persist('Your saved character is open. The earlier character is kept.');}catch(error){status(error.message);}
  });
  $('#fresh-character')?.addEventListener('click',()=>{const dialog=$('#fresh-dialog');if(dialog){dialog.returnValue='cancel';dialog.showModal();}});
  $('#fresh-dialog')?.addEventListener('close',()=>{
    if($('#fresh-dialog').returnValue!=='fresh')return;
    try{snapshot('Before beginning a different character');ownArtRequest++;state=blank();drawingUndo=[];render();persist();$('#character-name')?.focus();}catch(error){status(error.message);}
  });
  function panel(id,opener){
    const target=$(`#${id}`);if(!target)return;
    const open=target.hidden;
    for(const other of ['contents-panel','draft-panel','character-panel']){const element=$(`#${other}`);if(element&&other!==id)element.hidden=true;}
    target.hidden=!open;
    $$('[aria-controls]').forEach(button=>{const controlled=document.getElementById(button.getAttribute('aria-controls'));if(controlled)button.setAttribute('aria-expanded',String(!controlled.hidden));});
    if(open){target.dataset.opener=opener?.id||'';target.querySelector('button,a,input')?.focus({preventScroll:true});}
    else opener?.focus();
  }
  function closePanel(id,restoreFocus=false){
    const target=document.getElementById(id);if(!target)return;
    target.hidden=true;
    $$(`[aria-controls="${id}"]`).forEach(button=>button.setAttribute('aria-expanded','false'));
    if(restoreFocus)document.getElementById(target.dataset.opener)?.focus({preventScroll:true});
  }
  function revealTarget(id){
    const target=document.getElementById(id);if(!target)return null;
    for(let parent=target;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
    return target;
  }
  function goTo(id,pushHash=true){
    const target=revealTarget(id);if(!target)return;
    if(pushHash&&location.hash!==`#${id}`){try{window.history.pushState(null,'',`#${id}`);}catch(_){}}
    target.scrollIntoView({behavior:motionAllowed()?'smooth':'auto',block:'start'});
    if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
  }
  $('#contents-toggle')?.addEventListener('click',event=>panel('contents-panel',event.currentTarget));
  $('#draft-toggle')?.addEventListener('click',event=>panel('draft-panel',event.currentTarget));
  $('#character-toggle')?.addEventListener('click',event=>panel('character-panel',event.currentTarget));
  $$('[data-close-panel]').forEach(button=>button.addEventListener('click',()=>closePanel(button.dataset.closePanel,true)));
  $('#contents-panel')?.addEventListener('click',event=>{if(event.target.closest('a[href^="#"]'))closePanel('contents-panel');});
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('dialog[open]'))return;
    for(const id of ['contents-panel','draft-panel','character-panel']){
      const target=document.getElementById(id);
      if(target&&!target.hidden){event.preventDefault();closePanel(id,true);break;}
    }
  });
  $$('[data-open-contents]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();if($('#contents-panel')?.hidden)panel('contents-panel',$('#contents-toggle'));}));
  $('#character-panel')?.addEventListener('click',event=>{if(event.target.closest('a[href^="#"]'))closePanel('character-panel');});
  $$('[data-next]').forEach(button=>button.addEventListener('click',event=>{if(!document.getElementById(button.dataset.next))return;event.preventDefault();goTo(button.dataset.next);}));
  document.addEventListener('click',event=>{
    if(event.defaultPrevented)return;
    const link=event.target.closest('a[href^="#"]');if(!link)return;
    let id;try{id=decodeURIComponent(link.getAttribute('href').slice(1));}catch(_){return;}
    if(!id||!document.getElementById(id))return;
    event.preventDefault();goTo(id);
  });
  window.addEventListener('hashchange',()=>{let id;try{id=decodeURIComponent(location.hash.slice(1));}catch(_){return;}if(id)goTo(id,false);});
  let activeReading=null,readingRun=0;
  function stopReading(){readingRun++;activeReading=null;if('speechSynthesis'in window)window.speechSynthesis.cancel();$$('[data-read]').forEach(button=>{button.textContent='Listen';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label',`Read ${letters.find(item=>item.id===button.dataset.read)?.title||'this letter'} aloud`);});}
  $$('[data-read]').forEach(button=>button.addEventListener('click',()=>{
    if(!('speechSynthesis'in window)){if($('#speech-status'))$('#speech-status').textContent='This browser does not offer read aloud. The full letter is visible on the page.';return;}
    const id=button.dataset.read;if(activeReading===id){stopReading();if($('#speech-status'))$('#speech-status').textContent='Reading stopped.';return;}
    stopReading();const article=document.getElementById(id);if(!article)return;
    const letter=letters.find(item=>item.id===id);
    const text=[letter?.title||article.querySelector('h2')?.textContent,article.querySelector('.salutation')?.textContent,letter?.intro||article.querySelector('.opening')?.textContent,...(letter?.prompts||[...article.querySelectorAll('.prompt')].map(el=>el.textContent)),article.querySelector('.signature')?.textContent].filter(Boolean).join('. ');
    const utterance=new SpeechSynthesisUtterance(text);utterance.lang=document.documentElement.lang||'en';utterance.rate=.92;
    activeReading=id;const run=readingRun;button.textContent='Stop reading';button.setAttribute('aria-pressed','true');button.setAttribute('aria-label','Stop reading this letter');
    utterance.onend=()=>{if(activeReading===id&&run===readingRun){stopReading();if($('#speech-status'))$('#speech-status').textContent='Letter finished.';}};
    utterance.onerror=()=>{if(activeReading!==id||run!==readingRun)return;stopReading();if($('#speech-status'))$('#speech-status').textContent='Reading ended. You can continue with the visible letter.';};
    try{window.speechSynthesis.speak(utterance);if($('#speech-status'))$('#speech-status').textContent='Reading the letter aloud. Your answers are not read.';}catch(_){stopReading();if($('#speech-status'))$('#speech-status').textContent='This letter cannot be read aloud in this browser. You can read it on the page.';}
  }));
  window.addEventListener('pagehide',stopReading);
  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-inspect]');if(!trigger)return;
    const id=trigger.dataset.inspect;const source=document.getElementById(`source-${id}`);const asset=assetMap[id];if(!source||!asset)return;
    artOpener=trigger;currentArt=id;const title=artTitle(id);
    if($('#art-large')){$('#art-large').src=typeof asset==='string'?asset:(asset.src||asset.path);$('#art-large').alt=title;}
    if($('#art-title'))$('#art-title').textContent=title;
    if($('#art-description')){
      const description=$('#art-description');description.replaceChildren();
      const caption=source.querySelector('.child-caption');if(caption)description.append(caption.cloneNode(true));
      if(!window.BB_INVITE_CONFIG.standalone){const link=document.createElement('a');link.href=`${window.BB_INVITE_CONFIG.guideUrl||'guide/'}#source-${id}`;link.textContent='About this picture';link.target='_blank';link.rel='noopener';description.append(link);}
    }
    if($('#borrow-art')){$('#borrow-art').disabled=state.art.some(a=>a.id===id);$('#borrow-art').textContent=$('#borrow-art').disabled?'Kept beside your Bookworm':'Keep this picture beside my Bookworm';}
    if(!$('#art-dialog')?.open)$('#art-dialog')?.showModal();
  });
  $('#art-dialog')?.addEventListener('close',()=>{if(artOpener?.isConnected)artOpener.focus({preventScroll:true});else if(currentArt)$(`#character-art [data-inspect="${currentArt}"]`)?.focus({preventScroll:true});artOpener=null;});
  $('#close-art')?.addEventListener('click',()=>$('#art-dialog')?.close());
  $('#art-dialog')?.addEventListener('click',event=>{if(event.target===$('#art-dialog')){const rect=event.target.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)event.target.close();}});
  $('#borrow-art')?.addEventListener('click',()=>{if(!currentArt||state.art.some(a=>a.id===currentArt))return;state.art.push({id:currentArt,include:false});persist();$('#borrow-art').disabled=true;$('#borrow-art').textContent='Kept beside your Bookworm';});
  const canvas=$('#sketch');const context=canvas?.getContext('2d');let ink='#30261b',stroke=null,strokePointer=null,drawingUndo=[],sketchImage=null,sketchImageUrl=null,ownArtRequest=0;
  function drawStroke(item){if(!context||!item.points.length)return;context.strokeStyle=item.color;context.fillStyle=item.color;context.lineWidth=item.width;context.lineJoin='round';context.lineCap='round';context.beginPath();context.moveTo(...item.points[0]);for(const point of item.points.slice(1))context.lineTo(...point);context.stroke();if(item.points.length===1){context.beginPath();context.arc(item.points[0][0],item.points[0][1],item.width/2,0,Math.PI*2);context.fill();}}
  function sketchStatus(message){if($('#sketch-status'))$('#sketch-status').textContent=message;else status(message);}
  function drawSketch(){
    if(!context)return;
    context.clearRect(0,0,canvas.width,canvas.height);
    const imageUrl=state.sketch.image||null;
    if(imageUrl!==sketchImageUrl){
      sketchImageUrl=imageUrl;sketchImage=null;
      if(imageUrl){const image=new Image();image.onload=()=>{if(state.sketch.image===imageUrl){sketchImage=image;drawSketch();}};image.onerror=()=>{if(state.sketch.image===imageUrl)sketchStatus('This saved picture could not be displayed. Its saved copy has been kept.');};image.src=imageUrl;}
    }
    if(sketchImage)context.drawImage(sketchImage,0,0,canvas.width,canvas.height);
    state.sketch.strokes.forEach(drawStroke);
    if($('#sketch-undo'))$('#sketch-undo').disabled=!state.sketch.strokes.length&&!state.sketch.image&&!drawingUndo.length;
  }
  function point(event){const rect=canvas.getBoundingClientRect();return[Math.max(0,Math.min(canvas.width,(event.clientX-rect.left)*canvas.width/rect.width)),Math.max(0,Math.min(canvas.height,(event.clientY-rect.top)*canvas.height/rect.height))];}
  canvas?.addEventListener('pointerdown',event=>{if(event.button!==0||event.isPrimary===false||stroke)return;event.preventDefault();canvas.setPointerCapture(event.pointerId);strokePointer=event.pointerId;stroke={color:ink,width:4,points:[point(event)]};drawingUndo=[];state.sketch.strokes.push(stroke);drawStroke(stroke);});
  canvas?.addEventListener('pointermove',event=>{if(!stroke||event.pointerId!==strokePointer)return;event.preventDefault();const prior=stroke.points.at(-1);const next=point(event);stroke.points.push(next);drawStroke({...stroke,points:[prior,next]});});
  function finishStroke(event){if(!stroke||(event?.pointerId!==undefined&&event.pointerId!==strokePointer))return;stroke=null;strokePointer=null;drawSketch();persist();}
  canvas?.addEventListener('pointerup',finishStroke);canvas?.addEventListener('pointercancel',finishStroke);canvas?.addEventListener('lostpointercapture',finishStroke);
  $$('[data-ink]').forEach(button=>button.addEventListener('click',()=>{if(!/^#[a-fA-F0-9]{6}$/.test(button.dataset.ink))return;ink=button.dataset.ink;$$('[data-ink]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));}));
  $('#sketch-undo')?.addEventListener('click',()=>{if(drawingUndo.length){const previous=drawingUndo.pop();state.sketch.strokes=previous.strokes;state.sketch.image=previous.image;}else if(state.sketch.strokes.length)state.sketch.strokes.pop();else state.sketch.image=null;drawSketch();persist();sketchStatus('Last change undone.');});
  $('#sketch-clear')?.addEventListener('click',()=>{if(!state.sketch.strokes.length&&!state.sketch.image)return;drawingUndo.push({strokes:clone(state.sketch.strokes),image:state.sketch.image});state.sketch.strokes=[];state.sketch.image=null;drawSketch();persist();sketchStatus('The paper is clear.');});
  $('#include-sketch')?.addEventListener('change',event=>{state.sketch.include=event.target.checked;persist();});
  $('#open-own-art')?.addEventListener('click',()=>$('#own-art-file')?.click());
  $('#own-art-file')?.addEventListener('change',async event=>{
    const file=event.target.files?.[0];if(!file)return;
    const input=event.target;const request=++ownArtRequest;let objectUrl;
    try{
      if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Choose a PNG, JPG or WebP picture.');
      if(file.size>20*1024*1024)throw new Error('This picture is too large. Choose a picture smaller than 20 MB.');
      const image=new Image();objectUrl=URL.createObjectURL(file);
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('This picture could not be opened. Your drawing has been kept.'));image.src=objectUrl;});
      if(request!==ownArtRequest)return;
      if(!image.naturalWidth||!image.naturalHeight)throw new Error('This picture could not be opened. Your drawing has been kept.');
      const surface=document.createElement('canvas');surface.width=canvas.width;surface.height=canvas.height;
      const painter=surface.getContext('2d');if(!painter)throw new Error('This browser cannot add a picture here. Your drawing has been kept.');
      const scale=Math.min(surface.width/image.naturalWidth,surface.height/image.naturalHeight);
      const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
      painter.drawImage(image,(surface.width-width)/2,(surface.height-height)/2,width,height);
      const imageData=surface.toDataURL('image/png');
      if(imageData.length>4*1024*1024)throw new Error('This picture could not fit in the saved drawing. Try a smaller picture.');
      drawingUndo.push({strokes:clone(state.sketch.strokes),image:state.sketch.image});
      state.sketch.image=imageData;drawSketch();persist();sketchStatus('Your picture is on the paper. You can draw over it or undo.');
    }catch(error){if(request===ownArtRequest)sketchStatus(error.message);}finally{if(objectUrl)URL.revokeObjectURL(objectUrl);if(request===ownArtRequest)input.value='';}
  });
  $('#download-sketch')?.addEventListener('click',()=>{if(!canvas)return;if(state.sketch.image&&!sketchImage){sketchStatus('The picture is still opening. Try Save drawing again in a moment.');return;}drawSketch();const link=document.createElement('a');link.download=filename('png');link.href=canvas.toDataURL('image/png');link.click();});
  let motion=true;const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function motionAllowed(){return motion&&!reduced?.matches;}
  function setMotion(){const active=motionAllowed();document.body.classList.toggle('motion-off',!active);if($('#motion-toggle')){$('#motion-toggle').setAttribute('aria-pressed',String(active));$('#motion-toggle').textContent=active?'Collage motion on':'Collage motion off';}updateScroll();}
  $('#motion-toggle')?.addEventListener('click',()=>{motion=!motionAllowed();try{localStorage.setItem(`${STORAGE}.motion`,String(motion));}catch(_){}setMotion();});
  try{motion=localStorage.getItem(`${STORAGE}.motion`)!=='false';}catch(_){}
  reduced?.addEventListener?.('change',setMotion);
  let scrollPending=false;
  const scenes=$$('.paper-letter,.cover-scene');
  function updateScroll(){scrollPending=false;for(const scene of scenes){const rect=scene.getBoundingClientRect();const progress=motionAllowed()?Math.max(-1,Math.min(1,(window.innerHeight/2-(rect.top+rect.height/2))/(window.innerHeight/2+rect.height/2))):0;scene.style.setProperty('--scene-progress',String(progress));}}
  window.addEventListener('scroll',()=>{if(!scrollPending){scrollPending=true;requestAnimationFrame(updateScroll);}},{passive:true});window.addEventListener('resize',updateScroll);
  if('IntersectionObserver'in window){const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){$$('#contents-panel a').forEach(link=>{const active=link.getAttribute('href')===`#${entry.target.id}`;if(active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});$$('[data-current-letter]').forEach(el=>el.textContent=entry.target.querySelector('h2')?.textContent||'The first letters');}},{rootMargin:'-10% 0px -60% 0px',threshold:0});$$('.paper-letter[id^="letter-"]').forEach(el=>observer.observe(el));}
  const printRoot = $('#printed-work');
  const printAnswers = $('#printed-answers') || printRoot;
  function fillPrint(copy, scope, drawing, drawingProblem = false) {
    if (!printRoot) return;
    const add = (parent, tag, value, className) => {
      const element = document.createElement(tag);
      element.textContent = value;
      if (className) element.className = className;
      parent.append(element);
      return element;
    };
    printAnswers.replaceChildren();
    const stamp = $('#letter-matrix-stamp');
    if (stamp) printAnswers.append(stamp.content.cloneNode(true));
    add(printAnswers, 'p', scope === 'chosen' ? 'The First Letters · Chosen answers' : 'The First Letters · All my work', 'work-kicker');
    add(printAnswers, 'h1', titleOf(copy));
    if (drawing) {
      const figure = add(printAnswers, 'figure', '');
      const pic = document.createElement('img');
      pic.src = drawing;
      pic.alt = 'The player’s drawing';
      figure.append(pic);
      add(figure, 'figcaption', 'My drawing');
    }
    if (drawingProblem) add(printAnswers, 'p', 'The drawing could not be printed here. Open the first letter to save the drawing separately.');
    const write = (prompt, value) => {
      add(printAnswers, 'h3', prompt);
      add(printAnswers, 'p', value, 'work-value');
    };
    const answer = id => {
      const reply = copy.answers[id];
      if (words(reply?.value)) write(promptFor(id, reply), reply.value);
    };
    const heroes = copy.heroes.filter(hero => [hero.name, hero.why, hero.part].some(words));
    if (heroes.length || ['character-name', 'combined-character', 'first-action'].some(id => words(copy.answers[id]?.value))) {
      add(printAnswers, 'h2', letters[0]?.title || 'The first letter');
      answer('character-name');
      for (const hero of heroes) {
        add(printAnswers, 'h3', words(hero.name) ? hero.name : 'Someone I admire');
        if (words(hero.why)) add(printAnswers, 'p', 'Why I chose them\n' + hero.why, 'work-value');
        if (words(hero.part)) add(printAnswers, 'p', 'What I borrowed\n' + hero.part, 'work-value');
      }
      answer('combined-character');
      answer('first-action');
    }
    for (const letter of letters.slice(1)) {
      const ids = letter.prompts.map((_, index) => `${letter.id}-reply-${index+1}`).filter(id => words(copy.answers[id]?.value));
      if (!ids.length) continue;
      add(printAnswers, 'h2', letter.title);
      ids.forEach(answer);
    }
    if (copy.art.length) {
      add(printAnswers, 'h2', 'Pictures I chose');
      const list = add(printAnswers, 'ul', '');
      copy.art.forEach(piece => add(list, 'li', artTitle(piece.id)));
    }
    document.body.classList.add('bb-print-answers');
  }
  let workPrintReady = false;
  async function printWork(scope) {
    const copy = scope === 'chosen' ? selected() : clone(state);
    let drawing = null, drawingProblem = false;
    try { drawing = await window.BBPlayerWork.renderSketch(copy.sketch); }
    catch (_) { drawingProblem = Boolean(copy.sketch.image || copy.sketch.strokes.length); }
    fillPrint(copy, scope, drawing, drawingProblem);
    await Promise.allSettled([...printRoot.querySelectorAll('img')].map(image => image.decode()));
    workPrintReady = true;
    window.print();
  }
  $('#print')?.addEventListener('click',()=>printWork('all'));
  $$('[data-print-work]').forEach(button=>button.addEventListener('click',()=>printWork(button.dataset.printWork)));
  window.addEventListener('beforeprint',()=>{
    if (!workPrintReady && printRoot) {
      const hasDrawing = Boolean(state.sketch.image || state.sketch.strokes.length);
      const useCanvas = hasDrawing && canvas && (!state.sketch.image || sketchImage);
      fillPrint(state, 'all', useCanvas ? canvas.toDataURL('image/png') : null, hasDrawing && !useCanvas);
    }
  });
  window.addEventListener('afterprint',()=>{
    workPrintReady = false;
    document.body.classList.remove('bb-print-answers');
    printAnswers?.replaceChildren();
  });
  const chatLink = $('#open-gpt');
  if (chatLink) {
    chatLink.hidden = !hasChat;
    if (hasChat) chatLink.href = target;
    else chatLink.removeAttribute('href');
  }
  if (hasChat && $('#handoff-status')) $('#handoff-status').textContent = 'Copy your reply, open BB, and paste it into the chat to send it.';
  render();setMotion();
  if(location.hash){let id;try{id=decodeURIComponent(location.hash.slice(1));}catch(_){}if(id)requestAnimationFrame(()=>goTo(id,false));}
  if('serviceWorker' in navigator && location.protocol !== 'file:' && !window.BB_INVITE_CONFIG.standalone) {
    navigator.serviceWorker.register(`${window.BB_INVITE_CONFIG.assetBase||'./'}sw.js`,{scope:window.BB_INVITE_CONFIG.assetBase||'./'}).then(async registration=>{const worker=registration.installing||registration.waiting;if(worker)await new Promise((resolve,reject)=>{const changed=()=>{if(worker.state==='activated'){worker.removeEventListener('statechange',changed);resolve();}else if(worker.state==='redundant'){worker.removeEventListener('statechange',changed);reject(new Error('Offline copy could not be prepared.'));}};worker.addEventListener('statechange',changed);changed();});else await navigator.serviceWorker.ready;}).then(()=>{if($('#offline-status'))$('#offline-status').textContent='Opened pages are kept for offline reading. Use Download all pictures for a complete offline copy.';}).catch(()=>{if($('#offline-status'))$('#offline-status').textContent='Your draft stays in this browser. Save a copy to keep it on another device.';});
  }
  window.BBInvite={getState:()=>clone(state),selected:()=>clone(selected()),handoff,validate,storageKey:STORAGE};
})();

(() => { const status=document.getElementById('offline-status'); if(!status || location.protocol==='file:' || window.BB_INVITE_CONFIG?.standalone)return; const button=document.createElement('button');button.type='button';button.textContent='Download all pictures for offline reading';button.addEventListener('click',async()=>{button.disabled=true;status.textContent='Downloading the complete picture collection. Keep this page open.';try{const registration=await navigator.serviceWorker.ready;registration.active.postMessage({type:'CACHE_ALL_LETTERS'});}catch{button.disabled=false;status.textContent='The download could not finish. Try again while online.';}});navigator.serviceWorker?.addEventListener('message',event=>{if(event.data?.type==='ALL_LETTERS_CACHED'){status.textContent='The letters and pictures are available offline on this device.';button.disabled=false;}if(event.data?.type==='OFFLINE_CACHE_FAILED'){status.textContent='The download could not finish. Try again while online.';button.disabled=false;}});status.after(button);})();
