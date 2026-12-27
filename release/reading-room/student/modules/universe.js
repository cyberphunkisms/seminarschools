/* The same learner directory powers a chart and a subject index. No answer, name,
   private link or account data belongs in the URL or the public catalogue. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const el=(tag,cls='',value='')=>{let n=document.createElement(tag);if(cls)n.className=cls;if(value)n.textContent=value;return n};
 const add=(p,...nodes)=>{p.append(...nodes);return p};
 const link=(href,text,cls='')=>{const a=el('a',cls,text);a.href=href;return a};
 const clean=value=>String(value||'').trim(),fold=x=>clean(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):'';
 const plural=(n,s)=>n.toLocaleString('en-CA')+' '+s+(n===1?'':'s');
 const compare=(a,b)=>a.localeCompare(b,'en-CA',{numeric:true,sensitivity:'base'});
 const unique=x=>[...new Set(x.filter(Boolean))];
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
 const F=['subject','grade','course','kind','difficulty','status'];
 const routes=['easy','standard','hard','peer','transfer','own'];
 const mapTitle=r=>r.mapTitle||r.title;
 const nameOf=r=>r?.order?((r.id.startsWith('seminar-')?'Worksheet ':'Reading ')+String(r.order).padStart(2,'0')):'';
 const imageOf=r=>/^[kpf][0-9]{2}$/.test(r?.plate||'')?'/modules/novels/art/'+r.plate+'.jpg':'';
 const keys=['mode','q',...F,'group','page','planet','from','variant'];
 const pass=(a,b)=>!a||b===a, matches=(a,b)=>!a||b.includes(a);
 const safe=url=>{try{const dest=new URL(url,location.href);return !!url&&(!dest.username&&!dest.password&&(dest.origin===location.origin||dest.protocol==='https:')&&['https:','http:'].includes(dest.protocol))}catch{return false}};
 const store={
  get(key){try{return localStorage.getItem('bb.map.'+key)}catch{return ''}},
  set(key,val){try{localStorage.setItem('bb.map.'+key,val)}catch{}}
 };
 function stateOf(id){try{return window.RainbowStatus?.get(id)||''}catch{return ''}}
 function discover(id){
  if(!id||stateOf(id))return;
  try{window.RainbowStatus?.set(id,'discovered')}catch{}
 }
 const split=value=>unique(clean(value).split(/\s*[,;|]\s*/).map(clean));
 const tiers=r=>{
   if(!r.assignment||r.assignment==='none')return [];
   const d=fold(r.difficulty);
   if(!d||/\ball\b|any|choice|varies/.test(d))return ['1','2','3'];
   return [/eas[iy]|simple|begin|foundat|\b1\b/.test(d)&&'1',/stand|core|regular|\b2\b/.test(d)&&'2',/hard|advanc|challeng|\b3\b/.test(d)&&'3'].filter(Boolean);
 };
 function grades(value){
  const a=[];
  for(let v of split(clean(value).replaceAll("+",","))){
   v=v.replace(/^Grades?\s*/i,'').trim();
   const n=v.match(/^(\d+)\s*(?:-|–|—|to)\s*(\d+)$/);
   if(n&&Number(n[2])<=12&&Number(n[1])<=Number(n[2])){for(let i=+n[1];i<= +n[2];i++)a.push(String(i))}
   else if(v)a.push(v)
  }return unique(a)
 }
 function courses(value){
   const tokens=split(value);
   const codes=clean(value).match(/\b[A-Z]{3}(?:[1-4][A-Z]|[A-E]O)\b/g);
   return codes?unique([...codes,...tokens.filter(t=>!/\b[A-Z]{3}(?:[1-4][A-Z]|[A-E]O)\b/.test(t))]):tokens;
 }
 let index=[],all=new Map(),state={},worlds=[],shown=[],matched=[],active=null,stage='',size=8;
 let positions=[],scale=1,dx=0,dy=0,drag=null,swallow=false;
 const art=window.WorldArt;
 const root={q:'',variant:'',subject:'',group:'',page:'',planet:'',from:''};
 const defaults={...root,...Object.fromEntries(F.map(k=>[k,'']))};
 const leafReset={variant:'',group:'',page:'',planet:'',from:''};
 const canonical=()=>({mode:store.get('mode')==='list'?'list':'galaxy',...defaults});
 function read(){
  const q=new URLSearchParams(location.search);state=canonical();
  for(const k of keys)if(q.has(k))state[k]=clean(q.get(k)).slice(0,k==='q'?140:340);
  if(!state.difficulty&&/^[1-3]$/.test(q.get('xp')))state.difficulty=q.get('xp');
  if(!routes.includes(state.variant)||!state.planet)state.variant='';
  if(!['list','galaxy'].includes(state.mode))state.mode='galaxy';
  if(state.planet&&all.has(state.planet)&&!state.subject&&!state.q){
   const r=all.get(state.planet);state.subject=r.subject;state.group=r.group;
  }
 }
 function addr(patch={}){
   const o={...state,...patch},q=new URLSearchParams();
   if(o.planet!==state.planet&&!('variant' in patch))o.variant='';
   for(const k of keys)if(o[k]&&!(k==='page'&&o[k]==='1'))q.set(k,o[k]);
   return location.pathname+'?'+q.toString();
 }
 function nav(patch,title,cls=''){
   const a=link(addr(patch),title,cls);a.dataset.travel='';return a;
 }
 function visit(patch,replace=false,focus=true){
   const url=typeof patch==='string'?patch:addr(patch);
   if(new URL(url,location.href).href!==location.href)history[replace?'replaceState':'pushState']({},'',url);
   read();render(focus);
 }
 function opts(key,values,label){
  const sel=$(key);sel.replaceChildren(new Option(label,''));
  for(const x of unique(values).sort(compare))sel.add(new Option(key==='grade'&&/^\d+$/.test(x)?'Grade '+x:x,x))
 }
 function load(raw){
   if(!Array.isArray(raw.items))throw Error('Missing directory');
   const items=raw.items.filter(r=>r&&r.id&&r.title&&safe(r.url)&&!r.private&&!r.hidden&&!r.teacherOnly&& !['private','teacher','staff'].includes(r.visibility));
   for(const row of items){
    if(all.has(row.id))continue;
    const r={...row,id:clean(row.id),title:clean(row.title),subject:clean(row.subject)||'Other worlds',group:clean(row.group),kind:clean(row.kind)};
    r.tier=tiers(r);r.grades=grades(r.grade);r.courses=courses(r.course);
    r.search=fold([mapTitle(r),r.mapLimit||r.summary,r.section,nameOf(r),r.subject,r.group,r.kind,r.id,r.assignment,r.grade,r.course,r.tablet,r.skill,r.code,r.tags,r.aliases].join(' '));
    r.links=Array.isArray(r.related)?r.related.filter(v=>v?.id&&v.reason):[];
    index.push(r);all.set(r.id,r)
   }
   if(!index.length)throw Error('Empty directory');
   opts('subject',index.map(r=>r.subject),'All subjects');
   opts('grade',index.flatMap(r=>r.grades),'All grades');
   opts('course',index.flatMap(r=>r.courses),'All courses');
   opts('kind',index.map(r=>r.kind),'All activities');
   restore(true)
 }
 function restore(initial=false){
    read();
    if(!initial||state.planet)render(!!state.planet);else render(false);
 }
 function rank(s){
   const i=[/english/i,/bookworm|^BB\b|burrow/i,/art/i,/geograph/i,/math/i,/science/i,/media/i,/histor/i,/esl/i].findIndex(r=>r.test(s));return i<0?15:i
 }
 function collect(rows,key){
   const bins=new Map();
   for(const r of rows){
    const name=r[key];
    if(!bins.has(name))bins.set(name,[]);
    bins.get(name).push(r)
   }
   const b=[];
   for(const [title,items] of bins){
    if(key==='group'&&(!title||items.length<2)){for(const r of items)b.push(item(r));continue}
    const target=key==='subject'?{...leafReset,subject:title}:{...leafReset,group:title};
    b.push({key:key+'-'+title,kind:key,title,subject:key==='subject'?title:state.subject,meta:plural(items.length,'world'),target})
   }
   function priority(a){
   if(key==='subject')return rank(a.title);
   if(a.title==='Novel Studies'||a.title==='Connected worlds')return 0;
   return a.kind==='group'?1:2
  }
  return b.sort((a,b)=>priority(a)-priority(b)||compare(a.title,b.title))
 }
 function item(r){
   return {key:r.id,kind:'planet',subject:r.subject,title:mapTitle(r),meta:nameOf(r)||cap(stateOf(r.id))||'Explore',target:{planet:r.id,from:''},record:r}
 }
 // Keep the catalogue preference intact when a reader leaves the novel shelf.
 function novelList(){
  return state.group==='Novel Studies'||(matched.length>0&&matched.every(r=>r.kind==='Novel'));
 }
 function select(){
   const words=fold(state.q).split(/\s+/g).filter(Boolean);
   matched=index.filter(r=>pass(state.subject,r.subject)&&pass(state.group,r.group)&&pass(state.kind,r.kind)
    &&matches(state.grade,r.grades)&&matches(state.course,r.courses)
    &&matches(state.difficulty,r.tier)
    &&(!state.status||(stateOf(r.id)||'new')===state.status)
    &&words.every(w=>r.search.includes(w)));
   stage=state.q||state.group||state.status?'planet':!state.subject?'subject':'group';
   worlds=stage==='planet'?matched.map(item):collect(matched,stage);
   if(stage==='planet'&&state.q){
    const q=fold(state.q),score=x=>x.key.toLowerCase()===q?0:fold(x.title)===q?1:fold(x.title).startsWith(q)?2:fold(x.title).includes(q)?3:4;
    worlds.sort((a,b)=>score(a)-score(b));
   }
   size=novelList()||state.mode==='list'?32:8;
   if(state.planet&&active){
    const i=worlds.findIndex(w=>w.record===active);
    if(i>=0)state.page=String(1+Math.floor(i/size));
   }
   const total=Math.max(1,Math.ceil(worlds.length/size));
   const page=clamp(parseInt(state.page,10)||1,1,total);
   state.page=String(page);
   shown=worlds.slice((page-1)*size,page*size);
   return {total,page};
 }
 function summary(r){
   return unique([r.subject,r.group,r.kind,r.grade&&(/^\d/.test(r.grade)?'Grade '+r.grade:r.grade),r.course]).join(' · ');
 }
 function breadcrumb(){
  const trail=$('trail');
  trail.replaceChildren();
  const segment=(name,patch)=>{
   if(trail.childElementCount)trail.append(el('b','','›'));
   trail.append(patch?nav(patch,name):el('span','',name))
  };
  const more=state.subject||state.q||state.planet||F.some(k=>state[k]);
  segment('Rainbow Universe',more?defaults:null);
  if(state.subject)segment(state.subject,state.group||state.q||state.planet?{...leafReset,q:''}:null);
  if(state.group)segment(state.group,state.q||state.planet?{...leafReset,q:'',group:state.group}:null);
  if(state.q)segment('Search results',state.planet?{planet:'',from:''}:null);
  if(state.planet)segment(active?nameOf(active)||mapTitle(active):'Planet');
 }
 function node(w,i,list=false){
  const a=nav(w.target,'',list?'row':'world');
  a.dataset.key=w.key;a.setAttribute('aria-label',w.title+' · '+w.meta);a.title=w.title;
  if(w.record&&w.record===active)a.setAttribute('aria-current','true');
  const globe=el('span','globe');globe.setAttribute('aria-hidden','true');
  if(list){
    globe.style.setProperty('--size','42px');
    const label=add(el('div'),el('strong','',w.title));
    if(w.record)label.append(el('small','',summary(w.record)));
    a.append(globe,label,el('b','','↗'),el('span','meta',w.meta));
   }else{
    const n=w.kind==='subject'?86:w.kind==='group'?82:75;
    a.style.setProperty('--size',(n-(i*7+3)%16)+'px');a.style.setProperty('--i',i);
    a.append(globe,el('span','label',w.title),el('span','meta'+(w.record&&w.meta!=='Explore'?' mark':''),w.meta));
   }
  const bookCase=w.record||index.find(r=>r.kind==='Novel'&&r.title===w.title);
  const image=imageOf(bookCase);
  if(image){
   const crop=el('img','book-orbit');crop.alt='';crop.loading='lazy';crop.src=image;
   crop.addEventListener('error',()=>{crop.remove();globe.classList.add('without-paint')},{once:true});
   globe.append(crop);globe.dataset.novel=bookCase.plate.charAt(0);
  }else if(art)art.append(globe,w.title,w.subject,w.kind);else globe.classList.add('without-paint');
  return a
 }
 function plot(){
  if($('space').hidden||!shown.length)return;
  const small=$('space').clientWidth<580,n=shown.length;
  const wide=[[.50,.15],[.77,.235],[.86,.478],[.77,.725],[.50,.81],[.23,.725],[.14,.478],[.23,.235]];
  const phone=[[.245,.128],[.755,.128],[.245,.34],[.755,.34],[.245,.568],[.755,.568],[.245,.784],[.755,.784]];
  const loc=[[],[4],[2,6],[0,3,5],[1,3,5,7],[0,2,3,5,6],[0,1,3,4,5,7],[0,1,2,3,5,6,7],[0,1,2,3,4,5,6,7]];
  positions=shown.map((w,i)=>{
   let pos=small?phone[i]:wide[loc[n][i]];
   if(small&&n===1)pos=[.50,.25];
   if(small&&n===2)pos=[phone[i][0],.27];
   if(small&&n===3)pos=[[.5,.18],[.25,.67],[.75,.67]][i];
   if(small&&n===4)pos=[phone[i][0],i<2?.23:.67];
   const a=$('bodies').children[i];a.style.left=pos[0]*100+'%';a.style.top=pos[1]*100+'%';return pos;
  });
  try{art?.sky($('stars'),state.subject+state.group+state.page,positions)}catch{}
 }
 function paginate(total,page){
  const p=$('pages');p.replaceChildren();p.hidden=total===1;
  if(p.hidden)return;
  const move=n=>({...leafReset,group:state.group,page:String(n)});
  const label=el('label','','Page '),sel=el('select');sel.setAttribute('aria-label','Go to page');
  for(let i=1;i<=total;i++)sel.add(new Option(String(i),String(i)));
  sel.value=String(page);sel.onchange=()=>visit(move(Number(sel.value)));
  label.append(sel,document.createTextNode(' of '+total));
  if(page>1)p.append(nav(move(page-1),'← Previous'));
  p.append(label);
  if(page<total)p.append(nav(move(page+1),'Next →'))
 }
 function render(focus=false){
  active=all.get(state.planet);
  if(active)discover(active.id);
  const {total,page}=select(),booksOnly=novelList(),list=booksOnly||state.mode==='list',empty=!shown.length;
  const flt=F.slice(1).filter(k=>state[k]).length;
  $('filterCount').textContent=flt?String(flt):'';
  for(const k of F)$(k).value=state[k];
  if($('search').value.trim()!==state.q)$('search').value=state.q;
  $('clear').hidden=!(state.q||state.subject||state.group||flt||state.planet);
  $('galaxy').parentElement.hidden=booksOnly;
  for(const k of ['galaxy','list'])$(k).setAttribute('aria-pressed',String(k===(list?'list':'galaxy')));
  $('space').hidden=list||empty;$('rows').hidden=!list||empty;$('empty').hidden=!empty;
  $('results').textContent=booksOnly?plural(matched.length,'result'):(stage==='subject'?plural(worlds.length,'system')+' · ':'')+plural(matched.length,'world');
  document.title=((active&&mapTitle(active))||state.subject||'Module Multiverse')+' | Seminar Schools';
  breadcrumb();
  $('bodies').replaceChildren();$('rows').replaceChildren();
  if(empty){
   const button=el('button','','Show all worlds');button.onclick=()=>visit(defaults);
   $('empty').replaceChildren(el('p','','No worlds match this selection.'),button);
  }else{
    const pane=list?$('rows'):$('bodies');
    pane.replaceChildren(...shown.map((w,i)=>node(w,i,list)));
    if(!list){if(!$('sun').children.length)art?.append($('sun'),'Sun','Sun','sun');plot();zoom(1)}
  }
  paginate(total,page);info();
  if(focus){
   const t=$(active||state.planet?'info':'browse');
   t.focus({preventScroll:true});
   if(t.getBoundingClientRect().top<0||t.getBoundingClientRect().top>innerHeight*.5||innerWidth<866)t.scrollIntoView({block:'start'});
  }
 }
 function cross(target,why='',carry=false){
  const a=nav({...defaults,subject:target.subject,group:target.group,planet:target.id,course:target.courses.includes(state.course)?state.course:'',grade:target.grades.includes(state.grade)?state.grade:'',difficulty:target.tier.includes(state.difficulty)?state.difficulty:'',from:carry?active.id:''},mapTitle(target),'suggest');
  if(why)a.append(el('span','',why));
  return a
 }
 function guide(info){
  if(novelList()){
   info.append(el('h2','','Novel studies'),el('p','','Choose a book to find its worksheets and printable workbooks.'),link('/modules/novels/','Novel studies','lead'));
   return;
  }
  const art=el('div','illustration');art.setAttribute('role','img');art.setAttribute('aria-label','The Rainbow Spirit rises from the pages behind a sailing ship.');
  const msg=state.mode==='galaxy'?'“See those stars? A moment ago, they were full stops.”':'“I folded the sky between the lines. Switch to Galaxy to see it.”';
  info.append(art,el('div','speech',msg),el('div','caption','The Rainbow Spirit'));
  const route=state.subject||state.q||state.status;
  const h=el('h2','',route?'Where to next?':'Choose a star');
  info.append(h,el('p','',!route?'Open a subject, then follow its planets to a lesson. Each world has the same address in List and Galaxy.':'Choose a world to see its task and the paths it opens.'));
  const pool=route?matched:index;
  const selected=unique([pool.find(r=>stateOf(r.id)==='started'),...['frankenstein','klara-and-the-sun','life-of-pi','polymyth-pet'].map(x=>pool.find(r=>fold(r.id)===x||fold(r.title)===x)),...pool.slice(0,5)]).slice(0,4);
  if(selected.length){
   info.append(el('div','ribbon'),el('div','caption','Quick crossings'));
   for(const r of selected)info.append(cross(r));
  }
 }
 function info(){
  const panel=$('info');panel.replaceChildren();
  if(!state.planet){guide(panel);return}
  const x=nav({planet:'',from:''},'×','close');x.setAttribute('aria-label','Back to worlds');panel.append(x);
  if(!active){panel.append(el('div','caption','Unknown address'),el('h2','','This planet is missing'),nav(defaults,'Find another world','lead'));return}
  const r=active,source=all.get(state.from);
  const why=source?.links.find(o=>o.id===r.id)?.reason;
  panel.append(el('div','caption',nameOf(r)?nameOf(r)+' · '+r.section:cap(stateOf(r.id))||'Planet'));
  if(source&&why){
   const trail=el('div','trailnote','You crossed from ');trail.append(cross(source),el('span','',why));panel.append(trail)
  }
  panel.append(el('h2','',mapTitle(r)),el('p','stats',summary(r)));
  if(r.summary&&r.summary!==r.title)panel.append(el('p','',r.mapLimit||r.summary));
  if(r.skill&&r.skill!==r.summary&&r.skill!==r.tablet)panel.append(el('p','stats',r.skill));
  let href=r.url,pdf=r.pdf;
  const book=({frankenstein:'Frankenstein','klara-and-the-sun':'Klara and the Sun','life-of-pi':'Life of Pi'})[r.id];
  if(href.startsWith('/modules/novels/')){
   const route=new URL(href,location.href),tier=state.difficulty;
   if(state.course&&r.courses.includes(state.course)){
    route.searchParams.set('c',state.course);
    if(typeof pdf==='string'&&pdf.startsWith('/modules/novels/pdf/'))pdf=pdf.replace(/-[a-z0-9]+[.]pdf/i,'-'+state.course+'.pdf')
   }
   if(r.parent&&state.variant)route.searchParams.set('q',state.variant);
   else if(r.parent&&['1','2','3'].includes(tier))route.searchParams.set('q',['','easy','standard','hard'][tier]);
   href=route.pathname+route.search+route.hash
  }
  panel.append(link(href,book?'Open the book →':r.parent?'Open '+nameOf(r).toLowerCase()+' →':'Open world →','lead'));
  const chapters=book&&index.filter(t=>t.group===book&&t.subject===r.subject);
  if(chapters?.length)panel.append(nav({...defaults,subject:r.subject,group:book,course:state.course,difficulty:state.difficulty},'Browse '+plural(chapters.length,'reading')+' →','suggest'));
  if(safe(pdf))panel.append(link(pdf,r.plate?'Open '+(r.courses.includes(state.course)?state.course:'ENG4U')+' PDF'+(pdf.includes('#page=')?' · p. '+pdf.split('#page=')[1]:''):'Open printable material ↗','suggest'));
  if(r.parent){
   const siblings=index.filter(o=>o.parent===r.parent&&(o.id.startsWith('seminar-')===r.id.startsWith('seminar-')));
   const step=siblings.indexOf(r);
   const line=el('div','next-reading');
   if(step>0)line.append(nav({...defaults,course:state.course,difficulty:state.difficulty,planet:siblings[step-1].id},'← Previous','suggest'));
   if(step+1<siblings.length)line.append(nav({...defaults,course:state.course,difficulty:state.difficulty,planet:siblings[step+1].id},'Next →','suggest'));
   panel.append(line);
  }
  if(r.tablet)panel.append(el('p','stats','Tablet · '+r.tablet));
  if(r.plate){
   const guide=add(el('details'),el('summary','','My work and Bookworm Burrows'));
   guide.append(el('p','','You can explore every question as a guest. Open My notebook in the book to save a draft. A guide can review work for a saved character using the Tablet.'));
   for(const key of ['notebook','tablet','character-creator','polymyth-pet'])if(all.has(key))guide.append(cross(all.get(key)));
   panel.append(guide)
  }

  const related=r.links.filter(l=>l.id!==r.id&&all.has(l.id));
  if(related.length){
   panel.append(el('div','ribbon'),el('div','caption','Wormholes'));
   for(const edge of related.slice(0,4))panel.append(cross(all.get(edge.id),edge.reason,true));
   if(related.length>4){
    const detail=add(el('details'),el('summary','','More connections'));
    for(const edge of related.slice(4))detail.append(cross(all.get(edge.id),edge.reason,true));
    panel.append(detail)
   }
  }
  const cp=el('button','copy','Copy planet link');
  cp.onclick=async()=>{
   const url=new URL(addr({...defaults,planet:r.id,course:state.course,difficulty:state.difficulty,variant:state.variant}),location.href);
   try{await navigator.clipboard.writeText(url.href);cp.textContent='Link copied'}
   catch{let field=el('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Planet link');cp.replaceWith(field);field.select()}
  };panel.append(cp)
 }
 function zoom(to,x=0,y=0){
  scale=clamp(to,1,2.6);
  const space=$('space'),maxX=space.clientWidth*(scale-1)/2,maxY=space.clientHeight*(scale-1)/2;
  dx=clamp(x,-maxX,maxX);dy=clamp(y,-maxY,maxY);
  $('field').style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
  $('fit').textContent=Math.round(scale*100)+'%';
  $('out').disabled=scale===1;$('in').disabled=scale===2.6;
  space.classList.toggle('magnified',scale>1);
 }
 function fitWorld(t){
   if(scale<=1||!t.classList.contains('world'))return;
   const i=Array.from($('bodies').children).indexOf(t);if(i<0)return;
   const [x,y]=positions[i];
   zoom(scale,(.5-x)*$('space').clientWidth*scale,(.5-y)*$('space').clientHeight*scale)
 }
 function back(){
   if(!$('how').hidden){$('guide').click();$('guide').focus();return}
   if(scale>1){zoom(1);return}
   if(state.planet||state.from)visit({planet:'',from:''});
   else if(state.q)visit({q:'',page:''});
   else if(state.group)visit(leafReset);
   else if(state.subject||F.some(k=>state[k]))visit(defaults)
 }
 for(const m of ['list','galaxy'])$(m).onclick=()=>{
   if(state.mode===m)return;
   store.set('mode',m);
   const offset=(Number(state.page||1)-1)*size;
   visit({mode:m,page:String(1+Math.floor(offset/(m==='galaxy'?8:32)))},false,false);
 };
 const showFilters=show=>{
  $('filterPanel').hidden=!show;$('more').setAttribute('aria-expanded',String(show))
 };
 $('more').onclick=()=>showFilters($('filterPanel').hidden);
 $('guide').onclick=()=>{$('how').hidden=!$('how').hidden;$('guide').setAttribute('aria-expanded',String(!$('how').hidden))};
 for(const k of F)$(k).onchange=e=>{
  const patch={[k]:e.target.value,page:'',planet:'',from:''};
  if(k==='subject')patch.group='';
  if(k==='course'&&active?.plate&&(!patch.course||active.courses.includes(patch.course)))patch.planet=active.id;
  if(k==='difficulty'&&active?.parent){patch.planet=active.id;patch.variant=''}
  visit(patch,false,false)
 };
 let delay;
 function search(){clearTimeout(delay);visit({...leafReset,q:$('search').value.trim()},true,false)}
 $('filters').onsubmit=e=>{e.preventDefault();search()};
 $('search').oninput=()=>{clearTimeout(delay);delay=setTimeout(search,200)};
 $('clear').onclick=()=>{clearTimeout(delay);visit(defaults,false,false);$('search').focus()};
 $('in').onclick=()=>zoom(scale+.4,dx,dy);
 $('out').onclick=()=>zoom(scale-.4,dx,dy);
 $('fit').onclick=()=>zoom(1);
 $('space').addEventListener('pointerdown',e=>{
   if(scale<=1||e.button!==0||e.target.closest('button,#how'))return;
   drag={x:e.clientX,y:e.clientY,dx,dy,id:e.pointerId}
 });
 $('space').addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   const x=e.clientX-drag.x,y=e.clientY-drag.y;
   if(!swallow&&Math.hypot(x,y)<7)return;
   swallow=true;$('space').classList.add('dragging');$('space').setPointerCapture(e.pointerId);
   zoom(scale,drag.dx+x,drag.dy+y)
 });
 function release(){drag=null;$('space').classList.remove('dragging');setTimeout(()=>swallow=false,0)}
 window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
 $('space').addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))fitWorld(e.target)});
 document.querySelector('.atlas').addEventListener('click',e=>{
   const a=e.target.closest('a[data-travel]');if(!a||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.button>0)return;
   e.preventDefault();if(swallow)return;
   clearTimeout(delay);
   const key=state.planet,close=a.classList.contains('close');
   visit(a.href);
   if(close&&key)Array.from(document.querySelectorAll('[data-key]')).find(i=>i.dataset.key===key)?.focus()
 });
 document.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest('input,select,textarea'))return;
   if(e.key==='Escape'){back();return}
   if(!$('browse').contains(e.target))return;
   const planet=e.target.closest('[data-key]');
   if(planet&&e.key.startsWith('Arrow')){
     const targets=Array.from(planet.parentElement.children),i=targets.indexOf(planet);
     const next=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;
     e.preventDefault();targets[(targets.length+i+next)%targets.length].focus();
   }
   if(!$('space').hidden&&['+','=','-','0'].includes(e.key)){
     e.preventDefault();zoom(e.key==='0'?1:e.key==='-'?scale-.4:scale+.4,dx,dy);
     if(planet)fitWorld(planet)
   }
 });
 if('ResizeObserver' in window)new ResizeObserver(()=>{plot();zoom(scale,dx,dy)}).observe($('space'));
 else window.addEventListener('resize',plot);
 window.addEventListener('popstate',()=>{clearTimeout(delay);restore()});
 window.addEventListener('pageshow',e=>{if(index.length&&e.persisted)render(false)});
 window.addEventListener('rainbow-status',e=>{if(e.detail?.status!=='discovered'&&index.length)render(false)});
 const old=/^#(module-\d+|subjects|novel-workbooks|start|explore-canada|catalogue|bb-everyday|module-query|module-results|best-hit|find)$/;
 if(old.test(location.hash)){location.replace('/modules/catalogue.html'+location.search+location.hash);return}
 fetch('directory.json?v=readers-26b',{credentials:'same-origin'}).then(res=>{if(!res.ok)throw Error('Directory unavailable');return res.json()}).then(load).catch(error=>{
    $('results').textContent='Directory unavailable';$('space').hidden=true;$('empty').hidden=false;
    $('empty').replaceChildren(el('p','','The map could not be loaded. Your work is unchanged.'),link('/modules/catalogue.html','Open the original subject catalogue'));
    for(const b of document.querySelectorAll('#filters button,#filters select,#filters input,.toggle button'))b.disabled=true;
    console.warn('Module Multiverse',error)
 });
})();
