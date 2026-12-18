'use strict';
(() => {
const {cards,skills,refs}=window.BB_STUDY;
const map=new Map(cards.map(c=>[c.id,c]));
const resourceId='bb-study-resource',titles=window.BB_SOURCE_TITLES||{};
const policy=window.BB_SOURCE_POLICY||{};
// Preserve private work exported before a source was held. It stays exportable under
// its own key and never becomes a general answer or a new source-study handoff.
for(const [key,rule] of Object.entries(policy)){
 if(!rule.eligible)map.set(resourceId+'@'+key,{...map.get(resourceId),sourceKey:key,reference:rule.title+' · '+key+' · Held'});
}
const slot=(id,key=new URLSearchParams(location.search).get('source'))=>id===resourceId&&key&&Object.hasOwn(titles,key)?id+'@'+key:id;
for(const [key,title] of Object.entries(titles)){
 const d=policy[key],special=!!d?.step;
 const reference=title+' · '+key+(special?' · '+d.use+' · '+d.condition:'');
 map.set(slot(resourceId,key),{...map.get(resourceId),sourceKey:key,reference});
}
function hrefFor(c){
 if(c.id!==resourceId)return '#'+c.id;
 return (c.sourceKey?'?source='+encodeURIComponent(c.sourceKey):'?')+'#'+resourceId;
}
const main=document.querySelector('main');
const $=s=>document.getElementById(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const distinct=a=>[...new Set(a)].sort((a,b)=>(''+a).localeCompare(''+b));
const opts=(a,x='')=>a.map(v=>'<option'+(String(x)===String(v)?' selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('');
const fw=['Local course','Ontario','British Columbia','England','California','IB PYP','IB MYP','IB DP','CEFR','Other'];
const progress=['Plan','Working','Ready to show','Shown','Revision'];
const empty=()=>({sourceStep:'',response:'',practice:'',credit:'',status:'Plan',links:[]});
let notes={},goals=[],active='',focusOnRender=false;
const cacheKey='bb.account.study.drafts';
const account=()=>{try{return sessionStorage.getItem('bb.bound.who')||''}catch{return ''}};
const stamp=()=>{try{return localStorage.getItem('bb.privacy.v1')||''}catch{return ''}};
let privacy=stamp(),owner=account(),keeping=false,openRequest=0;
function cancelImport(){
 openRequest++;
 const dlg=$('import-choice');
 if(dlg){dlg.close();dlg.remove()}
}
function validSession(){return privacy===stamp()&&owner===account()}
function discard(){
 keeping=false;cancelImport();notes={};resetPlan();try{sessionStorage.removeItem(cacheKey)}catch{}
 privacy=stamp();owner=account();route();message('Account changed. Drafts from the earlier visit have been cleared.')
}
addEventListener('storage',e=>{if(e.key==='bb.privacy.v1'||e.key===null)discard()});
addEventListener('pageshow',()=>{if(!validSession())discard()});
function keep(silent=false){
 if(!validSession()){discard();return false}
 try{
  const item=JSON.stringify({format:'bb-study-private-2',entries:Object.fromEntries(marked()),goals:goalList(),owner:account(),privacy:stamp()});
  sessionStorage.setItem(cacheKey,item);
  keeping=true;
  if(!silent)message('Drafts and further edits will be kept for one return in this tab. Clear them before sharing the device.');
  return true
 }catch{
  keeping=false;
  try{sessionStorage.removeItem(cacheKey)}catch{}
  message('This browser could not save the latest changes. Save a private file before leaving.');return false
 }
}
function changed(){if(keeping)keep(true)}
const has=c=>!!c&&(c.sourceStep?.trim()||c.response.trim()||practiceText(c)||c.credit.trim()||c.links.length||c.status!=='Plan');
const marked=()=>Object.entries(notes).filter(([k,v])=>map.has(k)&&has(v));
const config={shelf:{grade:'',subject:'',goal:'',q:''},sources:{grade:'',subject:'',goal:'',q:''}};
const pageOf=c=>c.kind==='Worksheet'?'shelf':'sources';
function track(){return '<p class="hint">Your private file keeps drafts, your course plan and a personal checklist. Use “Keep for one return” on your own device to resume once in the same tab. A guide confirms XP separately. Anyone using this tab can see your open record.</p><div class="row"><button data-act="save">Save a private file</button><button data-act="keep">Keep for one return</button><button data-act="open">Open my file</button><button class="textlink" data-act="clear">Clear tab</button></div><div class="notice" role="status" id="notice"></div>'}
function ink(){
 let marks=Array.from({length:16},(_,i)=>'<g transform="rotate('+i*22.5+')"><path d="M0 -88v9" /><path d="M0 -67Q'+(i%2?12:7)+' -48 0 -29Q'+(i%2?-12:-7)+' -48 0 -67Z" fill="'+(i%2?'#f6f1df':'#cfb875')+'" /></g>').join('');
 return '<div class="badge" aria-hidden="true"><svg viewBox="-100 -100 200 200" stroke="#245a50" stroke-width="1.25" fill="none"><circle r="95"/><circle r="91"/><circle r="75"/>'+marks+'<circle r="24" stroke="#924a2c"/><path d="M0 -18L6 0L0 18L-6 0Z" fill="#a55331"/><path d="M-18 0L0 -6L18 0L0 6Z" fill="#204f46"/></svg></div>'
}
// Goals are user-defined. A shared assignment can supply draft work for several
// expectations without changing the assignment ID, the guide record or its XP.
const subjects=distinct(cards.filter(c=>c.kind==='Worksheet').map(c=>c.subject));
const grades=Array.from({length:12},(_,i)=>i+1);
const fold=v=>String(v).trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();
const goalKey=t=>JSON.stringify([t.fw,t.subject,t.grade,t.course,t.term,t.criterion].map(fold));
const goalText=t=>[t.fw,t.course,t.term,'Grade '+t.grade,t.subject,t.criterion].filter(Boolean).join(' · ');
const uniqueGoals=list=>[...new Map(list.map(t=>[goalKey(t),t])).values()];
const goalList=()=>uniqueGoals([...goals,...marked().flatMap(([,n])=>n.links)]);
const practiceText=(n)=>n?.practice?.trim()||'';
const recorded=n=>!!(n.response.trim()||practiceText(n));
const linkedGoals=()=>{
 const rows=goalList().map(t=>({t,work:[]}));
 const byKey=new Map(rows.map(r=>[goalKey(r.t),r]));
 for(const [id,n] of marked())for(const t of n.links)byKey.get(goalKey(t)).work.push({id,n});
 return rows.map((r,i)=>({...r,i,state:!r.work.length?'No activity':r.work.some(v=>recorded(v.n))?'Work recorded':'No work yet'}))
};
const planFields=['fw','course','term','subject','grade','state','query'];
const planFilters={};
function resetPlan(){goals=[];for(const key of planFields)planFilters[key]=''}
function inPlan(key){return $('plan-'+key)}
function sharePlan(){
 if(!validSession())return discard();
 const list=goalList();
 if(!list.length)return message('Add a goal first.');
 download({format:'bb-study-private-2',entries:{},goals:list},'BB-course-plan.json');
 message('The plan file contains the course labels and goals you entered. Responses, credits and checklist steps stay in your Field Book.')
}
function coverage(){
 document.title='Course plan · The Field Book';
 const rows=linkedGoals();
 const filter=(key,name,values)=>'<label>'+name+'<select id="plan-'+key+'"><option value="">All</option>'+opts(values,planFilters[key])+'</select></label>';
 const values=k=>distinct(rows.map(r=>r.t[k]).filter(Boolean));
 main.innerHTML='<section class="mast"><div><div class="eyebrow">Private course plan</div><h1>What still needs work?</h1>'+
  '<p>Enter the goals in your course outline. Match a worksheet or a source study to each one. Compare your plans across subjects, grades, terms and frameworks.</p>'+
  '<p class="hint">This list counts the goals you enter. It cannot establish official curriculum alignment or proficiency. See <a href="/bb/play/account/#progress">My progress</a> for your saved work.</p></div>'+ink()+'</section>'+
  '<details class="module noprint" id="plan-entry"'+(!rows.length?' open':'')+'><summary>Add course goals</summary>'+
  '<p class="hint">Use one line for each issue or expectation. You can paste a list for the same course and term. Include a code if your guide uses one. Leave out names.</p>'+
  '<form id="plan-form"><div class="fields">'+
  '<label>Framework<input id="target-fw" required list="frameworks" maxlength="70" placeholder="Choose or type a framework"><datalist id="frameworks">'+opts(distinct([...fw,...values('fw')]))+'</datalist></label>'+
  '<label>Course<input id="target-course" maxlength="70" required placeholder="Course name or code"></label>'+
  '<label>Grade<select required id="target-grade"><option value="">Choose a grade</option>'+opts(grades)+'</select></label>'+
  '<label>Subject<select required id="target-subject"><option value="">Choose a subject</option>'+opts(subjects)+'</select></label>'+
  '<label>Term<input id="target-term" required maxlength="30" placeholder="Term, semester or full year"></label></div>'+
  '<label>Issues or expectations<textarea required rows="4" id="target-list" maxlength="42000" placeholder="One goal per line, up to 210 characters each"></textarea></label>'+
  '<div class="row"><button class="go" type="submit">Add to plan</button><span class="hint" role="status" id="plan-feedback"></span></div></form></details>'+
  '<section class="module noprint">'+track()+'<button data-act="plan-export">Download goals only</button> <small>Use Open my file to import a plan or a complete Field Book.</small></section>'+
  '<div class="row results"><h2>My goals</h2><button id="plan-print" class="noprint">Print these goals</button></div>'+
  '<div class="fields noprint plan-filters">'+filter('fw','Framework',values('fw'))+filter('course','Course',values('course'))+filter('term','Term',values('term'))+filter('subject','Subject',values('subject'))+filter('grade','Grade',values('grade').sort((a,b)=>a-b))+
  filter('state','Evidence',['No activity','No work yet','Work recorded'])+
  '<label>Issue, code or keyword<input type="search" id="plan-query" value="'+esc(planFilters.query)+'"></label><button id="reset-plan">Show all goals</button></div>'+
  '<div id="plan-totals" class="plan-totals" role="status"></div><p class="hint">A response or a description of your work counts as recorded. A course link or a checklist tick alone leaves the goal open. The same draft can support several goals.</p>'+
  '<div id="plan-rows"></div>';
 function reset(){for(const key of planFields)planFilters[key]=inPlan(key).value=''}
 function update(){
  for(const key of planFields)planFilters[key]=inPlan(key).value;
  const results=rows.filter(({t,state})=>planFields.every(k=>!planFilters[k]||
    (k==='query'?fold(goalText(t)).includes(fold(planFilters.query)):planFilters[k]===String(k==='state'?state:t[k]))));
  const count=s=>results.filter(r=>r.state===s).length;
  $('plan-totals').innerHTML=[['Goals in view',results.length+' / '+rows.length],...['No activity','No work yet','Work recorded'].map(s=>[s,count(s)])].map(([s,n])=>'<div><strong>'+n+'</strong> '+s+'</div>').join('');
  $('plan-rows').innerHTML=results.map(({t,work,i,state})=>{
   const candidate=cards.find(c=>c.kind==='Worksheet'&&c.grade===t.grade&&c.subject===t.subject);
   const suggested=candidate&&!work.some(w=>w.id===candidate.id);
   return '<article class="module plan-row"><div class="eyebrow">'+esc([t.fw,t.course,t.term,'Grade '+t.grade,t.subject].filter(Boolean).join(' · '))+'</div>'+
    '<h3>'+esc(t.criterion)+'</h3><p><b>'+state+'</b></p>'+
    work.map(({id,n})=>'<p><a data-ref-draft href="'+esc(hrefFor(map.get(id)))+'">'+esc(map.get(id).reference||map.get(id).title)+'</a> · '+(recorded(n)?'Response recorded':'No response')+' · '+esc(n.status)+'</p>').join('')+
    '<div class="noprint">'+(suggested?'<p class="hint">Same grade and subject · <a href="#'+candidate.id+'">'+esc(candidate.title)+'</a>. Check the task before linking it.</p>':'')+
    '<p class="hint">Use Course links on any <a href="#shelf">worksheet</a> or <a href="#sources">linked activity</a> to add it here.</p>'+
    '<button class="textlink" data-forget-goal="'+i+'">Remove goal</button></div></article>'
  }).join('')||'<p class="module">'+(rows.length?'No goals match those filters.':'Add goals above or open a saved plan to begin.')+'</p>'
 }
 for(const key of planFields)inPlan(key).oninput=update;
 $('reset-plan').onclick=()=>{reset();update()};
 $('plan-print').onclick=()=>window.print();
 $('plan-form').onsubmit=ev=>{
  ev.preventDefault();if(!validSession())return discard();
  const values=key=>$('target-'+key).value.trim();
  const report=$('plan-feedback');
  const batch=values('list').split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(criterion=>({grade:Number(values('grade')),subject:values('subject'),course:values('course'),term:values('term'),fw:values('fw'),criterion}));
  if(!batch.length||batch.some(t=>!t.fw||!t.course||!t.term||t.criterion.length>210)){
   report.textContent='Enter the framework, course, term and at least one goal. Limit each line to 210 characters.';return
  }
  const prev=goalList(),next=uniqueGoals([...prev,...batch]);
  if(next.length>20000){report.textContent='This file has reached its limit. Save a copy before starting another plan.';return}
  const keepFields=Object.fromEntries(['fw','course','term','grade','subject'].map(k=>[k,values(k)]));
  goals=next;reset();changed();coverage();
  $('plan-entry').open=true;
  for(const [k,v] of Object.entries(keepFields))$('target-'+k).value=v;
  const added=next.length-prev.length;
  $('plan-feedback').textContent=added+' added · '+(batch.length-added)+' already on the plan.';
  $('target-list').focus()
 };
 $('plan-rows').onclick=e=>{
  const b=e.target.closest('[data-forget-goal]');if(!b)return;
  const row=rows[Number(b.dataset.forgetGoal)];
  if(!row||!confirm('Remove this goal and its links from the plan? All responses and other goals will stay.'))return;
  const keep=t=>goalKey(t)!==goalKey(row.t);
  goals=goals.filter(keep);
  for(const n of Object.values(notes))n.links=n.links.filter(keep);
  changed();coverage()
 };
 update()
}
function renderPractice(c,n){
 if(!c.practice)return;
 const {ask,proof}=c.practice;
 const panel=document.createElement('details');
 panel.className='second noprint';panel.open=!!n.practice;
 panel.innerHTML='<summary>Try a second problem</summary><p class="hint">Use this task for more practice under the same assignment. It earns no extra XP.</p><p class="challenge">'+esc(ask)+'</p><p><b>What to show</b> · '+esc(proof)+'</p>'+
 '<label>My second response<textarea id="practice" rows="5" maxlength="11000"></textarea></label>'+
 '<div class="row"><button data-act="print-practice">Print second problem</button><button data-act="blank-practice">Print a blank copy</button></div>';
 $('answer-print').after(panel);
 const page=document.createElement('section');page.id='second-print';
 page.innerHTML='<p class="eyebrow">Grade '+c.grade+' · '+esc(c.subject)+' · '+esc(c.code)+'</p><h2>'+esc(c.title)+' · Second problem</h2><p class="scene">'+esc(c.scene)+'</p><p class="challenge">'+esc(ask)+'</p><p class="proof"><b>What to show</b> · '+esc(proof)+'</p><p class="hint">Part of the same assignment. Show your own contribution.</p><p class="print" id="second-answer"></p><p class="print" id="second-credit"></p>';
 main.append(page)
}
function printPractice(blank){
 document.body.classList.add('second-copy');displayPrint(blank);window.print()
}

function shelf(mode){
 let src=mode==='sources',f=config[mode],data=cards.filter(c=>pageOf(c)===mode);
 document.title=src?'Linked activities · The Field Book':'The Field Book · Bookworm Burrows';
 main.innerHTML='<div class="mast"><div><div class="eyebrow">'+(src?'16 activities · Across the school':'Grades 1 to 12 · 16 subjects')+'</div><h1>'+(src?'Linked activities':'The Field Book')+'</h1><p>'+(src?'Bring a source, scene or game to your guide. Each activity asks for an original contribution. Agree on a new assignment before reusing earlier work.':'Solve a problem with your character or on your own. Each worksheet offers a second problem for practice. Start at any grade.')+'</p><p class="hint">'+(src?'<a href="#shelf">Browse all 192 grade worksheets</a>':'<a href="#sources">Explore 16 linked activities</a> from Grammar Logic, stories, games and more.')+'</p></div>'+ink()+'</div><div class="filters"><label>Grade<select id="grade"><option value="">All grades</option>'+opts([...new Set(data.map(c=>c.grade))].sort((a,b)=>a-b),f.grade)+'</select></label><label>Subject<select id="subject"><option value="">All subjects</option>'+opts(distinct(data.map(c=>c.subject)),f.subject)+'</select></label><label>Practise<select id="goal"><option value="">Any skill</option>'+opts(distinct(data.map(c=>skills[c.targets])),f.goal)+'</select></label><label>Find a problem<input type="search" id="q" placeholder="Try a word or idea" value="'+esc(f.q)+'"></label><button id="reset">Reset</button></div><div class="row results"><strong id="count" role="status"></strong><a href="#notes">My record ('+marked().length+')</a></div><section class="cards" id="cards" aria-label="Activities"></section><section class="module"><h2>Taking a break?</h2>'+track()+'</section>';
 function update(){
  let found=data.filter(c=>(!f.grade||String(c.grade)===f.grade)&&(!f.subject||c.subject===f.subject)&&(!f.goal||skills[c.targets]===f.goal)&&f.q.trim().toLowerCase().split(/\s+/).every(w=>[c.title,c.subject,c.topic,c.task,c.practice?.ask,c.sourceName,c.code,c.proof,skills[c.targets]].join(' ').toLowerCase().includes(w)));
  if(!src) found.sort((a,b)=>a.grade-b.grade);
  $('count').textContent=found.length+(found.length===1?' activity':' activities');
  $('cards').innerHTML=found.map(c=>'<a class="card" href="#'+c.id+'"><span class="label">Grade '+c.grade+' · '+esc(c.subject)+'</span><h2>'+esc(c.title)+'</h2><p>'+esc(src?c.sourceName:c.scene)+'</p><span class="tail"><span>'+esc(has(notes[slot(c.id)])?notes[slot(c.id)].status+' · ':'')+esc(skills[c.targets])+'</span><span aria-hidden="true">↗︎</span></span></a>').join('')||'<p>No exact match. Try another skill or reset your filters.</p>'
 }
 Object.keys(f).forEach(k=>$(k).oninput=()=>{f[k]=$(k).value;update()});
 $('reset').onclick=()=>{Object.keys(f).forEach(k=>f[k]=$(k).value='');update();$('grade').focus()};update()
}
function record(){
 let records=marked(),shown=records.filter(x=>x[1].status==='Shown').length;
 document.title='My record · The Field Book';
 main.innerHTML='<section class="mast"><div><div class="eyebrow">Private checklist</div><h1>My record</h1><p>'+records.length+' saved in this tab · '+shown+' marked shown by you</p><p>Check <a href="/bb/play/account/">My characters</a> to see saved responses. Ask your guide about credit separately.</p><p><a href="#coverage">Check my course plan and gaps</a></p></div>'+ink()+'</section><section class="module">'+track()+'</section><div class="row results"><h2>My assignments</h2><button class="noprint" id="print-record">Print the list</button></div><div class="row noprint"><label>Framework<select id="fw"><option value="">All frameworks</option>'+opts(distinct(records.flatMap(([_,r])=>r.links.map(t=>t.fw))))+'</select></label><label>Term, course or expectation<input type="search" id="term" placeholder="Search my links"></label></div><div id="record-list"></div>';
 function update(){
  const f=$('fw').value,q=$('term').value.trim().toLowerCase(),links=[];
  for(const [id,v] of records){
   const c=map.get(id),l=v.links.filter(t=>(!f||t.fw===f)&&goalText(t).toLowerCase().includes(q));
   if((f||q)&&!l.length)continue;
   links.push('<article class="module"><div class="label">'+esc(c.subject)+' · Grade '+c.grade+' · '+esc(v.status)+'</div><h3><a data-ref-draft href="'+esc(hrefFor(c))+'">'+esc(c.reference||c.title)+'</a></h3><p>'+esc(skills[c.targets])+' · '+esc(c.topic)+'</p>'+l.map(t=>'<p class="hint">'+esc(goalText(t))+'</p>').join('')+'</article>');
  }
  $('record-list').innerHTML=links.join('')||'<p class="module">No matching work in this tab. <a href="#shelf">Choose a worksheet</a> or open your private file.</p>'
 }
 $('print-record').onclick=()=>window.print();$('fw').oninput=$('term').oninput=update;update()
}
function write(c){
 let n=notes[active]??=empty(),same=cards.filter(v=>v.kind==='Worksheet'&&v.subject===c.subject),prev=same.find(v=>v.grade===c.grade-1),next=same.find(v=>v.grade===c.grade+1);
 document.title=c.title+' · The Field Book';
 main.innerHTML='<nav class="trail"><a href="#'+pageOf(c)+'">← '+(pageOf(c)==='shelf'?'Worksheets':'Linked activities')+'</a><span class="label">'+esc(c.code)+'</span></nav><div class="detail"><article class="sheet"><div class="eyebrow">Grade '+c.grade+' · '+esc(c.subject)+'</div><h1>'+esc(c.title)+'</h1><p class="scene">'+esc(c.scene)+'</p><p class="challenge">'+esc(c.ask)+'</p><p class="proof"><strong>What to show</strong> · '+esc(c.proof)+'</p><p class="hint">Focus on '+esc(skills[c.targets].toLocaleLowerCase())+'.</p><p class="source noprint"><a href="'+esc(c.source)+'" target="_blank" rel="noopener noreferrer">'+esc(c.sourceName)+' ↗︎</a> <small>'+(c.source.startsWith('https:')?'Opens the school website':'Opens in a new tab')+'</small></p><p class="printOnly hint">'+esc(c.sourceName)+' · '+esc(c.source.startsWith('/')?'https://seminarschools.com'+c.source:c.source)+'</p><details><summary>See a worked example</summary><p>'+esc(c.model)+'</p></details><details><summary>Try a harder version</summary><p>'+esc(c.extension)+'</p><p class="hint">Included in this activity. Agree with your guide before starting any separate work.</p></details><p class="printOnly">Example · '+esc(c.model)+'</p><p class="printOnly">Optional challenge · '+esc(c.extension)+'</p><label>My work<textarea id="response" rows="6" maxlength="11000" placeholder="Write here, or describe what you will show on paper or aloud."></textarea></label><p class="print" id="answer-print"></p><label>My contribution or source credit <small>(optional)</small><textarea id="credit" rows="2" maxlength="800" placeholder="For shared work, describe your own part. Use fictional names."></textarea></label><p class="print" id="credit-print"></p><div class="row"><button data-act="print">Print worksheet</button><button data-act="save">Save private file</button><button data-act="keep">Keep for one return</button><button data-act="blank" class="textlink">Print blank</button></div><p class="hint noprint">Work stays in this tab until you save a file or choose to take a copy to your character. Save before reloading.</p><div id="notice" role="status" class="notice"></div></article><aside><section><h2>Bring it to your guide</h2><p>Agree on the task before starting. Online saves are private. Bring the finished work to your guide for any credit.</p><button class="go" data-act="preview">Check my response</button><div id="review" aria-live="polite"></div><p class="hint">You can also show work in person. Your guide checks your contribution.</p></section><section><h2>My checklist</h2><p class="hint">A personal reminder. Your guide confirms credit separately.</p><label>Current step<select id="status">'+opts(progress,n.status)+'</select></label><p><a href="#notes">See my record</a> · <a href="#coverage">My course plan</a></p><button data-act="clear" class="textlink">Clear tab</button></section><section><h2>Course links</h2><p class="hint">Match a course with your guide. One task can meet several goals. Each has its own evidence standard.</p><div id="link-list"></div><div id="planned-match"></div><p class="hint"><a href="#coverage">Plan goals or check gaps</a></p><p class="hint" id="feedback" role="status"></p><details><summary>Add a course or term</summary><label>Framework<select id="framework">'+opts(fw)+'</select></label><label>Course or curriculum<input maxlength="70" id="course"></label><label>Term<input maxlength="30" id="period"></label><label>Issue or expectation<textarea id="criterion" rows="3" maxlength="210"></textarea></label><button data-act="attach">Add link</button></details>'+(c.refs.length?'<details><summary>Check curriculum sources</summary><p class="hint">Possible practice connections. Your teacher decides whether the work meets a local expectation.</p>'+c.refs.map(k=>'<p class="hint"><a target="_blank" rel="noopener noreferrer" href="'+esc(refs[k][2])+'">'+esc(refs[k][0])+' ↗︎</a><br>'+esc(refs[k][1])+'</p>').join('')+'</details>':'')+'</section>'+(prev||next?'<section><h2>Another problem</h2>'+[prev,next].filter(Boolean).map(v=>'<p><a href="#'+v.id+'">Grade '+v.grade+' · '+esc(v.title)+'</a></p>').join('')+'</section>':'')+'</aside></div>';
 if(c.reference){
  const context=document.createElement('div');context.className='bb-source-context';
  const rule=policy[c.sourceKey];
  const label=document.createElement('strong');label.textContent=rule.title+' · '+c.sourceKey;
  const use=document.createElement('span');use.className='bb-source-condition';use.textContent=rule.use+' · '+rule.condition;
  const access=document.createElement('span');access.className='bb-access-note';access.textContent=rule.notice;
  context.append(label,document.createElement('br'),use,document.createElement('br'),access,' All choices share one assignment.');
  main.querySelector('.sheet h1').after(context);
  if(rule.step){
   // Never route a learner to a solution bank or a full teaching pack here.
   main.querySelector('.sheet .source').remove();
   main.querySelector('.sheet .printOnly.hint')?.remove();
   const first=document.createElement('div');
   first.innerHTML='<label>'+esc(rule.step)+'<textarea id="source-step" rows="3" maxlength="1200"></textarea></label><p id="step-print" class="print"></p><p class="hint noprint" role="status" id="step-note"></p>';
   context.after(first);
   const field=$('source-step'),button=main.querySelector('[data-act="preview"]');
   field.value=n.sourceStep||'';
   const refresh=()=>{
    const lock=field.value.trim().length<8;
    const response=$('response');
    if(response.readOnly!==lock){
     // Chromium 138 can leave the editor inert on a read-only to editable
     // transition. Reattach the same node so drafts and handlers survive.
     const label=response.parentNode;
     response.remove();
     response.readOnly=lock;
     label.appendChild(response);
    }
    button.disabled=lock;
    $('step-note').textContent=lock?(rule.attemptFirst?'Record your first attempt before answering. Ask your guide for the problem alone.':'Identify the assigned student passage before answering.')+' Use at least eight characters.':
      (rule.attemptFirst?'Keep answers closed unless your guide releases a comparison after your attempt.':'Use the assigned passage only.');
    for(const d of main.querySelectorAll('.sheet details'))d.hidden=lock;
   };
   field.oninput=()=>{n.sourceStep=field.value;refresh();$('review').replaceChildren();displayPrint();changed()};
   refresh();
  }
 }else if(c.id===resourceId){
  const note=document.createElement('p');note.className='hint';
  note.textContent='You can draft here. To send this work, choose one eligible TR code from the catalogue on the account page. Keep your source with the task.';
  main.querySelector('.sheet h1').after(note);
 }
 renderPractice(c,n);
 for(let key of (c.practice?['response','practice','credit']:['response','credit'])){
  $(key).value=n[key];$(key).oninput=()=>{n[key]=$(key).value;$('review').replaceChildren();if(n.status==='Plan'&&n[key].trim())$('status').value=n.status='Working';displayPrint();changed()}
 }
 $('status').onchange=()=>{n.status=$('status').value;changed()};
 displayPrint();displayLinks()
}
function displayPrint(blank=false){
 let n=notes[active];if(!n||!$('answer-print'))return;
 if($('second-answer')){
  $('second-answer').textContent=blank?'':n.practice;
  $('second-credit').textContent=blank||!n.credit?'':'Contribution or source · '+n.credit;
 }
 if($('step-print'))$('step-print').textContent=blank?'':n.sourceStep||'';
 $('answer-print').textContent=blank?'':n.response;$('credit-print').textContent=blank||!n.credit?'':'Contribution or source · '+n.credit;
}
function displayLinks(){
 $('link-list').innerHTML=notes[active].links.map((t,i)=>'<p class="hint">'+esc(goalText(t))+' <button class="textlink" data-remove="'+i+'">Remove link</button></p>').join('');
 const available=goalList().filter(t=>!notes[active].links.some(l=>goalKey(t)===goalKey(l)));
 const c=map.get(active),match=t=>t.grade===c.grade&&t.subject===c.subject;
 available.sort((a,b)=>Number(match(b))-Number(match(a)));
 const box=$('planned-match');
 box.innerHTML=available.length?'<label>Goal in my plan<select id="planned-choice"><option value="">Choose a goal</option>'+available.map((t,i)=>'<option value="'+i+'">'+esc(goalText(t))+'</option>').join('')+'</select></label><p class="hint" id="selected-goal"></p><button id="use-goal">Link this goal</button>':'';
 if(!available.length)return;
 const selected=()=>available[$('planned-choice').value];
 $('planned-choice').onchange=()=>{$('selected-goal').textContent=selected()?goalText(selected()):''};
 $('use-goal').onclick=()=>{if(selected())addLink(selected());else $('planned-choice').focus()}
}
function addLink(t){
 const links=notes[active].links;
 if(links.length>=20||links.some(k=>goalKey(k)===goalKey(t))){$('feedback').textContent='Already added or list full.';return false}
 const next=uniqueGoals([...goals,t]);
 if(next.length>20000){$('feedback').textContent='Save a copy and start a new plan before adding more goals.';return false}
 goals=next;
 links.push(t);displayLinks();$('feedback').textContent='Added to this tab. Save a private file before leaving.';changed();
 return true
}
function attach(){
 const c=map.get(active),t={fw:$('framework').value,course:$('course').value.trim(),term:$('period').value.trim(),criterion:$('criterion').value.trim(),grade:c.grade,subject:c.subject};
 if(!t.course||!t.criterion)return $('feedback').textContent='Enter a course and a specific goal.';
 if(addLink(t))$('criterion').value=''
}
function message(t){if($('notice'))$('notice').textContent=t}
function download(x,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'}));
 let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function save(){
 if(!validSession())return discard();
 download({format:'bb-study-private-2',entries:Object.fromEntries(marked()),goals:goalList()},'BB-Field-Book-private.json');
 message('Keep this private file for your next visit. It contains your plan and all your drafts from this tab.')
}
function openData(x){
 const valid=(v,max)=>typeof v==='string'&&v.length<=max;
 if(!x||!['bb-study-private-1','bb-study-private-2'].includes(x.format)||!x.entries||Array.isArray(x.entries)||typeof x.entries!=='object')throw Error();
 const target=(t,c)=>{
  // Files predating the planner stored course links under the worksheet itself.
  if(!t||!valid(t.fw,70)||!t.fw.trim()||!valid(t.course,70)||!t.course.trim()||!valid(t.term,30)||!valid(t.criterion,210)||!t.criterion.trim())throw Error();
  const grade=t.grade===undefined?c?.grade:t.grade,subject=t.subject===undefined?c?.subject:t.subject;
  if(!grades.includes(grade)||!cards.some(a=>a.subject===subject))throw Error();
  return {fw:t.fw.trim(),course:t.course.trim(),term:t.term.trim(),criterion:t.criterion.trim(),grade,subject}
 };
 const plan=x.goals===undefined?[]:x.goals;
 if(!Array.isArray(plan)||plan.length>20000)throw Error();
 let fresh={};
 for(const [k,n] of Object.entries(x.entries)){
  const c=map.get(k);
  if(!c||!n||!valid(n.response,11000)||!valid(n.credit,800)||!progress.includes(n.status)||!Array.isArray(n.links)||n.links.length>20)throw Error();
  const practice=n.practice===undefined?'':n.practice;
  if(!valid(practice,11000)||(practice&&!c.practice))throw Error();
  const links=uniqueGoals(n.links.map(t=>target(t,c)));
  const sourceStep=n.sourceStep===undefined?'':n.sourceStep;
  if(!valid(sourceStep,1200)||(sourceStep&&!c.sourceKey))throw Error();
  fresh[k]={response:n.response,sourceStep,practice,credit:n.credit,status:n.status,links}
 }
 const combined=uniqueGoals([...plan.map(t=>target(t)),...Object.values(fresh).flatMap(n=>n.links)]);
 if(combined.length>20000)throw Error();
 return {entries:fresh,goals:combined}
}
function applyFile(entries,plan,request){
 if(request!==openRequest)return;
 if(!validSession()){discard();return}
 if(plan.length>20000){cancelImport();return message('Too many goals to combine. Save your own file first.')}
 cancelImport();
 try{sessionStorage.removeItem(cacheKey)}catch{}
 notes=entries;resetPlan();goals=plan;keeping=false;route();
 message('Private file opened. XP is unchanged. Choose Keep for one return to save this set in the tab.')
}
function chooseImport(file,request){
 const here=Object.fromEntries(marked()),fresh=file.entries;
 if(!Object.keys(here).length&&!goals.length)return applyFile(fresh,file.goals,request);
 const all=uniqueGoals([...goalList(),...file.goals]);
 const conflicts=Object.keys(fresh).filter(k=>Object.hasOwn(here,k)&&has(fresh[k])&&JSON.stringify(here[k])!==JSON.stringify(fresh[k]));
 const incoming=Object.fromEntries(Object.entries(fresh).filter(([,v])=>has(v)));
 const dialog=document.createElement('dialog');
 dialog.id='import-choice';dialog.setAttribute('aria-labelledby','import-title');
 dialog.innerHTML='<h2 id="import-title">Open a private file</h2><p>Only combine drafts that belong to you. Each source edition keeps its own notes. Combining keeps goals from both plans.</p>'+
  '<p>Incoming file · '+Object.keys(incoming).length+' drafts · '+file.goals.length+' goals</p>'+
  (conflicts.length?'<p>These drafts differ. Choose which version to keep when combining the two sets.</p><ul>'+conflicts.map(k=>'<li>'+esc(map.get(k).reference||map.get(k).title)+'</li>').join('')+'</ul>':'')+
  '<div class="row"><button id="combine">'+(conflicts.length?'Combine and keep tab versions':'Combine drafts')+'</button>'+
  (conflicts.length?'<button id="prefer-file">Combine and use file versions</button>':'')+
  '<button class="textlink" id="replace-all">Replace all drafts and goals</button><button class="textlink" id="cancel-import">Cancel</button></div>';
 document.body.append(dialog);
 $('combine').onclick=()=>applyFile({...incoming,...here},all,request);
 if(conflicts.length)$('prefer-file').onclick=()=>applyFile({...here,...incoming},all,request);
 $('replace-all').onclick=()=>{if(confirm('Replace all drafts and goals in this tab with this file? Cancel to save your current drafts first.'))applyFile(fresh,file.goals,request)};
 $('cancel-import').onclick=cancelImport;
 dialog.oncancel=cancelImport;
 dialog.showModal()
}
$('open-file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 cancelImport();const request=openRequest;
 try{
  if(f.size>64000000)throw Error();
  const fresh=openData(JSON.parse(await f.text()));
  if(request!==openRequest)return;
  if(!validSession()){discard();return}
  chooseImport(fresh,request)
 }catch{if(request===openRequest){cancelImport();message('This file cannot be opened as a Field Book. Your drafts are unchanged.')}}
};
function preview(){
 if(!validSession())return discard();
 let n=notes[active],c=map.get(active),out=$('review');
 if(policy[c.sourceKey]?.step&&n.sourceStep.trim().length<8)return message(policy[c.sourceKey].step);
 let text=[n.response.trim(),practiceText(n)?'Second problem\n'+c.practice.ask+'\nWhat to show · '+c.practice.proof+'\n\n'+practiceText(n):'',n.credit.trim()?'My contribution or source\n'+n.credit.trim():''].filter(Boolean).join('\n\n');
 out.innerHTML='<p class="hint">Save your drafts before leaving. Only your chosen text below will travel to the account page in this tab. Leave out personal details. Choose your character and review it again before submission.</p>'+(text?'<label>Text to take<textarea rows="5" id="out" maxlength="12000"></textarea></label><button data-act="send">Take this text</button>':'<p class="hint">Write a response first or open the assignment by itself.</p>')+'<p><a id="direct" href="/bb/play/account/#task='+c.id+'">Open assignment without text</a></p><p id="result" class="hint" role="status"></p>';
 if(text){
  $('out').value=text;
  if(practiceText(n)){
   const notice=document.createElement('p');notice.className='hint';
   notice.textContent='This draft includes the second problem. You can edit the excerpt. Both problems share one assignment.';
   $('out').parentElement.before(notice)
  }
  const remaining=()=>{const over=$('out').value.trim().length+(c.reference?c.reference.length+2:0)-12000;
   $('result').textContent=over>0?'Shorten this excerpt by '+over+' characters before continuing. The complete responses stay in the Field Book.':''};
  $('out').oninput=remaining;remaining();
  if(c.reference){
   const cite=document.createElement('p');cite.className='hint';cite.id='source-to-send';
   cite.textContent='Included with this text · '+c.reference+(n.sourceStep?' · '+n.sourceStep.trim():'');
   $('out').parentElement.before(cite)
  }
 }
 $('direct').onclick=e=>{try{if(sessionStorage.getItem('bb.pending.v1')!==null&&!confirm('Clear the previous text waiting for account review in this tab?')){e.preventDefault();return}sessionStorage.removeItem('bb.pending.v1')}catch{e.preventDefault();$('result').textContent='Tab storage is unavailable. Open My characters in a separate tab or bring a paper copy.'}}
}
function send(){
 if(!validSession())return discard();
 const c=map.get(active),value=$('out').value.trim(),response=(c.reference?c.reference+'\n\n':'')+value;if(response.length>12000)return $('result').textContent='Shorten your work so the source and response fit together.';if(!value)return $('result').textContent='Add some text or continue without it.';
 try{
  let key='bb.pending.v1';
  if(sessionStorage.getItem(key)!==null&&!confirm('Replace the previous text waiting for account review in this tab?'))return;
  const payload=JSON.stringify({id:c.id,response,...(c.sourceKey?{sourceId:c.sourceKey,sourceStep:notes[active].sourceStep.trim()}:{}),who:sessionStorage.getItem('bb.bound.who')||''});sessionStorage.setItem(key,payload);if(sessionStorage.getItem(key)!==payload)throw Error();
  location.assign('/bb/play/account/#task='+c.id)
 }catch{$('result').textContent='Your browser could not carry this text. Copy the selected text or use a paper copy.'}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.remove!=null){notes[active].links.splice(Number(b.dataset.remove),1);displayLinks();changed();return}
 switch(b.dataset.act){
 case 'plan-export':return sharePlan();
 case 'print-practice':return printPractice(false);
 case 'blank-practice':return printPractice(true);
 case 'save':return save();
 case 'keep':return keep();
 case 'open':return $('open-file').click();
 case 'preview':return preview();
 case 'send':return send();
 case 'print':displayPrint();return print();
 case 'blank':displayPrint(true);return print();
 case 'attach':return attach();
 case 'clear':
  if(!confirm('Remove every Field Book draft, course link and planned goal from this tab? Your downloaded files and account stay unchanged.'))return;
  try{if(String(JSON.parse(sessionStorage.getItem('bb.pending.v1')||'null')?.id||'').startsWith('bb-study-'))sessionStorage.removeItem('bb.pending.v1')}catch{}
  try{sessionStorage.removeItem(cacheKey)}catch{}
  keeping=false;cancelImport();notes={};resetPlan();route();message('Field Book drafts cleared from this tab.');break;
 }
});
function route(){
 document.body.classList.remove('second-copy');
 let id=location.hash.slice(1);active=map.has(id)&&!id.includes('@')?slot(id):'';
 const requested=new URLSearchParams(location.search).getAll('source');
 if(id===resourceId&&requested.length&&(requested.length!==1||!Object.hasOwn(titles,requested[0]))){
  active='';document.title='Choose a source · The Field Book';
  const rule=requested.length===1&&Object.hasOwn(policy,requested[0])?policy[requested[0]]:null;
  const prior=rule&&notes[resourceId+'@'+requested[0]];
  const reason=rule?esc(rule.use)+' · '+esc(rule.condition)+(prior?' Your earlier draft stays in your private file. You can save it again.':''):'This reference is unavailable for a source study. Check the title with your guide.';
  main.innerHTML='<section class="module"><h1>Choose a source</h1><p class="bb-source-hold">'+reason+'</p><p><a href="/teacherresources/">Choose another resource</a> or <a data-ref-draft href="?#bb-study-resource">open the general activity</a>.</p><p><a href="#notes">My record</a></p>'+track()+'</section>';
 }else if(active)write(map.get(active));else if(id==='notes')record();else if(id==='coverage')coverage();else shelf(id==='sources'?'sources':'shelf');
 if(focusOnRender){window.scrollTo(0,0);main.focus({preventScroll:true})}
 focusOnRender=true
}
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus()};
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-ref-draft]');
 if(!a||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
 e.preventDefault();history.pushState(null,'',a.href);route()
});
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
window.addEventListener('afterprint',()=>{document.body.classList.remove('second-copy');displayPrint()});
window.addEventListener('pagehide',()=>{cancelImport();if($('review'))$('review').replaceChildren()});
try{
 const stored=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
 sessionStorage.removeItem(cacheKey);
 if(stored&&stored.privacy===privacy&&stored.owner===owner){const loaded=openData(stored);notes=loaded.entries;goals=loaded.goals}
}catch{try{sessionStorage.removeItem(cacheKey)}catch{}}
route()
})();
