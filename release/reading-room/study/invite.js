// Invitations and essays share each course's existing opening notebook.
const preReading=__INVITATIONS__,essayTexts=__ESSAYS__;
const studyRoots={p:'lifeofpi',k:'klara'};
function studyParams(){
 const v=new URLSearchParams(local&&location.hash.startsWith('#b=')?location.hash.slice(1):location.search);
 if(local||initial==='f')return v;
 if(!document.querySelector('base')){
  const base=document.createElement('base');
  base.href='/modules/novels/'+slug[initial]+'/';
  document.head.prepend(base);
 }
 const skip=document.querySelector('a.skip');
 if(skip)skip.href=location.pathname+location.search+'#main';
 const [rootName,part,level]=location.pathname.split('/').filter(Boolean);
 const short=rootName===studyRoots[initial];
 if(!short&&!(rootName==='modules'&&part==='novelstudy'&&level===slug[initial]))return v;
 const pathCourse=short&&(level||part||'').toUpperCase();
 if(!v.has('c')&&valid(D.courses,pathCourse))v.set('c',pathCourse);
 if(['lesson','s','invite','essay'].some(k=>v.has(k)))return v;
 if(short&&part==='start')v.set('lesson',list(initial)[0]);
 else if(short&&part==='reading')v.set('lesson',list(initial)[Number(level)-1]);
 else if(short&&part==='close')v.set('s',level);
 else v.set(short&&part==='essay'?'essay':'invite','1');
 return v;
}
const studyView=()=>book==='f'||id?'':studyParams().get('invite')==='1'?'invite':studyParams().get('essay')==='1'?'essay':'';
const moduleShelf=()=>link('https://seminarschools.com/modules/','Find more modules '+icon('arrow',15),'plain withicon');
function studyURL(view,c=course){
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
const paperChoices=()=>invitePaper(course)+invitePaper('complete');
function invitationHome(){
 if(book==='f')return;
 if(id){
  if(old?id===book+'12':id===(book==='k'?'k46':'p18')){
   $('#main').insertAdjacentHTML('beforeend','<section class="essayExit"><span class="ticket">After the last chapter</span><p>'+esc(essayTexts[book].opening)+'</p>'+studyLink('essay','Essay workshop '+icon('arrow'),'action withicon')+'</section>');
  }
  return;
 }
 if(!$('#firstFrame')||$('#welcomeStudy'))return;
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
 '<div class="secondLook"><p>'+esc(item.further)+'</p>'+field('more'+item.code,'What I would add or reconsider',2)+'</div><div class="flex">'+(item.url?link(item.url,esc(item.code+' · '+item.ref)):'')+(item.code===course?'':'<button type="button" data-suggest>Return to '+course+'</button>')+'</div>';
}
function renderIntro(){
 key=book+'.opening.'+course;form=work[key]||{};
 const d=preReading[book],p=book==='p',params=studyParams(),all=params.get('all')==='1',first=list(book)[0];
 document.title='Before you read · '+title(book)+' · Seminar Schools';
 $('#main').innerHTML='<article class="studyDoor" id="welcomeStudy"><header class="starterHead"><div><span class="ticket">Before you read · '+D.books[book][1]+'</span><h1>'+info[book].name+'</h1></div><div class="tools">'+courses()+paperChoices()+'</div></header>'+
 invitation(book)+
 '<section class="starterChoice" id="chooseLevel"><span class="ticket">02 &nbsp; / &nbsp; Choose a question</span><h2>'+ (p?'How much can you see in a gesture?':'What would you put under the photograph?')+'</h2>'+
 '<p>You can begin with the question for '+course+' or follow the colours from a detail in the picture to a question of your own, keeping a separate response each time.</p>'+
 '<div class="rainRail" role="group" aria-label="Pre-reading questions from easiest to hardest">'+d.questions.map((x,i)=>'<button type="button" class="railPin" data-tone="'+x.rank+'" data-start="'+x.code+'" aria-label="'+esc((i+1)+' · '+steps[x.rank]+' · '+(x.code==='own'?'Open inquiry':x.code))+'">'+(i+1)+'</button>').join('')+'</div>'+
 '<div id="starterReply" aria-live="polite"></div>'+detail('Compare all 10 questions',d.questions.map((q,i)=>'<button type="button" class="allBefore" data-choose-intro="'+q.code+'"><b>'+pad(i+1)+' · '+(q.code==='own'?'Open inquiry':q.code)+'</b><span>'+esc(q.text)+'</span></button>').join(''),all?'open':'')+'</section>'+
 '<section class="echoFrame"><span class="ticket">03 &nbsp; / &nbsp; '+(p?'On the air':'Across the threshold')+'</span><h2>'+(p?'Who is listening now?':'What changes on the other side of the glass?')+'</h2><p>'+esc(d.make)+'</p>'+field('preExperiment',p?'My two lines and the pause I heard':'What I had to invent for the second panel',3)+detail('Try a harder version','<p>'+esc(d.harder)+'</p>')+'</section>'+
 '<section class="nextBook"><span class="ticket">When you open the book</span><p>'+esc(d.return)+'</p><div class="flex">'+goButton(first,'First seminar · '+esc(lessonLabel(first))+' '+icon('arrow'),'action withicon')+studyLink('','Table of contents')+moduleShelf()+'</div><p class="note">If you’re writing as a guest, export a copy from My notebook before you leave so you can return to your first impressions when you plan your essay.</p></section></article>';
 const left=$('.firstTop>div'),reply=$('.firstReply'),keep=reply.querySelector('[data-action=keepFrame]');
 left.querySelector('.ticket').textContent='01   /   Your first impression';
 left.querySelector('h2').textContent=d.title;
 left.querySelector('p').textContent=d.task;
 left.querySelector('p').insertAdjacentHTML('beforebegin','<p>'+esc(d.lead)+'</p>');
 left.querySelector('.sourceRow').insertAdjacentHTML('beforebegin',detail('A little help getting started','<p>'+esc(d.easier)+'</p>'));
 const img=embedded?window.inviteImages[book]:'../workshop/'+d.image;
 const artCards=d.plates.map((art,i)=>'<button class="artCard" type="button" data-art-open="'+i+'" aria-label="Enlarge '+esc(art.title)+'"><img src="'+esc(collectiveImage(art.file))+'" alt="'+esc(art.alt)+'"><span>'+esc(art.title)+'</span></button>').join('');
 const views=p?['Without the title','With the title']:['The whole shop','The doorway'];
 const toggle=views.map((name,i)=>'<button type="button" data-perspective="'+i+'" aria-pressed="'+(!i)+'">'+name+'</button>').join('');
 left.insertAdjacentHTML('afterend','<div class="artColumn"><figure class="preImage"><button type="button" data-preview-image aria-label="Enlarge the '+(p?'print':'photograph')+'"><img src="'+img+'" alt="'+esc(d.alt)+'">'+icon('lens')+'</button><figcaption><div class="viewButtons" role="group" aria-label="Change the view">'+toggle+'</div><div class="artCredit" aria-live="polite"></div></figcaption></figure><div class="artStrip">'+artCards+'</div></div>');
 const prompts=p?['As you look at the man’s hands, what would you say he is doing?','When you read the title, which word in your description would you be tempted to change?']:['What does the shop window lead you to imagine about the girl in the doorway?','Now that the shop window is out of sight, which word in your caption seems hardest to defend?'];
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
 if(!p)left.querySelector('.sourceRow').remove();
 if(form.initialEntry)reply.insertAdjacentHTML('beforeend',detail('My first version','<blockquote>'+esc(form.initialEntry)+'</blockquote>'));
 keep.innerHTML='Keep my first impression '+icon('arrow',16);
 introQuestion(course);
}
function essayMaterial(){
 const saved=[];
 for(const [k,v] of Object.entries(work)){
  const [b,c,n,variant]=k.split('.');
  if(b!==book)continue;
  if(c==='opening'){
   const pre=[...preReading[b].questions.flatMap(t=>[['pre'+t.code,t.text],['more'+t.code,t.further]]),['preRevision',preReading[b].rethink],['preExperiment',preReading[b].make],['begin','Earlier opening note']];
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
 return saved.join('')||'<p>You can work from a paper copy too. Mark the pages you want to compare in the space below.</p>'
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
 const el=e.target.closest('a[data-study],button[data-start],button[data-choose-intro],button[data-suggest],button[data-preview-image],button[data-art-open]');
 if(!el||book==='f'||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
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
