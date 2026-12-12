'use strict';
(async()=>{
 const root=document.getElementById('dm-atlas');
 const $=s=>root.querySelector(s), $$=s=>Array.from(root.querySelectorAll(s));
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const loaded=await Promise.allSettled(['graph/model.json','graph/model-meta.json','graph/plan.json'].map(async u=>{const r=await fetch(u);if(!r.ok)throw Error('Could not load '+u);return r.json();}));
 if(loaded[0].status!=='fulfilled')throw loaded[0].reason;
 const model=loaded[0].value,report={version:model.meta.version,proposed_fields:model.variables.filter(v=>v.adoption==='proposal').length,source_fields:model.variables.filter(v=>v.adoption==='source_only').length,proposed_mechanisms:model.mechanisms.filter(v=>v.adoption==='proposal').length},plan=loaded[2].status==='fulfilled'?loaded[2].value:{phases:[]};
 const warnings=loaded.slice(1).filter(r=>r.status==='rejected').length;if(warnings){$('#load-warning').hidden=false;$('#load-warning').textContent='Optional metadata or checklist details could not load. The graph remains available.';}
 const registry=new Map(), kind=new Map(), lists=new Map();
 const archivedLinks=new Map((globalThis.DMArchivedAtlasLinks||[]).map(r=>[r.id,r]));
 for(const [k,v] of Object.entries(model))if(Array.isArray(v)){lists.set(k,v);for(const o of v){registry.set(o.id,o);kind.set(o.id,k);}}
 for(const p of plan.phases)for(const t of p.tasks){const task={...t,label:t.text,parent:p.id};registry.set(t.id,task);kind.set(t.id,'tasks');}
 const title=o=>o?.label||o?.title||o?.source_item||(kind.get(o?.id)==='evidence'?o.id.replace(/^evidence\.(arch_|bb_|prior_)?/,'').replaceAll('_',' ').replace(/^./,c=>c.toUpperCase()):kind.get(o?.id)==='relationships'?`${o.kind.replaceAll('_',' ')} · ${registry.get(o.source)?.label||o.source} → ${registry.get(o.target)?.label||o.target}`:o?.id||'');
 const human=s=>String(s||'').replaceAll('_',' ');
 const labelKind=k=>({families:'Variable family',variables:'Field',activities:'Activity',games:'Game',mechanisms:'Mechanism',domains:'Domain',evidence:'Source passage',coverage:'Coverage record',claims:'Unresolved definition',issues:'Open question',checklist:'CL phase',tasks:'CL task',sources:'Source',requirements:'User direction',relationships:'Relationship',instances:'Example value',rules:'Source rule',scenarios:'Scenario',views:'View',revisions:'Revision',entities:'Entity',components:'Structured component',family_roles:'Family coverage role',policies:'Campaign policy',entity_types:'Entity contract',reference_definitions:'Source-bounded reference',source_interpretations:'Source interpretation'}[k]||k);
 const edges=model.relationships.map(r=>({...r,id:r.id,from:r.source,to:r.target}));
 const adjacency=new Map();
 function attach(e){for(const id of [e.from,e.to]){if(!adjacency.has(id))adjacency.set(id,[]);adjacency.get(id).push(e);}}
 edges.forEach(attach);
 // These reference links are a view projection. They never enter the model's
 // authored relationship bank or imply a causal effect.
 const projections=[];
 for(const o of registry.values()){
   const refs=new Set([...(o.evidence_refs||[]),...(o.source_refs||[]),...(o.memberships||[]),...(o.targets||[]),...(o.field_refs||[]),...(o.mechanism_refs||[]),...['active_source_ref','source_id','definition_id','mechanism_ref','owner','parent'].map(k=>o[k]).filter(Boolean)]);
   for(const ref of refs)if(registry.has(ref)&&!edges.some(e=>e.from===o.id&&e.to===ref)){
     const e={id:'projection.'+o.id+'.'+ref,from:o.id,to:ref,kind:'record_reference',adoption:'presentation',context:'Reference in this coded record. Navigation only.',projection:true};
     projections.push(e);attach(e);
   }
 }
 const allEdges=[...edges,...projections];
 let state={view:'early',selected:null,archivedSelection:null,expanded:[],dimension:2,yaw:.28,pitch:.22,zoom:1,panX:0,panY:0,list:false,labels:true,focus:false,adoption:'all',era:'all',relation:'all',detailsHidden:false,pathFrom:'dm.food_output',pathTo:'dm.group_support',pathEdges:[],pathSearched:false,unavailablePath:false,sourceEdition:null,scenarioCase:'community'};
 let pushRoute=false,suppressRoute=false;
 let history=[],activeNodes=[],activeEdges=[],projected=[],edgeScreen=[],labelHitBoxes=[],hover=null,graphW=700,graphH=500,searchLimit=40;
 const positions=new Map(), domainIds=model.domains.map(x=>x.id);
 const hash=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
 const jitter=(id,axis)=>((hash(id+axis)%1000)/1000-.5);
 const rad=Math.PI*2;
 function circle(id,index,total,radius,z=0){const a=rad*index/Math.max(total,1)-Math.PI/2;positions.set(id,{x:Math.cos(a)*radius,y:Math.sin(a)*radius,z});}
 domainIds.forEach((id,i)=>circle(id,i,domainIds.length,310,jitter(id,'z')*100));
 for(const domain of model.domains){const fs=model.families.filter(f=>f.memberships.includes(domain.id));const p=positions.get(domain.id);fs.forEach((f,i)=>{const a=rad*i/fs.length;const r=48+Math.sqrt(fs.length)*13;positions.set(f.id,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,z:p.z+jitter(f.id,'z')*130});});}
 for(const [i,g] of model.games.entries())circle(g.id,i,model.games.length,400,-100);
 for(const [i,a] of model.activities.entries()){const col=i%8,row=Math.floor(i/8);positions.set(a.id,{x:(col-3.5)*130,y:(row-2)*140,z:jitter(a.id,'z')*100});}
 for(const v of model.variables){const siblings=model.variables.filter(x=>x.owner===v.owner);const i=siblings.indexOf(v),p=positions.get(v.owner)||{x:0,y:0,z:0};const a=rad*i/siblings.length;const r=60+Math.sqrt(siblings.length)*12;positions.set(v.id,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r,z:p.z+jitter(v.id,'z')*180});}
 // Mechanisms and their inputs receive a separate stable view projection.
 const mechanismPositions=new Map();
 model.mechanisms.forEach((m,i)=>{const col=i%4,row=Math.floor(i/4);mechanismPositions.set(m.id,{x:(col-1.5)*270,y:(row-1)*260,z:jitter(m.id,'z')*120});});
 const early=new Set('time geography environment endowments infrastructure population demography membership needs access health labour property inventory production productivity logistics services trade institutions administration implementation legitimacy support trust loyalty cohesion culture religion literacy education research discovery experience adoption technical_means diffusion knowledge_access actions projects obligations events participation'.split(' ').map(k=>'family.'+k));
 const earlyIds='land_access available_labour usable_tools season food_output food_stock food_imports food_exports consumed_food food_demand spoilage other_losses unmet_food household_access group_support'.split(' ').map(x=>'dm.'+x);
 const earlyMechanisms=['production','food_balance','unmet_food','response'].map(x=>'mechanism.dm.'+x);
 const earlyPositions=new Map();
 earlyIds.forEach((id,i)=>earlyPositions.set(id,{x:(i%4-1.5)*155,y:(Math.floor(i/4)-1.5)*120,z:jitter(id,'z')*90}));
 earlyMechanisms.forEach((id,i)=>earlyPositions.set(id,{x:390,y:(i-1.5)*130,z:0}));
 function recordAllowed(o){
  if(!o)return false;
  const type=kind.get(o.id);
  if(['variables','mechanisms','rules'].includes(type)&&state.adoption!=='all'&&o.adoption!==state.adoption)return false;
  return !o.eras||state.era==='all'||o.eras.includes('all')||o.eras.includes(state.era);
 }
 function edgeAllowed(e){
  if(state.adoption!=='all'&&e.adoption!==state.adoption&&!['groups','defines'].includes(e.kind))return false;
  if(state.relation==='all')return true;
  if(state.relation==='mechanism')return ['mechanism_input','mechanism_output'].includes(e.kind);
  if(state.relation==='effects')return ['causes','enables','constrains','accounts_for','informs','authorizes'].includes(e.kind);
  return ['groups','defines','compares_with','contains','record_reference','summarizes'].includes(e.kind);
 }
 const viewInfo={
  scenarios:['TEST CONNECTED SYSTEMS','Put the proposed rules under pressure.','Fictional fixtures test bounded bookkeeping, limited information and office continuity with explicit supplied rulings.'],
  dm:['INSPECT A PROPOSED MECHANISM','Follow the conditions behind an effect.','Every proposed mechanism exposes its inputs, timing and limits. Campaign adoption and empirical review remain open.'],
  lab:['TEST THE ACCOUNTING','Where did the food go?','Change the actual flows, reconcile the period and keep unmet requirements separate from physical stock.'],
  early:['BEGIN WITH THE ESSENTIALS','A community becomes a world.','Explore food, work, knowledge and cooperation through their connected capacities.'],
  atlas:['FOLLOW THE INTERDEPENDENCIES','The wider machinery of a civilization.','One family can belong to many relationships. Select it to inspect the available source comparisons.'],
  mechanisms:['OPEN THE BLACK BOX','See what makes a result follow.','Documented Archipelagos mechanisms retain their inputs, conditions, timing and source passages.'],
  sources:['KEEP EACH GAME IN ITS OWN TERMS','The games behind the model.','Explore three recovered game sources, forty distinct activities and the named games still awaiting recovery.'],
  coverage:['KEEP THE UNRESOLVED VISIBLE','What the evidence currently supports.','Family labels, extracted definitions and missing source material remain separate throughout the atlas.'],
  checklist:['BUILD IN DEPENDENCY ORDER','The work that brings the atlas together.','Open a phase to inspect its original CL tasks and the progress supported by this version.']
 };
 function baseNodes(){
   if(state.view==='scenarios')return model.scenarios.filter(s=>s.executable_case).map(s=>s.id);
   if(state.view==='early')return [...earlyIds,...earlyMechanisms];
   if(state.view==='dm')return model.mechanisms.filter(m=>m.adoption==='proposal').map(m=>m.id);
   if(state.view==='lab')return ['mechanism.dm.food_balance','mechanism.dm.unmet_food'];
   if(state.view==='atlas')return [...domainIds,...model.families.map(x=>x.id)];
   if(state.view==='mechanisms')return model.mechanisms.filter(m=>m.adoption==='source_only').map(m=>m.id);
   if(state.view==='sources')return [...model.games,...model.activities].map(x=>x.id);
   if(state.view==='coverage')return [...model.issues,...model.sources,...model.claims].map(x=>x.id);
   return model.checklist.map(x=>x.id);
 }
 function position(id){
   if(state.view==='early'&&earlyPositions.has(id))return earlyPositions.get(id);
   if(state.view==='dm'&&mechanismPositions.has(id))return mechanismPositions.get(id);
   if(state.view==='mechanisms'){
     if(mechanismPositions.has(id))return mechanismPositions.get(id);
     const ms=model.mechanisms.filter(m=>[...m.inputs,...m.outputs].some(x=>x.ref===id));
     if(ms.length){const m=ms[0],p=mechanismPositions.get(m.id),siblings=[...new Set([...m.inputs,...m.outputs].map(x=>x.ref))],i=siblings.indexOf(id),a=rad*i/siblings.length;return{x:p.x+Math.cos(a)*95,y:p.y+Math.sin(a)*95,z:p.z+jitter(id,'m')*80};}
   }
   if(positions.has(id))return positions.get(id);
   const own=registry.get(id)?.owner;if(own&&positions.has(own)){const p=positions.get(own);return{x:p.x+jitter(id,'x')*180,y:p.y+jitter(id,'y')*180,z:p.z+jitter(id,'z')*160};}
   if(state.view==='coverage'||state.view==='checklist'){
      const set=baseNodes(),i=set.indexOf(id);if(i>=0){const cols=state.view==='checklist'?3:5;return{x:(i%cols-(cols-1)/2)*175,y:(Math.floor(i/cols)-Math.floor(set.length/cols)/2)*120,z:jitter(id,'z')*100};}
   }
   return{x:jitter(id,'x')*750,y:jitter(id,'y')*650,z:jitter(id,'z')*200};
 }
 function snapshot(){return JSON.parse(JSON.stringify(state));}
 const noteStorage={get length(){return localStorage.length;},key:i=>localStorage.key(i),getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
 const noteWriter=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const noteStore=DMCore.noteJournal(noteStorage,noteWriter);
 let noteState=noteStore.load(),noteDraft=null,noteTimer,shownConflicts=[];
 function draftStatus(message){const status=$('#note-status');if(status)status.textContent=message;}
 function noteReceipt(saved,id){
  const versions=noteState.variants.get(id)||[];
  return (saved?'Saved in this browser.':'Kept in this tab. Export a backup before leaving.')+(versions.length>1?' Different versions are kept in Backup text and note conflicts.':'');
 }
 function bindNoteField(id){
  noteState=noteStore.load();
  const field=$('#record-note'),heads=noteState.variants.get(id)||[],head=heads[0];
  if(!field)return;
  field.value=head?.text??'';
  noteDraft={field,id,base:field.value,parents:head?.ids??[]};
  if(!noteState.stored||heads.length>1)draftStatus(noteReceipt(noteState.stored,id));
 }
 function flushDraft(force=false){
  clearTimeout(noteTimer);
  const d=noteDraft;
  if(!d||d.field.value===d.base){
   if(force!==true)return null;
   const saved=noteStore.retry();noteState=noteStore.load();
   if(d)draftStatus(noteReceipt(saved,d.id));
   renderConflicts();return saved;
  }
  const chosen=d.field.value,saved=noteStore.commit([{record:d.id,text:chosen,parents:d.parents}]);
  noteState=noteStore.load();
  d.base=chosen;d.parents=noteState.variants.get(d.id)?.find(v=>v.text===chosen)?.ids??[];
  draftStatus(noteReceipt(saved,d.id));renderConflicts();
  return saved;
 }
 window.addEventListener('storage',e=>{
  if(e.key!==null&&!e.key.startsWith(noteStore.prefix)&&!['dm-atlas-notes','dm-atlas-conflicts'].includes(e.key))return;
  noteState=noteStore.load();renderConflicts();
  const d=noteDraft;if(!d)return;
  const observed=noteState.variants.get(d.id)||[];
  if(observed.some(v=>v.text!==d.base))draftStatus('Another tab saved a different version. This draft has not been overwritten. Check Backup text and note conflicts.');
 });
 function remember(){flushDraft();history.push(snapshot());if(history.length>70)history.shift();pushRoute=true;}
 function route(){if(suppressRoute)return;const v=snapshot(),h=DMCore.encodeView(v.archivedSelection&&!v.selected?{...v,selected:v.archivedSelection}:v);if(h!==location.hash)window.history[pushRoute?'pushState':'replaceState'](null,'',h);pushRoute=false;}
 window.addEventListener('pagehide',()=>flushDraft());
 function rebuild(fit=false){
   const ids=new Set([...(state.focus&&state.selected?[]:baseNodes()),...state.expanded]);
   if(state.selected){ids.add(state.selected);const o=registry.get(state.selected);if(kind.get(state.selected)==='relationships'){ids.add(o.source);ids.add(o.target);}}
   activeNodes=[...ids].filter(x=>registry.has(x)&&kind.get(x)!=='relationships'&&(x===state.selected||recordAllowed(registry.get(x)))).map(id=>({id,obj:registry.get(id),kind:kind.get(id),...position(id)}));
   const selectedRelated=new Set((adjacency.get(state.selected)||[]).map(e=>e.id));
   const shown=new Set(activeNodes.map(n=>n.id));
   activeEdges=allEdges.filter(e=>shown.has(e.from)&&shown.has(e.to)&&edgeAllowed(e)&&(!e.projection||selectedRelated.has(e.id)));
   const lab=state.view==='lab',cases=state.view==='scenarios';$('#lab-panel').hidden=!lab;$('#scenario-panel').hidden=!cases;$('#graph-wrap').hidden=lab||cases;$('.map-controls').hidden=lab||cases;$('.legend').hidden=lab||cases;
   $('#list-panel').hidden=!state.list;$('.app-shell').classList.toggle('details-hidden',state.detailsHidden);$('#toggle-inspector').textContent=state.detailsHidden?'Show details':'Hide details';$('#toggle-inspector').setAttribute('aria-expanded',String(!state.detailsHidden));$('#graph-empty').hidden=!!activeNodes.length;$('#graph-tooltip').hidden=true;hover=null;$('#path-from').value=state.pathFrom;$('#path-to').value=state.pathTo;
   $('#focus-neighborhood').setAttribute('aria-pressed',!!state.focus);
   $('#adoption-filter').value=state.adoption||'all';$('#era-filter').value=state.era||'all';$('#relation-filter').value=state.relation||'all';
   if(fit)fitView(false);else draw();
   const [kick,heading,desc]=viewInfo[state.view];$('#view-kicker').textContent=kick;$('#view-title').textContent=heading;$('#view-description').textContent=desc;
   $$('#views button').forEach(b=>b.classList.toggle('active',b.dataset.view===state.view));
   $('#two-d').setAttribute('aria-pressed',state.dimension===2);$('#three-d').setAttribute('aria-pressed',state.dimension===3);
   $('#gesture-tip').textContent=state.dimension===3?'Drag to orbit · shift-drag to pan':'Drag to move · scroll to zoom';
   $('#visible-count').textContent=activeNodes.length+' records · '+activeEdges.length+' visible connections';
   $('#back').disabled=!history.length;$('#expand').disabled=!state.selected;$('#collapse').disabled=!state.selected;$('#labels').setAttribute('aria-pressed',state.labels);$('#list-toggle').setAttribute('aria-pressed',state.list);
   if(state.list)renderList();renderPath();route();
 }
 function select(id,{save=true,focus=false}={}){
   if(!registry.has(id))return;
   flushDraft();state.detailsHidden=false;$('.app-shell').classList.remove('details-hidden');$('#toggle-inspector').textContent='Hide details';$('#toggle-inspector').setAttribute('aria-expanded','true');
   if(save)remember();state.archivedSelection=null;state.selected=id;
   const related=(adjacency.get(id)||[]).filter(e=>!e.projection).flatMap(e=>[e.from,e.to]);
   state.expanded=[...new Set([...(state.focus?[]:state.expanded),id,...related])];
   const narrow=matchMedia('(max-width:900px)').matches;
   if(narrow){state.list=false;$('#list-panel').hidden=true;}
   renderInspector();rebuild(focus);requestAnimationFrame(()=>{$('#record-heading')?.focus({preventScroll:true});$('#selection-status').textContent='Selected '+title(registry.get(id));});
   if(narrow&&save)requestAnimationFrame(()=>root.querySelector('.inspector').scrollIntoView({behavior:'auto',block:'start'}));
 }
 function setView(view){if(!viewInfo[view])return;remember();state.view=view;state.selected=null;state.archivedSelection=null;state.expanded=[];state.focus=false;state.list=['coverage','checklist'].includes(view);$('#list-panel').hidden=!state.list;renderInspector();rebuild(true);}
 const canvas=$('#graph'),ctx=canvas.getContext('2d');
 let dpr=Math.min(devicePixelRatio||1,2);
 function resize(refit=false){const r=$('#graph-wrap').getBoundingClientRect();graphW=r.width;graphH=r.height;canvas.width=Math.round(graphW*dpr);canvas.height=Math.round(graphH*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(refit)fitView(false);else draw();}
 function fitView(redraw=true){
   if(!activeNodes.length){projected=[];edgeScreen=[];labelHitBoxes=[];hover=null;draw();return;}
   const maxX=Math.max(...activeNodes.map(n=>Math.abs(n.x)),80),maxY=Math.max(...activeNodes.map(n=>Math.abs(n.y)),80);
   state.zoom=Math.max(.15,Math.min((graphW-90)/(maxX*2),(graphH-95)/(maxY*2),1.65));state.panX=0;state.panY=0;if(redraw)draw();else draw();
 }
 function project(n){
   let x=n.x,y=n.y,z=0;
   if(state.dimension===3){const c=Math.cos(state.yaw),s=Math.sin(state.yaw),c2=Math.cos(state.pitch),s2=Math.sin(state.pitch);const xx=x*c+n.z*s,zz=-x*s+n.z*c;x=xx;z=y*s2+zz*c2;y=y*c2-zz*s2;}
   const perspective=state.dimension===3?1100/(1100+z):1;
   return{...n,sx:graphW/2+state.panX+x*state.zoom*perspective,sy:graphH/2+state.panY+y*state.zoom*perspective,depth:z,scale:perspective};
 }
 function colour(k){return k==='variables'?'#74b7ae':k==='mechanisms'?'#c697a8':k==='issues'||k==='claims'?'#b88fa0':k==='sources'||k==='evidence'?'#8eb0cb':'#c6aa6d';}
 function radius(n){return(n.kind==='domains'?9:n.kind==='mechanisms'?8:n.kind==='games'?7:n.kind==='activities'?5.5:4.7)*(n.scale||1);}
 function draw(){
   if(!graphW||!graphH)return;
   ctx.clearRect(0,0,graphW,graphH);
   ctx.strokeStyle='#1e2a32';ctx.lineWidth=.5;ctx.setLineDash([1,9]);
   for(let x=20;x<graphW;x+=36){ctx.beginPath();ctx.moveTo(x,15);ctx.lineTo(x,graphH-30);ctx.stroke();}ctx.setLineDash([]);
   const ps=activeNodes.map(project);const byId=new Map(ps.map(p=>[p.id,p]));
   edgeScreen=[];
   const selectedEdges=new Set((adjacency.get(state.selected)||[]).map(e=>e.id));
   const selectedNeighbors=new Set((adjacency.get(state.selected)||[]).filter(e=>!e.projection).flatMap(e=>[e.from,e.to]));
   for(const e of activeEdges){const a=byId.get(e.from),b=byId.get(e.to);if(!a||!b)continue;const hi=selectedEdges.has(e.id)||hover===e.id||state.selected===e.id;
     ctx.strokeStyle=hi?(e.kind==='compares_with'?'#c6aa6d9a':'#83b9b6ba'):(e.kind==='compares_with'?'#a0903088':'#72969c99');ctx.lineWidth=hi?1.4:.7;
     ctx.setLineDash(e.adoption==='proposal'||e.projection?[4,5]:[]);ctx.beginPath();ctx.moveTo(a.sx,a.sy);ctx.lineTo(b.sx,b.sy);ctx.stroke();ctx.setLineDash([]);
     if((hi||state.view==='mechanisms')&&!e.navigation_only&&!['groups','defines'].includes(e.kind)){const dx=b.sx-a.sx,dy=b.sy-a.sy,len=Math.hypot(dx,dy);if(len>25){const x=b.sx-dx/len*10,y=b.sy-dy/len*10,ang=Math.atan2(dy,dx);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(ang-.45)*5,y-Math.sin(ang-.45)*5);ctx.moveTo(x,y);ctx.lineTo(x-Math.cos(ang+.45)*5,y-Math.sin(ang+.45)*5);ctx.stroke();}}
     edgeScreen.push({e,a,b});
   }
   projected=ps.sort((a,b)=>b.depth-a.depth);const labelRequests=[];labelHitBoxes=[];
   for(const n of projected){if(n.sx<-120||n.sx>graphW+120||n.sy<-50||n.sy>graphH+50)continue;const r=radius(n),sel=n.id===state.selected,hot=n.id===hover;
     if(sel||hot){ctx.beginPath();ctx.arc(n.sx,n.sy,r+7,0,rad);ctx.fillStyle=colour(n.kind)+'18';ctx.fill();ctx.strokeStyle=colour(n.kind)+'66';ctx.lineWidth=.7;ctx.stroke();}
     ctx.strokeStyle=colour(n.kind);ctx.fillStyle=(['domains','families','mechanisms'].includes(n.kind))?'#202b32':colour(n.kind);ctx.lineWidth=1;
     ctx.beginPath();if(n.kind==='mechanisms'){for(let i=0;i<4;i++){const a=rad*i/4;const x=n.sx+Math.cos(a)*r,y=n.sy+Math.sin(a)*r;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();}else if(['games','activities','sources'].includes(n.kind)){ctx.rect(n.sx-r,n.sy-r,r*2,r*2);}else ctx.arc(n.sx,n.sy,r,0,rad);ctx.fill();ctx.stroke();
     const show=state.labels||sel||hot||selectedNeighbors.has(n.id)||n.kind==='domains'||state.zoom>1.0||['sources','coverage','checklist'].includes(state.view);
     if(show){let text=title(n.obj);const font=(sel?'600 ':'')+'12px ui-monospace, monospace';ctx.font=font;const w=ctx.measureText(text).width;labelRequests.push({n,text,font,w,priority:sel?0:hot?1:selectedNeighbors.has(n.id)?2:n.kind==='domains'?3:4});}
   }
   const occupied=[];
   const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
   for(const q of labelRequests.sort((a,b)=>a.priority-b.priority)){
     const {n,w}=q;let best=null,bestScore=Infinity;
     for(const distance of [19,34,52,76,105]){
       for(const angle of [Math.PI/2,-Math.PI/2,0,Math.PI,Math.PI/4,3*Math.PI/4,-Math.PI/4,-3*Math.PI/4]){
         const c=Math.cos(angle),s=Math.sin(angle),cx=n.sx+c*(distance+(Math.abs(c)>.1?w/2:0)),cy=n.sy+s*distance;
         const box={x:cx-w/2-4,y:cy-11,w:w+8,h:22,id:n.id};
         if(box.x<6||box.y<6||box.x+box.w>graphW-6||box.y+box.h>graphH-31)continue;
         let score=occupied.reduce((v,p)=>v+overlap(box,p)*100,0);
         for(const p of projected)if(p.id!==n.id)score+=overlap(box,{x:p.sx-7,y:p.sy-7,w:14,h:14})*3;
         if(score<bestScore){best=box;bestScore=score;}
         if(score===0)break;
       }
       if(bestScore===0)break;
     }
     if(!best||bestScore>0&&q.priority>2)continue;
     const cx=best.x+best.w/2,cy=best.y+best.h/2;
     ctx.strokeStyle='#78919b65';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(n.sx,n.sy);ctx.lineTo(cx,cy);ctx.stroke();
     ctx.fillStyle='#11171cf5';ctx.fillRect(best.x,best.y,best.w,best.h);ctx.font=q.font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=q.priority===0?'#f0e4c6':n.kind==='domains'?'#cdbb92':'#b5c4cd';ctx.fillText(q.text,cx,cy);
     occupied.push({...best,x:best.x-3,y:best.y-3,w:best.w+6,h:best.h+6});labelHitBoxes.push(best);
   }
 }
 function hit(x,y){for(const b of labelHitBoxes)if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return b.id;let best=null,dist=15;for(const n of projected){const d=Math.hypot(n.sx-x,n.sy-y);if(d<dist){best=n.id;dist=d;}}if(best)return best;
   let edge=null,min=5;for(const {e,a,b}of edgeScreen){const dx=b.sx-a.sx,dy=b.sy-a.sy,den=dx*dx+dy*dy;if(!den)continue;const t=Math.max(0,Math.min(1,((x-a.sx)*dx+(y-a.sy)*dy)/den));const d=Math.hypot(x-a.sx-t*dx,y-a.sy-t*dy);if(d<min){min=d;edge=e.id;}}
   return edge;
 }
 let drag=null;
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,shift:e.shiftKey};canvas.setPointerCapture(e.pointerId);$('#graph-tooltip').hidden=true;});
 canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>4)drag.moved=true;if(state.dimension===3&&!drag.shift){state.yaw+=dx*.008;state.pitch=Math.max(-1.3,Math.min(1.3,state.pitch+dy*.008));}else{state.panX+=dx;state.panY+=dy;}drag.x=e.clientX;drag.y=e.clientY;draw();return;}
   const id=hit(x,y);if(id!==hover){hover=id;draw();}const tt=$('#graph-tooltip');if(id){const obj=registry.get(id)||allEdges.find(q=>q.id===id);tt.innerHTML=esc(title(obj)||human(obj.kind))+`<small>${esc(kind.has(id)?labelKind(kind.get(id)):human(obj.kind))}</small>`;tt.hidden=false;tt.style.left=Math.min(x+14,Math.max(10,graphW-270))+'px';tt.style.top=Math.max(10,Math.min(y+14,graphH-60))+'px';}else tt.hidden=true;
 });
 canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved;drag=null;if(moved)route();if(!moved){const r=canvas.getBoundingClientRect(),id=hit(e.clientX-r.left,e.clientY-r.top);if(id?.startsWith('projection.')){const p=projections.find(q=>q.id===id);if(p){toast('Navigation reference · no causal claim');select(p.to);}}else if(id)select(id);} });
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('pointerleave',()=>{if(!drag){hover=null;$('#graph-tooltip').hidden=true;draw();}});
 canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=Math.max(.1,Math.min(5,state.zoom*Math.exp(-e.deltaY*.001)));draw();route();},{passive:false});
 function badge(text,cls=''){return`<span class="badge ${cls}">${esc(human(text))}</span>`;}
 function row(a,b){return`<div class="field"><span>${esc(a)}</span><span>${esc(typeof b==='object'?JSON.stringify(b):human(b))}</span></div>`;}
 function go(id,small=''){return`<button class="link-row" data-go="${esc(id)}">${esc(title(registry.get(id))||id)}${small?`<small>${esc(small)}</small>`:''}</button>`;}
 function detailJSON(o){return`<details><summary>Full coded record</summary><pre>${esc(JSON.stringify(o,null,2))}</pre></details>`;}
 function renderArchivedLink(r){
   const heading=r.retired?'Retired Atlas connection':'Archived Atlas connection';
   const intro=r.retired?'This connection was retired. Two separate current reviews explain how the design changed. Neither is a replacement for the old link.':'This is a saved connection from Atlas 0.2.0. A related connection is available in the current Atlas. Its rules and required inputs may differ.';
   return badge('Atlas 0.2.0')+badge(r.retired?'retired':'archived')+
    '<h2 id="record-heading" tabindex="-1">'+esc(heading)+'</h2><p>'+esc(intro)+'</p>'+
    '<div class="record-id">'+esc(r.id)+'</div>'+
    row('From',r.source_label)+row('To',r.target_label)+row('Old link type',r.archived_kind)+row('Old status',r.archived_status)+
    '<p class="definition">'+esc(r.archived_conditions)+'</p>'+row('Old timing',r.archived_timing||'Not specified')+
    '<h3>Compare with the current Atlas</h3>'+r.related_records.filter(id=>registry.has(id)).map(id=>go(id,r.retired?'Separate current review':'Related current connection')).join('')+
    '<button class="text-button" data-action="copy-link">Copy a link to this archived record</button>';
 }
 function openArchivedLink(id){
   const r=archivedLinks.get(id);if(!r)return;
   remember();state.selected=null;state.archivedSelection=id;state.detailsHidden=false;renderInspector();rebuild();
   requestAnimationFrame(()=>{$('#record-heading')?.focus({preventScroll:true});$('#selection-status').textContent='Opened an archived Atlas connection.';if(matchMedia('(max-width:900px)').matches)root.querySelector('.inspector').scrollIntoView({behavior:'auto',block:'start'});});
 }
 function renderInspector(){
  flushDraft();noteDraft=null;
  const archived=archivedLinks.get(state.archivedSelection);
  if(archived&&!state.selected){$('#inspector-content').innerHTML=renderArchivedLink(archived);return;}
  const out=$('#inspector-content');if(!state.selected){out.innerHTML=`<div class="intro-orbit" aria-hidden="true">DM</div><p class="intro-title">Choose a capacity.<br>Follow what connects.</p><p>Select a point to inspect its meaning. Expand it to reveal neighboring records, then open a connection to see how it is defined.</p><div class="progress-line"><strong>Begin with an early community</strong><span>Move from material needs to work, resources, knowledge and institutions.</span></div><div class="progress-line"><strong>Inspect an actual mechanism</strong><span>Source rules show the inputs and conditions behind a result.</span></div><div class="progress-line"><strong>Keep the evidence in view</strong><span>Open a source passage or an unresolved definition without leaving the model.</span></div><p class="muted-note">This edition connects every retained family to explicit fields or shared-reference roles and exposes nested components and bounded test scenarios. The earlier source bank remains preserved. Full original-map recovery and causal review remain open.</p><p>Positions organize the view. They do not measure influence.</p>`;return;}
  const o=registry.get(state.selected),k=kind.get(o.id);let html=badge(labelKind(k));
  if(o.adoption)html+=badge(o.adoption,o.adoption==='proposal'?'proposal':o.adoption==='unresolved'?'open':'');
  html+=`<h2 id="record-heading" tabindex="-1">${esc(title(o))}</h2><div class="record-id">${esc(o.id)}</div>`;
  if(k==='variables'){
    const def=o.default.state==='specified'?(o.default.qualifier?o.default.qualifier+' '+JSON.stringify(o.default.value):o.default.value):'Unspecified';
    html+=`<p class="definition">${esc(o.definition)}</p>`+row('Value type',o.value_kind)+row('Data type',o.data_type)+row('Unit',o.unit||'Not a numeric unit')+row('Default',def)+row('Indexed by',o.dimensions)+row('Visibility',o.visibility)+row('Time basis',o.time_basis)+row('Applicable contexts',o.eras||'Source-specific');
    html+=`<p class="muted-note">${esc(o.semantic_review)} ${o.adoption==='proposal'?'Campaign values remain unspecified until supplied.':'Defaults describe this source variant.'}</p>`;
    const interpretation=model.source_interpretations?.find(i=>i.owner===o.id);if(interpretation)html+=go(interpretation.id,'Corrected current value type');
    if(o.value_schema&&['object','array'].includes(o.data_type))html+='<h3>Structured value</h3>'+row('Required components',o.value_schema.required||'See value schema');
  }else if(k==='families'){
    html+=`<p class="definition">${esc(o.definition||'The exact family label and original grouping were recovered. Its earlier field definitions remain unrecovered.')}</p>`+row('Definition origin','New design proposal')+row('Original field recovery','Still unresolved')+row('Adoption','Awaiting campaign review');
    const role=model.family_roles?.find(r=>r.owner===o.id);if(role)html+=go(role.id,'Coverage and shared fields');
  }else if(k==='mechanisms'){
    html+=`<p class="definition">${esc(o.condition)}</p><h3>Declared mechanism</h3><div class="quote">${esc(o.expression)}</div>`+row('Scope',o.scope)+row('Timing',o.delay)+`<h3>Required inputs</h3>`+o.inputs.map(x=>go(x.ref,x.required?'Required input':'Optional input')).join('')+`<h3>Outputs</h3>`+o.outputs.map(x=>go(x.ref)).join('')+`<p class="muted-note">${esc(o.limits||o.validation)}</p>`;
    if(o.input_groups)html+='<h3>Alternative methods</h3>'+o.input_groups.map(g=>row(g.method,g.condition)+g.refs.map(id=>go(id)).join('')).join('');if(o.binding_contract)html+='<h3>Binding contract</h3>'+Object.entries(o.binding_contract).map(([k,v])=>row(k,v)).join('');
  }else if(k==='activities'){
    html+=`<p class="definition">${esc(o.condensed_procedure)}</p><details><summary>Expanded source instructions</summary><p>${esc(o.expanded_procedure)}</p></details>`+row('Variant',o.rule_variant)+row('Coverage',o.exhaustiveness);
  }else if(k==='relationships'){
    html+=go(o.source,'From')+`<p>${o.navigation_only?'Navigation only':esc(human(o.kind))+' →'}</p>`+go(o.target,'To')+`<p class="definition">${esc(o.context)}</p>`;
    if(o.navigation_only){
      html+='<p>This link does not specify a direct effect.</p>';
      const related=[...new Set(o.mechanism_refs||[])].filter(id=>kind.get(id)==='mechanisms');
      if(related.length)html+='<h3>Separate mechanism reviews</h3>'+related.map(id=>go(id)).join('');
    }else{
      if(o.mechanism_ref)html+=go(o.mechanism_ref,'Inspect the declared mechanism');
      html+=row('Effect sign',o.effect_sign)+row('Delay',o.delay===null?'Not assigned':o.delay)+row('Authority',o.adoption==='proposal'?'Design proposal. Check the referenced mechanism.':'Source-scoped relationship');
    }
  }else if(k==='evidence'){
    html+=go(o.source_id,`Source lines ${o.start_line}–${o.end_line}`)+(o.locator?row('Where in the source',o.locator):'')+(o.quote?`<div class="quote">${esc(o.quote)}</div>`:'')+`<p>${esc(o.note)}</p>`;
  }else if(k==='sources'){
    if(o.locator)html+=row('Where in the source',o.locator);
    html+=`<p class="definition">${esc(o.note)}</p>`+row('Recovery',o.recovery)+row('Version',o.version||'Not supplied')+row('Authority',o.authority);
    if(o.public_url)html+=`<p><a href="${esc(o.public_url)}" target="_blank" rel="noopener">Open source ↗</a></p>`;
    else if(o.local_snapshot){const f=o.local_snapshot.split('/').pop();html+=`<p><a href="sources/${encodeURIComponent(f)}" target="_blank" rel="noopener">Open source snapshot ↗</a></p>`;}
    if(o.library_file_id)html+=`<p><a href="https://chatgpt.com/library?file_id=${encodeURIComponent(o.library_file_id)}&account_id=personal" target="_blank" rel="noopener">Open original file ↗</a></p>`;
  }else if(k==='checklist'){
    const p=plan.phases.find(x=>x.id===o.id);html+=row('Phase state',o.status)+`<p>${esc(o.note)}</p>`;
    if(p)html+=p.tasks.map(t=>`<button class="link-row check-item" data-go="${esc(t.id)}"><span class="task-status">${esc(human(t.status))}</span>${esc(t.text)}${t.note?`<small>${esc(t.note)}</small>`:''}</button>`).join('');
  }else if(k==='tasks'){
    html+=row('Task state',o.status)+`<p>${esc(o.note||'This task remains pending.')}</p>`+go(o.parent,'Parent CL phase');
  }else if(k==='coverage'){
    html+=row('Disposition',o.disposition)+`<p>${esc(o.review)}</p>`+o.targets.map(x=>go(x,'Mapped record')).join('');
  }else if(k==='claims'){
    html+=`<p class="definition">${esc(o.claim)}</p>`+row('Source game',o.source_game)+row('Definition',o.epistemic_status);
  }else if(k==='issues'){
    html+=badge(o.state,'open')+`<p class="definition">${esc(o.detail)}</p>`;
  }else if(k==='games'){
    if(o.active_source_ref)html+=go(o.active_source_ref,'Latest verified source excerpt')+'<label>Source edition<select id="source-edition">'+o.source_refs.map(id=>'<option value="'+esc(id)+'" '+(id===(state.sourceEdition||o.active_source_ref)?'selected':'')+'>'+esc(title(registry.get(id)))+'</option>').join('')+'</select></label><button class="text-button" data-action="open-edition">Open selected edition</button>';
    html+=`<p class="definition">${esc(o.note)}</p>`+row('Recovery',o.recovery);
  }else if(k==='family_roles'){
    html+=`<p class="definition">${esc(o.note)}</p>`+row('Role',o.role)+(o.field_refs||[]).map(id=>go(id)).join('');
  }else if(['components','policies','entity_types','reference_definitions','source_interpretations'].includes(k)){
    html+=`<p class="definition">${esc(o.definition||o.note)}</p>`+row('Scope',o.scope||o.source_scope||'See declared source scope');if(o.owner)html+=go(o.owner,'Parent record');if(o.candidate_interpretations?.length)html+='<h3>Separate source candidates</h3>'+o.candidate_interpretations.map(c=>'<p>'+esc(c.game)+' · '+esc(c.edition)+'</p><p>'+esc(c.definition)+'</p>').join('');
  }else if(k==='scenarios'){
    html+=`<p>${esc(o.note||o.scope)}</p>`;if(o.executable_case)html+=`<button data-case="${esc(o.executable_case)}">Run fictional fixture</button>`;
  }else if(k==='domains'){
    html+=`<p class="definition">Explore the family labels in this domain, then open the source fields proposed for comparison.</p>`;
  }else if(k==='instances'){
    html+=go(o.definition_id,'Variable definition')+row('Example value',o.value)+row('Value state',o.value_state)+`<p>${esc(o.note)}</p>`;
  }else if(k==='requirements'){
    html+=`<div class="quote">${esc(o.quote)}</div>`+row('Classification',o.status)+row('Implementation',o.implementation_status);
  }else{
    html+=`<p>${esc(o.note||o.claim||o.change||'Inspect the coded record and its available references below.')}</p>`;
  }
  const rel=(adjacency.get(o.id)||[]).filter(e=>!e.projection);
  if(rel.length&&k!=='mechanisms'){
    html+=`<h3>Connections <span>${rel.length}</span></h3>`;
    for(const e of rel.slice(0,18)){const other=e.from===o.id?e.to:e.from;html+=`<button class="link-row relation-row" data-go="${esc(e.id)}"><span class="arrow" aria-hidden="true">${e.navigation_only?'·':e.from===o.id?'↗':'↙'}</span><span>${esc(title(registry.get(other)))}<small>${e.navigation_only?'Navigation only':esc(human(e.kind))}${e.adoption==='proposal'?' · design proposal':''}</small></span></button>`;}
    if(rel.length>18)html+=`<button class="link-row" data-action="all-connections">Show all ${rel.length} connections</button>`;
  }
  const evs=o.evidence_refs||[];
  if(evs.length)html+='<h3>Source passages</h3>'+evs.map(id=>go(id,`${registry.get(id)?.start_line?`Line ${registry.get(id).start_line} · `:''}verified text locator`)).join('');
  if(o.source_refs?.length)html+='<h3>Sources</h3>'+o.source_refs.map(id=>go(id)).join('');
  if(state.selected)html+=`<button class="primary-button" data-action="expand">Expand this neighborhood</button>`;
  html+=`<button class="text-button" data-action="copy-link">Copy a link to this record</button>`+detailJSON(o)+`<details><summary>Your brainstorm notes</summary><p>Changes save in this browser. If storage fails, export a backup before leaving.</p><textarea id="record-note" data-record="${esc(o.id)}" aria-label="Notes for this record"></textarea><p id="note-status" role="status">Saved work stays in this browser.</p><button class="note-save" data-action="save-note">Save note</button></details>`;
  out.innerHTML=html;
  bindNoteField(o.id);
 }
 function expand(){if(!state.selected)return;remember();const old=state.expanded.length;state.expanded=[...new Set([...state.expanded,...(adjacency.get(state.selected)||[]).flatMap(e=>[e.from,e.to])])];rebuild(true);toast(state.expanded.length===old?'All available neighboring records are visible.':'Expanded the selected neighborhood.');}
 function renderList(){
   const panel=$('#list-panel');panel.hidden=!state.list;if(!state.list)return;
   let rows=state.view==='checklist'?model.checklist:state.view==='coverage'?[...model.issues,...model.claims,...model.sources]:activeNodes.map(n=>n.obj);
   panel.innerHTML=`<p class="list-title">${state.view==='checklist'?'The build CL':state.view==='coverage'?'Evidence and open questions':'Records in this view'}</p>`+rows.map(o=>`<button class="record-list-button" data-go="${esc(o.id)}"><span>${esc(title(o))}</span><small>${esc(labelKind(kind.get(o.id)))}</small></button>`).join('');
 }
 function toast(text){const t=$('#toast');t.textContent=text;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,2800);}
 $('#inspector-content').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.go)select(b.dataset.go);else if(b.dataset.action==='expand')expand();else if(b.dataset.action==='all-connections'){
     const rel=(adjacency.get(state.selected)||[]).filter(e=>!e.projection);state.list=true;$('#list-toggle').setAttribute('aria-pressed','true');$('#list-panel').hidden=false;$('#list-panel').innerHTML='<p class="list-title">All connections</p>'+rel.map(r=>`<button class="record-list-button" data-go="${esc(r.id)}"><span>${esc(title(registry.get(r.id)))}</span><small>${esc(human(r.kind))}</small></button>`).join('');
   }else if(b.dataset.action==='copy-link'){navigator.clipboard?.writeText(location.href).then(()=>toast('Record link copied.')).catch(()=>toast('Copy the page address to share this record.'));}
   else if(b.dataset.action==='save-note'){const saved=flushDraft(true);toast(saved?'Note saved in this browser.':'Note kept in this tab. Export a backup before leaving.');}else if(b.dataset.action==='open-edition'){select($('#source-edition').value);}else if(b.dataset.case){setView('scenarios');runScenario(b.dataset.case);}
 });
 $('#inspector-content').addEventListener('input',e=>{if(e.target===noteDraft?.field){clearTimeout(noteTimer);noteTimer=setTimeout(flushDraft,250);}});
 $('#inspector-content').addEventListener('change',e=>{if(e.target.id==='source-edition'){state.sourceEdition=e.target.value;route();}});
 $('#list-panel').addEventListener('click',e=>{const id=e.target.closest('[data-go]')?.dataset.go;if(id)select(id);});
 $('#views').addEventListener('click',e=>{const v=e.target.closest('[data-view]')?.dataset.view;if(v)setView(v);});
 $('#domains').innerHTML=model.domains.map(o=>`<button data-go="${esc(o.id)}">${esc(o.label)}</button>`).join('');
 $('#domains').addEventListener('click',e=>{const id=e.target.closest('[data-go]')?.dataset.go;if(id){if(!['early','atlas'].includes(state.view))state.view='atlas';select(id,{focus:true});}});
 $('#two-d').onclick=()=>{remember();state.dimension=2;rebuild();};$('#three-d').onclick=()=>{remember();state.dimension=3;rebuild();};
 $('#fit').onclick=()=>{fitView();route();};$('#zoom-in').onclick=()=>{state.zoom=Math.min(5,state.zoom*1.25);draw();route();};$('#zoom-out').onclick=()=>{state.zoom=Math.max(.1,state.zoom/1.25);draw();route();};$('#expand').onclick=expand;
 $('#collapse').onclick=()=>{if(!state.selected)return;remember();state.expanded=[state.selected];rebuild(true);toast('Expanded neighborhoods collapsed. The selected record remains visible.');};
 $('#labels').onclick=()=>{state.labels=!state.labels;$('#labels').setAttribute('aria-pressed',state.labels);draw();route();};
 $('#back').onclick=()=>{if(!history.length)return;flushDraft();state=history.pop();pushRoute=true;$('#list-panel').hidden=!state.list;renderInspector();rebuild();};
 $('#close-inspector').onclick=()=>{remember();state.selected=null;state.archivedSelection=null;renderInspector();rebuild();if(matchMedia('(max-width:900px)').matches)root.querySelector('.map-panel').scrollIntoView({behavior:'auto',block:'start'});};
 $('#list-toggle').onclick=()=>{state.list=!state.list;$('#list-panel').hidden=!state.list;rebuild();};
 $('#bookmark').onclick=()=>{try{localStorage.setItem('dm-atlas-view',JSON.stringify(state));$('#restore').hidden=false;toast('View saved in this browser.');}catch{toast('This browser could not save the view.');}};
 $('#restore').onclick=()=>{try{const s=JSON.parse(localStorage.getItem('dm-atlas-view'));if(s&&viewInfo[s.view]){remember();state=cleanView(s);renderInspector();rebuild();toast('Saved view restored.');}}catch{toast('The saved view could not be restored.');}};
 $('#export').onclick=()=>{const a=document.createElement('a');a.href='graph/model.json';a.download='dominus-mundi-model-0.3.1.json';a.click();};
 $('#edition').onclick=()=>{setView('coverage');select('issue.full_map');};
 $('.wordmark').onclick=e=>{e.preventDefault();setView('early');};
 $('#data-strip').innerHTML=`<div><b>${model.families.length}</b><span>proposed family definitions</span></div><div><b>${report.proposed_fields}</b><span>proposed civilization fields</span></div><div><b>${report.source_fields}</b><span>preserved source fields</span></div><div><b>${report.proposed_mechanisms}</b><span>proposed mechanisms</span></div><button id="coverage-link">Recovery and review remain open<br>Inspect coverage ↗</button>`;
 $('#coverage-link').onclick=()=>setView('coverage');

 const semanticEdges=()=>edges.filter(e=>!['groups','defines','compares_with','contains','summarizes'].includes(e.kind)&&edgeAllowed(e)&&recordAllowed(registry.get(e.from))&&recordAllowed(registry.get(e.to)));
 for(const id of ['path-from','path-to'])$('#'+id).innerHTML=model.variables.map(o=>`<option value="${esc(o.id)}">${esc(o.label)} · ${o.id.startsWith('dm.')?'DM proposal':'source'}</option>`).join('');
 const pathUnderFilters=(from,to)=>from===to?DMCore.findReturnPath(semanticEdges(),from):DMCore.findPath(semanticEdges(),from,to);
 const noPathText=(same)=>same?'No return through mechanisms or effect links under these filters.':'No directed path under these filters.';
 function renderPath(){const steps=state.pathEdges.map(id=>edges.find(e=>e.id===id)).filter(Boolean),out=$('#path-result');const archivedSteps=state.pathEdges.filter(id=>archivedLinks.has(id));const navigationSteps=steps.filter(e=>e.navigation_only);if(navigationSteps.length){const suffix=archivedSteps.length||state.unavailablePath?' Some other connections are also archived or unavailable.':'';out.innerHTML='<p>This saved path includes a navigation link that no longer describes a direct effect. It has not been verified in the current Atlas. Trace it again.'+suffix+'</p>'+navigationSteps.map(e=>go(e.id,'Inspect the changed navigation link')).join('')+archivedSteps.map(id=>'<button class="link-row" data-archived-path-step="'+esc(id)+'">Inspect archived step · '+esc(archivedLinks.get(id).target_label)+'</button>').join('');return;}if(archivedSteps.length||state.unavailablePath){out.innerHTML='<p>This saved path includes archived or unavailable connections. It has not been verified in the current Atlas. Trace it again to see a current path.</p>'+archivedSteps.map(id=>'<button class="link-row" data-archived-path-step="'+esc(id)+'">Inspect archived step · '+esc(archivedLinks.get(id).target_label)+'</button>').join('');return;}if(!steps.length){out.textContent=state.pathSearched?(pathUnderFilters(state.pathFrom,state.pathTo)?'A path is available under these filters. Trace again to show it.':noPathText(state.pathFrom===state.pathTo)):'';return;}if(state.pathFrom===state.pathTo&&!DMCore.validReturnPath(steps,state.pathFrom)){out.textContent='Saved steps do not form a return. Trace the field again.';return;}const visible=new Set(semanticEdges().map(e=>e.id));if(steps.some(e=>!visible.has(e.id))){out.textContent='Saved path is outside the current filters. Change the filters or trace again.';return;}out.innerHTML=(state.pathFrom===state.pathTo?'<p>This route returns to the same field through proposed or documented mechanisms. Start and return may be different periods. No amounts, feasibility or historical effects have been evaluated.</p>':'<p>Directed reachability only. Input values and feasibility have not been evaluated.</p>')+steps.map(e=>go(e.id)).join('')+DMCore.pathRequirements(steps,model).map(m=>'<details><summary>'+esc(m.label)+' and its side inputs</summary><p>'+esc(m.condition)+' '+esc(m.delay)+'</p>'+m.required.map(i=>go(i.ref,i.on_path?'Required and on path':'Required side input outside this path')).join('')+m.alternatives.map(g=>'<p>'+esc(g.method)+' · '+esc(g.condition)+'</p>'+g.refs.map(id=>go(id,'Method-specific input')).join('')).join('')+'<p>Optional inputs</p>'+m.optional.map(id=>go(id)).join('')+'<pre>'+esc(JSON.stringify(m.bindings,null,2))+'</pre></details>').join('');}
 $('#trace-path').onclick=()=>{const from=$('#path-from').value,to=$('#path-to').value,steps=pathUnderFilters(from,to)||[];remember();state.pathFrom=from;state.pathTo=to;state.pathEdges=steps.map(e=>e.id);state.pathSearched=true;state.unavailablePath=false;state.archivedSelection=null;state.view='atlas';state.focus=true;state.selected=from;state.expanded=[...new Set([from,to,...steps.flatMap(e=>[e.from,e.to])])];renderInspector();rebuild(true);};
 $('#path-result').onclick=e=>{const old=e.target.closest('[data-archived-path-step]')?.dataset.archivedPathStep;if(old){openArchivedLink(old);return;}const id=e.target.closest('[data-go]')?.dataset.go;if(id)select(id);};
 $('#lab-panel').addEventListener('click',e=>{const id=e.target.closest('[data-go]')?.dataset.go;if(id){state.view='early';select(id,{focus:true});}});
 for(const [id,key] of [['adoption-filter','adoption'],['era-filter','era'],['relation-filter','relation']])$('#'+id).onchange=e=>{remember();state[key]=e.target.value;rebuild(true);};
 $('#focus-neighborhood').onclick=()=>{remember();state.focus=!state.focus;rebuild(true);if(!state.selected)toast('Choose a record to focus its neighborhood.');};
 $('#toggle-inspector').onclick=()=>{remember();const hidden=state.detailsHidden=!state.detailsHidden;$('.app-shell').classList.toggle('details-hidden',hidden);$('#toggle-inspector').textContent=hidden?'Show details':'Hide details';$('#toggle-inspector').setAttribute('aria-expanded',String(!hidden));route();requestAnimationFrame(()=>resize(false));};
 function foodResult(){
  const input=Object.fromEntries(new FormData($('#food-form')).entries());
  try{const r=DMFood.balanceExact(input);const num=text=>text.replace(/^[0-9]+/,integer=>integer.replace(/\B(?=(?:[0-9]{3})+$)/g,','));$('#food-result').innerHTML=`<div class="lab-result"><p><strong>${num(r.closing)} kg</strong> closing stock</p><p><strong>${num(r.unmet)} kg</strong> unmet requirements</p></div><p>${num(r.available)} kg available − ${num(r.withdrawals)} kg withdrawn = ${num(r.closing)} kg remaining.</p>`;}
  catch(e){$('#food-result').textContent=e.message;}
 }
 $('#food-form').onsubmit=e=>{e.preventDefault();foodResult();};foodResult();
 function cleanView(v){if(!v||typeof v!=='object'||!viewInfo[v.view])throw Error('Invalid saved view.');return{...state,view:v.view,selected:registry.has(v.selected)?v.selected:null,archivedSelection:registry.has(v.selected)?null:[v.selected,v.archivedSelection].find(id=>archivedLinks.has(id))??null,expanded:Array.isArray(v.expanded)?v.expanded.filter(id=>registry.has(id)).slice(0,10000):[],dimension:v.dimension===3?3:2,yaw:Number.isFinite(v.yaw)?v.yaw:.28,pitch:Number.isFinite(v.pitch)?Math.max(-1.3,Math.min(1.3,v.pitch)):.22,zoom:Number.isFinite(v.zoom)?Math.max(.1,Math.min(5,v.zoom)):1,panX:Number.isFinite(v.panX)?v.panX:0,panY:Number.isFinite(v.panY)?v.panY:0,list:!!v.list,labels:v.labels!==false,focus:!!v.focus,detailsHidden:!!v.detailsHidden,pathFrom:registry.has(v.pathFrom)?v.pathFrom:'dm.food_output',pathTo:registry.has(v.pathTo)?v.pathTo:'dm.group_support',pathEdges:Array.isArray(v.pathEdges)?v.pathEdges.filter(id=>registry.has(id)||archivedLinks.has(id)):[],pathSearched:v.pathSearched===true,unavailablePath:v.unavailablePath===true||Array.isArray(v.pathEdges)&&v.pathEdges.some(id=>!registry.has(id)&&!archivedLinks.has(id)),sourceEdition:registry.has(v.sourceEdition)?v.sourceEdition:null,scenarioCase:['community','oral','reservation','transit','duration','information','succession','history','rule-change','learning-evidence','craft-practice','stock-summary'].includes(v.scenarioCase)?v.scenarioCase:'community',adoption:['all','proposal','source_only'].includes(v.adoption)?v.adoption:'all',era:['all','early','settled','states','industrial','modern'].includes(v.era)?v.era:'all',relation:['all','mechanism','effects','structure'].includes(v.relation)?v.relation:'all'};}
 function conflictRows(){
  return Array.from(noteState.variants,([id,choices])=>choices.slice(1).map(other=>({id,base:choices[0],other}))).flat();
 }
 function backup(){
  flushDraft();noteState=noteStore.load();
  const conflicts=conflictRows().map(c=>({id:c.id,current:c.base.text,incoming:c.other.text}));
  return DMCore.encodeWork({model_version:model.meta.version,notes:noteState.notes,conflicts,view:snapshot()});
 }
 $('#export-notes').onclick=()=>{try{const blob=new Blob([backup()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='dominus-mundi-notes-and-view.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){toast(e.message);}};
 function renderConflicts(){
  shownConflicts=conflictRows();
  $('#note-conflicts').innerHTML=shownConflicts.map((c,i)=>'<details><summary>'+esc(c.id)+' has different notes</summary><p>Version shown in the record</p><pre>'+esc(c.base.text)+'</pre><p>Other saved version</p><pre>'+esc(c.other.text)+'</pre><button data-conflict="'+i+'" data-choice="base">Use version shown</button><button data-conflict="'+i+'" data-choice="other">Use other version</button></details>').join('');
 }
 function importWork(text){
  const p=DMCore.parseWork(text),view=p.view?cleanView(p.view):snapshot();
  remember();
  const {added,conflicts,unmatched,saved}=noteStore.importWork(p,new Set(registry.keys()));
  noteState=noteStore.load();state=view;
  let viewStored=false;try{localStorage.setItem('dm-atlas-view',JSON.stringify(view));$('#restore').hidden=false;viewStored=true;}catch{}
  renderInspector();rebuild();renderConflicts();
  toast(`${added} notes added. ${conflicts} records have different versions. ${unmatched} unmatched IDs retained. ${saved&&viewStored?'Saved in this browser.':'Export this tab before leaving.'}`);
 }
 $('#backup-fill').onclick=()=>{try{$('#backup-text').value=backup();}catch(e){toast(e.message);}};
 $('#backup-import').onclick=()=>{try{importWork($('#backup-text').value);}catch(e){toast(e.message);}};
 $('#note-conflicts').onclick=e=>{
  const b=e.target.closest('[data-conflict]');if(!b)return;
  const c=shownConflicts[Number(b.dataset.conflict)];if(!c||!['base','other'].includes(b.dataset.choice))return;
  flushDraft();noteState=noteStore.load();
  const heads=noteState.variants.get(c.id)||[];
  const stillThere=v=>heads.some(h=>h.text===v.text&&v.ids.some(id=>h.ids.includes(id)));
  if(!stillThere(c.base)||!stillThere(c.other)){renderConflicts();toast('These versions have changed. Review the current versions before choosing.');return;}
  const saved=noteStore.commit([{record:c.id,text:c[b.dataset.choice].text,parents:[...c.base.ids,...c.other.ids]}]);
  noteState=noteStore.load();renderInspector();renderConflicts();
  toast(saved?'Choice saved in this browser.':'Choice kept in this tab. Export a backup before leaving.');
 };
 $('#import-notes').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>DMCore.MAX_TRANSFER_BYTES)throw Error('Import and export support the same 64 MB limit.');importWork(await f.text());}catch(err){toast(err.message);}finally{e.target.value='';}};
 function loadRoute(){flushDraft();try{suppressRoute=true;state=cleanView(DMCore.decodeView(location.hash));if(!new URLSearchParams(location.hash.slice(1)).has('state')){state.list=['coverage','checklist'].includes(state.view);state.expanded=state.selected?[state.selected,...(adjacency.get(state.selected)||[]).filter(e=>!e.projection).flatMap(e=>[e.from,e.to])]:[];}renderInspector();rebuild();}catch(e){toast(e.message);}finally{suppressRoute=false;pushRoute=false;}}
 window.addEventListener('popstate',loadRoute);window.addEventListener('hashchange',loadRoute);
 function runScenario(id){$('#scenario-select').value=id;try{const r=DMCampaign.runCase(id);$('#scenario-result').innerHTML='<h2>'+esc($('#scenario-select').selectedOptions[0].textContent)+'</h2><p>Fictional demonstration with supplied rulings. The policy example is deterministic and makes no AI service request. Client-side fixtures provide no multiplayer secrecy.</p><ul>'+r.checks.map(c=>'<li>'+(c.pass?'✓':'✕')+' '+esc(c.name)+'</li>').join('')+'</ul><h3>Resource conservation</h3>'+r.conservation.map(c=>row(c.commodity,`${c.opening} opening + ${c.produced} produced − ${c.consumed_or_lost} consumed or lost = ${c.remaining} remaining`)).join('')+'<p>'+esc(r.notes.join(' '))+'</p>'+(r.source_links||[]).map(s=>'<p><a href="'+esc(s.url)+'">'+esc(s.label)+'</a></p>').join('')+'<details><summary>Events and complete fixture result</summary><pre>'+esc(JSON.stringify(r,null,2))+'</pre></details>';state.scenarioCase=id;route();}catch(e){$('#scenario-result').textContent=e.message;}}
 $('#scenario-run').onclick=()=>runScenario($('#scenario-select').value);$('#scenario-select').onchange=()=>runScenario($('#scenario-select').value);
 $('#empty-reset').onclick=()=>{remember();state.adoption='all';state.era='all';state.relation='all';state.focus=false;rebuild(true);};
 function camera(dir){if(dir==='left')state.dimension===3?state.yaw-=.15:state.panX-=40;if(dir==='right')state.dimension===3?state.yaw+=.15:state.panX+=40;if(dir==='up')state.dimension===3?state.pitch=Math.max(-1.3,state.pitch-.15):state.panY-=40;if(dir==='down')state.dimension===3?state.pitch=Math.min(1.3,state.pitch+.15):state.panY+=40;draw();route();}
 $$('.camera-button').forEach(b=>b.onclick=()=>camera(b.dataset.camera));canvas.addEventListener('keydown',e=>{const d={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'}[e.key];if(d){e.preventDefault();camera(d);}});renderConflicts();

 const searchIndex=[...registry.values()].map(o=>({o,text:(title(o)+' '+o.id+' '+(o.definition||o.claim||o.context||o.note||'')+' '+(o.quote||'')+' '+(o.aliases||[]).join(' ')).toLowerCase()}));
 let searchTimer;
 function search(){const q=$('#search').value.trim().toLowerCase(),box=$('#search-results');if(!q){box.hidden=true;return;}
    const found=searchIndex.filter(x=>x.text.includes(q)).sort((a,b)=>Number(title(b.o).toLowerCase()===q)-Number(title(a.o).toLowerCase()===q)||Number(title(b.o).toLowerCase().startsWith(q))-Number(title(a.o).toLowerCase().startsWith(q)));
    box.innerHTML=found.slice(0,searchLimit).map(({o})=>`<button data-go="${esc(o.id)}"><span>${esc(title(o))}</span><small>${esc(labelKind(kind.get(o.id)))}</small></button>`).join('')+(found.length>searchLimit?`<button data-more="true">Show more of ${found.length} matches</button>`:found.length?'':`<p>No matching coded record. Try a broader term.</p>`);box.hidden=false;
 }
 $('#search').addEventListener('input',()=>{searchLimit=40;clearTimeout(searchTimer);searchTimer=setTimeout(search,100);});
 $('#search-results').addEventListener('click',e=>{if(e.target.closest('[data-more]')){searchLimit+=60;search();return;}const id=e.target.closest('[data-go]')?.dataset.go;if(id){$('#search-results').hidden=true;$('#search').value='';select(id,{focus:true});}});
 $('#search').addEventListener('keydown',e=>{if(e.key==='ArrowDown'){$('#search-results button')?.focus();e.preventDefault();}if(e.key==='Enter'){const id=$('#search-results [data-go]')?.dataset.go;if(id){select(id,{focus:true});$('#search-results').hidden=true;}}});
 $('#search-results').addEventListener('keydown',e=>{const bs=$$('#search-results button'),i=bs.indexOf(document.activeElement);if(e.key==='ArrowDown'){bs[Math.min(bs.length-1,i+1)]?.focus();e.preventDefault();}if(e.key==='ArrowUp'){if(i>0)bs[i-1].focus();else $('#search').focus();e.preventDefault();}});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('#search').focus();}if(e.key==='Escape'){$('#search-results').hidden=true;$('#search').blur();$('#graph-tooltip').hidden=true;}});
 document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))$('#search-results').hidden=true;});
 try{$('#restore').hidden=!localStorage.getItem('dm-atlas-view');}catch{}
 if(location.hash)loadRoute();else{renderInspector();rebuild();fitView();route();}new ResizeObserver(()=>resize(false)).observe($('#graph-wrap'));resize(false);runScenario(state.scenarioCase);
 // Read-only diagnostic surface for deterministic QA; no source mutation API.
 window.atlasDiagnostics={counts:Object.fromEntries([...lists].map(([k,v])=>[k,v.length])),getState:()=>snapshot(),hasRecord:id=>registry.has(id),report};
})().catch(e=>{console.error(e);const root=document.getElementById('dm-atlas');root.replaceChildren();const box=document.createElement('div');box.className='fatal';const heading=document.createElement('h1');heading.textContent='The atlas could not load.';const message=document.createElement('p');message.textContent='Please refresh this page. '+e.message;box.append(heading,message);root.append(box);});
