(() => {
  'use strict';
  const form=document.querySelector('form[data-study-filter]');
  const region=document.querySelector('[data-study-results]');
  if(!form||!region)return;
  const search=form.elements.namedItem('q'),subject=form.elements.namedItem('subject'),topic=form.elements.namedItem('topic');
  const status=form.querySelector('output'), empty=region.querySelector('[data-no-results]');
  const onlyQuery=region.hasAttribute('data-open-on-search');
  const groups=Array.from(region.querySelectorAll('[data-study-group]'));
  const entries=Array.from(region.querySelectorAll('[data-study-entry]'),node=>({
    node, code:node.dataset.code, kind:node.dataset.kind,subject:node.dataset.subject,track:node.dataset.track,
    topic:node.dataset.topic,text:node.dataset.words,skills:(node.dataset.skills||'').split('|'),group:node.closest('[data-study-group]'),
    anchor:node.querySelector('h3 a'),match:node.querySelector('[data-study-match]')
  }));
    const progress = form.elements.namedItem('progress');
    const level = form.elements.namedItem('level');
    const series = form.elements.namedItem('series');
    const strong = form.elements.namedItem('strong');
    const summary = document.querySelector('[data-progress-summary]');
    const resume = document.querySelector('[data-continue]');
    const read = k=>{try{return localStorage.getItem(k)}catch{return null}};
    const stored = k=>{try{return JSON.parse(read(k))}catch{return null}};
    const idOf = i => i.code;
    const params = new URLSearchParams(location.search);
    if(strong)strong.checked=read('ss.hide-strong')==='1';
    if(params.has('q'))search.value=params.get('q').slice(0,180);
    for (const el of [progress,level,series,topic,subject]) {
      if(el && params.has(el.name) && Array.from(el.options).some(x=>x.value===params.get(el.name))) el.value=params.get(el.name);
    }
    const options = form.querySelector('details');
    if (progress.value||level?.value||series?.value||strong?.checked) options.open=true;
    const loadProgress = () => {
      let latest=null, done=0, total=0, started=0;
      for(const item of entries){
        const code=idOf(item), state=stored('ss.lesson.progress.1.'+code) || {};
        const geo=item.kind==='geography'?stored('seminarschools.cgc1w.v1.'+item.node.dataset.slug):null;
        const old=stored('seminar.practice.11.'+code);
        const inUse=state.step || read('ss.private-draft.'+code)?.trim() || old?.answers?.some(a=>a?.trim()) || old?.paper || geo?.finished>0;
        const finished=state.complete || (geo?.finished>0 && geo.finished===Number(item.node.dataset.steps));
        item.progress = finished?'finished':inUse?'started':'new';
        if(strong?.checked && item.node.hasAttribute('data-strong')) continue;
        total++;
        if(finished) done++;
        else if(inUse) {
          started++;
          if(!latest||latest.time<(state.time||0))latest={time:state.time||0,step:state.step,code,node:item.node};
        }
        const badge=item.node.querySelector('[data-state-name]');
        if (badge)badge.textContent=finished?(geo?.finished===Number(item.node.dataset.steps)?'':'Complete'):inUse?'In progress':'';
      }
      summary.textContent=done||started ? done+' of '+total+' complete · '+started+' in progress' : '';
      if(resume){
        resume.hidden=!latest;
        if(latest) {
          const a=latest.node.querySelector('h3 a');
          resume.textContent='Resume '+latest.code+' · '+a.textContent;
          resume.href=a.getAttribute('href')+(latest.step && /^[A-Za-z0-9-]+$/.test(latest.step)?'#'+latest.step:'');
        }
      }
    };
  const geoArea=form.dataset.location.startsWith('/modules/cgc1w/')||form.dataset.location==='/modules/geography/';
  const controls=[search,topic,subject,series,level,progress].filter(Boolean);
  const reset=form.querySelector('[data-reset-study]');
  const picks=document.querySelectorAll('[data-pick-series]');
  function compatible(changed){
    if(!series)return;
    if(subject && changed===subject && subject.value!=='esl' && subject.value){series.value='';level.value='';}
    if(changed===level && level.value && !series.value.startsWith('ismo'))series.value='ismo';
    if(series.value && !series.value.startsWith('ismo'))level.value='';
    if(series.value && subject && subject.value!=='esl' && subject.value)subject.value='esl';
    level.disabled=!!(series.value && !series.value.startsWith('ismo'));
    if(level.value && !series.value)series.value='ismo';
    for(const p of picks)p.setAttribute('aria-pressed',String(p.dataset.pickSeries===series.value.split('-')[0]));
  }
  function trackUrl(){
    try{
      const u=new URL(location.href);
      if(u.hash.startsWith('#module-'))u.hash='';
      for(const input of controls){
        const v=input.value.trim();
        if(v)u.searchParams.set(input.name,v);else u.searchParams.delete(input.name);
      }
      history.replaceState(history.state,'',u);
    }catch{}
  }
  function update(){
    const filter=window.lessonFilter(search.value,geoArea||subject?.value==='geography');
    const active=controls.some(el=>el.value.trim());
    const counts=new Map();
    let total=0,shown=0;
    for(const item of entries){
      const n=item.node;
      const hiddenClip=strong?.checked && n.hasAttribute('data-strong');
      if(!hiddenClip)total++;
      const include=!hiddenClip && filter(item)
        && (!progress.value || item.progress===progress.value)
        && (!subject?.value || item.subject===subject.value)
        && (!topic?.value || item.topic===topic.value || item.skills.includes(topic.value))
        && (!level?.value || n.dataset.level===level.value)
        && (!series?.value || item.track===series.value || series.value===item.track+'-'+n.dataset.category);
      n.hidden=!include;
      if(item.match) {
        const tags=search.value.trim().toLowerCase()==='symbolism'?item.skills.filter(t=>['Visual symbolism','Allusion','Motif'].includes(t)):[];
        item.match.hidden=!include||!tags.length;
        item.match.textContent=tags.length?'Matching skill · '+tags.join(' · '):'';
      }
      if(include){counts.set(item.group,(counts.get(item.group)||0)+1);shown++}
    }
    for(const group of groups){
      const count=counts.get(group)||0;group.hidden=!count;
      const label=group.querySelector('[data-study-count]');
      if(label)label.textContent=count+(count===1?' lesson':' lessons');
    }
    region.hidden=onlyQuery && !active;
    empty.hidden=shown>0;
    reset.hidden=!active;
    status.textContent=active||strong?.checked?'Showing '+shown+' of '+total+' lessons':'';
  }
  const adjust=el=>{
    compatible(el);
    if(el===strong){
      try{localStorage.setItem('ss.hide-strong',strong.checked?'1':'0')}catch{}
      document.dispatchEvent(new Event('ss:visibility'));
      loadProgress();
    }
    trackUrl();update();
  };
  form.querySelectorAll('[disabled]').forEach(el=>el.disabled=false);
  function clear(){controls.forEach(el=>el.value='')}
  reset.addEventListener('click',()=>{clear();adjust(null);search.focus()});
  for(const p of picks)p.addEventListener('click',()=>{
    clear();series.value=p.dataset.pickSeries;adjust(series);
    if(series.value==='ismo')options.open=true;
  });
  form.addEventListener('submit',e=>{e.preventDefault();adjust(null)});
  form.addEventListener('input',e=>{if(e.target===search)adjust(search)});
  form.addEventListener('change',e=>{if(e.target!==search)adjust(e.target)});
  function restore(){
    if(strong)strong.checked=read('ss.hide-strong')==='1';
    const hash=/^#module-(\d+)$/.exec(location.hash);
    // A return link uses the fragment to scroll within the filtered list.
    if(hash && onlyQuery && !controls.some(el=>el.value.trim())) search.value='Lesson '+hash[1];
    compatible(null);loadProgress();update();
    if(hash)document.getElementById('module-'+hash[1])?.scrollIntoView();
  }
  // Retain only the learner's selected sequence, within this tab.
  region.addEventListener('click',e=>{
    const a=e.target.closest('h3 a');if(!a)return;
    const li=a.closest('[data-study-entry]');if(!li)return;
    const picked=entries.filter(x=>!x.node.hidden).map(x=>[x.code,x.anchor.getAttribute('href'),x.anchor.textContent.trim(),x.node.hasAttribute('data-strong')]);
    const context={current:li.dataset.code,back:location.pathname+location.search+'#'+li.id,rows:picked};
    try{sessionStorage.setItem('ss.lesson.route',JSON.stringify(context))}catch{}
  });
  addEventListener('hashchange',restore);addEventListener('pageshow',restore);addEventListener('storage',restore);restore();
})();
