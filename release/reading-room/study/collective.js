// The course stays fixed while the learner moves among the questions.
// IDs keep primary and companion readings separate, even when their numbers coincide.
const collection=__COLLECTION__;
const steps=['','Observation','Comprehension','Interpretation','Analysis','Argument','Synthesis','Independent inquiry'];
const support=['','Find one detail you could point out to a partner who has the book open.','Tell the episode in your own words and check the order against the passage.','Choose a word that allows two readings. Which reading does the rest of the sentence support?','Try changing the order, the speaker or a single word. Where does the effect change?','Which line would someone who disagrees with you choose? Give it a place in your answer.','Set the two sources beside each other. What can you explain only when you have both in view?','Write the question you want to investigate and say what evidence might change your mind.'];
let picked='';
const bundle=(n,prior)=>collection[prior?'earlier':'main'][n];
const currentSet=()=>bundle(id,old);
const active=()=>currentSet().find(x=>x.code===picked)||currentSet().find(x=>x.code===course);
const sectionName=(n,prior)=> (prior?'Close reading '+Number(n.slice(1)):'Seminar '+n.toUpperCase())+' · '+lessonLabel(n,prior);
const ownFields={verdict:'inquiryAnswer',citeLine:'inquiryEvidence',recorded:'inquiryDraft',revisionNote:'inquiryRevision',studyDone:'inquiryReviewed'};
const onAnswer=(x=active())=>x.code==='own'?archiveKey(book,id,old,'ENG4U','own'):archiveKey(book,id,old,x.code,'standard');
function readAnswer(field,x=active()){
 const row=work[onAnswer(x)]||{};
 return x.code==='own'?row[ownFields[field]]||'':row[field]||'';
}
function keepAnswer(f,v){
 const x=active(),a=onAnswer(x),obj=work[a]||(a===key?form:{}),name=x.code==='own'?ownFields[f]:f;
 if(f==='recorded'&&obj[name]&&obj[name]!==v){
  let i=1;while(obj[name+'Copy'+i]!==undefined)i++;
  obj[name+'Copy'+i]=obj[name];
 }
 obj[name]=x.code==='own'&&f==='studyDone'?'ready':v;
 if(f==='verdict'||f==='citeLine'){
  delete obj[x.code==='own'?'inquiryReviewed':'studyDone'];
  if($('#readBack'))$('#readBack').hidden=true;
 }
 obj.touched=Date.now();work[a]=obj;
 if(key===a)form=obj;
 saveNow();
}
const pid=b=>b+'.opening.ENG4U';
function ordered(b){
 const items=[];
 for(const prior of [false,true])for(const n of grid(b,prior))for(const x of bundle(n,prior))items.push({n,prior,x});
 return items;
}
function clips(b=book){
 const values=new Set((work[pid(b)]?.pdfChoices||'').split(','));
 return ordered(b).filter(({x})=>values.has(x.uid));
}
function setClips(ids,b=book){
 const target=pid(b),obj=work[target]||(target===key?form:{});
 const source=new Set(ids);
 const val=ordered(b).filter(({x})=>source.has(x.uid)).map(({x})=>x.uid).join(',');
 if(val)obj.pdfChoices=val;else delete obj.pdfChoices;
 if(Object.keys(obj).length)work[target]=obj;else delete work[target];
 if(key===target)form=obj;
 saveNow();
 const choose=new Set(val.split(','));
 $$('[data-clip]').forEach(t=>t.checked=choose.has(t.dataset.clip));
 $$('[data-howmany]').forEach(t=>t.textContent=String(source.size));
}
function choiceBox(x,checked){
 return '<label class="snip"><input type="checkbox" data-clip="'+x.uid+'" aria-label="Include question '+x.ix+' in my custom PDF"'+(checked?' checked':'')+'><span>Add to PDF</span></label>';
}
function questionList(){
 const set=currentSet(),sel=active(),picks=new Set(clips().map(r=>r.x.uid));
 let last=0;
 return '<div class="gather"><p>Choose any question. Your course sets the suggested starting point, and you can keep a separate answer to each question.</p>'+
 set.map(x=>{
  const head=last!==x.rank?'<h3 class="stepName" data-tone="'+x.rank+'">'+steps[x.rank]+'</h3>':'';
  last=x.rank;
  return head+'<article class="stepRow'+(x===sel?' now':'')+'"><button type="button" data-take="'+x.code+'" aria-pressed="'+(x===sel)+'"><span class="num">'+pad(x.ix)+'</span><span><span class="qcode">'+esc(x.label)+(x.code===course?' · Your course':'')+(readAnswer('verdict',x).trim()?' · Draft':'')+'</span><span class="words">'+esc(x.text)+'</span></span></button>'+choiceBox(x,picks.has(x.uid))+'</article>'
 }).join('')+'<button type="button" class="outline" data-volume="print">PDF options</button></div>';
}
function ribbon(){
 const set=currentSet(),x=active(),recommended=set.find(r=>r.code===course);
 const lower=set.filter(r=>r.rank<x.rank).at(-1),higher=set.find(r=>r.rank>x.rank);
 const other=set.find(r=>r.rank===x.rank&&r.ix>x.ix)||set.find(r=>r.rank===x.rank&&r.ix<x.ix);
 const jump=(p,label)=>p?'<button type="button" class="qjump" data-take="'+p.code+'">'+label+'</button>':'';
 return '<div class="railTop" data-tone="'+x.rank+'"><strong>'+steps[x.rank]+'</strong><span>'+x.label+(x.code===course?' · Your course':'')+'</span></div>'+
 '<div class="rainRail" role="group" aria-label="Questions from easiest to hardest">'+set.map(t=>'<button type="button" class="railPin" data-tone="'+t.rank+'" data-take="'+t.code+'" aria-pressed="'+(t===x)+'" aria-label="'+esc('Question '+t.ix+' · '+steps[t.rank]+' · '+t.label+(t.code===course?' · Recommended':'')+'. '+t.text)+'" title="'+esc(t.text)+'">'+t.ix+(t===recommended?'<span aria-hidden="true"></span>':'')+'</button>').join('')+'</div>'+
 '<div class="railLinks">'+jump(lower,'← Easier')+jump(other,'Another at this level')+jump(higher,'Harder →')+(x!==recommended?jump(recommended,'Back to '+course):'')+'</div>';
}
function switchQuestion(code,move=false){
 if(book==='f'||!$('#coreAsk'))return;
 picked=currentSet().some(v=>v.code===code)?code:course;
 const x=active(),box=$('#range');
 if(move)box.open=false;
 $('#coreAsk').textContent=x.text;
 $('#rankNav').innerHTML=ribbon();
 $('#allAnswers').innerHTML=box.open?questionList():'';
 $('#activeLabel').textContent='Question '+x.ix+' of '+currentSet().length;
 $('#pickForPDF').innerHTML=choiceBox(x,clips().some(v=>v.x===x));
 $('#questionSupport').innerHTML='<p>'+esc(support[x.rank])+'</p>'+(x.url?link(x.url,x.label+' · '+esc(x.ref)):'<p>Choose evidence for your own question. The course guide below explains the suggested question.</p>');
 $('#respondHere').textContent=x.text;
 const c=$('.claim');
 for(const f of ['citeLine','verdict','revisionNote'])c.querySelector('[data-field='+f+']').value=readAnswer(f);
 $('#sealed').textContent=readAnswer('recorded');$('#sealed').hidden=!readAnswer('recorded');
 $('#readBack').hidden=!readAnswer('studyDone');
 const label=c.querySelector('[data-field=verdict]').parentElement;
 label.firstChild.textContent=x.code==='own'?'My question and how I would investigate it':'My answer';
 for(const el of document.querySelectorAll('.spheres .s0')){el.setAttribute('aria-label','Return to '+x.label+' question');el.querySelector('span:last-child').textContent=x.code==='own'?'Inquiry':'English · '+x.code}
 if(move){
  $('#coreAsk').focus({preventScroll:true});
  $('#rankNav').scrollIntoView({block:'start'});
 }
}
function setupPath(){
 const h=$('#coreAsk');
 if(!h||book==='f')return;
 const params=new URLSearchParams(local?location.hash.slice(1):location.search);
 h.previousElementSibling.outerHTML='<div class="pageLine"><span id="activeLabel"></span><button type="button" data-volume="answer">Answer this question '+icon('arrow',14)+'</button></div><div id="rankNav"></div>';
 h.insertAdjacentHTML('afterend','<div class="questionActions"><details id="range"><summary>All 10 questions, easiest to hardest</summary><div id="allAnswers"></div></details><details id="helpStep"><summary>Where can I start?</summary><div id="questionSupport"></div></details><div id="pickForPDF"></div></div>');
 $('.claim').insertAdjacentHTML('afterbegin','<div class="backQuestion"><p id="respondHere"></p><button type="button" data-volume="browse">Choose another question</button></div>');
 const panel=$('#range');
 panel.ontoggle=()=>{if(panel.open)$('#allAnswers').innerHTML=questionList()};
 switchQuestion(params.get('try')||course);
 if(params.get('all')==='1'){panel.open=true;$('#allAnswers').innerHTML=questionList()}
}
function printLink(b,which,klass='action'){
 const all=which==='complete',name=b+'-'+which+'.pdf';
 const src=window.collectivePDF?window.collectivePDF(name):'../workshop/print/'+name;
 return '<a class="'+klass+' withicon" data-paper="'+which+'" href="'+src+'" download="'+slug[b]+'-'+which+'.pdf">'+icon('down')+(all?'Complete PDF':which+' PDF')+'</a>';
}
function mountVolume(){
 if(book==='f'||!$('#course'))return;
 const toolbar=$('#course').closest('label').parentElement;
 if(toolbar.dataset.bound)return;
 toolbar.dataset.bound='1';
 const previous=toolbar.querySelector('a[download$="-ENG4U.pdf"],a[href*="/pdf/"]');
 if(previous){previous.textContent=embedded?'Earlier PDF':'Earlier course PDF';previous.classList.add('oldEdition');previous.hidden=true}
 const browserPrint=toolbar.querySelector('[data-action=print]');if(browserPrint)browserPrint.hidden=true;
 const main=toolbar.querySelector('label');
 main.insertAdjacentHTML('afterend',printLink(book,course)+'<button class="plain withicon" type="button" data-volume="print">PDF options</button>');
 if(!id){
  const welcome=document.createElement('section');welcome.className='frontCourse';
  welcome.innerHTML='<div><span class="tiny">One workbook · All nine courses</span><p>Your course sets the questions in your PDF, while each reading lets you try all ten, from a first observation to an inquiry of your own.</p></div>';
  const spot=$('#firstFrame');spot.before(welcome);
  const picker=document.createElement('div');picker.className='tools orderTools';welcome.append(picker);
  for(const el of [main,toolbar.querySelector('[data-paper]'),toolbar.querySelector('[data-volume]')])picker.append(el);
  const a=document.createElement('button');a.className='plain withicon';a.type='button';a.dataset.volume='contents';a.innerHTML='Table of contents '+icon('arrow',15);picker.append(a)
 }
 setupPath();
}
function paperDialog(){
 const chosen=clips(),items=ordered(book);
 const earlier=$('a.oldEdition');
 const more=earlier?'<a class="plain withicon" href="'+earlier.href+'" '+(earlier.download?'download="'+esc(earlier.download)+'"':'target="_blank" rel="noopener"')+'>Earlier '+course+' PDF</a>':'';
 const main=items.filter(p=>!p.prior).length/10;
 modal('PDF options','<p class="tiny">'+esc(title(book))+'</p><div class="printMenu"><section><h3>My course</h3><p>'+course+' · One recommended question for each of the '+main+' seminars and 12 close readings.</p>'+printLink(book,course)+'</section><section><h3>Complete workbook</h3><p>Every question, including independent inquiries and the final readings. Save this edition for planning if you’re still reading the book.</p>'+printLink(book,'complete','outline')+'</section></div>'+
 '<section class="customArea"><h3>My selection <span data-howmany>'+chosen.length+'</span></h3><p>Use “Add to PDF” beside questions in any reading. The selection follows the order of the book and keeps your answers private.</p><div class="flex">'+(id?'<button type="button" class="outline" data-volume="include">Add this reading</button>':'')+'<button type="button" class="outline" data-volume="section">Add '+course+' questions</button><button type="button" class="plain" data-volume="empty">Clear selection</button></div>'+
 '<div id="pickedList"></div><p role="status" id="pdfStatus"></p><button type="button" class="action" data-volume="download" '+(chosen.length?'':'disabled')+'>Download custom PDF</button></section><div class="oldTools">'+more+(!embedded?link(pdfURL(book,!old),'Earlier '+(!old?'close readings':'seminars')+' PDF','plain withicon'):click('print','Print current page','plain withicon'))+galleryLink(book)+pdfCompanion()+'</div>');
 refreshPicks();
}
function refreshPicks(){
 const r=$('#pickedList');if(!r)return;
 const rows=clips();
 const sections=new Map();
 for(const v of rows){
  const k=sectionName(v.n,v.prior);
  if(!sections.has(k))sections.set(k,[]);
  sections.get(k).push(v.x);
 }
 r.innerHTML=[...sections].map(([name,items])=>'<div class="chosenTitle">'+esc(name)+'</div>'+items.map(x=>'<label><input type="checkbox" checked data-remove="'+x.uid+'"><span>Q'+x.ix+' · '+x.label+' · '+steps[x.rank]+'</span></label>').join('')).join('');
 $('#pdfStatus').textContent=rows.length?'Your PDF includes '+rows.length+(rows.length===1?' question.':' questions.'):'Add a question to start your selection.';
 $('[data-volume=download]').disabled=!rows.length;
}
document.addEventListener('change',e=>{
 const el=e.target;if(!el.matches('[data-clip],[data-remove]'))return;
 const u=el.dataset.clip||el.dataset.remove;
 setClips([...clips().map(v=>v.x.uid).filter(x=>x!==u),...(el.checked?[u]:[])]);
 if(el.dataset.remove)refreshPicks()
});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button[data-take],button[data-volume]');if(!btn||book==='f')return;
 if(btn.dataset.take){switchQuestion(btn.dataset.take,true);return}
 const pickedIds=()=>clips().map(v=>v.x.uid);
 switch(btn.dataset.volume){
 case 'answer':$('.claim [data-field=verdict]').focus();break;
 case 'browse':$('#range').open=true;$('#range summary').focus();break;
 case 'contents':$('#contents').scrollIntoView();$('.tabs button').focus({preventScroll:true});break;
 case 'print':paperDialog();break;
 case 'include':setClips([...pickedIds(),...currentSet().map(x=>x.uid)]);refreshPicks();break;
 case 'section':setClips([...pickedIds(),...ordered(book).filter(v=>v.x.code===course).map(v=>v.x.uid)]);refreshPicks();break;
 case 'empty':setClips([]);refreshPicks();break;
 case 'download':downloadSelection(btn);break;
 }
});
