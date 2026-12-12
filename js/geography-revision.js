(() => {
  'use strict';
  const root = document.getElementById('geo-revision');
  if (!root || !window.PointerEvent) return;
  const find = s => root.querySelector(s);
  const status = find('.geo-status');
  const key = 'ss:mental-map:revision:v1';
  const empty = () => ({first:'',second:'',proof:'',before:[],after:[],locked:false});
  let state = empty();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && ['before','after'].every(x => Array.isArray(saved[x]) && saved[x].every(a=> Array.isArray(a) && a.every(p=> Array.isArray(p) && p.length===2 && p.every(Number.isFinite)))) &&
        ['first','second','proof'].every(x => typeof saved[x]==='string')) state = saved;
  } catch (_) {}
  function save() {
    try {
      localStorage.setItem(key,JSON.stringify(state));
      status.textContent='Draft saved in this browser.';
    } catch (_) {status.textContent='Saving is unavailable. Print a copy before you leave.';}
  }
  const canvases = {};
  let moveMode=false, history=[];
  function toggleMove(next) {
    moveMode=next;
    const button=find('[data-geo-move]');
    button.setAttribute('aria-pressed',String(next));
    button.textContent=next?'Draw':'Move a stroke';
    root.classList.toggle('geo-moving',next);
    find('.geo-move-tip').hidden=!next;
  }
  find('[data-geo-move]').onclick=()=>toggleMove(!moveMode);
  function paint(which) {
    const c=canvases[which], ctx=c.getContext('2d');
    ctx.clearRect(0,0,c.width,c.height);
    ctx.strokeStyle=which==='after'?'#205b49':'#23394b';
    ctx.lineWidth=4;ctx.lineCap=ctx.lineJoin='round';
    for (const path of state[which]) {
      if (!path.length) continue;
      ctx.beginPath();ctx.moveTo(...path[0]);
      if(path.length===1) ctx.lineTo(path[0][0]+.01,path[0][1]);
      for (const pair of path.slice(1)) ctx.lineTo(...pair);
      ctx.stroke();
    }
    find('[data-geo-undo="'+which+'"]').disabled=!state[which].length && !history.length;
    if(which==='after') {
      find('[data-geo-move]').disabled=!state.after.length;
      if (!state.after.length) toggleMove(false);
    }
    find('[data-geo-clear="'+which+'"]').disabled=!state[which].length;
  }
  for(const which of ['before','after']) {
    const c=canvases[which]=find('[data-geo-pad="'+which+'"]');
    if(!c.getContext('2d')) return;
    let pointer=null, selected=-1, start=null, original=null;
    const point=e=>{const r=c.getBoundingClientRect();return [
      Math.max(0,Math.min(c.width,Math.round((e.clientX-r.left)*c.width/r.width))),
      Math.max(0,Math.min(c.height,Math.round((e.clientY-r.top)*c.height/r.height)))
    ]};
    c.addEventListener('pointerdown',e=>{
      if((which==='before' && state.locked) || e.button!==0 || pointer!==null)return;
      c.setPointerCapture(e.pointerId);pointer=e.pointerId;
      if(which==='after' && moveMode) {
        const [x,y]=start=point(e);
        selected=-1;
        let minDist=Infinity;
        for(let i=0;i<state.after.length;i++) for(const [a,b] of state.after[i]) {
          const d=(a-x)**2+(b-y)**2;
          if(d<minDist){minDist=d;selected=i;}
        }
        original=state.after[selected];
        history.push({selected,original});
      } else {
        if(which==='after')history.push({selected:-1});
        state[which].push([point(e)]);
      }
      paint(which);
    });
    c.addEventListener('pointermove',e=>{
      if(e.pointerId!==pointer)return;
      if(which==='after' && selected!==-1) {
        const [x,y]=point(e);
        state.after[selected]=original.map(([a,b])=>[Math.max(0,Math.min(c.width,a+x-start[0])),Math.max(0,Math.min(c.height,b+y-start[1]))]);
      } else state[which].at(-1).push(point(e));
      paint(which);
    });
    for(const evt of ['pointerup','pointercancel','lostpointercapture']){
      c.addEventListener(evt,e=>{if(pointer===e.pointerId){pointer=null;selected=-1;save();}});
    }
    find('[data-geo-undo="'+which+'"]').onclick=()=>{const last=which==='after' && history.pop();
      if(last && last.selected!==-1)state.after[last.selected]=last.original;else state[which].pop();
      paint(which);save()};
    find('[data-geo-clear="'+which+'"]').onclick=()=>{
      if(!confirm('Clear just this drawing?'))return;
      if(which==='after')history=[];
      state[which]=[];paint(which);save();
    };
  }
  const fields=[...root.querySelectorAll('[data-geo-field]')];
  for (const input of fields) {
    const paper=document.createElement('span');paper.className='geo-paper-answer';input.after(paper);
    input.addEventListener('input',()=>{state[input.dataset.geoField]=input.value;paper.textContent=input.value;save()});
  }
  function render(){
    for (const f of fields){f.value=state[f.dataset.geoField];f.nextElementSibling.textContent=f.value;}
    find('[data-geo-show]').hidden=find('[data-geo-tools="before"]').hidden=state.locked;
    find('[data-geo-field="first"]').readOnly=state.locked;
    for (const sel of ['reference','after','evidence'])find('[data-geo-'+sel+']').hidden=!state.locked;
    root.classList.toggle('geo-compare',state.locked);
    paint('before');paint('after');
  }
  find('[data-geo-show]').onclick=()=>{
    if(!state.before.length && !state.first.trim()){
      status.textContent='Draw or describe two places first.';find('[data-geo-field="first"]').focus();return;
    }
    state.locked=true;state.after=JSON.parse(JSON.stringify(state.before));state.second=state.first;
    render();save();find('[data-geo-reference] h3').focus();
  };
  find('[data-geo-print]').onclick=()=>{document.body.classList.add('geo-print');window.print()};
  window.addEventListener('afterprint',()=>document.body.classList.remove('geo-print'));
  find('[data-geo-restart]').onclick=()=>{
    if(!confirm('Start a new map? This removes both drafts and your explanation from this browser.'))return;
    state=empty();history=[];render();save();find('[data-geo-field="first"]').focus();
  };
  render();root.hidden=false;
  const nav=document.querySelector('.lesson-hero .cgc-nav');
  if(nav&&!nav.querySelector('a[href="#geo-revision"]')){
    const link=document.createElement('a');link.href='#geo-revision';link.textContent='Sketch on this page';link.className='button secondary';nav.prepend(link);
  }
})();
