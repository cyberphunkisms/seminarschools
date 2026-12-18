/* Existing search remains active. Only the public worksheet records are indexed. */
(()=>{
  "use strict"
  const data=document.getElementById('bb-public-activities')
  const input=document.querySelector('#project-query, main input[type="search"], input[type="search"], [role="search"] input[name="q"]')
  if (!data||!input) return
  const catalogue=JSON.parse(data.textContent)
  const clean=t=>t.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en').replace(/[^a-z0-9]+/g,' ').trim()
  const choices=catalogue.map(([id,title,label,path])=>({id,title,label,path,match:clean(title),key:clean(id).replaceAll(' ','')}))
  const region=document.createElement('div')
  region.id='bb-nearby';region.hidden=true
  region.setAttribute('role','region');region.setAttribute('aria-label','Bookworm Burrows search results')
  const form=input.closest('form')||input.closest('[role="search"]')||input.closest('label')||input
  form.after(region)
  const row=(label,href,desc)=>{
    const link=document.createElement('a')
    link.href=href;link.textContent=label
    const p=document.createElement('p');p.append(link)
    if(desc)p.append(document.createTextNode(' · '+desc))
    region.append(p)
  }
  const q=()=>{
    const phrase=clean(input.value),id=phrase.replaceAll(' ','')
    region.replaceChildren();region.hidden=true
    if(phrase.length<2)return
    if(/^(?:(?:create|make|build|design|continue|continue my|choose|save|edit) (?:my |a |an |your |new |a new )?)?(?:character(?: sheet| card| creator)?|hero|worm ?card|bb character|bookworm burrows character)$/.test(phrase)){
      row('Create or reopen a character','/bb/portal/','Choose a character creator or continue a saved hero.')
      row('Print a character sheet','/bookwormcard/')
    }
    if(/^(?:sign ?in|log ?in|my work|resume|my notebook|my progress|sign ?up|register|create (?:an )?account|continue my work|save my work|account)$/.test(phrase)){
      row('Sign in to my notebook','/bb/play/account/#login','Reopen a saved character or assignment.')
      row('Create an account','/bb/play/account/#signup','Some accounts need school approval.')
      row('Practise as a guest','/modules/multiverse/#home','Start without an account.')
    }
    const scores=choices.map(c=>[c,c.key===id||c.id===phrase||c.id==='L-'+phrase?4:c.match===phrase?3:c.match.startsWith(phrase)?2:phrase.length>3&&c.match.includes(phrase)?1:0]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
    for(const [c] of scores.slice(0,5))row(c.id+' · '+c.title,c.path,c.label)
    if(scores.length>5)row('Browse more activities','/modules/multiverse/#library')
    if(region.childElementCount){
      const marker=document.createElement('strong');marker.textContent='Bookworm Burrows';region.prepend(marker);region.hidden=false
    }
  }
  input.addEventListener('input',q);input.addEventListener('change',q)
  form.addEventListener('reset',()=>setTimeout(q,0));window.addEventListener('pageshow',q);window.addEventListener('popstate',()=>setTimeout(q,0));q()
})()
