'use strict';
(async function () {
  const byId = id => document.getElementById(id);
  const elem = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const add = (p, ...children) => { p.append(...children); return p; };
  const link = (title, url) => { const a = elem('a',title); a.href = url; return a; };
  const button = (label, fn) => { const b = elem('button',label); b.type = 'button'; b.addEventListener('click',fn); return b; };
  function prose(s) {
    const f = document.createDocumentFragment();
    for (const chunk of String(s || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*|(?<!_)__(?!_)[^_]+(?<!_)__(?!_))/)) {
      if (chunk.startsWith('**')) f.append(elem('strong',chunk.slice(2,-2)));
      else if (/^__(?!_)[^_]+__$/.test(chunk)) f.append(elem('u',chunk.slice(2,-2)));
      else if (chunk.startsWith('*')) f.append(elem('em',chunk.slice(1,-1)));
      else f.append(document.createTextNode(chunk));
    }
    return f;
  }
  let cat;
  try {
    const r = await fetch('catalog.json');
    if (!r.ok) throw new Error();
    cat = await r.json();
  } catch {
    byId('status').textContent = 'The catalogue could not open. Reload the page, or open one of the books below.'; return;
  }
  const acts = new Map(cat.activities.map(a=>[a.id,a]));
  const res = new Map(cat.resources.map(a=>[a.code,a]));
  const issues = new Map(cat.issues.map(i=>[i.code,i]));
  const aliases = new Map(cat.activities.map(a=>[a.legacy,a.id]));
  const units = new Map(cat.units.map(u=>[u.id,u]));
  const fold = s => String(s || '').normalize('NFKD').toLowerCase().replace(/[‘’]/g,"'").replace(/[.*]/g,' ');
  const search = byId('search'), action = byId('action'), output = byId('results');
  const searchCache = new Map(cat.issues.map(i=>[i.code,fold([i.code,i.title,i.when_to_use,i.example,
    ...i.activities.map(id=>{const a=acts.get(id);return a?[a.id,a.legacy,a.title,a.action,a.rule,...(a.lessons||[])].join(' '):'';}),
    ...i.resources.map(id=>res.get(id)?.title)].join(' '))]));
  const selected = new Map();
  const stageFilter=byId('stage');
  const mode = a => a.series === 'Original book section' ? 'Book exercise' : a.action;
  for (const a of [...new Set(cat.activities.map(mode))].sort()) action.add(new Option(a,a));
  function notice(message) {byId('status').textContent=message;}
  function updateSelected(){
    byId('howmany').textContent = selected.size ? '('+selected.size+')' : '';
    byId('empty-selection').hidden=!!selected.size;
    byId('print').disabled=!selected.size;byId('save').disabled=!selected.size;
    const ol=byId('selected');ol.replaceChildren();
    const ids=[...selected.keys()];
    ids.forEach((id,n)=>{
      const a=acts.get(id),li=elem('li');
      li.append(link(a.title.replace(/\*/g,'')+' · '+a.action,'#'+id));
      if(n) li.append(button('Move up',()=>{
        [ids[n],ids[n-1]]=[ids[n-1],ids[n]];selected.clear();ids.forEach(k=>selected.set(k,true));updateSelected();
      }));
      li.append(button('Remove',()=>{selected.delete(id);updateSelected();}));ol.append(li);
    });
    document.querySelectorAll('[data-add]').forEach(b=>{
      const yes=selected.has(b.dataset.add);b.textContent=yes?'Added':'Add';b.setAttribute('aria-pressed',String(yes));
    });
  }
  function selectionButton(a) {
    const b=button(selected.has(a.id)?'Added':'Add',()=>{
      if (selected.has(a.id)) selected.delete(a.id);else selected.set(a.id,true);updateSelected();
    });
    b.dataset.add=a.id;b.setAttribute('aria-pressed',String(selected.has(a.id)));
    b.setAttribute('aria-label','Select '+a.id);return b;
  }
  function showActivity(a) {
    const block=elem('article',undefined,'practice');block.dataset.id=a.id;
    const head=elem('div',undefined,'acthead'), controls=elem('div',undefined,'itemactions');
    add(controls,link('Activity page',a.reader_url),selectionButton(a));
    const txt=elem('div');add(txt,add(elem('h4'),prose(a.title+' · '+a.action)),link(a.id,'#'+a.id));
    add(block,add(head,txt,controls));
    if(a.rule || a.model) {
      const ctx=elem('div',undefined,'context');
      if(a.rule)ctx.append(add(elem('p'),elem('b','Rule  '),prose(a.rule)));
      if(a.model)ctx.append(add(elem('p'),elem('b','Example  '),prose(a.model)));block.append(ctx);
    }
    block.append(add(elem('p'),prose(a.directions)));
    const ol=elem('ol');for(const t of a.items)ol.append(add(elem('li'),prose(t)));block.append(ol);
    if(a.lessons?.length){
      const p=elem('p',undefined,'refcode');p.append('Book lessons ');
      a.lessons.forEach((code,idx)=>{if(idx)p.append(' · ');const r=res.get(code);p.append(r?link(code,r.reader_url||r.url):code);});block.append(p);
    }
    return block;
  }
  function section(label,children){
    const d=elem('details',undefined,'detailgroup');d.append(elem('summary',label));d.append(...children);return d;
  }
  function sources(issue) {
    const vs=issue.resources.map(i=>res.get(i)).filter(Boolean);
    const ul=elem('ul',undefined,'source-list');
    const seen=new Set();
    for(const r of vs){
      if(seen.has(r.url)||!(r.url.startsWith('http')||r.url.startsWith('books/')||r.type==='game'))continue;
      seen.add(r.url);
      const label=r.type==='game'?r.title:r.book && r.pdf_pages?r.code+' · '+r.title+' · p. '+r.pdf_pages[0]:r.title;
      ul.append(add(elem('li'),link(label,r.reader_url||r.url)));
    }
    return ul;
  }
  const lessonMap=new Map(cat.lessons.map(l=>[l.code,l]));
  const lessonSelect=byId('lesson-select');
  for(const l of cat.lessons)lessonSelect.add(new Option(l.code+' · '+l.title,l.code));
  function lessonView(code){
    const l=lessonMap.get(code);if(!l)return;lessonSelect.value=code;
    const view=byId('lesson-view');view.replaceChildren(elem('h3',l.title),link(l.code+' · Open original page '+l.pdfPages[0],l.reader_url||l.sourceUrl));
    for(const b of l.sections){
      if(b.activity && acts.has(b.activity)){view.append(showActivity(acts.get(b.activity)));continue;}
      if(!b.paragraphs?.length&&!b.items?.length&&!b.instruction&&!b.table)continue;
      const group=elem('section',undefined,'practice');group.append(elem('h4',b.label||b.kind));
      if(b.instruction)group.append(add(elem('p'),prose(b.instruction)));
      for(const t of b.paragraphs||[])group.append(add(elem('p'),prose(t)));
      if(b.items?.length){const list=elem('ol');for(const t of b.items)if(t.text)list.append(add(elem('li'),prose(t.text)));if(list.childElementCount)group.append(list);}
      if(b.table){const table=elem('table');const header=elem('tr');for(const v of b.table.columns)header.append(elem('th',v));table.append(header);
        for(const r of b.table.rows){const tr=elem('tr');for(const v of r)tr.append(elem('td',v));table.append(tr);}group.append(table);}
      view.append(group);
    }
  }
  lessonSelect.addEventListener('change',()=>{location.hash='lesson-'+lessonSelect.value;});
  byId('book-index').addEventListener('toggle',()=>{if(byId('book-index').open&&!byId('lesson-view').childElementCount)lessonView(lessonSelect.value);});
  const details=new Map();let focused='';
  function fill(d,i,requested=''){
    const body=d.querySelector('.issuebody');body.replaceChildren();
    body.append(elem('p',i.when_to_use,'diagnostic'),elem('p',i.example,'sample'));
    const row=elem('div',undefined,'actionrow');
    row.append(link('Read page 1',i.reader_url),link('All pages','pages/'+i.code+'/index.html'),link('Issue link','#'+i.code));
    if(i.packet)row.append(link('Combined worksheet PDF',i.packet));
    const matching=i.activities.map(id=>acts.get(id)).filter(a=>a && (!action.value || mode(a)===action.value));
    const quick=button('Add all '+matching.length+' activities',()=>{matching.forEach(a=>selected.set(a.id,true));updateSelected();});
    if(matching.length)row.append(quick);body.append(row);
    const sl=sources(i);if(sl.childElementCount)body.append(section('Book lessons, games and source links',[sl]));
    const groups=new Map();
    for(const a of matching){
      const label=a.series==='Original book section'?'Exercises from the books':a.series==='Mixed editing'||a.series==='Spaced practice'?'Review and transfer':'Worksheet activities';
      if(!groups.has(label))groups.set(label,[]);groups.get(label).push(a);
    }
    for(const [label,as] of groups){
      const wrap=elem('div'),gd=section(label+' ('+as.length+')',[wrap]);
      let built=false;const render=()=>{if(built)return;built=true;for(const a of as)wrap.append(showActivity(a));};
      gd.addEventListener('toggle',()=>{if(gd.open)render();});
      if(as.some(a=>a.id===requested)){render();gd.open=true;}
      body.append(gd);
    }
  }
  function draw(){
    const q=fold(search.value.trim());output.replaceChildren();details.clear();let count=0;
    const resultFragment=document.createDocumentFragment();
    let stageSection;
    for(const i of cat.issues) {
      if(stageFilter.value && i.stage!==stageFilter.value)continue;
      if(q&&!searchCache.get(i.code).includes(q))continue;
      if(action.value&&!i.activities.some(id=>acts.has(id)&&mode(acts.get(id))===action.value))continue;
      if(!stageSection||stageSection.id!==i.stage){
        const index=cat.progression.findIndex(s=>s.id===i.stage), stage=cat.progression[index];
        stageSection=elem('section',undefined,'stage-section');stageSection.id=stage.id;
        add(stageSection,elem('h3','Stage '+(index+1)+' · '+stage.title),elem('p',stage.description));resultFragment.append(stageSection);
      }
      count++;
      const d=elem('details',undefined,'issue');d.id=i.code;
      const su=elem('summary');add(su,elem('span',i.title),elem('small',i.code+' · '+i.activities.length));
      add(d,su,elem('div',undefined,'issuebody'));details.set(i.code,d);stageSection.append(d);
      d.addEventListener('toggle',()=>{if(d.open && !d.querySelector('.issuebody').childElementCount)fill(d,i);});
    }
    output.append(resultFragment);notice(count+' of '+cat.issues.length+' grammar issues');
    if(!count)output.append(elem('p','No issue matches. Try a shorter search or choose another activity.','empty'));
  }
  function jump(){
    let key;try{key=decodeURIComponent(location.hash.slice(1));}catch{return;}
    if(cat.progression.some(s=>s.id===key)){
      if(stageFilter.value || action.value || search.value){stageFilter.value='';action.value='';search.value='';draw();}
      byId(key)?.scrollIntoView({block:'start'});return;
    }
    const lessonKey=key.startsWith('lesson-')?key.slice(7):key;
    if(lessonMap.has(lessonKey)){byId('book-index').open=true;lessonView(lessonKey);byId('book-index').scrollIntoView();return;}
    const aid=acts.has(key)?key:aliases.get(key),a=acts.get(aid),resource=res.get(key);
    let issue=a?.issues[0]||(issues.has(key)?key:units.get(key)?.issue);
    if(resource && !issue && resource.type!=='game')issue=resource.targets?.[0];
    if(!issue)return;
    if(!details.has(issue)||action.value){search.value='';action.value='';stageFilter.value='';draw();}
    const d=details.get(issue);if(!d)return;
    fill(d,issues.get(issue),aid);d.open=true;
    const target=aid?[...d.querySelectorAll('[data-id]')].find(n=>n.dataset.id===aid):d;
    (target||d).scrollIntoView({block:'start'});focused=key;
  }
  function printNow(){
    const area=byId('printout');area.replaceChildren();
    const head=elem('div',undefined,'printhead'), name=elem('div');
    add(name,elem('h1','The Grammar Logic'),elem('span','seminarschools.com/grammarlogic'));
    const qr=elem('img');qr.src='grammarlogic-qr.png';qr.alt='Scan to open the grammar catalogue';add(area,add(head,name,qr));
    for(const id of selected.keys()){
      const a=acts.get(id),b=elem('article',undefined,'printactivity');
      b.append(add(elem('h2'),prose(a.title)),elem('span',a.id+' · '+a.action,'printcode'));
      if(a.rule || a.model){
        const ctx=elem('div',undefined,'context');
        if(a.rule)ctx.append(add(elem('p'),elem('b','Rule  '),prose(a.rule)));
        if(a.model)ctx.append(add(elem('p'),elem('b','Example  '),prose(a.model)));b.append(ctx);
      }
      b.append(add(elem('p'),prose(a.directions)));const ol=elem('ol');
      a.items.forEach(t=>ol.append(add(elem('li'),prose(t))));b.append(ol);
      const n=a.lines ?? (/write|edit|transfor|repair|build|compose/i.test(a.action)?Math.max(3,a.items.length):1);
      for(let k=0;k<n;k++)b.append(elem('div',undefined,'line'));area.append(b);
    }
    if(byId('links').checked){
      const ref=elem('section',undefined,'printrefs');const used=new Set();ref.append(elem('h2','Source links'));
      [...selected.keys()].forEach(id=>acts.get(id).issues.forEach(code=>{
        (issues.get(code)?.resources||[]).forEach(k=>{const r=res.get(k);if(!r||!r.url.startsWith('http')||used.has(r.url))return;
          used.add(r.url);const l=link(r.title,r.url);ref.append(add(elem('p'),l,elem('br'),document.createTextNode(r.url)));});
      }));if(used.size)area.append(ref);
    }
    const run=()=>window.print();if(qr.complete)run();else{qr.onload=run;qr.onerror=run;}
  }
  stageFilter.addEventListener('change',draw);search.addEventListener('input',draw);action.addEventListener('change',draw);window.addEventListener('hashchange',jump);
  byId('print').addEventListener('click',printNow);
  byId('save').addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify({format:'grammarlogic-selection-1',activities:[...selected.keys()]},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=link('Download',url);a.download='grammar-selection.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  byId('restore').addEventListener('click',()=>byId('open-selection').click());
  byId('open-selection').addEventListener('change',async e=>{try{
    const d=JSON.parse(await e.target.files[0].text());
    if(d.format!=='grammarlogic-selection-1'||!Array.isArray(d.activities)||d.activities.some(x=>!acts.has(x)))throw new Error();
    selected.clear();d.activities.forEach(k=>selected.set(k,true));updateSelected();notice('Selection opened.');
  }catch{notice('This file does not contain a valid selection from this catalogue.');}finally{e.target.value='';}});
  draw();updateSelected();jump();
  if(location.hash==='#selection')byId('selection').open=true;
  document.querySelector('a[href="#selection"]').addEventListener('click',()=>{byId('selection').open=true;});
})();
