// Invitations and essays share each course's existing opening notebook.
const preReading=__INVITATIONS__,essayTexts=__ESSAYS__;
const sunStudy=__SUN_TRADITIONS__;
const studyRoots={p:'lifeofpi',k:'klara'};
function studyParams(){
 const v=new URLSearchParams(local&&location.hash.startsWith('#b=')?location.hash.slice(1):location.search);
 if(local)return v;
 const [rootName,part,level,track]=location.pathname.split('/').filter(Boolean);
 const short=Object.keys(studyRoots).find(k=>studyRoots[k]===rootName);
 const guided=rootName==='modules'&&part==='novelstudy'&&Object.keys(studyRoots).find(k=>slug[k]===level);
 const canonical=rootName==='modules'&&part==='novels'&&Object.keys(slug).find(k=>slug[k]===level);
 const active=short||guided||canonical;
 if(active)v.set('b',active);
 if(!document.querySelector('base')){
  const base=document.createElement('base');
  base.href='/modules/novels/'+slug[initial]+'/';
  document.head.prepend(base);
 }
 const skip=document.querySelector('a.skip');
 if(skip)skip.href=location.pathname+location.search+'#main';
 if(!short&&!guided)return v;
 if(short==='k'&&part==='sun')v.set('theme','sun');
 const pathCourse=short&&(track||level||part||'').toUpperCase();
 if(!v.has('c')&&valid(D.courses,pathCourse))v.set('c',pathCourse);
 if(['lesson','s','invite','essay'].some(k=>v.has(k)))return v;
 if(short&&part==='start')v.set('lesson',list(active)[0]);
 else if(short&&part==='reading')v.set('lesson',list(active)[Number(level)-1]);
 else if(short&&part==='close')v.set('s',level);
 else {
  v.set(short&&part==='essay'?'essay':'invite','1');
  if(part==='own')v.set('try','own');
 }
 return v;
}
const studyView=()=>book==='f'||id?'':studyParams().get('invite')==='1'?'invite':studyParams().get('essay')==='1'?'essay':'';
const moduleShelf=()=>link('https://seminarschools.com/modules/','Find more modules '+icon('arrow',15),'plain withicon');
function studyURL(view,c=course){
 if(view==='invite'&&sunActive())return sunPath(c);
 if(!local&&view&&studyRoots[book])return '/'+studyRoots[book]+'/'+(view==='essay'?'essay/':'')+c.toLowerCase()+'/';
 const p=new URLSearchParams();if(local)p.set('b',book);if(view)p.set(view,'1');p.set('c',c);return bookURL(book,p)
}
const studyLink=(view,label,cls='plain withicon')=>'<a data-study="'+view+'" class="'+cls+'" href="'+esc(studyURL(view))+'">'+label+'</a>';
function enterStudy(view,c=course){
 if(recording){msg('Stop your recording before moving.');return}
 if($('#drawer')?.open)$('#drawer').close();
 history.pushState(null,'',studyURL(view,c));tab='read';render();window.scrollTo(0,0);$('#main').focus({preventScroll:true});
}
function invitePaper(c){
 const name=book+'-invite-'+c+'.pdf',src=window.collectivePDF?window.collectivePDF(name):'../workshop/print/'+name;
 return '<a class="withicon '+(c==='complete'?'plain':'outline')+'" data-invite-paper="'+c+'" href="'+esc(src)+'" download="'+slug[book]+'-before-reading-'+c+'.pdf">'+icon('down',15)+(c==='complete'?'All levels PDF':c+' PDF')+'</a>'
}
const paperChoices=()=>sunActive()?sunPDF(course)+sunPDF('complete'):invitePaper(course)+invitePaper('complete');

