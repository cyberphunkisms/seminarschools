// One server identity, two existing storage namespaces. Only the player ledger
// scores assignments. Never infer common work from text, name, time or grade.
import {adult,approved} from './access.mjs'
import {participantKey} from './review-scope.mjs'
import {schoolKey,readSchool,schoolRun,earlierPages} from './school.mjs'
import {Problem,operate,readPlayer,academicHero,rewardPlan} from './ledger.mjs'
import {petAccount} from './ledger.mjs'
// flock
const { flockAccount } = (()=>{
function RoostRules(){
 const clamp=(n,a=0,b=100)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:a))
 const name=(v,n=26)=>typeof v==='string'?v.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n):''
 const hash=v=>[...String(v)].reduce((s,c)=>Math.imul(s^c.codePointAt(0),16777619)>>>0,2166136261)
 const check=(v,m)=>{if(!v)throw Error(m)}
 const ids=['a','b','c','d','e','f','g']
 const paths=['scout','song','shelter']
 const roles=['Lookout','Singer','Keeper']
 const tones=['finds a path through the dark','recognises voices in the wind','keeps the youngest safe']
 const rarity=['Vesper','Lark','Moss','Fable','Ash','Lyric','Dusk']
 const age=['egg','baby','young','adult','elder']
 const bonded=s=>s.birds.filter(o=>o.kind!=='companion'&&['home','away'].includes(o.state))
 const members=s=>s.birds.filter(b=>b.state==='home')
 const can=b=>b&&b.state==='home'&&b.age!=='egg'
 const earns=b=>can(b)&&b.kind!=='companion'
 const lookup=(s,id)=>s.birds.find(b=>b.id===id)
 // Two birds can participate per flight. Even the largest flock gets an
 // entire rotation before anyone becomes restless.
 function patience(s){
  const n=s.birds.filter(earns).length,round=Math.ceil(n/2)
  return {bored:Math.max(3,round),restless:Math.max(6,round+Math.max(2,Math.ceil(n/8)))}
 }
 function freshCrew(s){
  const g=s.gathered,h=s.history[0]
  if(!g)return true
  if(!h||s.turn<=g.turn)return false
  return h.who!==g.who||!!(h.helper&&h.helper!==g.helper)||
   (s.birds.filter(earns).length<=2&&h.way!==g.way)
 }
 const canGather=s=>s.cohesion<5||freshCrew(s)
 const make=(id,n,k,seed,i)=>({id,name:n,seed,kind:k,age:'adult',hue:(seed%360),mark:(seed%167+seed%360+71)%360,tempo:.7+seed%80/100,role:roles[i%3],mood:'happy',state:'home',bond:4,neglect:0,years:0,uses:0,parents:[],genes:[1+seed%7,1+(seed>>5&7),1+(seed>>8&7)],last:'',pair:'',echo:'',mastery:[0,0,0]})
 const log=(s,t)=>{s.log.unshift(t);s.log.length=Math.min(48,s.log.length)}
 function start(dm,pet){
  const seed=pet?.ink?.seed||hash(pet?.look?.name||'book')
  const birds=dm?ids.map((id,i)=>({...make(id,rarity[i],'crow',hash('rainbowsol.'+i),i),hue:Math.round(360*i/7),years:i===0?14:i,age:i===6?'young':'adult'})):[{...make('a',pet.look.name,'spirit',seed,seed%3),age:['baby','young','young','adult'][pet.stage]}]
  return {v:2,mode:dm?'rainbowsol':'player',birds,leader:'a',seq:8,turn:0,policy:'first',paid:{},log:[dm?'Seven crows answer Rainbowsol. Vesper leads them across the Digital Void.':'The first light belongs to '+pet.look.name+'. Choose who answers it.'],history:[],cohesion:8,event:'idle',flight:0,settled:false,pledge:'',visits:0}
 }
 function clean(raw,dm,p){
  if(raw==null)return start(dm,p)
  const s=structuredClone(raw)
  check(s&&s.v===2&&s.mode===(dm?'rainbowsol':'player')&&Array.isArray(s.birds)&&s.birds.length>0&&s.birds.length<=512&&s.birds[0].id==='a','This flock belongs to another edition. Keep your original save.')
  const seen=new Set()
  for(const b of s.birds){
   check(/^[a-z][a-z0-9]{0,8}$/.test(b.id)&&!seen.has(b.id)&&['home','away','retired','memory'].includes(b.state)&&age.includes(b.age)&&['spirit','crow','companion'].includes(b.kind)&&roles.includes(b.role)&&Array.isArray(b.parents)&&[b.genes,b.mastery].every(r=>Array.isArray(r)&&r.length===3&&r.every(Number.isFinite)),'A member of this flock is missing information.')
   seen.add(b.id);b.name=name(b.name)||'Echo'
   for(const k of ['years','uses','bond','neglect','seed','tempo','hue','mark'])check(Number.isFinite(b[k])&&b[k]>=0,'Check the original flock save.')
  }
  check(s.paid&&typeof s.paid==='object'&&[s.history,s.log].every(Array.isArray)&&Number.isSafeInteger(s.seq)&&s.seq>=8&&Number.isSafeInteger(s.turn)&&Number.isFinite(s.cohesion)&&Number.isSafeInteger(s.flight)&&Number.isSafeInteger(s.visits)&&s.turn>=0&&s.cohesion>=0&&s.cohesion<=10,'The flock record is incomplete.')
  for(const line of Object.values(s.paid))check(Array.isArray(line)&&line.length<=5&&line.every(id=>seen.has(id)),'Keep the prior distribution record.')
  return s
 }
 const key=c=>'r.'+(c.receipt||c.task)
 function capacity(env){
  if(env.dm)return 256
  const x=env.xp
  return x>=50?256:x>=25?16+Math.floor((x-25)/3):x>=15?6:x>=8?4:x>=3?2:1
 }
 function split(s,count,mode,chosen,offset=0){
  const pool=members(s).filter(earns)
  const primary=pool.find(b=>b.id==='a')||pool[0]
  if(mode==='used')pool.sort((a,b)=>(b.lastTurn||0)-(a.lastTurn||0))
  const recent=pool.filter(b=>b.lastTurn&&b.lastTurn>=s.turn-2)
  const list=mode==='used'&&recent.length?recent:pool
  return primary?Array.from({length:count},(_,i)=>mode==='first'?primary.id:mode==='focus'?(earns(lookup(s,chosen))?chosen:primary.id):list[(i+offset)%list.length].id):[]
 }
 function sync(s,env){
  const pet=env.pet,b=s.birds[0]
  if(!env.dm){
   b.name=pet.look.name
   b.age=['baby','young','young','adult'][pet.stage]||'baby'
   const link=JSON.stringify([pet.ink?.links,pet.ink?.beat,pet.ink?.story,pet.ink?.mark,env.light||''])
   const hx=hash(link)
   b.hue=((parseInt(pet.look.coat?.slice(1)||'0',16)||0)+b.seed)%360
   b.mark=(b.seed+hx+17*b.mastery[0]+39*b.mastery[1]+55*b.mastery[2])%360
   b.tempo=[.7,1,1.45][pet.ink?.tempo??1]+(hx%19)/100
   let offset=0
   for(const c of pet.claims){
    const k=key(c),prev=s.paid[k]||[]
    const share=split(s,c.units,s.policy,s.focus,s.policy==='even'?offset:0)
    s.paid[k]=[...prev,...share.slice(prev.length)].slice(0,c.units)
    offset+=c.units
   }
  }
  if(!env.dm){
   const last=pet.ink?.links?.at(-1)
   s.guideBeat=last?.[1]??(pet.claims.length?category(pet.claims.at(-1)):0)
  }
  if(!can(lookup(s,s.leader)))s.leader=members(s).find(can)?.id||'a'
  return s
 }
 function category(c){
  const task=String(c.task||'')
  if(/^MV-(MAT|SCI|GEO|CMP|RES)-/i.test(task))return 0
  if(/^(MV-(ART|LAN|ENG|ESL|MED)-|novel|seminar|bb-read-)/i.test(task))return 1
  if(/^MV-(HIS|CIV|BUS|HPE|LAW|SOC|CAR)-/i.test(task))return 2
  if(/^(math|science|geography|comput)/i.test(c.subject))return 0
  if(/^(art|language|english|literature|grammar|music)/i.test(c.subject))return 1
  return /^[MQ]/i.test(c.skill)?0:/^[PJ]/i.test(c.skill)?1:2
 }
 function scores(s,env){
  const r=Object.fromEntries(s.birds.map(b=>[b.id,[0,0,0]]))
  if(!env.dm)for(const c of env.pet.claims)for(const id of s.paid[key(c)]||[])if(Object.hasOwn(r,id))r[id][category(c)]++
  return r
 }
 function profile(b,t,display=false){
  const mixed=b.genes.map((g,i)=>g+b.mastery[i]*2+t[i]*3)
  const sum=mixed.reduce((a,c)=>a+c,0)
  if(!display)return mixed.map(n=>Math.round(n*100/sum))
  // Largest remainders keep the bars at 100% without changing inherited traits.
  const bars=mixed.map(n=>Math.floor(n*100/sum))
  const order=[0,1,2].sort((a,c)=>mixed[c]*100%sum-mixed[a]*100%sum)
  const left=100-bars.reduce((n,x)=>n+x,0)
  for(const i of order.slice(0,left))bars[i]++
  return bars
 }
 const scenes=[
  ['The broken bridge','The last plank is gone. A chick calls from the far side.','Find a shallow crossing','Call the chick closer','Weave a sling'],
  ['The listening door','A door opens for a familiar voice. Someone behind it repeats your words.','Trace the echo','Sing with a missing beat','Muffle the echo'],
  ['Storm over the stacks','A cloud is erasing ink. There is time to carry one page.','Follow the map','Save the names','Fold a roof'],
  ['The sleeping giant','A worm circles its ear. A startled breath could scatter the flock.','Watch the worm','Hum in time','Guard the sleepers'],
  ['A second sun','Two dawns appear in the water. One of them is moving upstream.','Track the reflection','Call to the light','Hide the nest'],
  ['The empty perch','A stranger knows your signal and wants a place beside you.','Look for followers','Trade songs','Offer a safe branch'],
  ['The paper city','A courier folds the street into an envelope. Your friends are still inside.','Inspect the folds','Call for a reply','Hold the flap open'],
  ['The quiet vote','Two groups have chosen different routes home. Neither wants to follow.','Try both paths','Hear both calls','Build a meeting place']
 ]
 // Each return uses the route actually taken on the previous visit.
 // Only authored lines are rendered here. Names remain in the escaped log.
 const echoes=[
  ['The chick remembers the shallows. Today the water is rising.','The chick answers with your old call, but another voice answers too.','The brass key is still in the sling. Now a second chick needs it.'],
  ['Something has drawn a tiny map on the page from the hinge.','The door has learned to sing the missing beat itself.','The covered keyhole is warm. The page inside has stopped turning.'],
  ['The tunnel on the old map has a new entrance.','The last name you saved is fading from the list.','The shelter you folded is leaking ink onto the books below.'],
  ['The worm has learned how to hide in the reflected light.','A ripple in the river keeps time with your old lullaby.','The giant is sleeping again. This time a second ear is listening.'],
  ['The stranger blinks. Which sun went dark?','Your call comes back from a third shore.','A second feather has appeared beside the first.'],
  ['The tracks you found now lead back to your own perch.','The stranger has changed one note of the tune you learned.','The letter has come back, sealed with one of your own feathers.'],
  ['A child has drawn a third road between the two you found.','One of the two voices has gone quiet.','The families you helped return with a smaller envelope. It moves.'],
  ['The groups recognise the bridge but disagree about repairing it.','The chick has grown. Now it wants its own vote.','The rafters of your meeting place are full of tiny nests.']
 ]
 const clues=[
  ['Ripples break around a line of stones.','The chick turns its head at the sound of your wings.','The wind has tangled a rope around the rail.'],
  ['Dust moves at the bottom hinge.','The echo never repeats the final note.','The voice grows faint when a wing blocks the keyhole.'],
  ['Lightning makes a map show through the ink.','The books are whispering names as their pages fade.','The driest page has a crease down the middle.'],
  ['The worm turns whenever the light shifts.','The giant breathes in a steady rhythm.','A deep breath could pull the smallest birds off the ledge.'],
  ['Only one reflection passes beneath the bridge.','A voice comes from the other bank every time the light moves.','The light has just reached the edge of the nest.'],
  ['There are twice as many footprints as you expected.','The stranger leaves a pause for you to answer.','The stranger is carrying a soaked letter under one wing.'],
  ['A road runs along the seam.','Someone inside keeps tapping in pairs.','A corner is closing on the last house.'],
  ['Both routes cross the same river.','Each group has heard only half the story.','The youngest birds have nowhere to land while the others debate.']
 ]
 function scene(s){
  const i=s.turn%scenes.length
  const a=scenes[i],b=lookup(s,s.leader)
  const prev=s.history.find(r=>r?.title===a[0]&&[0,1,2].includes(r.way))
  const echo=prev?(prev.ok?echoes[i][prev.way]:'The detour took you back here. What did you miss the first time?'):''
  const want=(i+Math.floor(s.turn/scenes.length)+(s.lastWay??0)+b.seed%3+(s.guideBeat||0)+(prev?(prev.ok?prev.way+1:2):0))%3
  return {title:a[0],text:echo?echo+' '+a[1]:a[1],choices:a.slice(2),want,hint:clues[i][want]}
 }
 function act(raw,env,x){
  const s=sync(clean(raw,env.dm,env.pet),env)
  const b=lookup(s,x.id),c=lookup(s,x.other),isDM=env.dm,wild=isDM||env.xp>=25
  const active=members(s),p=bonded(s),t=scores(s,env),newId=()=>'m'+(s.seq++).toString(36)
  const room=()=>check(p.length<capacity(env)&&s.birds.length<512,'Care for this group before inviting another member.')
  const say=(v,ev='idle')=>{s.event=ev;log(s,v)}
  if(x.op==='companion'||x.op==='invite'){
   const free=x.op==='companion'
   if(!free)room()
   const n=name(x.name)
   check(n&&s.birds.length<512,'Give your companion a short name.')
   const id=newId(),v=hash(s.birds[0].seed+'-'+n+id+s.turn)
   const f=make(id,n,free?'companion':x.kind==='crow'?'crow':'spirit',v,v%3)
   if(!free&&!isDM)f.age='young'
   if(free)f.echo=name(x.note,80)
   s.birds.push(f)
   say(n+(free?' joins as a story companion. Their own history stays intact.':' has answered your call. Try a flight together.'),'fly')
  }else if(x.op==='policy'){
   check(!isDM&&['even','first','used','focus'].includes(x.policy),'Choose how the next reward travels.')
   if(x.policy==='focus'){check(earns(b),'Choose a bonded creature.');s.focus=b.id}
   s.policy=x.policy;say('Future shares will follow your choice. Past assignments keep their distribution.','song')
  }else if(x.op==='allocate'){
   check(!isDM,'Rainbowsol has no XP.')
   const claim=env.pet.claims.find(y=>key(y)===x.key)
   check(claim&&Array.isArray(x.line)&&x.line.length===claim.units,'Share exactly the available amount.')
   const prior=s.paid[x.key]
   check(x.line.every((id,i)=>prior[i]===id||earns(lookup(s,id))&&earns(lookup(s,prior[i]))),'A departed member keeps their share.')
   s.paid[x.key]=x.line.slice()
   say('Each share of '+claim.task+' is accounted for. Your meals stay in the common basket.','song')
  }else if(x.op==='recall'){
   check(b?.state==='away','This member is already here.')
   check(s.cohesion>=5,'Restore trust to five before asking them back.')
   b.state='home';b.neglect=0;b.bond=3;b.mood='happy';s.cohesion--;say(b.name+' returns with a signal learned upstream. The reunion uses one trust.','fly');b.mark=(b.mark+61)%360
  }else if(x.op==='visit'){
   check(/^BB[0-9a-f]{8}$/i.test(x.code),'Use the ten characters on another perch card.')
   s.visitor=parseInt(x.code.slice(2),16);s.visits++;say('A visitor answers across the water. Listen for the extra beat on your next flight.','song')
  }else{
   check(can(b),'Choose a member who can take part.')
   if(x.op==='flight'){
    const way=paths.indexOf(x.way),q=scene(s);check(way>=0,'Choose a route.')
    const ready=b.age!=='baby',beforeTrust=s.cohesion,wait=patience(s)
    const oldPair=b.pair&&lookup(s,b.pair)
    const wing=can(c)&&c!==b?c:x.other!=='-'&&can(oldPair)?oldPair:null
    const helper=wing&&wing.age!=='baby'&&wing.role===roles[way]
    const skilled=ready&&(roles[way]===b.role||t[b.id][way]>=5||b.mastery[way]>=3)
    const repeated=b.last===x.way&&b.streak>=2
    b.streak=b.last===x.way?(b.streak||1)+1:1
    const visitor=Number.isInteger(s.visitor)&&s.visitor%3===way
    const success=way===q.want||((skilled||helper)&&!repeated)||visitor
    s.turn++;s.flight+=+success;s.lastWay=way
    const team=wing?[b,wing]:[b]
    const events=[]
    let hatched=false,separated=false
    for(const a of active){
     a.years++
     if(a.age==='egg'){
      if(a.years>=2){a.age='baby';a.years=0;hatched=true;events.push(a.name+' hatches with a flash of both parents’ light.')}
      continue
     }
     if(team.includes(a)){
      if(a!==b)a.streak=0
      a.uses++;a.lastTurn=s.turn;a.neglect=0;a.last=paths[way]
      a.mastery[way]++;a.bond=clamp(a.bond+(success?2:1),1,10)
      a.mark=(a.mark+7+way*31+(visitor?39:0))%360
      a.tempo=clamp(a.tempo+(way===1?.09:way===2?-.06:.02),.55,1.9)
     }else a.neglect++
     a.mood=a===b&&repeated?'bored':a.neglect>=wait.restless?'restless':a.neglect>=wait.bored?'bored':'happy'
     if(a.kind==='companion'||!isDM&&a.id==='a')continue
     if(a.age==='baby'&&a.uses>=2){a.age='young';events.push(a.name+' can fly with the others now.')}
     else if(a.age==='young'&&a.uses>=4&&a.years>=5){a.age='adult';a.adultSince=a.years;events.push(a.name+' comes of age.')}
     else if(a.age==='adult'&&a.years-(a.adultSince||0)>=Math.max(32,2*wait.restless)){a.age='elder';events.push(a.name+' takes the elder’s perch.')}
    }
    const restless=active.filter(a=>a.mood==='restless'&&a.kind!=='companion')
    const loss=restless.length?(restless.length>=Math.max(5,Math.ceil(active.filter(earns).length/3))?2:1):0
    s.cohesion=clamp(s.cohesion+(success?1:-1)-loss,0,10)
    const overlooked=restless.filter(a=>a.id!==s.leader&&(isDM||a.id!=='a'))
    // A reassuring call can bring a straggler back. It cannot stand in
    // indefinitely for taking a neglected bird along on a real flight.
    if(wild&&overlooked.length&&(s.cohesion<=3||
       (s.cohesion===4&&overlooked.some(a=>a.neglect>=2*wait.restless)))){
     const leave=overlooked.sort((a,b)=>b.neglect-a.neglect).slice(0,Math.min(8,Math.ceil(overlooked.length/2)))
     separated=true
     leave.forEach(a=>a.state='away')
     events.push(leave.map(a=>a.name).join(', ')+(leave.length===1?' sets':' set')+' out on their own. Rebuild trust to call them back.')
    }
    const outcomes=[
     ['finds a crossing under the bridge. The chick leaves a feather on the latch.','calls the chick over. Something behind the next door copies its voice.','weaves a sling and pulls the chick up with a brass key in its beak.'],
     ['locates a hollow hinge. A wet page slips out.','holds one note back. The door opens on the missing beat.','covers the keyhole. In the silence, a page turns by itself.'],
     ['reads a map by lightning and spots a tunnel behind a giant ear.','saves a list of names. One is still being whispered.','folds a shelter just as a sleeping giant exhales.'],
     ['catches the worm following a ray of reflected light.','hums until the worm crawls towards the river.','keeps the giant asleep long enough to escape into the sunrise.'],
     ['discovers the second sun reflected in a stranger’s eye.','hears a voice answering from the opposite shore.','conceals the nest. Someone leaves a feather on the empty perch.'],
     ['spots a second set of tracks leading into a paper city.','learns a tune from the visitor. The rooftops ripple in time.','makes room for the stranger, who brings a letter for the city.'],
     ['unfolds the street and finds two roads drawn on the back.','calls the names on the envelope. The reply comes in two voices.','keeps the flap open until the last two families emerge.'],
     ['finds the two roads meet at a broken bridge.','repeats each call until both sides hear the same chick crying.','builds a meeting place. From the rafters comes a frightened chirp.']
    ]
    const detail=success?b.name+' '+outcomes[(s.turn-1)%outcomes.length][way]:b.name+' misses the signal. The flock takes a detour and loses trust.'
    if(repeated)events.push(b.name+' wants to try a different job.')
    if(helper&&!skilled&&way!==q.want&&success)events.push(wing.name+' showed the way.')
    const result=detail+(visitor?' The visitor joins in.':'')+(hatched?' A new chick hatched.':'')+(separated?' Part of the flock left.':'')
    s.history.unshift({turn:s.turn,who:b.id,helper:wing?.id||'',way,title:q.title,choice:q.choices[way],result,trustDelta:s.cohesion-beforeTrust,ok:success})
    s.history.length=Math.min(s.history.length,80)
    say(q.title+' · '+detail+(visitor?' The visitor joins in.':'')+(events.length?' '+events.join(' '):''),hatched?'hatch':separated?'split':success?['scout','song','fly'][way]:'shelter')
    delete s.visitor
   }else if(x.op==='gather'){
    if(canGather(s)){
     const h=s.history[0],fresh=freshCrew(s)
     s.cohesion=Math.min(fresh?10:5,s.cohesion+2)
     s.gathered={turn:s.turn,who:h?.who||b.id,helper:h?.helper||'',way:h?.way??-1}
     if(fresh)b.bond=clamp(b.bond+1,0,10)
     say(b.name+' gathers the flock. A bird that feels left out still needs a turn.','song')
    }else say('The flock has heard your call. Try another flyer or bring a different partner.')
   }else if(x.op==='lead'){
    check(wild&&earns(b)&&['adult','elder'].includes(b.age)&&b.bond>=4,'A trusted adult can lead an advanced flock.')
    s.leader=b.id;say(b.name+' takes the lead. The others wait for a new signal.','fly')
   }else if(x.op==='part'){
    const mate=lookup(s,b.pair)
    check(x.confirm===true&&mate&&mate.pair===b.id&&(mate.age==='elder'||b.age==='elder'),'Only a pair with an elder can end their nesting partnership here.')
    mate.pair=b.pair=''
    say(b.name+' and '+mate.name+' leave their shared nest. Their family history stays in the journal.','song')
   }else if(x.op==='pair'||x.op==='nest'){
    check((isDM||env.xp>=15)&&earns(b)&&earns(c)&&b!==c&&b.age==='adult'&&c.age==='adult','Select two different adult creatures.')
    const kin=u=>{const found=new Set(),todo=[u.id];while(todo.length){const id=todo.pop();if(found.has(id))continue;found.add(id);const member=lookup(s,id);if(member)for(const parent of member.parents)todo.push(parent)}return found}
    check(![...kin(b)].some(k=>kin(c).has(k)),'Choose two unrelated adults.')
    if(x.op==='pair'){
     check(!b.pair&&!c.pair,'These creatures already have a partner.')
     check(b.bond>=4&&c.bond>=4,'Spend time with both creatures before introducing them.')
     b.pair=c.id;c.pair=b.id;b.pairedAt=c.pairedAt=s.turn
     say(b.name+' offers a feather. '+c.name+' answers with a ring of light. Fly together before making a nest.','dance')
    }else{
     check(b.pair===c.id&&c.pair===b.id&&b.lastTurn===c.lastTurn&&b.lastTurn>b.pairedAt,'Let the pair fly together first.')
     room();const n=name(x.name);check(n,'Name the hatchling.')
     const id=newId(),seed=hash([b.seed,c.seed,id,s.turn,b.mark,c.mark])
     const child=make(id,n,(seed%2?b:c).kind,seed,seed%3)
     const a1=profile(b,t[b.id]),a2=profile(c,t[c.id])
     child.genes=a1.map((v,i)=>Math.max(1,Math.round((v+a2[i])/8)+((seed>>i)&3)-1))
     child.role=roles[child.genes.indexOf(Math.max(...child.genes))]
     Object.assign(child,{age:'egg',hue:(b.hue+seed%23)%360,mark:c.mark,tempo:(b.tempo+c.tempo)/2,parents:[b.id,c.id],echo:b.name+' and '+c.name})
     s.birds.push(child);b.pairedAt=c.pairedAt=s.turn
     say('A new egg carries '+b.name+'’s colour and '+c.name+'’s rhythm. Two more flights will bring '+n+' into the world.','nest')
    }
   }else if(x.op==='retire'||x.op==='farewell'){
    check((isDM||b.id!=='a')&&b.kind!=='companion'&&b.age==='elder'&&active.filter(earns).length>1,'Only an elder with a successor can leave this way.')
    check(x.confirm===true,'Confirm the elder’s decision first.')
    b.state=x.op==='retire'?'retired':'memory'
    if(b.pair){let partner=lookup(s,b.pair);if(partner)partner.pair='';b.pair=''}
    say(b.name+(b.state==='memory'?' lived through '+b.years+' flights. Their last light stays in the family record.':' retires to the far shore. Their part in the story remains.'),'fly')
   }else throw Error('Choose an action in this flock.')
  }
  return sync(s,env)
 }
 return {bonded,start,clean,sync,act,scene,profile,members,lookup,roles,paths,tones,capacity,scores,can,earns,hash,key,patience,canGather}
}
const R=RoostRules()
async function flockAccount({input,hero,pet,load,save,petRev}){
 const {data,etag}=await load()
 const env={pet,dm:false,xp:Number.isSafeInteger(hero.xp)?hero.xp:0}
 const rev=data?.rev||0
 let state
 try{state=R.sync(R.clean(data?.state,false,pet),env)}catch{throw new Problem(409,'Keep the original flock. This version cannot read it safely.')}
 if(input.action==='flockAct'){
  if(rev!==input.rev||input.petRev!==petRev)throw new Problem(409,'The pet or its rewards changed. Reopen your flock before trying again.')
  try{state=R.act(state,env,input.move||{})}catch(e){throw new Problem(400,e.message)}
  await save({rev:rev+1,state},etag)
 }else if(input.action!=='flockLoad')throw new Problem(400,'Choose an action in the flock.')
 return {state,rev:rev+(input.action==='flockAct'?1:0),petRev,xp:env.xp}
}

