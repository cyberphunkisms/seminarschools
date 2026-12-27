'use strict';
(()=>{
const D=window.novelData,{books,units,media,legacy}=window.seminars,initial=document.body.dataset.book,embedded=!!window.roomOffline,file=location.protocol==='file:',local=file||embedded;
const slug={k:'klara-and-the-sun',p:'life-of-pi',f:'frankenstein'},title=b=>D.books[b][0],$=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),pad=n=>String(n).padStart(2,'0'),valid=(o,x)=>Object.hasOwn(o,x),list=b=>books[b].flatMap(a=>a[1]);
const ICO={arrow:'M4 12h16m-6-6 6 6-6 6',left:'M20 12H4m6-6-6 6 6 6',book:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14',pen:'M4 20l4-1L21 6l-3-3L5 16l-1 4m12-14 3 3M12 20h9',down:'M4 16v4h16v-4m-8-13v12m-5-5 5 5 5-5',lens:'M15 16l5 5M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0M10 7v6m-3-3h6',star:'M12 1Q11 11 2 12q9 1 10 11 1-10 10-11Q13 11 12 1Z',close:'M6 6l12 12M18 6 6 18',ear:'M3 17v-5a9 9 0 0 1 18 0v5M3 13h4v7H3zm18 0h-4v7h4z',mark:'M6 3h12v18l-6-4-6 4z',planet:'M19 12A7 7 0 1 1 5 12a7 7 0 1 1 14 0M6 12C-6 22 11 16 16 13S26 4 18 7'};
const icon=(id,n=19)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+ICO[id]+'"/></svg>';
const labels={standard:'Course question',easy:'Start with a clue',peer:'Try a parallel case',hard:'Take a challenge',transfer:'Another subject',own:'Ask your own'};
const info={
k:{name:'Klara<br> <em>and the</em> Sun',strap:'The window',question:'Can love be programmed?',lead:'A girl stops outside a shop. Behind the glass, an Artificial Friend is studying her. Which of them is choosing the other?',intro:'Kazuo Ishiguro lets Klara tell us what she sees. The harder question is how she knows what it means. Keep two records as you read, one for what a camera could show and one for what Klara believes. Watch for the first moment you trust her more than you trust a person.',opening:'A shop assistant can tell you how Klara works. What could she show you to prove that Klara cares?',pair:'Which detail do you trust less when you look from the other side of the glass?',project:'Draw two panels of the same encounter. Keep the people still and let the speech bubbles change hands. Who seems to hold power in each version?',essay:'Who knows Josie best? Follow an act of recognition from the shop to the portrait and then to the Yard. Test your answer against the person it leaves out.'},
p:{name:'Life <em>of</em> Pi',strap:'The ship’s log',question:'What makes a story worth believing?',lead:'A boy and a tiger share a lifeboat. Before you decide what to believe, ask what it would take to tell this story to someone on shore.',intro:'Yann Martel opens with a writer looking for a story. Pi Patel has one, and he knows how to hold an audience. Read the Author’s Note before the first chapter. Keep a record of who heard each detail and how it reached you. Save the last pages for the moment you get there.',opening:'If a true story sounds impossible, what single detail would you ask the teller to explain first?',pair:'If the detail went into an official report, what would the listener lose?',project:'Stage one minute on the boat with an empty chair for the tiger. Perform it again with a visible puppeteer. Ask a witness when the tiger seemed most alive.',essay:'Does the report at the end keep the promise at the beginning? Test your definition of a better story against a detail the report omits.'},
f:{name:'Frankenstein',strap:'The correspondence',question:'Who gets the last word?',lead:'An explorer writes to his sister about a stranger on the ice. By the time you hear the Creature, how many hands have carried his words?',intro:'Mary Shelley began the story in 1816. The first edition appeared in 1818, the revised edition in 1831. Identify your edition before you follow the letters. Keep track of who can speak, who can reply and who controls what survives.',opening:'Whose account would you ask to hear before making a judgment about a stranger?',pair:'What will Margaret believe if the writer leaves out this detail?',project:'Prepare one page of Walton’s packet for Margaret. Write a margin objection in the voice of a person the letter leaves out. Account for every invented word.',essay:'When does responsibility for the Creature begin? Test your claim against the testimony Walton chooses to pass on.'}};
let state,book,id,course,q,old,unit,form,key,art,work={},dirty=false,persist=false,before='',clean,toastTimer,tab='read',quiet=false,recording=null,mediaStream=null;
const storage='seminar-notebooks-v2',previous='ss-novel-readings-1';
const msg=t=>{clearTimeout(toastTimer);$('#toast').textContent=t;toastTimer=setTimeout(()=>{const t=$('#toast');if(t)t.textContent=''},4200)};
const paint=(file)=>window.roomAssets?.[file]||"../"+file;
const pickArt=k=>media[k]||{file:'art/'+k[0]+'00.jpg',caption:'Collection study',ask:'Select one detail the narrator could verify. What would still be a guess?',alt:'Source study',credit:'Wellcome Collection'};
const pic=(key,cl='',lazy='lazy')=>{let a=pickArt(key);return '<img class="'+cl+'" src="'+paint(a.file)+'" alt="'+esc(a.alt)+'" loading="'+lazy+'">'};
const goButton=(target,label,cl='plain',b=book,prior=false,variant='standard',code=course)=>'<button type="button" class="'+cl+'" data-go="'+esc(target)+'" data-b="'+b+'" data-old="'+(+prior)+'" data-q="'+variant+'" data-c="'+code+'">'+label+'</button>';
const bookURL=(b,params)=>local?'#'+params.toString():'/modules/novels/'+slug[b]+'/?'+params.toString();
const pdfURL=(b,prior=false)=>local&&embedded?'':'../pdf/'+(prior?'legacy/':'')+b+'-'+course+'.pdf';
const link=(url,label,cls='')=>url&&/^(https?:\/\/|\.\.\/|\/[^/])/.test(url)?'<a class="'+cls+'" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+label+'</a>':label;
const click=(action,txt,cls='plain')=>'<button type="button" class="'+cls+'" data-action="'+action+'">'+txt+'</button>';
const pdf=(prior=false)=>embedded?((window.bookPDF?.[book]&&!prior&&course==='ENG4U')?'<a class="withicon plain" href="'+window.bookPDF[book]+'" download="'+slug[book]+'-ENG4U.pdf">'+icon('down')+' Course PDF</a>':click('print',icon('down')+' Print','plain withicon')):link(pdfURL(book,prior),icon('down')+' Course PDF','withicon plain');
const courses=()=>'<label class="tools"><span>Course</span><select aria-label="Course" id="course">'+Object.keys(D.courses).map(n=>'<option value="'+n+'" '+(course===n?'selected':'')+'>'+n+' · '+({ESLDO:'ESL Level 4',ENG2D:'10 Academic',ENG2P:'10 Applied',ENG3U:'11 University',ENG3C:'11 College',ENG3E:'11 Workplace',ENG4U:'12 University',ENG4C:'12 College',ENG4E:'12 Workplace'})[n]+'</option>').join('')+'</select></label>';
const field=(name,label,rows=2,tip='')=>'<label class="field">'+esc(label)+(tip?'<small>'+esc(tip)+'</small>':'')+'<textarea rows="'+rows+'" maxlength="9000" data-field="'+name+'">'+esc(form?.[name])+'</textarea></label>';
const detail=(t,x,attrs='')=>'<details '+attrs+'><summary>'+t+'</summary>'+x+'</details>';
const grid=(b,prior)=>prior?D.scenes[b].map(a=>b+pad(a.n)):list(b);
const archiveKey=(b,n,prior,c,r)=>[b,c,prior||b==='f'?String(+n.slice(1)):n,r].join('.');
const findUnit=(n,prior=false)=>n?((prior||n[0]==='f')?legacy[n]:units[n]):null;
const entryKey=(n,prior=false)=>archiveKey(n[0],n,prior,course,'standard');
function nav(b,n='',prior=false,via='standard',c=course){
 if(recording){msg('Stop your recording before moving.');return}
 const p=new URLSearchParams({b,c});if(n){p.set(prior||b==='f'?'s':'lesson',prior||b==='f'?Number(n.slice(1)):n);if(via!=='standard')p.set('q',via)}
 if(!local&&b!=='f'){location.assign(bookURL(b,p));return}history.pushState(null,'',bookURL(b,p));tab='read';render();window.scrollTo(0,0);$('#main').focus({preventScroll:true});
}
function setRoom(){
 let p=new URLSearchParams(local&&location.hash.startsWith('#b=')?location.hash.slice(1):location.search)
 book=valid(slug,p.get('b'))?p.get('b'):initial;
 course=valid(D.courses,p.get('c'))?p.get('c'):'ENG4U';q=valid(labels,p.get('q'))?p.get('q'):'standard';
 old=p.has('s')||book==='f';let n=old?book+pad(Number(p.get('s'))):p.get('lesson');
 id=grid(book,old).includes(n)?n:'';unit=findUnit(id,old);key=id?archiveKey(book,id,old,course,q):book+'.opening';form=work[key]||{};if(!form.first&&form.pinned)form.first=form.pinned;art=unit?.art||id||book+'00';
 document.body.dataset.book=book;document.title=(id?unit.title+' · ':'')+title(book)+' · Seminar Schools';
}
function navBar(){
 const gal='/modules/?mode=galaxy&planet='+(id?(old?'novel-'+book+'-'+id.slice(1):'seminar-'+id):slug[book])+'&course='+encodeURIComponent(course)+'&variant='+encodeURIComponent(q);
 $('#top').innerHTML='<nav class="wrap">'+click('shelf','<span class="stamp">'+icon('book',18)+'</span>Seminar Schools','brand')+click('shelf','Novel studies','plain shelf')+(embedded?click('galaxy',icon('planet')+'Galaxy','withicon galaxy'):'<a href="'+(file?'../../index.html?mode=galaxy':gal)+'" class="withicon galaxy">'+icon('planet')+'Galaxy</a>')+'<div class="right">'+click('notes',icon('pen')+' My notebook','withicon')+click('quiet',quiet?'Illustrated view':'Quiet view','quiet-icon withicon')+'</div></nav>';
 $('#foot').innerHTML='<span>Seminar Schools &nbsp; / &nbsp; '+title(book)+'</span><div class="flex">'+click('sources','Sources & credits')+click('help','Using this book')+click('galaxy','Reading paths')+(embedded?'':link(gal,'Galaxy')+link('/bb/play/account/','My BB')+link('/modules/novels/','All novels')+link('https://buymeacoffee.com/cyberphunk','Support the work'))+'</div>';
}
function savedFor(n,prior){
 let root=entryKey(n,prior).split('.').slice(0,3).join('.')+'.';
 return Object.keys(work).filter(k=>k.startsWith(root)&&Object.values(work[k]).some(Boolean));
}
const hiddenTitle={p07:'A night on the island',p09:'A prediction for the investigators',k07:'Revisit the walk',k22:'A question of permission',p17:'The second interview',p10:'The report',k45:'A different medium'},hiddenLimit={p07:'chapter 92',p09:'chapter 99',k07:'Part Four',k22:'Part Four',p17:'chapter 99',p10:'chapter 100',k45:'the ending'};
function row(n,prior,index){
 const x=findUnit(n,prior);if(!x)return '';
 const keys=savedFor(n,prior),mark=keys.some(k=>work[k].mark),done=keys.some(k=>work[k].finished),thumb=x.art||n;
 return goButton(n,'<span class="number">'+pad(index+1)+'</span>'+pic(thumb,'thumb')+'<span><span class="name">'+esc((!prior&&hiddenTitle[n])||x.title)+'</span><span class="sub">'+esc((!prior&&hiddenTitle[n])?'Read through '+hiddenLimit[n]:x.anchor||'')+'</span></span><span class="time">'+(mark?icon('mark'):'')+(done?'Reviewed':keys.length?'In progress':x.duration||'')+'</span>'+icon('arrow'),'entry',n[0],prior,keys.at(-1)?.split('.')[3]||'standard');
}
function contents(prior=false){
 const groups=prior?[['Twelve close readings',grid(book,true)]]:books[book];let j=0;
 return groups.map(([h,ar],i)=>'<section class="group"><h3><span class="tiny">'+(prior?'Archive':('0'+(i+1)).slice(-2))+'</span>'+esc(h)+'</h3>'+ar.map(n=>row(n,prior,j++)).join('')+'</section>').join('');
}
function readingNotes(){
 let all=Object.entries(work).filter(([k,v])=>k.startsWith(book+'.')&&k.split('.')[1]===course&&v.answer?.trim());
 return all.map(([k,v])=>{let [b,c,n,r]=k.split('.'),p=!isNaN(n),t=p?b+pad(n):n;return goButton(t,esc(findUnit(t,p)?.title||t),'plain',b,p,r,c)+'<blockquote>'+esc(v.answer.slice(0,270))+'</blockquote>'}).join('')||'<p class="note">Your answers in '+course+' will appear here.</p>';
}
function essay(){
 return '<div class="long"><h3>Build your argument</h3><p>'+info[book].essay+'</p>'+detail('Read your evidence side by side',readingNotes())+field('thesis','Draft a claim another reader could challenge.')+field('support','Connect three passages. What changes between them?',5)+field('objection','Let a critic choose the strongest passage against you. How far does it change your claim?',4)+field('organization','Plan the paragraph order. Where does your strongest objection belong?',3)+field('draft','Write the essay.',14)+field('edit','Return to the first paragraph. Which words did you have to change after writing the last one?',3)+'<h3>A project to perform</h3><p>'+info[book].project+'</p>'+field('production','Record a decision you made and what an audience noticed.',4)+attachments()+'</div>';
}
function ledger(){
 const b=book,z=info[b],first=list(b)[0],last=Object.keys(work).filter(k=>k.startsWith(b+'.'+course+'.')&&work[k].touched).sort((a,x)=>work[x].touched-work[a].touched)[0],resume=last?.split('.'),rn=resume?.[2],prior=rn&&!isNaN(rn),dest=rn?(prior?b+pad(rn):rn):first;
 key=b+'.opening.'+course;form=work[key]||{};
 let more=book==='f'?'':click('archive','Close readings','tab');
 $('#main').innerHTML='<section class="hero"><div class="half"><div class="eyebrow">Novel studies &nbsp; / &nbsp; '+list(b).length+' '+(b==='f'?'readings':'sessions')+'</div><h1>'+z.name+'</h1><div class="by">'+D.books[b][1]+' &nbsp;·&nbsp; '+D.books[b][2]+'</div><p class="lead">'+z.lead+'</p><div class="flex">'+goButton(dest,(rn?'Continue reading':'Begin reading')+icon('arrow'),'action',b,!!prior,resume?.[3]||'standard')+click('intro','Introduction')+'</div></div><button class="cover" data-action="cover" aria-label="Examine the cover artwork">'+pic(b==='p'?'p06':b+'00','','eager')+(b==='f'?'':'<span class="seal">'+pic(b==='p'?'p00':'k02','','eager')+'</span>')+'<span class="zoom">'+icon('lens')+'</span></button></section>'+
 (embedded?'<div class="swapbooks">'+['k','p','f'].filter(z=>z!==b).map(z=>goButton('','Read '+title(z)+' '+icon('arrow'),'plain withicon',z)).join('')+'</div>':'')+'<div class="ledgerHead" id="contents"><h2>Table of contents</h2><div class="tools">'+courses()+pdf(tab==='archive')+'</div></div><div class="contents"><div><div class="tabs">'+click('read',b==='f'?'Letters & readings':'Seminars','tab')+more+click('essay','Essay & project','tab')+'</div><div id="rows">'+(tab==='essay'?essay():contents(tab==='archive'))+'</div></div>'+
 '<aside class="sidebar"><section><div class="rule"></div><span class="margin">Before you read</span><h3>'+z.question+'</h3><p>'+z.opening+'</p>'+field('begin','Leave a note for your future self.',3)+click('note','Keep this note '+icon('arrow'),'withicon plain')+'</section><section><div class="tag">From the printed book</div><form id="jump"><input aria-label="Reading code" autocomplete="off" placeholder="e.g. '+(book==='p'?'P12':book==='k'?'K02':'F03')+'" maxlength="8"><button class="outline">Go</button></form></section><section><div class="tag">Reading room</div><h3>From the archive</h3>'+click('sources','Explore pictures, film & sound '+icon('arrow'),'withicon plain')+'</section>'+originalBook(1)+'</aside></div>';
 $$('.tab').forEach(el=>el.setAttribute('aria-pressed',el.dataset.action===tab));
}
function originalBook(page){
 if(book==='p')return '';if(embedded)return '<section>'+link('https://seminarschools.com/bb/books/'+(book==='k'?'klara':'shelley')+'/workbook/#page='+page,'Original 40-page workbook online '+icon('arrow'),'withicon plain')+'</section>';
 return '<section>'+link((file?'../../../':'/')+'bb/books/'+(book==='f'?'shelley':'klara')+'/workbook/index.html#page='+page,'Original 40-page workbook '+icon('arrow'),'plain withicon')+'</section>';
}
function shortText(t){return esc(t).replace(/\n/g,'<br>')}
function prompt(){
 const src=old&&book!=='f'?units[art]:unit;
 let lines={standard:unit.courses?.[course],easy:src?.hint,peer:src?.practice,hard:src?.challenge,transfer:src?.transfer,own:'What would you ask someone who disagrees with you about “'+unit.title+'”? Give them your strongest reason for changing their mind.'};
 if(old&&book!=='f'&&q!=='standard'&&q!=='own')return D.scenes[book][Number(id.slice(1))-1].variants[q];
 return lines[q]||unit.opening;
}
const status=(txt)=>'<div class="meta">'+esc(txt)+'</div>';
function guideText(){
 const x=q==='standard'?D.standards[old?'novel-'+book+'-'+id.slice(1):'seminar-'+id][course]:D.expectations[course][q],cc=D.courses[course];
 const act=[['ESLDO','Say who did what. Use a word from the scene and explain it in your own words.'],['ENG2P','Point to the exact mark, label or visible detail that carries your meaning.'],['ENG2D','Separate what the words tell us from the conclusion you drew.'],['ENG3U','Describe a pattern in the language and a place where it changes.'],['ENG3C','Trace the effect of one decision on the reader or listener.'],['ENG3E','Identify the information a person needs to make the decision.'],['ENG4U','Give a rival reader the strongest line you can find. Say where that reading holds or breaks.'],['ENG4C','Name a criterion before judging the effect on your audience.'],['ENG4E','Tell the person making this choice what to check first and why.']].find(x=>x[0]===course)[1];
 const aim=({easy:'Point to the passage that lets someone else check your observation.',hard:'Defend a judgment against the best evidence you can find for another reading.',peer:'Try the same idea on another detail. Identify one difference.',transfer:'Explain where the connection holds and where it breaks.',own:'Explain how a second reader could test your question.'})[q]||act;
 const {pair}=sessionSamples();
 return '<p>'+esc(x.aim||aim)+'</p><p>Put “'+esc(pair[0])+'” beside “'+esc(pair[1])+'”. Which detail tells the reader why these belong together?</p>'+(course==='ESLDO'?'<p>Try saying it first. “I noticed ___. I thought it meant ___. My partner saw ___ instead.” You may keep your first idea.</p>':'')+status(course+' · '+cc[6])+'<p>'+link(x.url,'Ontario 2007 · '+esc(x.label)+' · p. '+esc(x.pages))+'</p>'+detail('How your work is read','<p>Knowledge and understanding depend on the accuracy of the scene. Thinking comes through in your reasons. Communication depends on whether a listener can follow the connection. Application shows up when you test it elsewhere.</p><ol><li>You identify a feature of '+esc(unit.title)+' without showing how it supports a claim.</li><li>You find a relevant detail but leave a step in your reasoning for the reader to supply.</li><li>You make the connection clear. '+aim+'</li><li>You show exactly what a different choice of detail would change and justify your decision in light of it.</li></ol><p>These are classroom guides. A well-supported disagreement can meet the highest level.</p>');
}
function sessionSamples(){
 const pair=unit.panels||units[art]?.panels||['A detail in the account','A second explanation',unit.opening];
 const a=pickArt(art),anchor=unit.anchor;
 const issue=unit.compare||units[art]?.compare||unit.opening;
 return {pair,a,anchor,issue}
}
function framework(){
 const {pair,a,anchor,issue}=sessionSamples();
 const tasks=[
 ['Two literary extracts',issue+' Choose a related passage from a work you have studied in translation. Name a focused global issue. Trace a word or image in each extract into its wider work.'],
 ['A voice and an image','Begin with the question below. Locate a studied non-literary body of work that also addresses the issue. Rehearse a transition from one precise phrase in the novel to one choice of framing in that body of work.',a.ask],
 ['Comparative paragraph','Try this question on another studied literary work. Give each writer one paragraph, then put both choices of form into one sentence. Where does the analogy fail?',unit.challenge||units[art]?.challenge||issue],
 ['Knowledge in another field','Which part of your answer could another observer check? Take your test outside the novel and give a reason to limit its use.',unit.transfer||units[art]?.transfer||issue],
 ['The narrator’s hand','Read the passage marked below. Rewrite one sentence without the narrator’s judgment. Which word did the most work? How does the change affect your answer?',anchor+' · '+unit.opening],
 ['Audience and purpose','Write two labels for “'+a.caption+'”, one for the original collection and one for readers at this point in the novel. Explain how the audience changed what you chose to mention.',a.ask],
 ['Pass the idea on','Use one sentence to explain the connection below to somebody who missed class. Ask them to say it back. Which word would you replace?',pair[0]+' ↔ '+pair[1]]
 ];
 return '<p class="meta">Rehearsal only. Use the works approved for your course. A single picture cannot stand in for a studied body of work.</p>'+tasks.map(([name,t,issue],i)=>detail(esc(D.extras[i][0]),'<h3>'+esc(name)+'</h3><p>'+esc(t)+'</p>'+(issue?'<blockquote>'+esc(issue)+'</blockquote>':'')+field('extension'+i,'My rehearsal',3)+link(D.extras[i][1],'Programme reference'))).join('');
}
function traceNotebook(){
 return Object.entries(work).filter(([k,v])=>k!==key&&k.startsWith(book+'.'+course+'.')&&(v.symbol||v.vocab||v.map)).sort((a,b)=>a[1].touched-b[1].touched).map(([k,v])=>{
 const [b,c,n,r]=k.split('.'),p=!isNaN(n),t=p?b+pad(n):n;
 return '<article class="connection">'+goButton(t,esc(findUnit(t,p)?.title||title(b)),'plain',b,p,r,c)+[v.symbol,v.symbolnote,v.vocab,v.map].filter(Boolean).map(t=>'<p>'+shortText(t)+'</p>').join('')+'</article>'
 }).join('')||'<p>A word, relationship or symbol you save will appear in the next session.</p>'
}
function pairingLab(){
 const words=['The zebra','The hyena','Orange Juice','Richard Parker'],others=['Choose a person','Pi','The cook','The sailor','Pi’s mother','No single match'];
 return '<h3>Can four lines explain it?</h3><p>Start with the connections the investigators propose. Change one. You can leave a figure unmatched.</p><div class="tworeports">'+words.map((w,j)=>'<label>'+w+'<select aria-label="Parallel for '+w+'" data-field="alias'+j+'">'+others.map((k,i)=>'<option '+(form['alias'+j]===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label>').join('')+'</div><blockquote id="matches" aria-live="polite"></blockquote>'+field('exception','Find an action the comparison cannot carry over. Why might the difference matter?',2)+field('claimShift','Hide the weakest pair. Which remaining connection becomes harder to defend?');
}
function glassLab(){
 const prompts={k01:['A child pauses','What can the child learn about Klara that Klara cannot learn about the child?'],k02:['The patch fades','When you add the hand back, have you found a cause or put two events in order?'],k04:['A figure moves again','Does the light let Klara discover a change, or does she think it made the change happen?'],k19:['Klara makes her offer','What could be an answer from the Sun? Would a second observer recognize it?'],k28:['A second request','Which part of Klara’s reasoning depends on what she thinks the Sun values?'],k31:['Light enters the room','Could someone who never heard the promise see the same event and tell a different story?']};
 const data=prompts[id];if(!data||old)return '';
 let earlier=Object.keys(prompts).slice(0,Object.keys(prompts).indexOf(id)).map(k=>[k,work[archiveKey(book,k,false,course,q)]?.sun]).filter(a=>a[1]).pop();
 return '<div class="sunread"><h3>'+esc(data[0])+'</h3><p>Cover the light with one hand, or leave it out of your description. Describe what remains. Restore the light.</p>'+field('sun',data[1],2)+(earlier?'<p>You wrote this before.</p><blockquote>'+esc(earlier[1])+'</blockquote>'+field('sunLink','Would the same test work here?'):'')+'</div>'
}
function sideReader(){
 const focus=sessionSamples(),t=form.first||form.pinned||'';
 return '<div class="compass"><svg viewBox="0 0 74 54" aria-hidden="true"><path d="M5 42 Q12 19 25 36 T47 24" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round"/><path d="M5 41 Q12 18 25 35 T47 23" fill="none" stroke="#edb94f" stroke-width="7" stroke-linecap="round"/><circle cx="52" cy="19" r="15" fill="#f5c858" stroke="currentColor" stroke-width="2"/><g fill="#fff9e3" stroke="currentColor" stroke-width="1.8"><circle cx="48" cy="15" r="7"/><circle cx="61" cy="15" r="7"/></g><circle cx="51" cy="15" r="2"/><circle cx="64" cy="15" r="2"/><path fill="none" stroke="currentColor" stroke-width="2" d="M49 25q5 4 10-1 M38 15h-9"/></svg><span class="margin">A bookworm in your margin</span></div><p>I borrowed your first line. Would you let me print it as the caption?</p><blockquote id="borrowed">'+esc(t||'Write your first thought above.')+'</blockquote><p>'+esc(focus.issue)+'</p>'+field('captionReply','Keep your line, argue with it or write a better one. What can the picture never prove?',2);
}
function closeLab(){
 if(id==='f02'||id==='f03'||id==='f09'){
 const v=id==='f02'?['Who explains the lightning?','1818 · Who supplies the explanation?','1831 · Who supplies it now?']:id==='f03'?['What survives the clean copy?','Identify the manuscript leaf and transcribe one uncertain word.','Compare the printed sentence. Which uncertainty has gone?']:['Build a monster in two cuts','What movement does the screen give the Creature?','Which of his own words would change that impression?'];
 return '<h3>'+v[0]+'</h3>'+field('versionOne',v[1])+field('versionTwo',v[2])+field('dispute','What would you change about your first judgment?')+detail('Use the editions, film or manuscript',additional());
 }
 return '';
}
function classHelp(){
 return detail('Choose your course','<p>Choose the code on your course outline. You can explore any other course. Each keeps a separate draft.</p>'+Object.entries(D.courses).map(([k,v])=>'<p><b>'+esc(k)+'</b> · '+esc(v[0])+'<br>'+esc(v[4])+'</p>').join(''))
}
function learnMore(){
 const clip=media[book+'lips'][0];
 return '<h3>'+esc(D.books[book][1])+'</h3><p>'+({k:'Ishiguro first considered a different kind of book for this story. Before you hear his account, imagine a child and an adult looking through the same shop window. What might you leave out for each reader?',p:'Martel gives a writer a part in his own novel. How could you test whether that writer speaks for the person named on the cover? Set a claim from the Author’s Note beside the publisher’s account.',f:'Look at the later portrait of Shelley. Which details would help a biographer, and which could tell you almost nothing about the young writer at work?'})[book]+'</p>'+(book==='p'?link(D.sources.p[0][1],D.sources.p[0][0]):link(clip.url,clip.title))+classHelp();
}
function attachments(){
 return detail('Sketch, photograph or record a response','<p>Use your own work. Keep names and other people out of photos. Your files stay with this notebook. Add a short description for a listener or reader.</p><div class="sketch"><canvas aria-label="Drawing surface. You may also describe your drawing below." width="840" height="420"></canvas><div class="flex">'+click('undo','Undo stroke')+click('clear','Clear sketch')+(document.featurePolicy?.allowsFeature('microphone')===false?'<small>Record on your device and attach the audio below.</small>':click('record','Record voice','outline'))+'</div></div><label class="field">Attach a notebook page or a recording<input type="file" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/webm,audio/mp4,audio/wav,audio/ogg" id="attach"></label><div id="files">'+files()+'</div>'+field('describe','Describe your sketch, performance or recording.'));
}
function files(){return ['photo','sound'].map(n=>!form[n]?'':'<div>'+(n==='photo'?'<img src="'+form[n]+'" alt="Attached notebook work">':'<audio controls src="'+form[n]+'"></audio>')+click('remove-'+n,'Remove '+(n==='photo'?'photo':'audio'))+'</div>').join('')}
function sourceDetails(a){
 return '<p><strong>'+esc(a.caption)+'</strong></p><p>'+esc(a.alt)+'</p><p class="meta">'+esc(a.title)+'<br>'+esc(a.credit)+' · '+esc(a.rights)+' '+link(a.url,'Original record')+'</p>';
}
function film(x){
 const url=x.youtube?x.url+'&t='+Number(x.start||0)+'s':x.url;
 const btn=x.youtube&&!local&&/^[a-z0-9_-]{11}$/i.test(x.youtube)?'<button class="outline" data-video="'+x.youtube+'" data-start="'+Number(x.start)+'" data-end="'+Number(x.end)+'">Load film from YouTube</button>':'';
 return '<section>'+link(url,esc(x.title)+' ↗')+'<p>'+esc(x.cue)+'</p>'+btn+'<p>'+esc(x.ask)+'</p>'+detail('Without playback','<p>'+esc(x.alternative)+'</p>')+'</section>';
}
function companion(){
 const films=(media[book+'lips']||[]).filter(x=>x.lessons.includes(art==='p00'?'p18':art));
 return films.length?detail('Watch, listen or perform · '+films.length,films.map(film).join('')+field('media','What changed when you heard or saw this version?'),'class="companion"'):'';
}
function additional(){
 const a=(media[book+'lips']||[]).filter(x=>!id||x.lessons.includes(art==='p00'?'p18':art)),links=D.sources[book];
 const material=a.map(film).join('');
 return '<div class="sources">'+material+links.map(([t,u,w])=>'<p>'+link(u,esc(t))+'<br>'+esc(w)+'</p>').join('')+'</div>';
}
function seminar(){
 if(old){
 const x=D.scenes[book][+id.slice(1)-1],f=book==='f';
 const task=f?[
 'Sort the dates in Walton’s first four letters. Where does the recipient have to trust him? Compare what he wants from a friend with what he asks of his crew.',
 'Read Victor’s account of the tree in both editions. Who explains the event in each? Examine the change before deciding how much responsibility to give Victor for his later studies.',
 'Compare what Victor describes at the instant of creation with what the 1831 illustrator puts on the floor. Then use the linked manuscript from the pursuit to test how the relative positions of the two have changed. Identify the leaf you used.',
 'List what Justine says freely, what others say about her and what she says under pressure. Decide which line you would allow a jury to hear first.',
 'Read the description of the glacier before hearing the Creature. How does the scale of the landscape affect the power of the two speakers?',
 'Sketch the wall of the cottage. Mark the wall twice, once as a limit to knowledge and once as a condition of learning.',
 'Read the encounter aloud with your back turned. Now add the entrance of the family. Which impression can the audience no longer recover?',
 'Draft a promise in Victor’s words, then underline what the intended companion would have no chance to consent to.',
 'Write down whose danger Victor anticipates. Read on to the wedding night only after you can explain why.',
 'Give one sailor a chance to question Victor. Which word in his appeal would the sailor reject?',
 'Separate the last words Walton hears from the last action he sees. What final event can he never certify?',
 'Compare the 1831 frontispiece with the 1931 Universal publicity image in the archive. Cover the faces. What do hands, clothing and posture lead you to believe before the Creature speaks? Test the result against his account.'
 ][x.n-1]:'Read '+x.anchor+'. Try the passage aloud twice. What could '+x.a+' establish? Name a point '+x.z+' might dispute.';
 return '<p>'+esc(task)+'</p>'+(id==='f03'?link('https://www.themorgan.org/sites/default/files/pdf/education/FrankensteinCurriculumSection3.pdf#page=4','Creation manuscript · Notebook A, fol. 21'):'')+(f?detail('Read the editions and manuscript',additional()):goButton(art==='p00'?'p12':art,'Open the companion seminar '+icon('arrow'),'withicon plain'))+field('speech','Give the other reader a line of reply. Which part did you invent?')+field('project','Describe a second frame that challenges your version.')+field('argument','Find a later passage that could change this argument.',3);
 }
 return unit.seminar.map(([h,content],i)=>{
 if(!i&&!h)return '<div class="introtext">'+content+'</div>';
 const delayed=/open only|only after|reveal|do not read|after your first/i.test(h);
 const main='<div class="prose">'+content+'</div>'+(id==='k46'&&i>=2&&i<=10?click('essayChoice','Choose this question','outline'):'')+field('seminar'+i,id==='k46'?'Working notes':'My response',3);
 return '<section class="seminar" data-index="'+i+'">'+(delayed?detail(esc(h),main):'<h3>'+esc(h)+'</h3>'+main)+'</section>';
 }).join('');
}
function passageLab(){
 const mode=old?'legacy':id;
 if(book==='k'){
 if(mode==='k14')return '<h3>Who gets to write the other person’s thoughts?</h3>'+field('thought','Write what the figure thinks.',1)+field('reply','Write what the other person hears.',1)+click('flip','Exchange the two speech bubbles','outline')+'<div id="bubbles" class="bubbles"></div>'+field('claimShift','Which change in responsibility can the drawing itself justify?');
 return '<h3>Which part did you trust first?</h3><p>Choose a pane. Let one detail fill your view, then return to the whole picture. Which relationship existed only because of the border?</p><div class="windows">'+[0,1,2,3,4,5].map(i=>'<button class="pane" type="button" data-pane="'+i+'" aria-label="Enlarge '+(i<3?'upper':'lower')+' '+['left','middle','right'][i%3]+' pane" style="background-image:url('+paint(pickArt(art).file)+');background-position:'+((i%3)*50)+'% '+(i<3?'0':'100')+'%"></button>').join('')+'</div><div id="viewpane"></div>'+click('whole','Put the panes back together','plain withicon')+field('claimShift','Describe a relationship between two panes. Use the archive description if you prefer.');
 }
 if(book==='p'){
 if(mode==='p17')return pairingLab();
 if(['p15','p06','p05'].includes(mode))return '<h3>How much room is safe?</h3><p>Place the boy, the tiger and the supplies in the boat or on the raft. The diagram is a proposal. Correct it from your chapter.</p><div class="boatMap">'+['Bow','Middle','Stern','Raft'].map((t,i)=>'<label>'+t+'<select data-field="pos'+i+'">'+['','Pi','Tiger','Supplies','Unsafe','Unknown'].map(x=>'<option '+(form['pos'+i]===x?'selected':'')+'>'+x+'</option>').join('')+'</select></label>').join('')+'</div>'+field('claimShift','If Pi needs water, whose territory must he cross? Move one label and explain what that costs.');
 return '<h3>What survives the report?</h3><p>Give a witness three lines. The last line must name something they cannot verify. Decide which lines a second person could sign.</p>'+['What I saw','What I think it means','What I cannot check'].map((label,i)=>field('witness'+i,label,1)+'<label class="small"><input type="checkbox" data-report="'+i+'" '+(form['use'+i]?'checked':'')+'> Keep this line in the report</label>').join('')+'<div class="margin">The signed account</div><blockquote id="report"></blockquote>'+field('claimShift','What did the person who signs this gain or lose by editing it?');
 }
 return '<h3>Pass the letter on</h3><p>Write a line you think the witness could have said. You are composing a reconstruction. Leave quotation marks for words you can locate in Shelley.</p>'+field('voice','A witness speaks.',2)+field('editVoice','Walton chooses what to repeat.',2)+click('fold','Read the letter as Margaret','outline')+'<blockquote id="letter"></blockquote>'+field('claimShift','What can Margaret suspect but never recover from the letter?');
}
function labUpdate(){
 if($('#borrowed'))$('#borrowed').textContent=form.first||form.pinned||'Write your first thought above.';
 if($('#matches'))$('#matches').textContent=['Zebra','Hyena','Orange Juice','Tiger'].map((w,j)=>form['alias'+j]&&!form['alias'+j].startsWith('Choose')?w+' ↔ '+form['alias'+j]:'').filter(Boolean).join('  ·  ')||'Your first comparison will appear here.';
 if($('#report'))$('#report').textContent=[0,1,2].filter(i=>form['use'+i]).map(i=>form['witness'+i]).filter(Boolean).join(' ')||'Choose a line to include.';
 if($('#bubbles'))$('#bubbles').innerHTML=[form.thought||'…',form.reply||'…'].map((v,i)=>'<p><small>'+((i===0)!==!!form.flip?'Josie':'Rick')+'</small><br>'+esc(v)+'</p>').join('');
 if($('#letter'))$('#letter').textContent=form.fold?'Dear Margaret, '+(form.editVoice||'…'):'Original note · '+(form.voice||'…');
 if($('#viewpane')&&form.pane){const k=+form.pane-1;$('#viewpane').innerHTML='<div role="img" aria-label="'+esc(pickArt(art).alt)+'" style="background-image:url('+paint(pickArt(art).file)+');background-position:'+((k%3)*50)+'% '+(k<3?'0':'100')+'%"></div>'}
}
function schoolMap(){
 modal('Novel studies','<p class="meta">English & literature &nbsp; / &nbsp; '+esc(title(book))+(id?' &nbsp; / &nbsp; '+esc(unit.title):'')+'</p><p>Choose a book or follow a question between them.</p><div class="orbits">'+['k','p','f'].map(b=>goButton('','<span>'+pic(b+'00')+'</span>'+title(b)+(book===b?' · You are here':''),'world',b)).join('')+'</div>'+detail('Chapters of '+title(book),books[book].map(([g,ar])=>'<p><b>'+esc(g)+'</b></p><div class="flex">'+ar.map(n=>goButton(n,pic(n,'thumb')+esc(hiddenTitle[n]||findUnit(n,book==='f').title),'plain withicon',book,book==='f')).join('')+'</div>').join(''))+'<h3>Follow a question</h3>'+[
 ['Who gets to speak for someone else?','k14','p17','f07'],['When does an observation become evidence?','k02','p09','f02'],['Can you owe someone a farewell?','k35','p08','f11']].map(([t,...a])=>'<section class="connection"><p>'+t+'</p><div class="flex">'+a.map(k=>goButton(k,title(k[0])+' '+icon('arrow'),'plain withicon',k[0],k[0]==='f')).join('')+'</div></section>').join(''));
}

function statePrompt(){
 const a=pickArt(art),panel=unit.panels||units[art]?.panels||['Observation','Interpretation',unit.opening];
 const move=book==='p'?'Change the witness':book==='k'?'Look back through the glass':'Open the enclosed letter';
 return '<div class="paired"><div class="rule"></div><h3>'+esc(panel[2])+'</h3>'+field('sideA',panel[0],2)+click('change',move+' '+icon('arrow'),'outline')+
 '<div id="turn" '+(!form.turn?'hidden':'')+'><blockquote id="mirror">'+esc(form.sideA||form.first||form.pinned)+'</blockquote><p>'+info[book].pair+'</p>'+field('sideB',panel[1],2)+'</div></div>'+
 field('image',a.ask||'Explain how a detail in the picture changes your reading.',3,'Use the picture or its description. A historical comparison may also show you where the analogy fails.');
}
function plate(){
 let a=pickArt(art),face=book==='k'?'Window study':book==='p'?'Witness log':'From the archive';
 return '<aside class="artside"><figure><div class="plate '+(form.turn?'changed':'')+'" id="plate">'+pic(art,'','eager')+'<span id="overprint" aria-hidden="true"></span><span class="captionline" id="inscription"></span>'+click('zoom',icon('lens')+' Enlarge','zoom')+'</div><figcaption><div class="tag">'+face+'</div>'+esc(a.caption)+' '+detail('Description & credit',sourceDetails(a))+'</figcaption></figure>'+click('sources',icon('ear')+' Film, sound & sources','plain withicon')+'</aside>';
}
function previousText(){
 const open=work[book+'.opening.'+course]?.begin;
 const earlier=Object.keys(work).filter(k=>k!==key&&k.startsWith(book+'.'+course+'.')&&(work[k].last||work[k].answer||work[k].pinned||work[k].sideA)).sort((a,b)=>work[b].touched-work[a].touched);
 if(id==='k07')earlier.sort((a,b)=>Number(b.includes('.k06.'))-Number(a.includes('.k06.')));
 const t=work[earlier[0]],prior=t?.last||t?.answer||t?.pinned||t?.sideA||open;
 return prior?'<div class="spirit"><span class="margin">You left this in the margin.</span><blockquote>'+esc(prior.slice(0,520))+'</blockquote><p>'+esc(unit.compare||info[book].pair)+'</p>'+field('carried','Keep it, change it or tell the guide why it no longer fits.')+'</div>':'';
}
function cross(){
 let dest=old?D.scenes[book][+id.slice(1)-1].related:null;
 let b=dest?.[0]||({p:'k',k:'p',f:'k'})[book],n=dest?b+pad(dest[1]):book==='p'?({p01:'k01',p02:'k04',p05:'k25',p08:'k35',p09:'k02',p10:'k37',p17:'k20',p18:'k45'}[id]||'k03'):({k02:'p09',k04:'p02',k19:'p06',k25:'p05',k35:'p08',k45:'p18'}[id]||'p01');
 return '<p>'+esc(unit.compare||unit.opening)+'</p><p>'+esc(dest?.[3]||'Which statement in your notes would become harder to defend in the other scene?')+'</p>'+goButton(n,title(b)+' · '+esc(findUnit(n,old)?.title)+' '+icon('arrow'),'plain withicon',b,old)+field('transfer','What travels between the scenes?');
}
function lesson(){
 let seq=grid(book,old),j=seq.indexOf(id),i=old?D.scenes[book][+id.slice(1)-1]:null;
 let x=old&&book!=='f'?(units[art]||units.p10):unit,sw=old?'Close reading':'Session';
 const ask=prompt();
 $('#main').innerHTML='<div class="folio">'+goButton('',icon('left')+title(book),'plain withicon')+'<span class="meta">'+sw+' '+pad(j+1)+' / '+seq.length+'</span><div class="tools">'+courses()+pdf(old&&book!=='f')+'</div></div>'+
 '<article class="spread"><div class="reading"><div class="eyebrow">'+esc(unit.anchor)+'</div><h1>'+esc(unit.title)+'</h1><p class="deck">'+esc(unit.opening)+'</p>'+
 '<div class="ink">'+field('first','Your first thought',2,'Keep it short. You can revisit it when you have more evidence.')+click('pin',form.pinned?'Keep another version':'Keep this thought','outline')+'<div id="pinned">'+snapshots()+'</div></div>'+
 '<section class="question"><div class="flex"><span class="tag">'+course+' &nbsp; / &nbsp; '+labels[q]+'</span><span class="meta">'+(unit.duration||'')+'</span></div><h2 id="ask" tabindex="-1">'+esc(ask)+'</h2>'+
 (q==='own'?field('question','My question'):'')+detail('Try a related question','<div class="choices">'+Object.entries(labels).map(([v,label])=>goButton(id,label,v===q?'pick chosen':'pick',book,old,v)).join('')+'</div><small>A clue narrows the search. A challenge asks you to test a competing explanation. Each keeps its own notes.</small>')+
 detail('A word to try & a hint','<p><b>'+esc(x?.word)+'</b> · '+esc(x?.gloss)+'</p><p>'+esc(x?.hint)+'</p>'+detail('One more clue','<p>'+esc(x?.practice)+'</p>')+field('vocab','Use the word in a new sentence.'))+
 detail('What counts as a strong answer?',guideText())+'</section>'+
 '<div class="ribbon">'+click('answerHere','Go to my answer '+icon('arrow'),'withicon plain')+click('jumpArt','Compare the image','plain')+'</div><section class="seminars"><h2>'+(old?'At the passage':'Around the table')+'</h2>'+seminar()+'</section>'+previousText()+
 '<section id="imageStep"><h2>Read the picture</h2>'+detail(({k:'Try the window',p:'Reconstruct the account',f:'Change the letter'})[book],passageLab(),'class="experiment"')+click('zoom',icon('lens')+' Inspect the image','phoneimage outline')+statePrompt()+glassLab()+closeLab()+detail('A note from the Rainbow Spirit',sideReader(),'class="marginalia"')+companion()+'</section>'+
 '<section id="answer"><h2>Your reading</h2><div class="two">'+field('edition','Edition or translation',1)+field('page','Page, chapter or line',1)+'</div>'+field('detail','Which detail in the passage matters most?',2)+field('answer','Your answer',5)+attachments()+field('last','What will you defend or revise? Why?',3)+
 '<div class="flex">'+click('finish','Review my response '+icon('arrow'),'action')+click('mark',form.mark?'Bookmarked':'Bookmark','outline')+'</div><p id="feedback" role="status"></p><div id="award"></div></section>'+
 detail('After a discussion',field('partner','What was the strongest objection? Leave names out.')+field('ownChange','Which part did you contribute yourself? What will you keep or revise?'))+detail('Relationships & recurring symbols',mapping())+detail('Across books',cross())+detail('IB, TOK, AP & CEFR',framework())+(old?originalBook(i.page):'')+
 '<div class="folio end">'+(j>0?goButton(seq[j-1],icon('left')+' Previous','plain withicon',book,old):'')+(j+1<seq.length?goButton(seq[j+1],'Next '+sw.toLowerCase()+icon('arrow'),'action',book,old):goButton('','Return to contents','action'))+'</div></div>'+plate()+'</article>';
 positionArt();updatePlate();labUpdate();initCanvas();if(form.finished)review();
}
function mapping(){
 return detail('Words and patterns from earlier sessions',traceNotebook())+'<div class="two">'+field('person','Person or idea',1)+field('other','Who or what changes it?',1)+'</div>'+field('map','What connects them? Give the chapter where the connection changes.')+'<div class="diagram" role="img" aria-label="Relationship"><b id="who"></b><span>↔</span><b id="to"></b></div>'+field('symbol','A recurring object, sound or phrase',1)+field('symbolnote','Find it elsewhere. What did it mean the first time?')+click('notes','Compare my earlier notes '+icon('arrow'),'withicon plain');
}
function updatePlate(){
 if(!$('#plate'))return;
 $('#who').textContent=form.person||'…';$('#to').textContent=form.other||'…';
 $('.diagram').setAttribute('aria-label', [form.person,form.map,form.other].filter(Boolean).join(', ')||'Relationship map');
 const a=form.sideA||form.pinned||'',b=form.sideB||'';
 $('#mirror').textContent=a||form.first||'';
 $('#plate').classList.toggle('changed',!!form.turn);
 $('#inscription').textContent=(form.turn?b:a).slice(0,135);
 $('#inscription').hidden=!$('#inscription').textContent;
 $('#overprint').textContent=form.turn&&book==='p'?'Retelling':form.turn&&book==='f'?'Reader’s reply':'';
}
function positionArt(){
 const side=$('.artside');if(!side)return;
 if(matchMedia('(max-width:790px)').matches){if(side.previousElementSibling!==$('.deck'))$('.deck').after(side)}
 else if(side.parentNode!==$('.spread'))$('.spread').append(side);
}
window.addEventListener('resize',positionArt);
function snapshots(){return (form.history||[]).concat(form.pinned?[form.pinned]:[]).map((v,i)=>'<blockquote><small>First impressions · '+(i+1)+'</small><br>'+esc(v)+'</blockquote>').join('')}
function packageData(){return JSON.stringify({schema:storage,work})}
function saveNow(){
 dirty=true;
 if(persist)try{
  if((localStorage.getItem(storage)||'')!==before)throw Error();
  const s=packageData();localStorage.setItem(storage,s);before=s;dirty=false;
 }catch{persist=false;msg('Saving paused. Another notebook may be open or storage may be full. Export your work.')}
}
function put(k,v){
 form[k]=v;form.touched=Date.now();
 if(k!=='finished'&&k!=='mark'&&form.finished){delete form.finished;clean?.();clean=null;if($('#award'))$('#award').innerHTML='';if($('#feedback'))$('#feedback').textContent='Revised. Review again when ready.'}
 work[key]=form;saveNow();
}
function validate(raw){
 const pack=JSON.parse(raw),tmp={};
 if(![storage,previous].includes(pack.schema)||!pack.work||typeof pack.work!=='object')throw Error();
 for(const [k,ans] of Object.entries(pack.work)){
 const [b,c,n,r]=k.split('.');if(!valid(slug,b)||!ans||typeof ans!=='object'||Array.isArray(ans)) throw Error();
 if(!((c==='opening'&&valid(D.courses,n)&&k===b+'.opening.'+n)||(valid(D.courses,c)&&valid(labels,r)&&k===([b,c,n,r].join('.'))&&((/^([1-9]|1[012])$/.test(n))||n[0]===b&&!!units[n]))))throw Error();
 tmp[k]={};
 for(let [p,v] of Object.entries(ans)){
 if(!/^[a-z][a-z0-9]{0,30}$/i.test(p)||['constructor','prototype','__proto__'].includes(p))throw Error();
 if(p==='photo'||p==='sound'){
 if(v!==''&&(typeof v!=='string'||!/^data:(image\/(png|jpeg|webp)|audio\/(webm|ogg|mpeg|wav|mp4));base64,[A-Za-z0-9+/=]+$/.test(v)||v.length>12200000))throw Error();
 }else if(p==='strokes'){
 if(!Array.isArray(v)||!v.every(s=>Array.isArray(s)&&s.length<=10000&&s.every(a=>Array.isArray(a)&&a.length===2&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<10000))))throw Error();
 }else if(p==='history'){
 if(!Array.isArray(v)||!v.every(s=>typeof s==='string'&&s.length<=16000))throw Error();
 }else if(!(['number','boolean'].includes(typeof v)||typeof v==='string'&&v.length<=16000))throw Error();
 tmp[k][p]=v;
 }
 }
 return tmp;
}
function addWork(s){
 const d=validate(s);
 if(Object.keys(d).some(k=>work[k]&&JSON.stringify(work[k])!==JSON.stringify(d[k])))throw Error('Conflict');
 work={...work,...d};
}
function loadLocal(){
 try{
 const raw=localStorage.getItem(storage)||'',old=localStorage.getItem(previous);
 if((old||raw)&&!confirm('Open the notebook saved in this browser? Continue only if it belongs to you.'))return;
 if(raw)addWork(raw);else if(old)addWork(old);before=raw;persist=true;saveNow();render();if(persist)msg('This notebook will be saved on this browser.');
 }catch{msg('A different draft exists. Export before reopening in a fresh tab.')}
}
function download(){
 let link=document.createElement('a'),url=URL.createObjectURL(new Blob([packageData()],{type:'application/json'}));
 link.href=url;link.download='My-seminar-notebook.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),18000);dirty=false;msg('Check your Downloads for the notebook before leaving.');
}
function initCanvas(){
 const c=$('canvas');if(!c)return;const a=c.getContext('2d');
 let path=null;
 function redraw(){a.clearRect(0,0,c.width,c.height);a.strokeStyle='#182e37';a.lineWidth=3;a.lineJoin=a.lineCap='round';
 for(let s of [...(form.strokes||[]),...(path?[path]:[])]){a.beginPath();s.forEach(([x,y],i)=>i?a.lineTo(x,y):a.moveTo(x,y));a.stroke()}}
 const pos=e=>{const r=c.getBoundingClientRect();return [Math.round((e.clientX-r.left)*840/r.width),Math.round((e.clientY-r.top)*420/r.height)]};
 c.onpointerdown=e=>{if(path)return;path=[pos(e)];c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(!path||path.length>=9998)return;path.push(pos(e));redraw()};
 c.onpointerup=c.onpointercancel=e=>{if(!path)return;path.push(pos(e));put('strokes',[...(form.strokes||[]),path]);path=null;redraw()};redraw();
}
function attach(f,target){
 if(!f)return;
 if(!/^(image\/(png|jpeg|webp)|audio\/(webm|ogg|mpeg|wav|mp4))$/.test(f.type)||f.size>8800000)return msg('Choose a photo or audio file smaller than 8.8 MB.');
 const r=new FileReader();r.onload=()=>{if(key!==target)return msg('Return to the lesson and attach again.');put(f.type.startsWith('audio')?'sound':'photo',r.result);$('#files').innerHTML=files()};r.readAsDataURL(f);
}
async function record(btn){
 if(recording){if(recording.state==='recording')recording.stop();return}
 const target=key;
 try{
 mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});
 if(target!==key){mediaStream.getTracks().forEach(t=>t.stop());return}
 let arr=[];recording=new MediaRecorder(mediaStream);
 recording.ondataavailable=e=>arr.push(e.data);
 recording.onstop=()=>{const type=recording.mimeType.split(';')[0];mediaStream.getTracks().forEach(t=>t.stop());recording=null;btn.textContent='Record voice';attach(new Blob(arr,{type}),target)};
 recording.start();btn.textContent='Stop recording';const r=recording;setTimeout(()=>{if(recording===r&&r.state==='recording')r.stop()},120000)
 }catch{mediaStream?.getTracks().forEach(t=>t.stop());recording=null;msg('Microphone unavailable. Attach a recording or type your response.')}
}
function response(){
 const keys=['question','claimShift','first','pinned','edition','page','detail','sideA','sideB','image','media','describe','answer','last','carried','speech','project','map','vocab','transfer','argument','exception','sun','sunLink','captionReply','versionOne','versionTwo','dispute','symbol','symbolnote','person','other','thought','reply','voice','editVoice','partner','ownChange',...Object.keys(form).filter(k=>/^(seminar|extension|alias|witness|pos)\d+$/.test(k))];
 return keys.filter(k=>form[k]?.trim?.()).map(k=>k+' · '+form[k].trim()).join('\n');
}
function review(){
 const missing=[['first','Make a first observation.'],['page','Locate a page or chapter.'],['detail','Name one detail from the passage.'],['sideA','Give the first perspective a line.'],['sideB','Open the second perspective and give it a line.'],['image','Use a visual detail or the description in your comparison.'],['answer','Write or explain your response.'],['last','Explain what you would defend or change.']];
 if(q==='own')missing.unshift(['question','Name your question.']);
 if(form.photo||form.sound||form.strokes?.length)missing.push(['describe','Give a short description of the attached work.']);
 const err=missing.find(([k])=>!form[k]?.trim?.());
 if(err){$('#feedback').textContent=err[1];msg(err[1]);const field=$('[data-field="'+err[0]+'"]');if(err[0]==='sideB'&&!form.turn){$('[data-action=change]').focus();return}if(field?.closest('details'))field.closest('details').open=true;field?.focus();return}
 if(!form.finished)put('finished',true);
 $('#feedback').innerHTML='<p><strong>Ready for discussion.</strong> You can disagree with the guide.</p>'+detail('I need to check a detail','<p>'+esc(unit.hint||units[art]?.hint||unit.opening)+'</p>')+detail('I want to defend my answer','<p>'+esc(unit.challenge||units[art]?.challenge||unit.opening)+'</p><blockquote>'+esc(form.answer.slice(0,480))+'</blockquote><p>Which words will you keep even if someone objects?</p>');
 const e=$('#award');clean?.();e.innerHTML='<p class="meta">Your notebook stays here. Only the written responses on this question can go to a class guide if you choose to submit them. Give drawings and recordings to your guide separately.</p><div class="receipt"></div>';
 const w=key;clean=window.BBRainbow?.mount($('.receipt'),{id:old?'novel-'+book+'-'+id.slice(1):'seminar-'+id,tier:['hard','transfer'].includes(q)?'hard':q==='easy'?'easy':'standard',course,variant:q,criteria:[...new Set(['J2',D.levels[q][2]])],question:prompt(),response:()=>key===w&&form.finished?response():''});
}
function modal(h,content){
 const el=$('#drawer');el.innerHTML='<header><h2 id="drawer-title">'+esc(h)+'</h2>'+click('close',icon('close')+' Close','withicon plain')+'</header>'+content;if(!el.open)el.showModal();el.scrollTop=0;
}
function notes(){
 const forms=Object.keys(work).sort((a,b)=>work[b].touched-work[a].touched);
 return '<div class="flex">'+click('export','Save a notebook file','action')+'<label class="outline">Open a notebook file<input id="import" type="file" accept="application/json,.json" class="file-hidden"></label>'+click('persist',persist?'Pause saving':'Save on this browser','outline')+'</div><p class="meta">'+(persist?'Saved on this browser. Use only on a private device.':'Private session. Export before leaving or choose browser saving on a device you control.')+' You can import earlier reading notebooks. Keep any photos and recordings private.</p>'+click('oldsave','Open an earlier browser notebook')+
 '<h3>Notes and bookmarks</h3>'+detail('My words and recurring ideas',traceNotebook())+(forms.map(k=>{
 const [b,c,n,r]=k.split('.'),v=work[k],opening=c==='opening',prior=!isNaN(n),x=prior?b+pad(n):n;
 return detail(esc(title(b)+' · '+(opening?'Introduction & essay':findUnit(x,prior)?.title)+' · '+(opening?n:c+' / '+labels[r]))+(v.mark?' '+icon('mark'):''),Object.entries(v).filter(([z,w])=>typeof w==='string'&&w&&!['photo','sound','gauge'].includes(z)).map(([z,w])=>'<p><b>'+esc(z)+'</b><br>'+shortText(w)+'</p>').join('')+goButton(opening?'':x,'Open this page '+icon('arrow'),'plain withicon',b,prior,r,opening?n:c))
 }).join('')||'<p>No saved notes yet. Your first observation can be just a few words.</p>');
}
function showShelf(){
 modal('Novel studies','<p>Where would you like to read?</p>'+['k','p','f'].map(b=>goButton('','<span class="poster">'+pic(b+'00')+'</span><span><span class="name">'+title(b)+'</span>'+status(info[b].question)+'</span>'+icon('arrow'),'entry',b)).join(''));
}
function display(s){
 const d=$('#drawer');
 switch(s){
 case 'whole':put('pane',0);$('#viewpane').innerHTML='';break;
 case 'flip':case 'fold':put(s,!form[s]);labUpdate();break;
 case 'galaxy':schoolMap();break;
 case 'shelf':showShelf();break;
 case 'close':d.close();break;case 'proceed':cleared.add(id);render();$('#main').focus();break;
 case 'cover':modal('On the cover',(book==='p'?['p06','p00']:book==='k'?['k00','k02']:['f00']).map(k=>pic(k)+sourceDetails(pickArt(k))).join(''));break;
 case 'zoom':modal('Look closely',pic(art)+sourceDetails(pickArt(art))+link(pickArt(art).source,'View the full archival image online ↗'));break;
 case 'sources':modal('Pictures, sound & film','<p>These are independent comparisons. Treat an adaptation as another reader’s decision. External media need an internet connection.</p>'+additional()+detail('Picture records',Object.keys(media).filter(k=>k[0]===book&&media[k].file).map(k=>'<p>'+esc(k.toUpperCase())+' · '+link(media[k].url,esc(media[k].title))+'<br>'+esc(media[k].credit)+' · '+esc(media[k].rights)+'</p>').join('')));break;
 case 'help':modal('Using this book','<p>Choose a course and open a session you have read up to. The seminar can be used with a group. Your course question and alternate questions have separate notes. Choose a clue to start simply, or try a challenge with a rival reading.</p><p>Read, sketch and respond without a character or sign-in. Save your notebook on a personal device or export it. Awards require an owned BB character and a guide’s Tablet review. A guide can review the written response you choose to send. Attachments stay on your device.</p>');break;
 case 'intro':modal('Introduction','<span class="margin">'+info[book].question+'</span><p>'+info[book].intro+'</p><p>Begin with the passage in your edition. Write your first impression. Read the picture and the scene together. Try the other side and decide how much of your first answer survives.</p><p>Working together? Choose one person to defend the less popular reading. Swap sides before the last question.</p>'+learnMore()+goButton(list(book)[0],'Open the first session '+icon('arrow'),'action'));break;
 case 'answerHere':$('#answer').scrollIntoView();$('[data-field=answer]').focus({preventScroll:true});break;
 case 'jumpArt':$('#imageStep').scrollIntoView();break;
 case 'note':if(form.begin?.trim()){put('begin',form.begin);msg(persist?'Note saved.':'Kept in your notebook for this session.')}else $('[data-field=begin]').focus();break;
 case 'print':window.print();break;
 case 'read':case 'archive':case 'essay':tab=s;ledger();initCanvas();$('#contents').scrollIntoView();break;
 case 'pin':if(!form.first?.trim()){msg('Write a thought first.');return}if(form.pinned&&form.pinned!==form.first)put('history',[...(form.history||[]),form.pinned]);put('pinned',form.first);$('#pinned').innerHTML=snapshots();updatePlate();break;
 case 'mark':put('mark',!form.mark);$('[data-action=mark]').textContent=form.mark?'Bookmarked':'Bookmark';break;
 case 'change':if(!form.sideA?.trim()){msg('Give the first panel a detail.');$('[data-field=sideA]').focus();return}put('turn',!form.turn);$('#turn').hidden=!form.turn;updatePlate();$('[data-action=change]').textContent=form.turn?'Return to the first panel':'Open the other panel';if(form.turn)$('[data-field=sideB]').focus();break;
 case 'finish':review();break;
 case 'quiet':quiet=!quiet;document.body.classList.toggle('quiet',quiet);navBar();break;
 case 'record':record($('[data-action=record]'));break;
 case 'undo':case 'clear':put('strokes',s==='undo'?(form.strokes||[]).slice(0,-1):[]);initCanvas();break;
 case 'remove-photo':case 'remove-sound':put(s.split('-')[1],'');$('#files').innerHTML=files();break;
 case 'notes':modal('My notebook',notes());break;
 case 'persist':d.close();if(persist){persist=false;msg('Saving paused. Earlier saves remain on this browser.')}else loadLocal();break;
 case 'export':d.close();download();break;
 case 'oldsave':d.close();try{const raw=localStorage.getItem(previous);if(!raw)throw Error();if(confirm('Only open this notebook if it belongs to you. Continue?')){addWork(raw);saveNow();render();msg('Earlier work recovered. Open My notebook.')}}catch{msg('No compatible earlier notebook was found, or a draft conflicts. You can import a saved file.')}break;
 }
}
const cleared=new Set();
function render(){
 const params=new URLSearchParams(location.search),requested=params.get('b');
 if(!local&&['p','k'].includes(requested)){location.replace(bookURL(requested,params));return}
 clean?.();clean=null;setRoom();navBar();
 if(!old&&['p07','p09'].includes(id)&&!cleared.has(id)){
   const island=id==='p07';
   const boundary=island?'Chapter 92 · Pause when Pi decides to sleep in a tree.':'Chapter 99 · Pause before the investigators see the result of the sink test.';
   $('#main').innerHTML='<section class="cutoff"><div class="eyebrow">'+boundary+'</div><h1>'+(island?'Would you stay the night?':'What will the bananas do?')+'</h1><p>'+(island?'So far the island has given Pi shade, food and water. What would make you risk the sea again?':'Predict what you will see in the sink. If your prediction is right, which part of Pi’s story would still be in doubt?')+'</p>'+field('first','My prediction',3)+'<p>'+(island?'Now read to the end of Chapter 92.':'Now finish the interview and read the report in Chapter 100.')+'</p><div class="flex">'+click('proceed','Continue to the discussion','action')+goButton('','Back to contents')+'</div></section>';return
 }
 if(id&&!old&&['k07','k22','p17','p10','k45'].includes(id)&&!cleared.has(id)){
   const cutoff=({k07:'the studio conversation in Part Four',k22:'Capaldi’s proposal in Part Four',p17:'both accounts in chapter 99',p10:'the final report in chapter 100',k45:'the entire novel'})[id];
   $('#main').innerHTML='<section class="cutoff"><div class="eyebrow">Reading limit</div><h1>One moment before you turn the page.</h1><p>Open this session after you have read '+cutoff+'. It discusses what happens there.</p><div class="flex">'+click('proceed','I have read that far','action')+goButton('','Back to contents')+'</div></section>'; return;
 }
 if(id)lesson();else {ledger();initCanvas()}
}
document.addEventListener('input',e=>{const name=e.target.dataset.field;if(name){put(name,e.target.value);if(!$('.cutoff')){updatePlate();labUpdate()}}});
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return;
 if(el.hasAttribute('data-pane')){put('pane',Number(el.dataset.pane)+1);labUpdate();return}if(el.dataset.video){const frame=document.createElement('iframe');frame.title='Companion film';frame.referrerPolicy='strict-origin-when-cross-origin';frame.src='https://www.youtube-nocookie.com/embed/'+el.dataset.video+'?start='+el.dataset.start+'&end='+el.dataset.end+'&cc_load_policy=1&rel=0';frame.allowFullscreen=true;el.replaceWith(frame);return}
 if(el.dataset.go!==undefined){const t=el.dataset;$('#drawer').close();nav(t.b,t.go,t.old==='1',t.q,t.c);if(id&&el.classList.contains('pick'))$('#ask').focus();return}
 if(el.dataset.action==='essayChoice'){put('question',el.closest('section').querySelector('h3').textContent);msg('Question recorded. Write your argument below.');return}
 if(el.dataset.action)display(el.dataset.action);
});
document.addEventListener('change',async e=>{
 const el=e.target;
 if(el.hasAttribute('data-report')){put('use'+el.dataset.report,el.checked);labUpdate()}
 if(el.id==='course')nav(book,id,old,q,el.value);
 if(el.id==='attach')attach(el.files[0],key);
 if(el.id==='import'&&el.files[0])try{addWork(await el.files[0].text());$('#drawer').close();saveNow();render();msg('Notebook imported. Open My notebook to return to a draft.')}catch{$('#drawer').close();msg('A draft conflicts or this file is invalid. Open a fresh tab to compare copies.')}
});
$('#drawer').addEventListener('close',()=>{if($("#drawer")&&!$("#drawer").open)$('#drawer').replaceChildren()});
document.addEventListener('submit',e=>{
 if(e.target.id!=='jump')return;e.preventDefault();
 const dest=e.target.querySelector('input').value.toLowerCase().trim().replace(/^([kpf])(\d)$/,'$10$2');
 if(!valid(slug,dest[0])||!list(dest[0]).includes(dest)){msg('Use the short reading code from the ledger.');return}
 nav(dest[0],dest,dest.startsWith('f'));
});
window.addEventListener('popstate',()=>{tab='read';render()});
window.addEventListener('beforeprint',()=>{$$('textarea').forEach(el=>{let a=document.createElement('div');a.className='onpaper';a.textContent=el.value||' ';el.after(a)})});
window.addEventListener('afterprint',()=>$$('.onpaper').forEach(a=>a.remove()));
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
render();
})();