// The printed sheets and this optional notebook use the same ordered panels.
// Keep the earlier invitations and the independent paths intact.
const illustratedPages=__ILLUSTRATED_PAGES__;
function pageLinks(){
 const meta=illustratedPages.books[book];
 const section=(path,label,kind,cls)=>'<a class="withicon '+cls+'" data-page-pdf="'+kind+'" href="/'+esc(path)+'" download="'+slug[book]+'-'+esc(kind==='pair'?meta.pair.join('-'):kind==='all'?'all-courses':course)+'.pdf">'+icon('down',15)+esc(label)+'</a>';
 return section(meta.base+'/'+course.toLowerCase()+'/introduction.pdf',course+' PDF','course','outline')+
        section(meta.paired,meta.pair.join(' + ')+' PDF','pair','plain')+
        section(meta.base+'/introduction.pdf','All 9 courses PDF','all','plain');
}
function illustratedEntry(){
 const meta=illustratedPages.books[book],page=meta.pages[course];
 if(local||!page)return '';
 const section=page.panels.map(([name,heading,lead,first,second,help],idx)=>{
  const [src,credit,by,alt,url]=illustratedPages.art[name];
  const image='<figure><a href="/modules/novels/'+esc(src)+'" target="_blank" rel="noopener" aria-label="Enlarge '+esc(credit)+'"><img loading="lazy" src="/modules/novels/'+esc(src)+'" alt="'+esc(alt)+'"></a><figcaption>'+link(url,esc(credit)+' · '+esc(by))+'</figcaption></figure>';
  const questions=[first,second].map((text,n)=>{
   const number=idx*2+n+1;
   return '<li><p>'+esc(text)+'</p>'+detail('Add a notebook entry',field('illustrated'+number,'Optional notes for question '+number,3,'Use My notebook to save a copy before you leave. On a private device, you can also choose Save on this browser.'))+'</li>';
  }).join('');
  const content='<section class="paperScene">'+image+'<div><h3>'+esc(heading)+'</h3><p>'+esc(lead)+'</p><ol start="'+(2*idx+1)+'">'+questions+'</ol><p class="paperTry">'+esc(help)+'</p></div></section>';
  return idx?detail('Reveal the second picture and questions 3 and 4',content,'class="paperReveal"'):content;
 }).join('');
 const ref=preReading[book].questions.find(x=>x.code===course);
 const guide=page.guide.replace('cover everything below the line between the pictures','leave the second picture closed').replace('cover the lower half of this page','leave the second picture closed');
 return detail('Explore four illustrated questions · '+esc(course),
  '<div class="paperBody"><p>'+esc(page.intro)+'</p><p>'+esc(guide)+'</p>'+section+
  '<h3>Back to your notebook</h3><p>'+esc(page.return)+'</p>'+
  '<p>As you read, choose your own homework from the table of contents. You can skip any module and work without signing in.</p>'+
  '<div class="flex">'+studyLink('','Table of contents')+moduleShelf()+link(ref.url,esc(course)+' · Ontario Reading '+esc(ref.ref))+'</div></div>','class="paperStudy"');
}