return { flockAccount };
})();

import {petStores} from './pet-bank.mjs'

const stale=()=>{throw new Problem(409,'Your account or earlier work changed. Keep a copy and reopen it.')}
const token=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(x)
const receive=async response=>{
 const data=await response.json()
 if(!response.ok)throw new Problem(response.status,data.error)
 return data
}
const ok=data=>Response.json(data,{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
const flock=act=>act==='flockLoad'||act==='flockAct'
const pet=act=>act==='petLoad'||act==='petAct'||flock(act)
const old=act=>['earlierWork','earlierJourney','linkHero'].includes(act)
const teacher=act=>['inspect','inbox','review','guideHistory','reconcileReading'].includes(act)
export function validateView(view,user,input){
 if(view!=='ledger'&&view!=='school')throw new Problem(409,'This page needs the current account connection. Keep a copy of any draft and reopen the page.')
 if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.action!=='string')throw new Problem(400,'Check the account request.')
 const expected=view==='school'?schoolKey(user.id):participantKey(user.id)
 if((input.action!=='load'||input.actor!==undefined)&&input.actor!==expected)stale()
 if(input.who!==undefined&&!teacher(input.action)&&input.who!==expected){
   if(pet(input.action))throw new Problem(403,'Choose your own saved character.')
   stale()
 }
}
// No request can supply server stores, trusted rosters or a source snapshot.
// Returns a Response for either interface so review conflict codes survive.
export async function runAccount(ledger,school,user,input,admission,view){
 validateView(view,user,input)
 const member=participantKey(user.id),owner=schoolKey(user.id),act=input.action
 let source
 if(pet(act)||old(act)){
  if(old(act)&&(view!=='ledger'||input.who!==member))stale()
  const {doc}=await readPlayer(ledger,member)
  const links=doc.previousHeroes||[]
  if(pet(act))return privatePet(ledger,school,user,input,view,doc,member,owner,links)
  else{
   const {book}=await readSchool(school,owner)
   if(links.some(l=>!book.heroes.some(h=>h.id===l.from)))throw new Problem(503,'The earlier character list could not be verified.')
   if(act==='earlierWork')return ok({who:member,previous:earlierPages(book,adult(user)),links:links.map(({from,to})=>({from,to}))})
   const original=book.heroes.find(h=>h.id===input.hero)
   if(!original||!token(original.id))throw new Problem(404,'Choose a character from your earlier notebook.')
   if(act==='earlierJourney'){
    const {hero,revision,practice,at}=await receive(await schoolRun(school,user,{action:'journeyLoad',actor:owner,version:book.version,hero:original.id}))
    return ok({who:member,hero,revision,practice,at})
   }
   if(input.sourceVersion!==book.version)stale()
   source={hero:original,version:book.version}
  }
 }
 if(view==='school')return schoolRun(school,user,input)
 const result=await operate(ledger,user,input,admission.groups,admission.revision,source)
 // A learner explicitly opening a confirmed assignment gets an actual receipt.
 // Never infer an adoption or a reward from local storage or a guide's decision.
 if(act==='rainbowOpen'&&result.credit&&result.hero){
   try{
     const {doc}=await readPlayer(ledger,member)
     if(doc.version!==result.version)stale()
     const page=await privatePet(ledger,school,user,
       {action:'petLoad',actor:member,hero:result.hero},view,doc,member,owner,doc.previousHeroes||[])
     const {pet,claimedElsewhere,needsReview}=await receive(page)
     if(pet){
       const c=pet.claims.find(c=>c.task===result.id)
       result.petCredit=c?{status:'credited',points:c.units}:
         {status:needsReview?.includes(result.id)?'needsReview':
           claimedElsewhere?.includes(result.id)?'claimedElsewhere':'checkPet'}
     }
   }catch{
     // An independent care save must never erase verified academic feedback.
     result.petCredit={status:'checkPet'}
   }
 }
 return ok(result)
}

// The review role does not choose a character. A guide can use a separate
// learner character, but the Rainbowsol exhibition has no academic account.
async function privatePet(ledger,school,user,input,view,doc,member,owner,links){
 if(!approved(user)||!token(input.hero))throw new Problem(403,'Choose your own saved character.')
 if(input.dm===true||input.mode==='rainbowsol'||input.mode==='dm')
   throw new Problem(403,'The guide demonstration is separate from learner rewards.')
 const schoolView=view==='school'
 const actor=schoolView?owner:member
 const id=schoolView?links.find(l=>l.from===input.hero)?.to:input.hero
 const academic=id?academicHero(doc,member,id):null
 const hero=schoolView?(await readSchool(school,owner)).book.heroes.find(h=>h.id===input.hero):academic
 if(!hero)throw new Problem(403,'Choose your own saved character.')
 const plan=await rewardPlan(ledger,doc,member,user,academic)
 const pair=await petStores(ledger,school,member,owner,links,input.hero,plan,doc.version)
 // Two genuinely separate pre-link pets keep their own care histories.
 // Only the ledger-side pet receives future assignment payments in that case.
 if(schoolView&&pair.paired)plan.offers=[]
 const store=pair[view]
 const state=await petAccount(store,actor,hero,flock(input.action)?
   {action:'petLoad',hero:hero.id,actor}:input,plan,(key,bank,guard)=>store.setJSON(key,bank,guard))
 if(!flock(input.action)){
   if(pair.conflicts.duplicateTasks||pair.conflicts.pairedPets)state.petConflicts=pair.conflicts
   return ok(state)
 }
 if(!state.pet)throw new Problem(409,'Adopt a Polymyth Pet before opening its flock.')
 const [place,characterId]=pair.address(view)
 const key='bb-flock-v1-'+member+'-'+place+'-'+characterId
 const load=async()=>{
   const row=await ledger.getWithMetadata(key,{type:'json',consistency:'strong'})
   if(!row)return {data:null,etag:null}
   if(!row.etag||!Number.isSafeInteger(row.data?.rev)||row.data.rev<1||!row.data.state)
     throw new Problem(409,'Keep your current flock and reopen its save.')
   return row
 }
 const save=async(data,etag)=>{
   // Both the owner revision and the adopted pet revision must still match.
   const live=await readPlayer(ledger,member)
   if(live.doc.version!==doc.version)stale()
   const latest=await petStores(ledger,school,member,owner,links,input.hero,plan,doc.version)
   const snapshot=await latest[view].getWithMetadata('bb-pet-v1-'+actor,{type:'json'})
   if(snapshot?.data.heroes[input.hero]?.rev!==state.rev)stale()
   const result=await ledger.setJSON(key,data,etag?{onlyIfMatch:etag}:{onlyIfNew:true})
   if(!result.modified)stale()
   if(!result.etag)throw Error('Missing flock receipt')
 }
 return ok(await flockAccount({store:ledger,member,characterId,actor,view,input,
   hero:{...hero,xp:academic?.xp||0},pet:state.pet,petRev:state.rev,load,save}))
}
