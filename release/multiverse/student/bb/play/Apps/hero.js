/* Bookworm Burrows • student character workshop */
(() => {
'use strict'
const by=id=>document.getElementById(id), node=(tag,txt)=>{const n=document.createElement(tag);n.textContent=txt;return n}
const edition=document.documentElement.dataset.edition,small=edition==='studio',older=edition==='teen'
const separator=' · ',trim=v=>typeof v==='string'?v.trim():''
const button=(label,action)=>{const b=node('button',label);b.type='button';b.onclick=action;return b}
const status=text=>{by('status').textContent=text;by('msg').textContent=text}
const fields={name:80,role:160,purpose:512,moves:1024,limits:512,signature:350}
const entries={
 role:['Form',small?'Pick a shape for your hero.':'Who is your hero when the book opens?',
 'Moth|Stone|Cloud|Fox|Spark|Snail|Tree|Dragon',
 'Map maker|Firefly|Glass fox|Stargazer|Singer|Inventor|Owl|Time keeper|Tiny giant|Rain cloud|Key maker|Stone lion|River|Courier|Sky sailor|Living book|Mask maker|Baker|Archer|Story thief|Page keeper|Mirror|Actor|Shadow',
 'Witness|Map maker|Apprentice|Healer|Sailor|Courier|Runaway|Investigator|Outcast|Exile|Interpreter|Archivist|Rival|Defector|Actor|Messenger|Builder|Guard|Poet|Fugitive|Judge|Scribe|Mimic|Double'],
 purpose:['Goal',small?'Why go inside the book?':'What do you hope to change inside this book?',
 'Find a friend|Go home|Save a tree|Fix a bell|Help a lost cat|Find the sun|Share a song|Stop a flood',
 'Find a lost page|Save the ship|Fix a bridge|Catch a lie|Stop the storm|Lift a spell|Free a friend|Find the truth|Follow a song|Visit the moon|Rescue a town|Heal the sea|Return a ring|Keep a promise|Make peace|Solve a riddle|Find a key|Speak to a star|Mend a map|Wake a dragon|Help a rival|Build a home|Learn a name|End a chase',
 'Recover a memory|Pay an old debt|Protect a rival|Prove a story false|Reopen a trial|Steal a secret|Return a gift|Defy a prophecy|Reunite a family|Save a language|Change a verdict|Prevent a war|Reverse a bargain|Expose a forgery|Repair a treaty|Free a witness|Earn forgiveness|Find a missing voice|Find a way home|Challenge a law|Share a discovery|Break a cycle|Win an election|Stop a betrayal'],
 moves:['Moves',small?'What can your hero do?':'What could you try when the story takes an unexpected turn?',
 'Jump high|Fly|Glow|Dig|Hide|Roar|Swim|Grow tall',
 'Read footprints|Mimic voices|Speak to birds|Freeze water|Walk on walls|Read dreams|Shrink|Light a path|Mend a page|Make a decoy|Bend a shadow|Hear a secret|Turn invisible|Borrow a face|Slow time|Taste colours|Draw a door|Tame a wave|Grow a forest|Test a clue|Build a raft|Trade places|Find a rhyme|Wake a statue',
 'Read erased words|Cross a memory|Forge a seal|Speak in echoes|Make a decoy|Borrow a skill|Swap two voices|Sense a lie|Fold a distance|Break a spell|Draw a passage|Trade time|Bind a promise|Reveal a motive|Rewind one minute|Trace a rumour|Change a rule|Translate dreams|Question a ghost|Test an alibi|Summon a witness|Erase a trail|Silence a room|Offer a truce'],
 limits:['Limits',small?'When is it hard to use a gift?':'What can go wrong? Add a cost, a rule or a fear.',
 'Needs light|Tires fast|Fears bells|Needs a friend|Gets lost|Cannot swim|Fears heights|Needs quiet',
 'Needs rain|Only at dusk|One try a day|Afraid of ice|Too loud|Cannot lie|Loses a word|Needs a key|Needs a mirror|Uses a wish|Gets sleepy|Needs a team|Ten seconds|Leaves a trail|Only in books|Needs a song|Fears fire|Needs sunshine|Noisy wings|Gets smaller|Must ask first|Needs ink|Can be seen|Forgets the way',
 'Loses a memory|Leaves a witness|Breaks a promise|Must tell the truth|Needs permission|Has until dawn|Loses a day|Takes a risk|Reveals a secret|Owes a favour|Needs a rival|Costs a name|Forgets a face|Must work alone|Cannot use twice|Leaves evidence|Draws attention|Needs silence|Shares the cost|Weakens a friend|Can be copied|Ends a truce|Cannot undo it|Helps a rival']
}
let active='role',heroId='',owner='',privacy='',canSave=true,localCard=''
try{owner=sessionStorage.getItem('bb.bound.who')||'';privacy=localStorage.getItem('bb.privacy.v1')||''}catch{canSave=false}
function trusted(){try{return canSave&&owner===(sessionStorage.getItem('bb.bound.who')||'')&&privacy===(localStorage.getItem('bb.privacy.v1')||'')}catch{return false}}
for(const [key,[title]] of Object.entries(entries)){
 const label=node('label',title),area=node('textarea','')
 label.htmlFor=area.id=key;area.rows=2;area.autocomplete='off';area.maxLength=fields[key]
 area.placeholder='Write your own idea or choose above.'
 by('writing').append(label,area)
 const tab=button(title,()=>show(key));tab.dataset.field=key;by('boards').append(tab)
}
by('name').maxLength=fields.name;by('signature').maxLength=fields.signature
const items=Array.from({length:6},(_,i)=>{
 const item=node('input','')
 item.placeholder='Item '+(i+1);item.maxLength=100;item.autocomplete='off';item.setAttribute('aria-label','Bag item '+(i+1));by('items').append(item);return item
})
const encounter=small?'A boat has gone into the fog. You hear a bell twice. Was it one bell or two? What will your hero try?':older?'The keeper has marked the island as lost. A courier claims to have landed there an hour ago. As the last boat departs, a stranger asks you to hide the map. What do you do, and what risk are you taking?':'A boat returns with a wet map. An island has vanished from the page. One sailor says it sank. Another says the ink washed off. How could your hero test a clue?'
by('encounter').textContent=encounter
by('next').href='/modules/practice/#'+(small?'CL-098':older?'CL-120':'CL-112')
const list=key=>by(key).value.split(separator).map(x=>x.trim()).filter(Boolean)
function add(key,s){
 const options=list(key),n=options.indexOf(s)
 if(n>-1)options.splice(n,1);else options.push(s)
 const next=options.join(separator)
 if(next.length>fields[key]){status('Shorten your '+entries[key][0].toLowerCase()+' first.');return}
 by(key).value=next;refresh()
}
function show(key){
 active=key
 const a=entries[key],choices=a[small?2:older?4:3].split('|')
 by('ask').textContent=a[1];by('choices').replaceChildren()
 choices.splice(choices.length/2,0,'')
 const icons=['🦋🪨☁️🦊✨🐌🌳🐉','👫🏠🌳🔔🐈☀️🎵🌊','🦘🪽💡⛏️🫥🦁🐟🌱','💡🥱🔔🤝🧭🏊🧗🤫']
 let icon=0
 const getIcons=Array.from(icons[Object.keys(entries).indexOf(key)].replace(/\uFE0F/g,''))
 for(const s of choices){
  const b=button(s||'My own idea',()=>{if(s)add(key,s);else{const a=by(key);a.focus();a.setSelectionRange(a.value.length,a.value.length)}})
  if(!s)b.className='own'
  else {b.dataset.pick=s;if(small){const badge=node('span',getIcons[icon++]);badge.setAttribute('aria-hidden','true');b.prepend(badge)}}
  by('choices').append(b)
 }
 refresh()
}
function hero(){
 const h={edition,items:items.map(i=>i.value.trim()).filter(Boolean),portrait:''}
 for(const key in fields)h[key]=by(key).value.trim().slice(0,fields[key])
 return h
}
function refresh(){
 const h=hero(),dl=node('dl','')
 by('heroName').textContent=h.name||'Your hero'
 const value=(k,v)=>{if(v)dl.append(node('dt',k),node('dd',v))}
 for(const key in entries)value(entries[key][0],h[key])
 value('Signature',h.signature);value('Bag',h.items.join(separator))
 if(by('scene').value.trim()){value('First scene',encounter);value('My move',by('scene').value.trim())}
 by('preview').replaceChildren(dl.children.length?dl:node('p','Add an idea. Your character will grow here.'))
 document.querySelectorAll('[data-field]').forEach(b=>b.setAttribute('aria-pressed',String(active===b.dataset.field)))
 document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(list(active).includes(b.dataset.pick))))
}
document.querySelector('.form').addEventListener('input',refresh)
const canvas=by('draw'),c=canvas.getContext('2d'),face=by('face')
let pen='#17473e',pointer=null,stack=[],ink=false,loadSeq=0
const snapshot=()=>ink?canvas.toDataURL('image/png'):''
function image(){
 face.hidden=!ink
 if(ink)face.src=snapshot();else face.removeAttribute('src')
}
function restore(url){
 const seq=++loadSeq
 ink=false;pointer=null;c.clearRect(0,0,440,440);image()
 if(!url||!/^data:image\/png;base64,[A-Za-z0-9+/=]{8,1500000}$/.test(url))return
 const pic=new Image()
 pic.onload=()=>{
  if(seq!==loadSeq)return
  const scale=Math.min(440/pic.width,440/pic.height),w=pic.width*scale,h=pic.height*scale
  c.drawImage(pic,(440-w)/2,(440-h)/2,w,h);ink=true;image()
 }
 pic.onerror=()=>{if(seq===loadSeq)status('The portrait could not open. Keep your original file for the drawing.')}
 pic.src=url
}
function remember(){stack.push(snapshot());if(stack.length>14)stack.shift()}
for(const [name,col] of Object.entries({Ink:'#17473e',Gold:'#d48b17',Coral:'#be473a',Blue:'#316297',Plum:'#723663',Eraser:'transparent'})){
 const p=button(name,()=>{pen=col;for(const b of by('pens').children)b.setAttribute('aria-pressed',String(b===p))})
 p.setAttribute('aria-pressed',String(pen===col));p.style.setProperty('--pen',col);by('pens').append(p)
}
const xy=ev=>{const r=canvas.getBoundingClientRect();return [(ev.clientX-r.left)*440/r.width,(ev.clientY-r.top)*440/r.height]}
canvas.onpointerdown=ev=>{
 if(pointer!==null||ev.button!==0)return
 remember();loadSeq++;pointer=ev.pointerId;canvas.setPointerCapture(pointer)
 c.globalCompositeOperation=pen==='transparent'?'destination-out':'source-over'
 c.strokeStyle=pen==='transparent'?'#fff':pen;c.lineCap='round';c.lineJoin='round';c.lineWidth=small?10:6
 if(pen==='transparent')c.lineWidth=26
 const [x,y]=xy(ev);c.beginPath();c.moveTo(x,y);c.lineTo(x+.01,y+.01);c.stroke();ink=true
}
canvas.onpointermove=ev=>{if(pointer===ev.pointerId){c.lineTo(...xy(ev));c.stroke()}}
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=ev=>{
 if(pointer!==ev.pointerId)return
 pointer=null;c.globalCompositeOperation='source-over';image()
}
by('undo').onclick=()=>{if(stack.length)restore(stack.pop())}
by('clear').onclick=()=>{remember();restore('')}
function reset(h={},scene='',drawing=''){
 for(const key in fields)by(key).value=trim(h[key]).slice(0,fields[key])
 items.forEach((b,i)=>b.value=Array.isArray(h.items)?trim(h.items[i]).slice(0,100):'')
 by('scene').value=trim(scene).slice(0,2600)
 stack=[];restore(drawing);show('role')
}
by('reset').onclick=()=>{if(confirm('Clear this character and start a new one?')){heroId='';localCard='';reset();status('New character. Saved files stay as they were.')}}
by('print').onclick=()=>window.print()
by('download').onclick=()=>{
 const h=hero(),v={schema:'bb-character-workshop-v1',hero:h,scene:by('scene').value,drawing:snapshot()}
 if(localCard)v.characterId=localCard
 const a=node('a',''),url=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}))
 a.href=url;a.download='Bookworm-'+edition+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),6000)
 status('Keep the file somewhere private. Open it here to continue.')
}
by('open').onclick=()=>by('file').click()
by('file').onchange=async ev=>{
 const f=ev.target.files[0];ev.target.value=''
 if(!f)return
 try{
  if(f.size>2000000)throw Error()
  const v=JSON.parse(await f.text())
  // Local file identity can survive a return to the creator. A school account
  // never uses an imported file identifier as authority to replace a character.
  let h=v.hero,drawing='',scene='',which='Workshop file'
  if(['seminarschools-bbinvite-v1','seminarschools-bbinvite-v2'].includes(v.schema)){
    which='First Letters'
    const val=k=>v.answers?.[k]?.include===true?trim(v.answers[k].value):''
    h={name:val('character-name'),role:val('combined-character'),moves:(Array.isArray(v.heroes)?v.heroes:[]).filter(y=>y?.include===true).map(x=>trim(x.part)).filter(Boolean).join(separator)}
    if(v.sketch?.include===true)drawing=trim(v.sketch.image)
  }else if(v.type==='bb_wormcard_save'&&v.version===3){
    which='Version 3 card'
    if(!v.data||typeof v.data!=='object'||Array.isArray(v.data)||('included' in v&&!Array.isArray(v.included)))throw Error()
    const val=k=>!('included' in v)||v.included.includes(k)?trim(v.data[k]):''
    const combined=[...new Set([val('species'),val('characterClass')].filter(Boolean))].join(separator)
    h={name:val('characterName'),purpose:val('motivation'),role:combined,moves:val('abilities'),
     limits:val('abilityLimits'),signature:val('signature'),items:val('carriedObject').split(/\r?\n| • | · /).map(trim).filter(Boolean)}
    drawing=val('portrait')
  }else if(v.schema==='bb-character-workshop-v1'){
    drawing=trim(v.drawing);scene=trim(v.scene)
  }else throw Error()
  if(!h||typeof h!=='object'||Array.isArray(h))throw Error()
  const warnings=[]
  for(const [key,n] of Object.entries(fields)){
   if(trim(h[key]).length>n)warnings.push(key+' (up to '+n+' characters)')
  }
  if(Array.isArray(h.items)&&(h.items.length>6||h.items.some(i=>trim(i).length>100)))warnings.push('equipment (up to six items of 100 characters)')
  if(scene.length>2600)warnings.push('first scene (up to 2,600 characters)')
  if(drawing&&!/^data:image\/png;base64,[A-Za-z0-9+/=]{8,1500000}$/.test(drawing)){
   warnings.push('drawing (this format or size cannot be opened)')
   drawing=''
  }
  if(warnings.length&&!confirm('This copy will shorten or leave out the following details.\n\n'+warnings.join('\n')+'\n\nKeep your original. Open the shorter copy?')){status('Import cancelled. Your draft is unchanged.');return}
  if((ink||Object.values(fields).some((_,i)=>by(Object.keys(fields)[i]).value.trim())||items.some(x=>x.value.trim())||by('scene').value.trim())&&!confirm('Replace this draft with a character from the file?'))return
  localCard=typeof v.characterId==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(v.characterId)?v.characterId:''
  heroId='';reset(h,scene,drawing);status(which+' opened as a new character. Keep the original for other details. Check your ideas before saving.')
 }catch{status('Choose a Bookworm character JSON file under 2 MB.')}
}
by('send').onclick=()=>{
 if(!trusted()){status('The account changed or storage is unavailable. Download a copy first.');return}
 const h=hero()
 if(!h.name){by('name').focus();status('Choose an invented name for your hero.');return}
 if(!confirm('Bring the character text to the account screen? Save a file first if you want to keep your drawing and first scene.'))return
 try{
 const key='bb.hero.out.v1'
 if(sessionStorage.getItem(key)&&!confirm('Replace the character waiting on the account screen?'))return
 sessionStorage.setItem(key,JSON.stringify({who:owner,id:heroId,hero:h}))
 location.assign('/bb/play/account/')
 }catch{status('Your browser blocked the handoff. Download a copy to keep it.')}
}
function take(key){
 if(!trusted())return null
 try{const raw=sessionStorage.getItem(key);sessionStorage.removeItem(key);return raw&&raw.length<64000?JSON.parse(raw):null}catch{return null}
}
show('role')
const saved=take('bb.hero.in.v1')
if(saved&&saved.who===owner&&saved.hero?.edition===edition){
 heroId=owner?trim(saved.id):'';reset(saved.hero);status('Your character is open. Return to your account to save changes.')
}
const ideas=take('bb.portal.ideas.v1')
if(ideas?.key===edition&&ideas.who===owner&&ideas.scope===JSON.stringify([owner,privacy||null])&&Date.now()-ideas.at>=0&&Date.now()-ideas.at<28800000&&Array.isArray(ideas.figures)){
 for(const box of ideas.figures.slice(0,35)){
 const t=trim(box?.idea).slice(0,180);if(!t)continue
 by('ideas').hidden=false;document.querySelector('#ideas .tools').append(button(t,()=>{show('moves');add('moves',t)}))
 }
}
function protect(){
 if(canSave&&!trusted()){heroId='';reset();by('ideas').hidden=true;document.querySelector('#ideas .tools').replaceChildren();canSave=false;status('The account changed. Reopen the workshop for a new character.')}
}
window.addEventListener('pageshow',protect)
window.addEventListener('storage',ev=>{if(ev.key==='bb.privacy.v1'||ev.key===null)protect()})
})()