function firstActivity(code){
 const d=preReading[book],row=d.questions.find(x=>x.code===code),o=row.opening;
 const left=$('#firstFrame .firstTop>div'),reply=$('#firstFrame .firstReply'),source=left.querySelector('.sourceRow');
 left.classList.add('openingGuide');
 left.querySelector('.ticket').textContent='01   /   '+(code==='own'?'Open inquiry':code)+'   /   Before you read';
 left.querySelector('h2').textContent=o.title;
 const lead=left.querySelector('p');
 lead.className='openingLead';lead.textContent=o.lead;
 lead.insertAdjacentHTML('afterend','<p class="openingTask">'+esc(o.task)+'</p><p class="pencilNote"><strong>Your first entry on paper</strong> '+esc(o.evidence)+'</p>'+detail('A way to begin','<p>'+esc(o.support)+'</p>'));
 if(book==='k')source.remove();
 else source.querySelector('details p').textContent='Archaeologists found burned bone and plant ash in a layer about a million years old. Where you sat and what you might have said at dawn belong to our imagined scene, since the remains cannot tell us what anyone believed.';
 const label=reply.querySelector('label');
 label.firstChild.textContent='Optional online copy of my notebook entry';
 if(code==='own'){
  const input=label.querySelector('textarea');
  input.dataset.field='ownOpening';input.value=form.ownOpening||'';
  const earlier=$('#myFrame');earlier.textContent=form.ownOpening||'';earlier.hidden=!form.ownOpening;
 }
 return o;
}
function voicePanel(o){
 const quote=o.quote;
 return '<aside class="readingVoice"><blockquote>“'+esc(quote.text)+'”</blockquote>'+link(quote.url,esc(quote.by))+'<p>'+esc(quote.ask)+'</p></aside>';
}
function homeworkText(d){
 return '<section class="homeworkSteps"><h3>Choose your own homework</h3>'+d.notebook.map(t=>'<p>'+esc(t)+'</p>').join('')+'</section>';
}
function invitationHome(){
 if(book==='f')return;
 if(id){
  if(old?id===book+'12':id===(book==='k'?'k46':'p18')){
   $('#main').insertAdjacentHTML('beforeend','<section class="essayExit"><span class="ticket">After the last chapter</span><p>'+esc(essayTexts[book].opening)+'</p>'+studyLink('essay','Essay workshop '+icon('arrow'),'action withicon')+'</section>');
  }
  return;
 }
 if(!$('#firstFrame')||$('#welcomeStudy'))return;
 if(!$('#firstFrame .openingGuide')){
  const o=firstActivity(course);
  $('#firstFrame .firstReply').insertAdjacentHTML('beforebegin',voicePanel(o));
  $('#firstFrame .firstReply').insertAdjacentHTML('afterend',homeworkText(preReading[book]));
 }
 if(book==='k'&&!local&&!$('.sunSwitch'))$('#firstFrame').insertAdjacentHTML('beforebegin',sunSwitch(false));
 const primary=$('.hero .flex');
 const open=primary.querySelector('[data-action=openPage]');
 if(open){open.outerHTML=studyLink('invite','Before you read '+icon('arrow'),'action withicon')}
 else primary.insertAdjacentHTML('beforeend',studyLink('invite','Before you read'));
 $('.firstReply').insertAdjacentHTML('beforeend','<div class="flex prePanel">'+studyLink('invite','All 10 pre-reading questions '+icon('arrow',15))+invitePaper(course)+'</div>');
 const prev=$('.tabs [data-action=essay]');
 if(prev){prev.outerHTML=studyLink('essay','Essay &amp; project','tab')}
}
function introQuestion(code){
 const all=preReading[book].questions,item=all.find(x=>x.code===code)||all.find(x=>x.code===course),i=all.indexOf(item);
 const region=$('#starterReply');
 for(const bt of $$('[data-start]'))bt.setAttribute('aria-pressed',String(bt.dataset.start===item.code));
 region.innerHTML='<p class="ticket">'+steps[item.rank]+' · '+(item.code==='own'?'Open inquiry':item.code)+(item.code===course?' · Suggested':'')+'</p><h3 id="inviteQuestion" tabindex="-1">'+esc(item.text)+'</h3>'+field('pre'+item.code,item.code==='own'?'My question and how I could test it':'My response',3)+
 '<div class="secondLook"><p>'+esc(item.further)+'</p>'+field('more'+item.code,'What I would add or reconsider',2)+'</div><div class="flex">'+(item.url?link(item.url,esc(item.code+' · '+item.ref)):'')+(item.code===course?'':(item.code==='own'?'':'<a class="plain" data-new-opening="'+item.code+'" href="'+esc(studyURL('invite',item.code))+'">Try the '+item.code+' opening</a>')+'<button type="button" data-suggest>Return to '+course+'</button>')+'</div>';
}
function renderIntro(){
 key=book+'.opening.'+course;form=work[key]||{};
 const d=preReading[book],p=book==='p',params=studyParams(),all=params.get('all')==='1',first=list(book)[0];
 if(sunActive())return renderSun(params);
 document.title='Before you read · '+title(book)+' · Seminar Schools';
 $('#main').innerHTML='<article class="studyDoor" id="welcomeStudy"><header class="starterHead"><div><span class="ticket">Before you read · '+D.books[book][1]+'</span><h1>'+info[book].name+'</h1></div><div class="tools">'+courses()+(p&&!local?pageLinks():paperChoices())+'</div></header>'+
 (book==='k'&&!local?sunSwitch(false):'')+(p&&!local?illustratedEntry():'')+invitation(book)+
 '<section class="starterChoice" id="chooseLevel"><span class="ticket">02 &nbsp; / &nbsp; Choose a question</span><h2>'+ (p?'How much can you see in a gesture?':'What would you put under the photograph?')+'</h2>'+
 '<p>You can explore any of these questions in your paper notebook, beginning with the suggestion for '+course+' or following the colours from a detail in the picture to a question of your own.</p>'+
 '<div class="rainRail" role="group" aria-label="Pre-reading questions from easiest to hardest">'+d.questions.map((x,i)=>'<button type="button" class="railPin" data-tone="'+x.rank+'" data-start="'+x.code+'" aria-label="'+esc((i+1)+' · '+steps[x.rank]+' · '+(x.code==='own'?'Open inquiry':x.code))+'">'+(i+1)+'</button>').join('')+'</div>'+
 '<div id="starterReply" aria-live="polite"></div>'+detail('Compare all 10 questions',d.questions.map((q,i)=>'<button type="button" class="allBefore" data-choose-intro="'+q.code+'"><b>'+pad(i+1)+' · '+(q.code==='own'?'Open inquiry':q.code)+'</b><span>'+esc(q.text)+'</span></button>').join(''),all?'open':'')+'</section>'+
 '<section class="echoFrame"><span class="ticket">03 &nbsp; / &nbsp; '+(p?'On the air':'Across the threshold')+'</span><h2>'+(p?'Who is listening now?':'What changes on the other side of the glass?')+'</h2><p>'+esc(d.make)+'</p>'+field('preExperiment',p?'My two lines and the pause I heard':'What I had to invent for the second panel',3)+detail('Try a harder version','<p>'+esc(d.harder)+'</p>')+'</section>'+
 (p&&!local?'<div class="suppPapers"><b>More pre-reading activities</b>'+paperChoices()+'</div>':'')+
 '<section class="nextBook"><span class="ticket">When you open the book</span><p>'+esc(d.return)+'</p><div class="flex">'+goButton(first,'First seminar · '+esc(lessonLabel(first))+' '+icon('arrow'),'action withicon')+studyLink('','Table of contents')+moduleShelf()+'</div><p class="note">When you open the novel, leave space beside your first notebook entry for a passage that makes you reconsider it. Include the page or chapter so that your teacher can read it with you.</p></section></article>';
 const reply=$('.firstReply'),keep=reply.querySelector('[data-action=keepFrame]');
 const choice=params.get('try')==='own'?'own':course;
 const o=firstActivity(choice),left=$('#welcomeStudy .openingGuide');
 left.insertAdjacentHTML('beforeend',homeworkText(d));
 const img=embedded?window.inviteImages[book]:'../workshop/'+d.image;
 const artCards=d.plates.map((art,i)=>'<button class="artCard" type="button" data-art-open="'+i+'" aria-label="Enlarge '+esc(art.title)+'"><img src="'+esc(collectiveImage(art.file))+'" alt="'+esc(art.alt)+'"><span>'+esc(art.title)+'</span></button>').join('');
 const views=p?['Without the title','With the title']:['The whole shop','The doorway'];
 const toggle=views.map((name,i)=>'<button type="button" data-perspective="'+i+'" aria-pressed="'+(!i)+'">'+name+'</button>').join('');
 left.insertAdjacentHTML('afterend','<div class="artColumn"><figure class="preImage"><button type="button" data-preview-image aria-label="Enlarge the '+(p?'print':'photograph')+'"><img src="'+img+'" alt="'+esc(d.alt)+'">'+icon('lens')+'</button><figcaption><div class="viewButtons" role="group" aria-label="Change the view">'+toggle+'</div><div class="artCredit" aria-live="polite"></div></figcaption></figure><div class="artStrip">'+artCards+'</div>'+voicePanel(o)+'</div>');
 const prompts=p?['As you look at the man’s hands, what would you say he is doing?','When you read the title, which word in your description would you be tempted to change?']:['What does the shop window lead you to imagine about the girl in the doorway?','Now that the shop window is out of sight, which part of your first impression seems hardest to defend?'];
 const showView=i=>{
  const fig=$('.preImage');
  fig.classList.toggle('doorOnly',!p&&i===1);
  fig.querySelector('img').alt=!p&&i?'A closer view of the girl in the doorway, with the shop window hidden.':d.alt;
  fig.querySelector('.artCredit').innerHTML='<p>'+esc(prompts[i])+'</p>'+(p&&!i?'':link(d.url,esc(d.source))+' · ')+esc(d.credit);
  for(const bt of $$('[data-perspective]'))bt.setAttribute('aria-pressed',String(Number(bt.dataset.perspective)===i));
 };
 for(const bt of $$('[data-perspective]'))bt.onclick=()=>showView(Number(bt.dataset.perspective));
 showView(0);
 $('#nextFrame').insertAdjacentHTML('beforebegin','<div class="artQuestions">'+d.plates.map((v,i)=>'<section><h3>'+esc(v.title)+'</h3><p>'+esc(v.ask)+'</p>'+link(v.url,esc(v.credit))+'</section>').join('')+'</div><div class="reconsider"><p>'+esc(d.rethink)+'</p>'+field('preRevision','What I see differently now',2)+'</div>');
 const firstBox=$('#welcomeStudy .firstTop');
 firstBox.insertAdjacentElement('afterend',reply);
 const common=detail('The shared opening for all courses','<p>'+esc(d.lead)+'</p><p>'+esc(d.task)+'</p><p>'+esc(d.easier)+'</p>');
 reply.insertAdjacentHTML('afterend',common);
 reply.insertAdjacentHTML('afterbegin','<p class="digitalAside">If you would like a digital copy as well, you can type here and export your notes from My notebook. Your teacher will check the page you bring to class.</p>');
 if(choice==='own')keep.setAttribute('data-own-first','true');
 if(choice!=='own'&&form.initialEntry)reply.insertAdjacentHTML('beforeend',detail('My first version','<blockquote>'+esc(form.initialEntry)+'</blockquote>'));
 keep.innerHTML='Keep my first impression '+icon('arrow',16);
 introQuestion(choice);
}
function essayMaterial(){
 const saved=[];
 for(const [k,v] of Object.entries(work)){
  const [b,c,n,variant]=k.split('.');
  if(b!==book)continue;
  if(c==='opening'){
   const pre=[...preReading[b].questions.flatMap(t=>[['pre'+t.code,t.text],['more'+t.code,t.further]]),['ownOpening','My independent opening'],['preRevision',preReading[b].rethink],['preExperiment',preReading[b].make],['begin','Earlier opening note']];
   const panels=illustratedPages.books[b]?.pages[n]?.panels;
   if(panels)panels.forEach((pair,i)=>pre.push(['illustrated'+(2*i+1),pair[3]],['illustrated'+(2*i+2),pair[4]]));
   if(b==='k')pre.push(['sunDraft','Sun traditions · First entry'],['sunReturn','Sun traditions · Second reading'],['sunOwnDraft','Sun traditions · My question'],['sunOwnReturn','Sun traditions · Revised question']);
   if(v.initialEntry&&v.initialEntry!==v[frameKey(b)])pre.unshift(['initialEntry','My first version']);
   for(const [name,label] of pre)if(v[name]?.trim())saved.push(detail(esc(n+' · '+label),'<blockquote>'+esc(v[name])+'</blockquote>'));
   continue;
  }
  const prior=!isNaN(n),which=prior?b+pad(n):n,qs=bundle(which,prior);
  if(!qs)continue;
  const answer=qs.find(t=>t.code===c),bits=[];
  if(v.essayPlan)bits.push('<p>Question I kept · '+esc(v.essayPlan)+'</p>');
  if(v.verdict||v.citeLine||v.answer)bits.push('<p>'+esc(variant==='standard'?answer?.text:labels[variant])+'</p>');
  if(v.inquiryAnswer||v.inquiryEvidence)bits.push('<p>'+esc(qs.at(-1).text)+'</p>');
  for(const prop of ['citeLine','verdict','revisionNote','inquiryEvidence','inquiryAnswer','inquiryRevision','answer','first','notea','noteb']){
   if(v[prop]?.trim())bits.push('<blockquote>'+esc(v[prop])+'</blockquote>');
  }
  if(bits.length)saved.push(detail(esc(c+' · '+sectionName(which,prior)+' · '+labels[variant]),bits.join('')+goButton(which,'Reread this passage','plain',b,prior,variant,c)));
 }
 return saved.join('')||'<p>As you leaf through your paper notebook, mark two pages that pull your first idea in different directions and bring them to the discussion.</p>'
}
function renderEssay(){
 key=book+'.opening.'+course;form=work[key]||{};
 const d=essayTexts[book],notes=deepEntry(book),pi=book==='p';
 const prompts=[...d.questions,info[book].essay];
 const kept=[...new Set(Object.entries(work).filter(([k,v])=>k.startsWith(book+'.')&&v.essayPlan).map(([k,v])=>v.essayPlan))];
 const guide={ESLDO:'Try “At first I thought … because …”. When you reach the second passage, explain which word changed your mind.',ENG2P:'Describe what you saw in the first scene, then show how the second scene changes the picture.',ENG2D:'Choose one word or image that returns. What can it mean the second time that it could not mean the first?',ENG3E:'Imagine recommending one of the two passages to a reader. Explain why that passage might be misleading on its own.',ENG3C:'Write for a reader who agrees with your first paragraph. What detail could persuade that reader to reconsider?',ENG3U:'Where does the narrator let you see more than a character knows? Explain what that difference costs the character or the reader.',ENG4E:'Suppose a class could read only one of the scenes. Make a case for your choice and explain what the class would lose.',ENG4C:'Compare how the speakers earn their listeners’ trust. Give a reader who doubts your comparison a fair hearing.',ENG4U:'Build the strongest rival reading you can from the same passages. Where does a particular word, silence or shift of perspective tip the balance?'};
 document.title='Essay workshop · '+title(book)+' · Seminar Schools';
 $('#main').innerHTML='<article class="studyDoor" id="essayStudio"><header class="starterHead"><div><span class="ticket">'+esc(title(book))+' · After the last chapter</span><h1>Essay workshop</h1></div><div class="tools">'+courses()+printLink(book,course)+studyLink('','Table of contents')+'</div></header>'+
 '<section class="echoFrame"><span class="ticket">The first page, once more</span><p>'+esc(d.opening)+'</p>'+(notes.length?openingEvidence(notes):studyLink('invite','Before you read'))+detail('My notes from every level',essayMaterial())+'</section>'+
 '<section class="chooseEssay"><h2>Which question stayed with you?</h2>'+(kept.length?'<p>You marked '+kept.map(esc).join(' · ')+'</p>':'')+'<ol>'+prompts.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ol>'+
 (!pi?goButton('k46','Explore all nine essay topics','outline'):'')+field('essayFocus','The question I want to answer',2)+'<p class="note">'+course+' · '+esc(guide[course])+'</p></section>'+
 essay()+'<div class="nextBook flex">'+studyLink('','Table of contents')+moduleShelf()+'</div></article>';
 initCanvas();
}
document.addEventListener('click',e=>{
 const el=e.target.closest('a[data-study],a[data-new-opening],button[data-start],button[data-choose-intro],button[data-suggest],button[data-preview-image],button[data-art-open]');
 if(!el||book==='f'||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 if(el.dataset.newOpening){e.preventDefault();enterStudy('invite',el.dataset.newOpening);return}
 if(el.hasAttribute('data-study')){e.preventDefault();enterStudy(el.dataset.study);return}
 if(el.hasAttribute('data-art-open')){
  const a=preReading[book].plates[Number(el.dataset.artOpen)];
  modal(a.title,'<img class="largeArt" alt="'+esc(a.alt)+'" src="'+esc(collectiveImage(a.file))+'"><p>'+esc(a.ask)+'</p>'+link(a.url,esc(a.credit+' · '+a.rights)));return;
 }
 if(el.hasAttribute('data-preview-image')){
  const d=preReading[book];
  const unlabelled=book==='p'&&$('[data-perspective="0"]').getAttribute('aria-pressed')==='true';
  modal(unlabelled?'The print without its title':d.source,'<img class="largeArt" alt="'+esc(d.alt)+'" src="'+$('.preImage img').src+'"><p>'+esc(d.alt)+'</p>'+(unlabelled?esc(d.credit):link(d.url,esc(d.credit))));return;
 }
 introQuestion(el.dataset.start||el.dataset.chooseIntro||course);
 if(el.dataset.chooseIntro){el.closest('details').open=false;$('#inviteQuestion').focus()}
});

// The two paths share a course, while each keeps its own notebook fields.
function sunActive(){
 return !local && book==='k' && studyParams().get('theme')==='sun';
}
function sunPath(c,own=false){
 return '/klara/sun/'+c.toLowerCase()+'/'+(own?'?try=own':'');
}
function sunSwitch(on){
 const option=(url,label,active)=>'<a data-klara-path href="'+url+'"'+(active?' aria-current="page"':'')+'>'+label+'</a>';
 return '<nav class="sunSwitch" aria-label="Choose a Klara introduction"><strong>Before you read</strong>'+
  option('/klara/'+course.toLowerCase()+'/','The shop window',!on)+option(sunPath(course),'Sun traditions',on)+'</nav>';
}
function sunPDF(code){
 return '<a class="withicon '+(code==='complete'?'plain':'outline')+'" href="../workshop/print/k-sun-'+code+'.pdf" data-sun-pdf="'+code+'" download="Klara-and-the-Sun-Traditions-'+code+'.pdf">'+icon('down',15)+(code==='complete'?'All levels PDF':code+' PDF')+'</a>';
}
function renderSun(params){
 const d=sunStudy,own=params.get('try')==='own',pick=own?'own':course;
 const q=d.questions.find(a=>a.code===pick),ref=preReading.k.questions.find(a=>a.code===pick);
 const art=d.art,statue=preReading.p.plates.find(a=>a.id==='p14');
 const intro=own?'Open inquiry':course+' · '+steps[q.rank];
 const labels=d.questions.map(x=>{
  const name=x.code==='own'?'Open inquiry':x.code;
  return '<a data-klara-path class="sunLevel" data-tone="'+x.rank+'" href="'+sunPath(x.code==='own'?course:x.code,x.code==='own')+'"'+(x===q?' aria-current="page"':'')+'><b>'+name+'</b>'+esc(x.title)+'</a>';
 }).join('');
 const papers=own?sunPDF('complete'):sunPDF(course)+sunPDF('complete');
 const card=(v,i)=>'<section class="sunPanel"><div><span class="ticket">'+['Stone','Song','Cave','Sky'][i]+'</span><h3>'+esc(v.name)+'</h3>'+
  '<p>'+esc(i===0?v.text.replace('Cover the body with a slip of paper','Cover the sculpture with the slider').replace('draw the paper down','move the slider to the right'):v.text)+'</p><p class="sunAsk">'+esc(v.question)+'</p>'+link(v.url,esc(v.by),'sunCredit')+'</div></section>';
 document.title='Sun traditions · '+title('k')+' · '+course+' · Seminar Schools';
 $('#main').innerHTML=`<article id="welcomeStudy" class="studyDoor sunPage">
  <header class="starterHead"><div><span class="ticket">Before you read · ${esc(D.books.k[1])}</span><h1>${info.k.name}</h1></div>
   <div class="tools">${courses()}${own?papers:pageLinks()}</div></header>${sunSwitch(true)}
  ${own?'':illustratedEntry()}
  <section class="sunEntry">
   <div class="sunStart" data-tone="${q.rank}"><span class="ticket">${esc(intro)}</span>
    <h2>${esc(q.title)}</h2><p>${esc(q.lead)}</p><p class="sunAsk">${esc(q.task)}</p>
    <p class="pencilNote">${esc(q.evidence)}</p>
    ${detail('A way to begin','<p>'+esc(q.support)+'</p>')}
    ${detail('Explore all nine courses or ask your own question','<div class="sunLevels">'+labels+'</div>')}
    ${own?'':link(ref.url,esc(course+' · Ontario English · '+ref.ref),'sunCredit')}
   </div>
   <figure class="preImage"><button type="button" id="sunZoom" aria-label="Enlarge the engraving"><img src="${paint('art/k02.jpg')}" alt="${esc(art.alt)}">${icon('lens',20)}</button>
    <figcaption>${link(art.url,esc(art.title))} · ${esc(art.credit)}</figcaption></figure>
  </section>
  <div class="sunReply">${field(own?'sunOwnDraft':'sunDraft','Optional online copy of my first notebook entry',2,'You can save a copy from My notebook before you leave.')}</div>
  <section class="sunEncounter"><span class="ticket">Sun traditions</span>
   <h2>Who might be listening if you spoke to the Sun?</h2>
   <p>Choose a detail from the engraving to carry with you as you read. Where does that detail begin to mean something different?</p>
   <div class="sunPair">
    <figure class="sunFigure"><div><img src="${collectiveImage(statue.file)}" alt="${esc(statue.alt)}"></div>
     <label for="sunCover">How much of the sculpture can you see?</label>
     <input id="sunCover" type="range" min="6" max="100" value="100" aria-label="Percentage of sculpture visible">
     <button class="plain" id="sunMask" type="button">Cover the sculpture</button>
     <figcaption>${link(statue.url,esc(statue.title))} · The Met · Public domain</figcaption></figure>
    ${card(d.sources[0],0)}${card(d.sources[1],1)}
   </div>
   <div class="sunRopes"><h2>What holds the Sun in place?</h2>
    <p>Draw a single rope across two pages of your notebook. As you read each account, decide who holds the rope on that page and what would happen if they let go.</p>
    <div class="sunStories">${card(d.sources[2],2)}${card(d.sources[3],3)}</div>
   </div>
  </section>
  ${own?'':'<div class="suppPapers"><b>More Sun traditions activities</b>'+papers+'</div>'}
  <section class="sunReply sunBack"><span class="ticket">${esc(intro)} · Back to your notebook</span><h2>${esc(q.return)}</h2>
   ${field(own?'sunOwnReturn':'sunReturn','What I would keep or change after reading',3)}
   <h3>Choose your own homework</h3><p>${esc(d.notebook)}</p>
  </section>
  <section class="nextBook"><span class="ticket">When you open the book</span><p>${esc(d.bridge)}</p>
   <div class="flex">${goButton(list(book)[0],'First seminar · '+esc(lessonLabel(list(book)[0]))+' '+icon('arrow'),'action withicon')+studyLink('','Table of contents')+moduleShelf()}</div>
  </section>
 </article>`;
 $('#sunZoom').onclick=()=>modal(art.title,'<img class="largeArt" src="'+paint('art/k02.jpg')+'" alt="'+esc(art.alt)+'"><p>'+esc(art.alt)+'</p>'+link(art.url,esc(art.credit)));
 const slider=$('#sunCover'),mask=$('#sunMask');
 slider.oninput=()=>{
  $('.sunFigure img').style.clipPath='inset(0 0 '+(100-slider.value)+'% 0)';
  mask.textContent=slider.value==='100'?'Cover the sculpture':'Reveal the whole sculpture';
 };
 mask.onclick=()=>{slider.value=slider.value==='100'?6:100;slider.oninput();slider.focus({preventScroll:true})};
}
document.addEventListener('click',event=>{
 const el=event.target.closest('a[data-klara-path]');
 if(!el||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 if(recording){msg('Stop your recording before moving.');return}
 history.pushState(null,'',el.href);tab='read';render();window.scrollTo(0,0);$('#main').focus({preventScroll:true});
});
