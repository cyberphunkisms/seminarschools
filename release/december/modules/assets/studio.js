(() => {
"use strict";
const host=document.getElementById('workshop');
if(!host)return;
const find=s=>host.querySelector(s), all=s=>Array.from(host.querySelectorAll(s));
host.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]');
 if(!link)return;
 const target=document.getElementById(link.hash.slice(1));
 if(!target)return;
 for(let p=target.parentElement;p;p=p.parentElement)if(p.localName==='details')p.open=true;
});
const fields=all('[data-draft]'), key='seminar.practice.11.'+host.dataset.code;
const status=find('[data-feedback]'), say=t=>status.textContent=t;
const drawers=all('details.stage'), open=(i,scroll=true)=>{
 drawers[i].open=true;
 if(scroll){drawers[i].querySelector('summary').focus();drawers[i].scrollIntoView({block:'start'});}
};
let first='', second='', paper=false;
const report=()=>{
 find('[data-first]').textContent=first;
 find('[data-second]').textContent=second;
 find('[data-first-note]').hidden=!first;
 find('[data-second-note]').hidden=!second;
 find('[data-paper]').checked=paper;
};
function save(){
 const payload={first,second,paper,answers:fields.map(n=>n.value)};
 try{
  localStorage.setItem(key,JSON.stringify(payload));
  say('Practice saved in this browser. Download a copy before you leave a shared screen.');
 }catch{say('Practice stays on this page only. Download a copy before you leave.')}
}
try{
 let saved=JSON.parse(localStorage.getItem(key));
 if(saved&&Array.isArray(saved.answers)){
  first=String(saved.first||'');second=String(saved.second||'');paper=!!saved.paper;
  fields.forEach((f,i)=>f.value=String(saved.answers[i]||''));
  if(first||paper)open(1,false);if(second||fields[2].value)open(2,false);
  if(second) find('.solution').open=true;
  say('Your practice is here. On a shared screen, download your work and clear this practice when you finish.');
 }
}catch{}
report();
fields.forEach(f=>f.addEventListener('input',save));
find('[data-paper]').addEventListener('change',e=>{paper=e.target.checked;save()});
function advance(i){
 const t=fields[i].value.trim();
 if(!t&&!paper){
   fields[i].focus();fields[i].setCustomValidity('Write your idea or select “I’m working on paper” in step 1.');fields[i].reportValidity();fields[i].setCustomValidity('');say('Write your idea first or choose “I’m working on paper”.');return;
 }
 if(i===0) {first=first||t;open(1);}
 if(i===1) open(2);
 if(i===2){second=second||t;find('.solution').open=true;find('.solution summary').focus()}
 report();save();
}
function sheet(){
 const title=document.title.split('|')[0].trim();
 let body=[host.dataset.code+'   /   '+title,'',find('.orientation').textContent];
 for(const n of all('[data-include]')){
  if(n.matches('textarea'))body.push(n.parentElement.querySelector('span').textContent,n.value||'__________________________________');
  else if(n.hasAttribute('data-first-note')||n.hasAttribute('data-second-note')){if(!n.hidden)body.push(n.textContent)}
  else if(!n.closest('details')||!n.closest('[data-hint]')||n.closest('[data-hint]').open)body.push(n.textContent);
 }
 if(paper)body.push('Also see my paper work.');
 return body.join('\n\n');
}

host.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.go!==undefined)return advance(+b.dataset.go);
 if(b.hasAttribute('data-print')){
   const state=all('details').map(d=>d.open);
   all('details').forEach(d=>{d.open=!d.hasAttribute('data-hint')||d.open});
   fields.forEach(el=>el.nextElementSibling.textContent=el.value||'\n\n\n');
   document.body.classList.add('only-practice');
   const reset=()=>{document.body.classList.remove('only-practice');all('details').forEach((d,i)=>d.open=state[i])};
   window.addEventListener('afterprint',reset,{once:true});window.print();return;
 }
 if(b.hasAttribute('data-download')){
   const url=URL.createObjectURL(new Blob([sheet()],{type:'text/plain;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download=host.dataset.code+'-practice.txt';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),30000);say('Check Downloads for your practice file. Save your longer lesson notes separately.');return;
 }
 if(b.hasAttribute('data-erase')){
  if(!confirm('Clear just this practice, including the saved first try? Your other lesson notes will stay.'))return;
  fields.forEach(f=>f.value='');first='';second='';paper=false;report();
  all('details').forEach(d=>d.open=d===drawers[0]);find('.solution').open=false;
  try{localStorage.removeItem(key);say('Practice cleared. The longer lesson has separate notes.')}catch{say('Practice cleared here. Browser storage is unavailable.')}
  if(find('#place-reset'))find('#place-reset').click();all('.printdraft').forEach(n=>n.textContent='');open(0);
 }
});
drawers[1].addEventListener('toggle',()=>{
 if(drawers[1].open&&!first&&fields[0].value.trim()){first=fields[0].value.trim();report();save()}
});
find('.solution').addEventListener('toggle',()=>{
 if(find('.solution').open&&!second&&fields[2].value.trim()){second=fields[2].value.trim();report();save()}
});
if(find('.zero-lab')){
 const cases={
  '035':['0','3','5','0','Thirty-five. Three tens and five ones. A zero at the front adds no hundreds.'],
  '305':['3','0','5','0','Three hundred five. The 3 now counts hundreds. The 5 still counts ones.'],
  '350':['3','5','0','0','Three hundred fifty. Both digits moved one place left from 35. Each now counts ten times as much.'],
  '35.0':['0','3','5','0','Thirty-five. Adding zero tenths leaves the value at 35.'],
  '3.05':['0','0','3','05','Three and five hundredths. The zero fills the tenths place. The 5 is now five hundredths.']
 };
 const cells=all('.places strong'),out=find('.zero-result'),choices=all('[data-digit]');
 function reset(){choices.forEach(c=>c.setAttribute('aria-pressed','false'));cells.forEach((z,i)=>{z.textContent=['','3','5','',''][i];z.classList.remove('accent-zero')});out.textContent='Predict first. Which two choices still mean thirty-five?'}
 find('#place-reset').addEventListener('click',reset);
 choices.forEach(c=>c.addEventListener('click',()=>{
   const k=c.dataset.digit,u=cases[k],digits=k.split('.'),display=(digits[0].padStart(3,' ')+(digits[1]||'').padEnd(2,' ')).split('');
   cells.forEach((z,i)=>{z.textContent=display[i];z.classList.toggle('accent-zero',display[i]==='0')});
   choices.forEach(a=>a.setAttribute('aria-pressed',String(a===c)));out.textContent=u[4];
 }));
}
})();
