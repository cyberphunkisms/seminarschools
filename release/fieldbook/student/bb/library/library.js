(()=>{
 const $=k=>document.getElementById(k), {tasks,skills}=BB_DATA, el=(tag,s)=>{let a=document.createElement(tag);a.textContent=s;return a}
 let rows=Object.entries(tasks).filter(([,t])=>!t.flagged),more=18
 function options(id,x){for(let s of [...new Set(x)].sort()){let o=el('option',s);o.value=s;$(id).append(o)}}
 options('area',rows.map(([,t])=>t.subject));options('format',rows.map(([,t])=>t.kind));options('criterion',Object.values(skills).map(a=>a.name))
 let grades=Array.from({length:12},(_,i)=>'Grade '+(i+1))
 for(let g of grades)$('year').append(el('option',g))
 const url=new URL(location)
 for(let key of ['q','area','format','criterion','year'])if(url.searchParams.has(key))$(key).value=url.searchParams.get(key)
 function show(){
  let q=$('q').value.trim().toLowerCase()
  for(let k of ['q','area','format','criterion','year']){let v=$(k).value;if(v)url.searchParams.set(k,v);else url.searchParams.delete(k)}
  history.replaceState(null,'',url)
  let found=rows.filter(([id,t])=>(!$('area').value||t.subject===$('area').value)&&(!$('format').value||t.kind===$('format').value)&&(!$('year').value||t.tags?.includes($('year').value)||(t.low<=+$('year').value.slice(6)&&t.high>=+$('year').value.slice(6)))&&(!$('criterion').value||skills[t.targets]?.name===$('criterion').value)&&q.split(/\s+/).every(w=>[id,t.subject,t.title,t.kind,t.code,t.task,t.tags?.join(' '),skills[t.targets]?.name].join(' ').toLowerCase().includes(w)))
  let results=$('list');results.replaceChildren();$('count').textContent=found.length+' assignments · '+Math.min(more,found.length)+' shown'
  for(const [key,t] of found.slice(0,more)){
   const box=el('section',''),top=el('b',t.subject+' · '+t.code);top.className='eyebrow'
   let a=el('a',t.kind==='Participation'?'Do your MBTI':'Open activity');a.className='go';a.href=t.route||'/'+t.page.replace(/index.html$/,'')+'#bb'
   box.append(top,el('h2',t.title),el('strong',t.kind+(skills[t.targets]?' · '+skills[t.targets].name:'')),el('p',t.task),a)
   if(t.kind!=='Participation'){const b=el('a','Choose character');b.href='/bb/play/account/#task='+key;box.append(b)}
   results.append(box)
  }
  $('more').hidden=found.length<=more
 }
 $('filters').addEventListener('input',()=>{more=18;show()})
 $('filters').addEventListener('submit',e=>e.preventDefault())
 $('filters').onreset=()=>setTimeout(()=>{more=18;show()},0)
 $('more').onclick=()=>{more+=18;show()}
 show()
})()
