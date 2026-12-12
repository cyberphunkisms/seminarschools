(() => {
  'use strict';
  function reveal() {
    if (!location.hash) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id);
    if (!target) return;
    let changed = false;
    for (let el = target; el; el = el.parentElement) {
      if (el.tagName === 'DETAILS' && !el.open) {
        el.open = true;
        changed = true;
      }
    }
    if (changed) requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
  }
  addEventListener('hashchange', reveal);
  addEventListener('pageshow', reveal);
  reveal();
  document.querySelectorAll('.lesson-visual img').forEach(img => {
    const failed = () => {
      img.hidden = true;
      const a = img.closest('a');
      if (a && !a.textContent.trim()) a.textContent = img.alt || 'View the original image';
    };
    img.addEventListener('error',failed,{once:true});
    if (img.complete && !img.naturalWidth) failed();
  });
  const activity = document.querySelector('[data-exercise]');
  if (activity) {
    const key = 'ss.private-draft.' + activity.dataset.exercise;
    const field = activity.querySelector('#ss-draft');
    const status = activity.querySelector('output');
    const warn = () => { status.textContent = 'Browser storage is unavailable. Save a text copy before leaving.'; };
    try { field.value = localStorage.getItem(key) || ''; } catch { warn(); }
    field.addEventListener('input', () => {
      try {
        if (field.value) localStorage.setItem(key,field.value);
        else localStorage.removeItem(key);
        status.textContent = field.value ? 'Saved in this browser.' : 'Draft cleared.';
      } catch { warn(); }
    });
    const title = document.querySelector('.ss-title');
    function report() {
      const parts = [];
      document.dispatchEvent(new CustomEvent('ss:collect', { detail: { parts } }));
      parts.push(activity.querySelector('p').innerText,field.value);
      return parts.join('\n\n');
    }
    activity.querySelector('[data-save-text]').addEventListener('click', () => {
      const blob = new Blob([title.innerText, '\n\n', report(), '\n'],{type:'text/plain;charset=utf-8'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'Seminar-Schools-' + activity.dataset.exercise + '.txt';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    });
    const cleanup = () => {
      document.body.classList.remove('ss-print-task');
      activity.querySelector('.ss-on-paper')?.remove();
    };
    addEventListener('afterprint',cleanup);
    activity.querySelector('[data-print-task]').addEventListener('click', () => {
      cleanup();
      const copy = document.createElement('div');
      copy.className = 'ss-on-paper';
      copy.textContent = report();
      activity.append(copy);
      document.body.classList.add('ss-print-task');
      window.print();
    });
  }
  const results = document.querySelector('#ss-results');
  if (!results) return;
  const form = document.querySelector('form.ss-find');
  const q=form.elements.q, kind=form.elements.kind;
  const params=new URLSearchParams(location.search);
  q.value=(params.get('q') || '').slice(0,180);
  if ([...kind.options].some(o=>o.value===params.get('kind'))) kind.value=params.get('kind');
  const normal = s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const list=results.querySelector('ol'), status=results.querySelector('[role=status]'), more=results.querySelector('button');
  function append(parent,tag,label,url) {
    const el=document.createElement(tag);
    el.textContent=label;
    if (url) el.href=url;
    parent.append(el);
    return el;
  }
  status.textContent='Loading titles…';
  fetch(results.dataset.index).then(r=>{ if(!r.ok)throw Error();return r.json(); }).then(data=>{
    const index=data.map(d=>({...d,term:normal(d.title),text:normal([d.title,d.info,d.words,d.kind].join(' '))}));
    let rows=[], count=0;
    function next() {
      for (const row of rows.slice(count,count+20)) {
        const li=append(list,'li','');
        append(li,'small',row.kind);
        append(append(li,'h2',''),'a',row.title,row.url);
        append(li,'p',row.info);
        for (const [href,label] of row.related) append(li,'a',label,href).className='ss-related';
      }
      count+=20;
      more.hidden=count>=rows.length;
    }
    function show() {
      const query=normal(q.value), words=query.split(' ').filter(Boolean);
      const id=/^(?:(?:lesson|module) )?(\d+)$/.exec(query);
      const geo=/^cgc1w ?0*(\d+)$/.exec(query);
      rows=index.filter(d=>(!kind.value||d.kind===kind.value) && (geo ? d.url==='/modules/cgc1w/'+geo[1].padStart(3,'0')+'/' : id ? d.url==='/modules/'+Number(id[1])+'/' : words.every(w=>d.text.includes(w))));
      const score=t=>(t.term===query?10:t.term.startsWith(query)?6:t.term.includes(query)?4:0)+(t.kind==='Lesson'?1:0);
      rows.sort((a,b)=>score(b)-score(a)||a.title.localeCompare(b.title,'en-CA'));
      list.replaceChildren();
      status.textContent=rows.length ? rows.length + (rows.length===1?' result':' results') : 'No matches. Try a shorter title or choose all results.';
      count=0;
      next();
    }
    function change() {
      const url=new URL(location.href);
      for (const name of ['q','kind']) {
        const v=form.elements[name].value;
        if (v) url.searchParams.set(name,v); else url.searchParams.delete(name);
      }
      history.replaceState(null,'',url);
      show();
    }
    form.addEventListener('submit',e=>{e.preventDefault();change();});
    q.addEventListener('input',change);
    kind.addEventListener('change',change);
    more.addEventListener('click',next);
    show();
  }).catch(()=>{status.textContent='Search could not load. Browse by subject below or open Teacher Resources.';});
})();
