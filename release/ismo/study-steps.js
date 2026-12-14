(() => {
  'use strict';
  const workshop = document.querySelector('#workshop[data-code]');
  if (!workshop) return;
  const code = workshop.dataset.code;
  const root = document.querySelector('main');
  const jump = root.querySelector('.lesson-steps');
  const mark = root.querySelector('[data-mark-lesson]');
  const status = root.querySelector('[data-step-status]');
  const stages = Array.from(workshop.querySelectorAll('details.stage'));
  const answer = workshop.querySelector('[data-draft=new]');
  const paper = workshop.querySelector('[data-paper]');
  const example = workshop.querySelector('.solution');
  const quiz = workshop.querySelector('.ismo-quiz');
  const key = 'ss.lesson.progress.1.' + code;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  let saved = {};
  try { saved = JSON.parse(get(key)) || {}; } catch {}
  let complete = !!saved.complete;
  const allowExample = () => Boolean(paper.checked || answer.value.trim() || workshop.querySelector('[data-second]').textContent.trim());
  const checked = () => !quiz || paper.checked || quiz.querySelectorAll('fieldset[data-result=yes]').length === 2;
  const filled = () => Array.from(root.querySelectorAll('textarea')).some(t => t.value.trim()) || paper.checked || !!quiz?.querySelector('input:checked');
  let step = saved.step || '';
  const current = () => step && document.getElementById(step) ? step : '';
  function reflect() {
    const back = jump.querySelector('[data-resume]');
    const open = current();
    back.hidden = !open || complete;
    if (open) {
      back.href = '#' + open;
      back.textContent = 'Resume ' + (open.startsWith('practice-') ? 'practice ' + open.slice(-1) : open==='more-practice'?'notes': open==='quick-response'?'your response':'the activity');
    }
    mark.textContent = complete ? 'Reopen lesson' : 'Mark complete';
    mark.setAttribute('aria-pressed', String(complete));
    const first = root.querySelector('[data-lesson-state]');
    first.textContent = complete ? 'Complete' : '';
    // On the original lessons the teacher may open an exemplar directly.
    if (quiz) {
      example.hidden = !allowExample();
      if (example.hidden) example.open=false;
    }
  }
  function save() {
    try {
      if (!complete && !step) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({step:current(), complete, time:Date.now()}));
      return true;
    } catch {
      status.textContent='Your browser cannot save progress. Download your work before leaving.';
      return false;
    }
  }
  function record(el) {
    const at = el.closest('details.stage, .lesson-step, #more-practice, #quick-response, .cgc-layout, #geo-revision, .ss-film-art, .ss-cues');
    step = at?.id || (el.closest('#workshop') ? 'practice-1' : 'lesson-start');
    if (complete && quiz && (!allowExample() || !checked())) complete = false;
    if (!filled() && !root.querySelector('canvas') && !root.querySelector('.cgc-layout')) step='';
    status.textContent='';
    reflect();save();
  }
  root.addEventListener('input', e=>{ if(e.target.matches('textarea, input:not([type=button]),select')) record(e.target); });
  root.addEventListener('click', e=>{
    const t=e.target.closest('button');
    if(!t) return;
    if(t.matches('[data-go],.check-choice')) record(t);
    if(t.matches('[data-erase],#clear-all') && !get('seminar.practice.11.'+code)) {
      if(quiz && !allowExample()) complete=false;
      if (t.matches('[data-erase]')) step = root.querySelector('#ss-draft')?.value.trim() ? 'quick-response' :
        (Array.from(root.querySelectorAll('textarea[data-note]')).some(n=>n.value.trim()) ? 'more-practice' : '');
      if(!filled())step='';
      reflect();save();
    }
  });
  mark.addEventListener('click',()=>{
    if(!complete && quiz) {
      if (!checked()) {
        status.textContent='Try both questions in step 2. If you are working on paper, tick the box in step 1.';
        stages[1].open=true;
        const f=quiz.querySelector('fieldset:not([data-result=yes])');
        f.querySelector('input').focus();
        f.querySelector('.reply').textContent='Check this answer before marking the lesson complete.';
        return;
      }
      if (!allowExample()) { stages[2].open=true; answer.focus(); status.textContent='Try the final task or tick the box in step 1 if you answered aloud or on paper.'; return; }
    }
    complete = !complete;
    reflect();
    if(save()) status.textContent=complete ? 'Marked complete in this browser.' : 'Reopened. Your work is still here.';
  });
  const saveText = root.querySelector('[data-written]');
  const printable = () => {
    const rows = [code+'   /   '+root.querySelector('h1').textContent.trim()];
    let found=false;
    const quizGroups=new Set();
    for (const el of root.querySelectorAll('textarea,input[type="text"],input[type="radio"]:checked')) {
      if (el.id==='copy-text' || el.closest('#copy-fallback') || !el.value.trim()) continue;
      const field=el.closest('fieldset');
      if (el.type==='radio') {
        if(!field||quizGroups.has(field))continue;
        quizGroups.add(field);
        rows.push([field.querySelector('legend')?.innerText||'Question',el.labels[0]?.textContent.trim() || el.value].join('\n'));
      } else {
        const stage=el.closest('details.stage');
        const title=el.getAttribute('aria-label')||el.getAttribute('placeholder')||'Notes';
        let label=(el.labels?.[0]?.innerText||el.labels?.[0]?.textContent||title).trim();
        if (stage) {
          label=el.dataset.draft==='reflection' ? 'My revision' : (stage.querySelector('.focus-task')?.textContent.trim() || (stage.querySelector('summary').textContent.trim()+' · '+label));
        }
        if (el.id==='ss-draft') label=el.closest('[data-exercise]').querySelector('p').textContent.trim();
        if (!el.closest('#workshop') && !el.closest('#more-practice') && !el.id && !el.name && el.hidden) continue;
        rows.push(label+'\n'+el.value.trim());
      }
      found=true;
    }
    if(paper.checked)rows.push('I also worked aloud or on paper.');
    return found ? rows.join('\n\n')+'\n' : '';
  };
  saveText.addEventListener('click',()=>{
    const body=printable();
    if (!body) { status.textContent='Write a response first. You can also print the practice questions.';return; }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
    a.download='Seminar-Schools-'+code+'-answers.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    status.textContent='Check Downloads for your written answers. Save drawings separately.';
  });
  function reveal() {
    const id=location.hash.slice(1);
    const target=document.getElementById(id);
    if(!target || !root.contains(target))return;
    if(target.matches('details'))target.open=true;
    if(id.startsWith('practice-')||id==='more-practice') requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
  }
  window.addEventListener('hashchange', reveal);
  reflect();reveal();
  if (get('ss.hide-strong')==='1') {
    for (const a of root.querySelectorAll('[data-strong-neighbour]')) a.hidden=true;
  }
  const read = root.querySelector('[data-hear-writing]');
  if(read && window.speechSynthesis && window.SpeechSynthesisUtterance) {
    const f=root.querySelector('#ss-draft');
    const voice=window.speechSynthesis;
    const update=()=>{ read.hidden=!f.value.trim(); };
    f.addEventListener('input',update);update();
    read.addEventListener('click',()=>{
      const stop=read.getAttribute('aria-pressed')==='true';
      voice.cancel();
      const end=()=>{read.textContent='Hear my response';read.setAttribute('aria-pressed','false')};
      if(stop)return end();
      const u=new SpeechSynthesisUtterance(f.value.slice(f.selectionStart,f.selectionEnd)||f.value);
      u.lang='en-CA'; u.rate=.86;
      u.onend=end; u.onerror=()=>{end();read.textContent='Audio unavailable. Read aloud.';};
      read.textContent='Stop listening';read.setAttribute('aria-pressed','true');voice.speak(u);
    });
    window.addEventListener('pagehide',()=>voice.cancel());
  }
})();
