(() => {
  'use strict';
  const root=document.getElementById('practice-set');
  const read=(k,store=localStorage)=>{try{return store.getItem(k)}catch{return null}};
  const isHidden=()=>{try{return localStorage.getItem('ss.hide-strong')==='1'}catch{return false}};
  function visibility(){
    const hide=isHidden();
    for(const a of document.querySelectorAll('[data-strong-neighbour]'))a.hidden=hide;
    // Keep restricted titles out of the visible/focus path; explain the
    // missing links without exposing their labels, even if none remain.
    const related=document.getElementById('related-practice');
    if(related){
      const count=related.querySelectorAll('[data-strong-neighbour]').length;
      let note=related.querySelector('[data-related-filter-note]');
      if(count&&!note){
        note=document.createElement('p');
        note.setAttribute('data-related-filter-note','');
        note.setAttribute('role','status');
        note.className='practice-status';
        note.hidden=true;
        const list=related.querySelector('ul');
        if(list)list.before(note);else related.append(note);
      }
      if(note){
        const message=hide&&count?'Some related lessons are hidden by your language filter.':'';
        if(note.textContent!==message)note.textContent=message;
        note.hidden=!message;
      }
    }
    for(const a of document.querySelectorAll('.topic-list [data-sensitive]'))a.hidden=hide;
    for(const a of document.querySelectorAll('.topic-list [data-topic-name]')){
      const t=document.querySelector('select[name=topic]');
      a.setAttribute('aria-current',String(t?.value===a.dataset.topicName));
    }
  }
  window.addEventListener('pageshow',visibility);
  window.addEventListener('storage',visibility);
  document.addEventListener('ss:visibility',visibility);
  document.addEventListener('change',visibility);
  visibility();
  if(!root)return;
  const code=document.getElementById('workshop').dataset.code;
  const key='ss.practiceSet.1.'+code;
  const fields=[...root.querySelectorAll('textarea')];
  const status=root.querySelector('.practice-status');
  const buttons=root.querySelector('.practice-actions');
  let previous={};
  try{previous=JSON.parse(read(key))||{}}catch{}
  for(const el of fields)el.value=previous[el.id]||'';
  const save=()=>{
    const filled=fields.filter(f=>f.value.trim());
    try{
      if(filled.length)localStorage.setItem(key,JSON.stringify(Object.fromEntries(filled.map(f=>[f.id,f.value]))));
      else localStorage.removeItem(key);
      status.textContent=filled.length ? 'Saved in this browser. '+filled.length+' of '+fields.length+' responses started.' : '';
    }catch{status.textContent='This browser cannot save your responses. Download them before leaving.'}
  };
  for(const note of document.querySelectorAll('[data-shared-attempt]')){
    const attempt=document.getElementById('attempt-'+note.dataset.sharedAttempt);
    if(!attempt.value)attempt.value=note.value;
    note.addEventListener('input',()=>{
      if(attempt.value!==note.value){attempt.value=note.value;save()}
    });
    attempt.addEventListener('input',()=>{
      if(note.value!==attempt.value){note.value=attempt.value;note.dispatchEvent(new Event('input'))}
    });
  }
  root.addEventListener('input',save);
  buttons.hidden=false;
  root.querySelector('[data-export-set]').addEventListener('click',()=>{
    document.querySelector('[data-written]').click();
    status.textContent=document.querySelector('[data-step-status]').textContent;
  });
  const toggle=root.querySelector('[data-open-set]');
  toggle.addEventListener('click',()=>{
    const sections=[...root.querySelectorAll('.lesson-step')];
    const open=sections.some(s=>!s.open);
    sections.forEach(s=>s.open=open);
    toggle.textContent=open?'Close all exercises':'Open all exercises';
  });
  for (const step of root.querySelectorAll('.lesson-step')){
    step.addEventListener('toggle',()=>{
      toggle.textContent=root.querySelector('.lesson-step:not([open])')?'Open all exercises':'Close all exercises';
    });
  }
  const clear=root.querySelector('[data-clear-set]');
  clear.addEventListener('click',()=>{
    if(!fields.some(f=>f.value)||!confirm('Clear just the responses in this practice set?'))return;
    fields.forEach(f=>{f.value='';f.dispatchEvent(new Event('input'))});
    fields[0].dispatchEvent(new Event('input',{bubbles:true}));
    status.textContent='Practice responses cleared.';
  });
  if('speechSynthesis' in window && window.SpeechSynthesisUtterance){
    for(const btn of root.querySelectorAll('[data-say]')){
      btn.hidden=false;
      btn.addEventListener('click',()=>{
        speechSynthesis.cancel();
        const u=new SpeechSynthesisUtterance(btn.dataset.say);
        u.lang='en-CA';u.rate=.83;
        u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))status.textContent='Audio unavailable. A partner can read the lines in the check.'};
        speechSynthesis.speak(u);
      });
    }
  }
})();
