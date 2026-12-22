/* BB* module handoff. No automatic requests, local XP bank, HTML insertion or hidden grade changes. */
;(()=>{
'use strict'
const tiers=Object.freeze({easy:1,standard:2,hard:3}), titles={easy:'Easier',standard:'Standard',hard:'Harder'}
const practice=()=>0 // Compatibility only. Local work never issues a balance.
const tablet={"Q1":["Frame a useful question","A question identifies what this clue-based action must establish.","Reasoning, Perception"],"Q2":["Plan an investigation","The investigation plan supports the named search or decision.","Reasoning, Perception, Judgment"],"Q3":["Observe and record clues","Observed details support the named noticing or tracking action.","Perception"],"Q4":["Check information","Reliability checks support the named knowledge claim or decision.","Reasoning, Judgment"],"Q5":["Keep an evidence trail","The evidence trail supports the named research claim.","Reasoning"],"Q6":["Investigate a gap","An identified information gap is investigated for this action.","Reasoning, Perception"],"M1":["Use source and world knowledge","Accurate source-world knowledge supports the named action.","Reasoning, Judgment"],"M2":["Explain relationships","Explained relationships support a particular inference.","Reasoning"],"M3":["Interpret in context","Context supports an interpretation, choice or viewpoint.","Reasoning, Judgment, Perspective"],"M4":["Represent or model","A map or model supports a particular route, search or mechanism.","Reasoning, Dexterity, Perception"],"M5":["Connect and synthesize","Sources are combined with an explained contribution from each.","Reasoning, Ingenuity"],"M6":["Adapt to a new context","A sourced idea is adapted to the current setting with explained changes.","Reasoning, Ingenuity, Judgment"],"J1":["State a clear claim","An examinable claim identifies the intended decision.","Reasoning, Judgment"],"J2":["Connect evidence to conclusions","Evidence is linked to the named conclusion or tactic.","Reasoning, Judgment, Perception"],"J3":["Judge using criteria","A stated standard supports a particular choice.","Judgment"],"J4":["Consider alternatives","A serious alternative is considered in this decision or exchange.","Judgment, Perspective, Influence"],"J5":["Match certainty to evidence","The action distinguishes established facts from uncertain claims.","Reasoning, Judgment, Perception, Attunement"],"J6":["Explain consequences","Consequences support the named choice under pressure.","Judgment, Resolve, Perspective"],"D1":["Define the purpose","A purpose guides a particular invention or adaptation.","Ingenuity"],"D2":["Generate possibilities","Distinct alternatives are developed for the named problem.","Ingenuity, Judgment"],"D3":["Transform and combine","Interacting parts establish an authored device or magical technique.","Ingenuity, Attunement"],"D4":["Connect the parts coherently","Authored motives, features, limits and consequences form a coherent description of this ability.","Strength, Dexterity, Endurance, Reasoning, Judgment, Influence, Perception, Resolve, Ingenuity, Perspective, Attunement"],"D5":["Work within constraints","The plan uses the actual constraints of this named ability.","Strength, Dexterity, Endurance, Reasoning, Judgment, Influence, Perception, Resolve, Ingenuity, Perspective, Attunement"],"D6":["Make the idea examinable","Enough authored detail makes this particular feat examinable.","Strength, Dexterity, Endurance, Reasoning, Judgment, Influence, Perception, Resolve, Ingenuity, Perspective, Attunement"],"P1":["Choose writing tools or techniques","Selecting a method supports work on the named ability. No technique-selection combat bonus.",""],"P2":["Execute the taught operation","Only explicitly taught and elicited language operations enter this ability task.",""],"P3":["Control writing craft","The agreed writing technique serves this ability description or action.",""],"P4":["Meet the text's requirements","The text fulfils the agreed purpose of this ability task.",""],"P5":["Use resources responsibly","Tool use, permission and attribution conditions are recorded. No automatic stat points.",""],"P6":["Adapt writing technique","A demonstrated method adjustment supports this ability task under changed demands.",""],"E1":["Fit purpose and audience","Audience-aware writing supports this particular interaction.","Influence, Perspective"],"E2":["Organize for meaning","Organization makes the relevant ability relationships or action sequence followable.","Strength, Dexterity, Endurance, Reasoning, Judgment, Influence, Perception, Resolve, Ingenuity, Perspective, Attunement"],"E3":["Choose expressive details","Chosen words and details make the intended feature or action effective.","Strength, Dexterity, Endurance, Reasoning, Judgment, Influence, Perception, Resolve, Ingenuity, Perspective, Attunement"],"E4":["Use the medium","The chosen medium explains this ability. Artwork alone cannot establish writing control.",""],"E5":["Make meaning accessible","A faithful explanation or message supports this particular exchange.","Influence, Perspective, Reasoning"],"E6":["Clarify for the audience","A response addresses an evidenced misunderstanding.","Influence, Perspective"],"C1":["Respond to others","The authored response engages with what the other character actually said.","Influence, Perspective"],"C2":["Build shared understanding","The attributed contribution improves a particular shared plan.","Influence, Perspective, Judgment"],"C3":["Coordinate contributions","Record the student contribution to the named shared task. Team output is not individual evidence.",""],"C4":["Use feedback or disagreement","An explained response to feedback supports a revision of this ability text.",""],"C5":["Credit work and follow permissions","Record authorship, credit and permission. Compliance earns no combat points.",""],"R1":["Set a checkable goal","A specific goal directs work on this ability. Choosing a goal grants no points by itself.",""],"R2":["Check work against criteria","A criteria-based check identifies strengths and gaps in this ability text.",""],"R3":["Locate or explain a problem","An evidenced diagnosis supports a particular change to this ability text.",""],"R4":["Revise deliberately","An attributable revision addresses a named writing problem.",""],"R5":["Evaluate the change","Compare matched criteria in the two attempts. Improvement, no change and decline remain possible.",""],"R6":["Carry learning forward","A reasoned next step or transfer is demonstrated for this ability, with the new demand recorded.",""]}
const controls=new Map()
const epoch=()=>{
 try{
  const who=sessionStorage.getItem('bb.bound.who')
  if(!who||sessionStorage.getItem('bb.signout.pending')==='1'||localStorage.getItem('bb.signout.pending')==='1')return ''
  const stamp=JSON.stringify([who,localStorage.getItem('bb.privacy.v1')])
  return sessionStorage.getItem('bb.account.epoch.v1')===stamp?stamp:''
 }catch{return ''}
}
const stop=()=>{for(const clean of controls.values()) clean(); controls.clear()}
window.addEventListener('pagehide',stop)
window.addEventListener('storage',e=>{if(!e.key||['bb.privacy.v1','bb.signout.pending'].includes(e.key))stop()})
const node=(tag,label)=>{const x=document.createElement(tag); if(label!=null)x.textContent=label;return x}
function button(label,handler){
 const x=node('button',label);x.type='button';x.addEventListener('click',handler);return x
}
function link(label,href){const a=node('a',label);a.href=href;return a}
const text=x=>String(x??'').trim()
function mount(box,options) {
 if(!box||!options)return
 const id=text(options.id),tier=text(options.tier||'standard')
 const abort=new AbortController()
 for(const [b,clean] of controls)if(!b.isConnected||b===box){clean();controls.delete(b)}
 box.replaceChildren()
 if(!/^[a-zA-Z0-9-]{1,90}$/.test(id)||!Object.hasOwn(tiers,tier)){
   box.append(node('p','Ask your guide to check the assignment code or challenge.'));return
 }
 const account='/bb/play/account/#task='+encodeURIComponent(id)
 if(['bb-study-resource','bb-reflection-30'].includes(id)){
   box.append(link('Open the original BB instructions',account));return
 }
 const status=node('p'), panel=node('div'), support=node('details'),start=button('Check my BB assignment',open)
 status.setAttribute('role','status')
 const criteria=[...new Set([].concat(options.criteria||[]).filter(c=>Object.hasOwn(tablet,c)))]
 support.append(node('summary','How this enters my Tablet'))
 support.append(node('p','You can read, write and revise without a character. A class guide can review work you choose to share with a saved BB character.'))
 for(const c of criteria){
   const skill=tablet[c],p=node('p')
   p.append(link(c+' · '+skill[0],'/bookwormcard/tablet/06_Tablet_Two_Sides.html#player/'+c),
     document.createTextNode(' · '+skill[1]+(skill[2]?' Eligible abilities include '+skill[2]+'.':' Your guide records evidence separately from ability ratings.')))
   support.append(p)
 }
 box.append(support)
 if(!/^https?:$/.test(location.protocol)||window!==window.top||document.documentElement?.hasAttribute?.('data-private-preview')){
   box.append(node('p','Keep this response with code '+id+' for your guide. Open the school site to submit online.'));return
 }
 box.append(start,document.createTextNode(' '),link('Open BB for paper or notebook work',account),panel,status)
 let generation=0, timeout
 function clean(){
  clearTimeout(timeout);generation++;abort.abort();panel.replaceChildren();start.disabled=true
  status.textContent='Reopen this activity to use your current account.'
 }
 controls.set(box,clean)
 async function send(action,params,mark){
   const handle=generation
   if(!mark||mark!==epoch())throw Error('Save a copy of your work before leaving. Open BB in this tab, sign in and return to this activity.')
   const who=JSON.parse(mark)[0]
   let res,b
   try{
    res=await fetch('/api/bb-account',{method:'POST',credentials:'same-origin',mode:'same-origin',redirect:'error',
     cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-BB-Client':'account-v1','X-BB-View':'ledger'},
     body:JSON.stringify({action,who,actor:who,task:id,...params}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(25000)])})
    b=await res.json()
   }catch{throw Error('No receipt arrived. Keep your work and check BB before trying again.')}
   if(handle!==generation||!box.isConnected||mark!==epoch()||b?.who&&b.who!==who)throw Error('Your session changed. Reopen this page.')
   if(!res.ok||!b||b.who!==who)throw Error(b?.error||'Sign in and check your saved character in BB.')
   return b
 }
 function progress(state){
  window.dispatchEvent(new CustomEvent('rainbow-progress',{detail:{id,status:state}}))
 }
 function error(e){
  if(!abort.signal.aborted){panel.replaceChildren();status.textContent=e.message;start.disabled=false}
 }
 async function open(){
  const mark=epoch()
  start.disabled=true;panel.replaceChildren();status.textContent='Checking this assignment…'
  try{
   const a=await send('rainbowOpen',{},mark)
   if(a.id!==id||!Number.isSafeInteger(a.version)||typeof a.revision!=='string'||!Array.isArray(a.heroes))throw Error('Reopen this assignment in BB.')
   const rows=a.tablet?.rows
   const reviewed=a.tablet?.edition==='BB-RUBRIC-7.2'&&Array.isArray(rows)&&rows.length&&rows.every(r=>
     r&&Object.hasOwn(tablet,r.code)&&Number.isInteger(r.rating)&&r.rating>=0&&r.rating<=4&&text(r.descriptor)&&text(r.reason))
   const received=a.status==='confirmed'&&reviewed&&Number.isSafeInteger(a.credit)&&a.credit>0&&a.heroes.some(h=>h.id===a.hero)
   const credit=received?' '+a.credit+'XP!':''
   if(received){
     const receipt=node('details')
     receipt.append(node('summary','Read the decision'))
     if(a.explanation)receipt.append(node('p',a.explanation))
     for(const r of a.tablet?.rows||[])receipt.append(node('p',r.code+' · '+r.descriptor+' '+r.reason))
     panel.append(receipt)
   }
   if(a.status==='pending'){progress('submitted');status.textContent='With your guide.'+credit;start.disabled=false;return}
   if(received)progress('approved')
   if(a.status==='returned')progress('returned')
   if(!a.heroes.length)throw Error('Your reading stays here. To send it to a guide, create a character in BB first.')
   const label=node('label','Send as '),choose=node('select')
   for(const h of a.heroes){const opt=node('option',h.name);opt.value=h.id;choose.append(opt)}
   label.append(choose)
   const skillNames={Reasoning:'INT',Judgment:'WIS',Perception:'PER',Perspective:'EMP',Influence:'CHA',Ingenuity:'ING',
     Strength:'STR',Dexterity:'DEX',Endurance:'CON',Resolve:'RES',Attunement:'ATT'}
   const ability=node('select'),pick=node('label','Which ability did you use? '),empty=node('option','Keep this as coursework')
   empty.value='';ability.append(empty)
   for(const name of new Set(criteria.flatMap(code=>tablet[code][2].split(', ')))){
     if(!Object.hasOwn(skillNames,name))continue
     const opt=node('option',name);opt.value=skillNames[name];ability.append(opt)
   }
   pick.append(ability)
   if(criteria.length)pick.append(node('small',' Point to the action in your response. A guide checks the connection before you propose a change.'))
   const approval=node('label'),check=node('input');check.type='checkbox'
   approval.append(check,document.createTextNode(' This is my own contribution. Share my answer, prompt, course, challenge, chosen ability and hero’s name, role, moves and limits with my class guide.'))
   const submit=button(a.status==='new'?'Send for review':'Send my revision',async()=>{
    if(!check.checked){status.textContent='Check the sharing choice before submitting.';return}
    if(!choose.value||mark!==epoch())return error(Error('Reopen your account first.'))
    const answer=text(typeof options.response==='function'?options.response():options.response)
    if(!answer||answer.length>12000){status.textContent='Write a response of up to 12,000 characters first.';return}
    submit.disabled=true;start.disabled=true;choose.disabled=true;status.textContent='Waiting for the school receipt…'
    try{
     const result=await send('submit',{version:a.version,hero:choose.value,response:answer,
       rainbow:{tier,ability:ability.value||'',course:text(options.course),variant:text(options.variant),question:text(options.question),revision:a.revision}},mark)
     if(result.version!==a.version+1||!result.entries?.some(e=>e.kind==='task'&&e.id===id&&e.hero===choose.value&&e.status==='pending'))throw Error('Could not verify this submission. Check BB before trying again.')
     panel.replaceChildren();clearTimeout(timeout)
     status.textContent='Submitted for Tablet review.'
     start.disabled=false;progress('submitted')
    }catch(e){error(e)}
   })
   if(a.restricted){
     panel.append(node('p','This assignment requires the original adult content check. '),link('Review and submit in BB',account));status.textContent='';start.disabled=false;return
   }
   panel.append(node('p','Assignment '+id+' · '+a.criterion+' · '+a.proof),label,...(criteria.length?[pick]:[]),node('p','Keep names and personal details out of the response. For earlier or signed work, use the existing BB record.'),approval,node('p'),submit)
   status.textContent=credit.trim()||(a.status==='confirmed'?'Open My work in BB to see the earlier record.':a.status==='returned'?'Open My work in BB to read your guide’s feedback.':'Ready for your guide to review.')
   clearTimeout(timeout)
   timeout=setTimeout(()=>{panel.replaceChildren();start.disabled=false;status.textContent='Check your account again to send work.'},240000)
  }catch(e){error(e)}
 }
 return clean
}
window.BBRainbow=Object.freeze({mount,practice})
window.dispatchEvent(new CustomEvent('rainbow-ready'))
})()
