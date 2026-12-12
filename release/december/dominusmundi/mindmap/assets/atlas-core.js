(function(root){'use strict';const MAX_TRANSFER_BYTES=64*1024*1024,bad=new Set(['__proto__','constructor','prototype']);const copy=o=>JSON.parse(JSON.stringify(o));const bytes=s=>new TextEncoder().encode(s).length;
function noteMap(v){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Notes must be text records.');const out=Object.create(null);for(const [k,x]of Object.entries(v)){if(bad.has(k)||!k.trim()||k.length>500||typeof x!=='string')throw Error('Invalid note record.');out[k]=x;}return out;}
function parseWork(t){if(bytes(t)>MAX_TRANSFER_BYTES)throw Error('Import and export support the same 64 MB limit.');const p=JSON.parse(t);if(p.format!=='dominus-mundi-personal-work'||![1,2].includes(p.version))throw Error('Choose a supported Dominium Mundi backup.');return{...p,notes:noteMap(p.notes),conflicts:Array.isArray(p.conflicts)?p.conflicts.filter(c=>c&&typeof c.id==='string'&&!bad.has(c.id)&&typeof c.current==='string'&&typeof c.incoming==='string'):[]};}
function encodeWork(p){const t=JSON.stringify({...p,format:'dominus-mundi-personal-work',version:2,notes:noteMap(p.notes)},null,2);parseWork(t);return t;}
function mergeNotes(current,incoming,ids){const notes=noteMap(current),conflicts=[],unmatched=[];let added=0;for(const [id,note]of Object.entries(noteMap(incoming))){if(ids&&!ids.has(id))unmatched.push(id);if(typeof notes[id]==='string'&&notes[id]&&notes[id]!==note)conflicts.push({id,current:notes[id],incoming:note});else if(notes[id]!==note){notes[id]=note;added++;}}return{notes,conflicts,unmatched,added};}
function encodeView(s){const p=new URLSearchParams({view:s.view,state:JSON.stringify(s)});if(s.selected)p.set('node',s.selected);if(s.dimension===3)p.set('dim','3');return'#'+p;}
function decodeView(h){const p=new URLSearchParams(h.replace(/^#/,''));let s=p.has('state')?JSON.parse(p.get('state')):{};if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid view link.');return{...s,view:p.get('view')||s.view||'early',selected:p.get('node')||s.selected||null,dimension:p.get('dim')==='3'?3:s.dimension||2};}
function findPath(edges,from,to){const pending=[from],seen=new Map([[from,null]]);for(let i=0;i<pending.length&&!seen.has(to);i++)for(const e of edges.filter(e=>(e.from||e.source)===pending[i])){const target=e.to||e.target;if(!seen.has(target)){seen.set(target,e);pending.push(target);}}if(!seen.has(to))return null;let cur=to;const out=[];while(seen.get(cur)){const e=seen.get(cur);out.unshift(e);cur=e.from||e.source;}return out;}

const returnKinds=new Set(['causes','enables','constrains','mechanism_input','mechanism_output']);
const hierarchyKinds=new Set(['groups','defines','contains']);
const returnEdge=e=>returnKinds.has(e.kind)&&!e.navigation_only&&!e.projection&&(e.direction===undefined||e.direction==='source_to_target');
function validReturnPath(edges,at){
 if(!edges.length)return false;
 let k=at;
 for(const e of edges){if(!returnEdge(e)||(e.from||e.source)!==k)return false;k=e.to||e.target;}
 return k===at;
}
function findReturnPath(edges,at){
 const incoming=new Map(),out=[];
 for(const e of edges){
  if(!returnEdge(e))continue;
  const a=e.from||e.source,b=e.to||e.target;
  if(!a||!b)continue;
  if(a===at)out.push(e);
  if(!incoming.has(b))incoming.set(b,[]);
  incoming.get(b).push(e);
 }
 const q=[at],next=new Map([[at,null]]),dist=new Map([[at,0]]);
 for(let i=0;i<q.length;i++){
  const to=q[i];
  for(const e of incoming.get(to)||[]){
   const from=e.from||e.source;
   if(!next.has(from)){next.set(from,e);dist.set(from,dist.get(to)+1);q.push(from);}
  }
 }
 let best=null,minimum=Infinity;
 for(const e of out){
  const to=e.to||e.target, n=dist.get(to);
  if(n!==undefined&&n<minimum){minimum=n;best=e;}
 }
 if(!best)return null;
 const path=[best];let v=best.to||best.target;
 while(v!==at){const e=next.get(v);path.push(e);v=e.to||e.target;}
 return path;
}
function validateHierarchy(edges){
 const g=new Map(),degree=new Map();let edgeCount=0;
 for(const e of edges){
  if(!hierarchyKinds.has(e.kind)||e.navigation_only||e.projection)continue;
  const a=e.from||e.source,b=e.to||e.target;
  if(!a||!b)throw Error('Invalid hierarchy endpoint.');
  if(!g.has(a))g.set(a,[]);g.get(a).push(b);
  if(!degree.has(a))degree.set(a,0);
  degree.set(b,(degree.get(b)||0)+1);edgeCount++;
 }
 const q=[...degree.keys()].filter(k=>degree.get(k)===0);let i=0;
 for(;i<q.length;i++)for(const b of g.get(q[i])||[]){degree.set(b,degree.get(b)-1);if(!degree.get(b))q.push(b);}
 return {acyclic:i===degree.size,edgeCount,nodeCount:degree.size};
}
function pathRequirements(path,model){const ids=new Set(path.flatMap(e=>[e.from||e.source,e.to||e.target])),refs=new Set(path.flatMap(e=>[e.mechanism_ref,...(e.mechanism_refs||[])].filter(Boolean)));return model.mechanisms.filter(m=>ids.has(m.id)||refs.has(m.id)).map(m=>({id:m.id,label:m.label,required:m.inputs.filter(i=>i.required).map(i=>({ref:i.ref,on_path:ids.has(i.ref)})),optional:m.inputs.filter(i=>!i.required).map(i=>i.ref),alternatives:m.input_groups||[],condition:m.condition,delay:m.delay,bindings:m.binding_contract,evaluated:false}));}
function check(v,s,p='value'){if(!s)return[];const out=[],ts=[].concat(s.type||[]);if(ts.length&&!ts.some(t=>t==='null'?v===null:t==='array'?Array.isArray(v):t==='integer'?Number.isInteger(v):t==='number'?typeof v==='number'&&Number.isFinite(v):t==='object'?v!==null&&typeof v==='object'&&!Array.isArray(v):typeof v===t))return[p+' has the wrong type.'];if(s.enum&&!s.enum.some(x=>JSON.stringify(x)===JSON.stringify(v)))out.push(p+' is outside the declared choices.');if(typeof v==='number'){if(s.minimum!==undefined&&v<s.minimum)out.push(p+' is below its minimum.');if(s.maximum!==undefined&&v>s.maximum)out.push(p+' exceeds its maximum.');}if(typeof v==='string'&&s.minLength!==undefined&&v.length<s.minLength)out.push(p+' is too short.');if(Array.isArray(v)){if(s.minItems!==undefined&&v.length<s.minItems)out.push(p+' has too few items.');if(s.uniqueItems&&new Set(v.map(x=>JSON.stringify(x))).size!==v.length)out.push(p+' has duplicate items.');if(s.items)v.forEach((x,i)=>out.push(...check(x,s.items,p+'['+i+']')));}if(v&&typeof v==='object'&&!Array.isArray(v)){for(const k of s.required||[])if(!Object.hasOwn(v,k))out.push(p+'.'+k+' is required.');for(const[k,x]of Object.entries(v)){if(bad.has(k))out.push('Reserved key.');else if(s.properties?.[k])out.push(...check(x,s.properties[k],p+'.'+k));else if(s.additionalProperties===false)out.push(p+'.'+k+' is undeclared.');}}return out;}
function validateValue(d,v){const errors=check(v,d.value_schema||{type:d.data_type==='enum'?'string':d.data_type});if(!errors.length&&d.id==='dm.supplied_roll'&&v.result>v.faces)errors.push('Roll exceeds die faces.');if(!errors.length&&d.id==='dm.age_distribution'){const bands=[...v.bands].sort((a,b)=>a.from_age-b.from_age);for(let i=0;i<bands.length;i++){if(bands[i].to_age_exclusive<=bands[i].from_age)errors.push('Age boundaries must be ordered.');if(i&&bands[i].from_age<bands[i-1].to_age_exclusive)errors.push('Age bands overlap.');}}if(!errors.length&&d.id==='dm.migration'&&v.departed!==v.arrived+v.in_transit+v.losses)errors.push('Population movements do not reconcile.');if(!errors.length&&d.id==='dm.output_per_work'&&v.actual_work.amount===0)errors.push('Productivity is undefined with zero work.');return errors;}
function validateInstance(d,r){const e=[];if(r.definition_id!==d.id)e.push('Definition mismatch.');if(!['known','unknown','absent','inapplicable'].includes(r.value_state))e.push('Declare a value state.');if(r.value_state==='known'){if(!Object.hasOwn(r,'value'))e.push('Supply the known value.');else e.push(...validateValue(d,r.value));}else if(Object.hasOwn(r,'value'))e.push('Unknown or inapplicable values cannot invent zero.');for(const k of d.dimensions||[])if(!r.index||!Object.hasOwn(r.index,k))e.push('Missing index '+k);return e;}
// Each save appends a unique browser-local key. Two tabs never replace a shared map.
function noteJournal(storage,writer){
 const prefix='dm-atlas-note-write-v1:',queue=new Map();let sequence=0;
 const validId=id=>typeof id==='string'&&id.trim()&&id.length<=500&&!bad.has(id);
 const validRefs=x=>Array.isArray(x)&&x.every(v=>typeof v==='string');
 const read=(key,fallback)=>{try{return JSON.parse(storage.getItem(key)||'null')??fallback;}catch{return fallback;}};
 function load(){
  const all=new Map(),known=Object.create(null);let stored=queue.size===0;
  const add=(record,id,text,parents=[])=>{
   if(!validId(record)||typeof text!=='string'||!validRefs(parents))return;
   if(!all.has(record))all.set(record,new Map());
   all.get(record).set(id,{id,text,parents});
  };
  const legacy=read('dm-atlas-notes',{});
  if(legacy&&typeof legacy==='object'&&!Array.isArray(legacy))for(const[id,text]of Object.entries(legacy))add(id,'legacy-note',text);
  const oldConflicts=read('dm-atlas-conflicts',[]);
  if(Array.isArray(oldConflicts))oldConflicts.forEach((v,i)=>{if(v){add(v.id,'legacy-conflict-'+i+'-a',v.current);add(v.id,'legacy-conflict-'+i+'-b',v.incoming);}});
  const ingest=(key,writes)=>{if(Array.isArray(writes))writes.forEach((w,i)=>{if(w)add(w.record,key.slice(prefix.length)+':'+i,w.text,w.parents);});};
  try{
   // Enumerate key names first so JSON parsing cannot change the loop's indices.
   const keys=Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>typeof k==='string'&&k.startsWith(prefix)).sort();
   for(const key of keys)ingest(key,read(key,[]));
  }catch{stored=false;}
  for(const [key,writes]of queue)ingest(key,writes);
  const variants=new Map();
  for(const [record,revisions]of all){
   const replaced=new Set(Array.from(revisions.values()).flatMap(r=>r.parents));
   const byText=new Map();
   for(const row of revisions.values()){
    if(replaced.has(row.id))continue;
    if(!byText.has(row.text))byText.set(row.text,[]);
    byText.get(row.text).push(row.id);
   }
   const heads=Array.from(byText,([text,ids])=>({text,ids}));
   if(heads.length){variants.set(record,heads);known[record]=heads[0].text;}
  }
  return{notes:known,variants,stored};
 }
 function commit(writes){
  if(!Array.isArray(writes)||!writes.length)return load().stored;
  if(writes.some(w=>!w||!validId(w.record)||typeof w.text!=='string'||!validRefs(w.parents)))throw Error('Invalid note revision.');
  const key=prefix+writer+':'+(++sequence);
  queue.set(key,writes.map(w=>({record:w.record,text:w.text,parents:[...w.parents]})));
  return retry();
 }
 function retry(){
  for(const [name,rows]of queue){
   try{storage.setItem(name,JSON.stringify(rows));queue.delete(name);}
   catch{return false;}
  }
  try{void storage.length;return true;}catch{return false;}
 }
 function importWork(work,recordIds){
  const prior=load(),values=new Map();
  const collect=(id,text)=>{
   if(!validId(id)||typeof text!=='string')return;
   if(!values.has(id))values.set(id,new Set());
   values.get(id).add(text);
  };
  for(const [id,text]of Object.entries(work.notes))collect(id,text);
  for(const row of work.conflicts){collect(row.id,row.current);collect(row.id,row.incoming);}
  const writes=[];let added=0,conflicts=0,unmatched=0;
  for(const [id,imported]of values){
   if(recordIds&&!recordIds.has(id))unmatched++;
   const existing=new Set((prior.variants.get(id)||[]).map(v=>v.text));
   if(!existing.size)added++;
   for(const text of imported)if(!existing.has(text))writes.push({record:id,text,parents:[]});
   if(new Set([...existing,...imported]).size>1)conflicts++;
  }
  return{added,conflicts,unmatched,saved:writes.length?commit(writes):retry()};
 }
 return{load,commit,retry,importWork,prefix};
}
const api={MAX_TRANSFER_BYTES,copy,bytes,noteMap,parseWork,encodeWork,mergeNotes,noteJournal,encodeView,decodeView,findPath,findReturnPath,validReturnPath,validateHierarchy,pathRequirements,check,validateValue,validateInstance};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DMCore=api;
})(globalThis);
