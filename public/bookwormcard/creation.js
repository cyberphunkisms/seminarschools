(function(global){
'use strict';
const KEY='bb_wormcard_checkpoint_v3', PREVIOUS='bb_wormcard_previous_v3', PRINT='bb_wormcard_print_v3';
const OLD_KEYS=['bb_wormcard_checkpoint_v2','bb_wormcard_checkpoint_v1','bookwormcard'];
const SENSITIVE=new Set(['email','birthYear','birthMonth','birthDay','birthHour','birthMinute','birthPlace','secret']);
const HISTORICAL=new Set(['stats','quirks','qualityHistory','xp','hp','hpPotionsUsed','tier','promptVariants','horoscope']);
const SAFE=/^(?!__proto__$|constructor$|prototype$)[a-zA-Z0-9_ -]{1,100}$/;
const reader=global.BookwormSaveReader||(typeof require==='function'?require('./save-reader.js'):null);
const {normalize,decodeMarker,readPdf,readPdfDocument}=reader;
function encodeMarker(payload){
  const bytes=new TextEncoder().encode(JSON.stringify(payload));let bin='';for(const b of bytes)bin+=String.fromCharCode(b);
  return '<<<BB_SAVE_V1_START>>>B64:'+btoa(bin)+'<<<BB_SAVE_V1_END>>>';
}
function printableValue(v){if(typeof v==='string')return v.startsWith('data:image/png;base64,')?'Character drawing':v;if(Array.isArray(v)&&v.every(x=>x&&typeof x.question==='string'&&typeof x.answer==='string'))return v.map(x=>x.question+'\n'+x.answer).join('\n\n');return JSON.stringify(v,null,2);}
function selectData(data,included){
  const out=Object.create(null);
  for(const k of included) if(SAFE.test(k)&&Object.prototype.hasOwnProperty.call(data,k))out[k]=k==='customQuestions'&&Array.isArray(data[k])?data[k].filter(q=>q&&q.shared!==false):data[k];
  if(Array.isArray(data.creationRoutes))out.creationRoutes=data.creationRoutes.slice();
  return out;
}
function fieldDefinitions(c){return [...c.core,...c.identity,...c.groups.flatMap(g=>g.fields.map(f=>({id:f[0],label:f[1],help:f[2]}))),...(c.extraFields||[]),...(c.questionTopics||[]).map(t=>({id:'questionTopic_'+t.id,label:t.title+' answers',help:'Number your answers to match the questions above.',topic:t.id}))];}
function defaultSharing(d,c,legacy=false){const known=new Set(fieldDefinitions(c).map(f=>f.id));return Object.keys(d).filter(k=>known.has(k)&&!SENSITIVE.has(k)&&!HISTORICAL.has(k)&&!(legacy&&k==='handle'));}
function prepareImportedCard(p,c){const d=validateNewData(normalize(p));if(p.included!==undefined&&(!Array.isArray(p.included)||!p.included.every(k=>typeof k==='string')))throw Error('The saved sharing choices could not be read.');return {data:d,included:new Set(p.included||defaultSharing(d,c,!(p.version>=3))),creationView:p.creationView||null,modularView:p.modularView||null};}
const API={normalize,decodeMarker,encodeMarker,selectData,fieldDefinitions,defaultSharing,prepareImportedCard,KEY,PREVIOUS,PRINT,SENSITIVE,HISTORICAL};
global.BookwormCreation=API;
if(typeof module!=='undefined')module.exports=API;
if(typeof document==='undefined'){API.buildCardPDF=buildCardPDF;API.readPdfDocument=readPdfDocument;return;}

let draftBlocked=false,draftBlockMessage='',lastDraftRaw=null,recoveryRaw=null,importRequest=0;
let content, data=Object.create(null), included=new Set(), pending=null, creationView=null, modularView=null, allFields=[], labels=new Map();
const el=id=>document.getElementById(id);
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function status(id,msg,error=false){const n=el(id);if(n){n.textContent=msg;n.classList.toggle('error',error);}}
function fields(){return fieldDefinitions(content);}
function payload(){return {version:3,type:'bb_wormcard_save',data,timestamp:Date.now(),currentState:'review',stateHistory:[],included:[...included],creationView,modularView};}
function draftStatus(message,error=false){status('draft-status',message,error);let link=el('draft-save-link');if(error&&!link){link=node('a','Review and save');link.id='draft-save-link';link.href='#save-controls';link.addEventListener('click',e=>{e.preventDefault();el('review-anytime').click();});el('draft-notice').append(link);}if(link)link.hidden=!error||document.body.dataset.creationMode==='review';}
function defaultIncluded(d,legacy=false){return defaultSharing(d,content,legacy);}
function validateNewData(d){if(d.customQuestions!==undefined&&(!Array.isArray(d.customQuestions)||!d.customQuestions.every(q=>q&&typeof q==='object'&&typeof q.question==='string'&&typeof q.answer==='string'&&typeof q.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(q.id)&&(q.shared===undefined||typeof q.shared==='boolean'))))throw Error('The chosen questions could not be read.');if(Array.isArray(d.customQuestions)&&new Set(d.customQuestions.map(q=>q.id)).size!==d.customQuestions.length)throw Error('The chosen question identifiers are duplicated.');if(d.portrait!==undefined&&(typeof d.portrait!=='string'||d.portrait&&(!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d.portrait)||d.portrait.length>2000000)))throw Error('The character drawing could not be read.');return d;}
function preparedCard(p){return prepareImportedCard(p,content);}
function stable(value){if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));return value;}
function sameSavedCard(a,b){if(a===b)return true;if(!a||!b)return false;try{const signature=raw=>{const p=preparedCard(JSON.parse(raw));return JSON.stringify(stable({data:p.data,included:[...p.included].sort()}));};return signature(a)===signature(b);}catch(e){return false;}}
function blockDraft(message){draftBlocked=true;draftBlockMessage=message;draftStatus(message,true);}
function draftIsCurrent(){
 if(draftBlocked){draftStatus(draftBlockMessage,true);return false;}
 try{const raw=localStorage.getItem(KEY);if(!sameSavedCard(raw,lastDraftRaw)){blockDraft(raw===null?'Saved cards were removed in another tab. Save your open answers as a file if you want to keep them.':'Another tab changed the saved card. Save your open answers as a file before reloading.');return false;}lastDraftRaw=raw;return true;}
 catch(e){blockDraft('This browser cannot read its saved draft. Save a file to keep your answers.');return false;}
}
function persist(){
  if(!draftIsCurrent())return false;
  try{const raw=JSON.stringify(payload());localStorage.setItem(KEY,raw);lastDraftRaw=raw;draftStatus('Draft saved in this browser.');return true;}
  catch(e){draftStatus('This browser cannot save your draft. Choose Review and save before leaving.',true);return false;}
}
function readDraft(){
  let raw;
  try{raw=localStorage.getItem(KEY);lastDraftRaw=raw;}catch(e){blockDraft('This browser cannot open saved drafts. You can still make a card and save a file.');return;}
  if(!raw)return;
  try{const p=preparedCard(JSON.parse(raw));data=p.data;creationView=p.creationView;modularView=p.modularView;included=p.included;}
  catch(e){recoveryRaw=raw;el('draft-recovery').hidden=false;blockDraft('The old draft could not be opened and is being kept. Ask your guide for help recovering it.');}
}
function downloadData(bytes,name,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
function addField(f,parent,number,single=false){
  const wrap=node('div',undefined,'question'), label=node('label');label.htmlFor='field-'+f.id;
  if(number){label.append(node('span',String(number),'number'));} label.append(document.createTextNode(f.label));
  const help=node('span',f.help||'','help');help.id='help-'+f.id;
  const input=document.createElement(single?'input':'textarea');if(single)input.type='text';input.id='field-'+f.id;input.name=f.id;input.autocomplete='off';input.value=data[f.id]===undefined?'':printableValue(data[f.id]);input.setAttribute('aria-describedby',help.id);
  if(f.example){const extra=node('span','For example, '+f.example,'help extra-help');extra.hidden=el('plain-help')?.getAttribute('aria-pressed')!=='true';extra.id='example-'+f.id;if(!extra.hidden)input.setAttribute('aria-describedby',help.id+' '+extra.id);wrap.append(label,help,input,extra);}else wrap.append(label,help,input);
  input.addEventListener('input',()=>{const first=!Object.prototype.hasOwnProperty.call(data,f.id);data[f.id]=input.value;if(first&&!SENSITIVE.has(f.id))included.add(f.id);renderCopyOptions();persist();});
  parent.append(wrap);return input;
}
function build(){
  allFields=fields();labels=new Map(allFields.map(f=>[f.id,f.short||f.label]));
  for(const r of content.routes){const label=node('label',undefined,'route'),input=document.createElement('input');input.type='checkbox';input.name='creationRoutes';input.value=r.id;input.id='route-'+r.id;label.append(input,node('strong',r.name),node('span',r.help));el('routes').append(label);input.addEventListener('change',()=>{data.creationRoutes=[...document.querySelectorAll('[name=creationRoutes]:checked')].map(x=>x.value);persist();});}
  content.core.forEach((f,i)=>{
    const input=addField(f,el('core-fields'),i+1,i===0);
    if(i===0){const identity=node('div',undefined,'identity-grid');content.identity.forEach(x=>addField(x,identity,0,true));input.parentNode.append(identity);}
  });
  for(const g of content.groups){const d=node('details'),s=node('summary',g.title),body=node('div',undefined,'optional-body');body.append(node('p',g.intro));g.fields.forEach(f=>addField({id:f[0],label:f[1],help:f[2]},body));d.append(s,body);el('extra-fields').append(d);}
  const dl=node('dl');for(const f of content.core){dl.append(node('dt',f.short),node('dd',content.example[f.id]));}el('example-card').append(node('p','Mira is an elf wizard and former sailor.'),dl);
  el('character-form').addEventListener('submit',e=>e.preventDefault());
  el('builder').hidden=false;render();
}
function render(){
  for(const f of allFields){const input=el('field-'+f.id);if(input)input.value=data[f.id]===undefined?'':printableValue(data[f.id]);}
  document.querySelectorAll('[name=creationRoutes]').forEach(n=>n.checked=Array.isArray(data.creationRoutes)&&data.creationRoutes.includes(n.value));
  renderCopyOptions();renderLegacy();
  el('load-older').hidden=!OLD_KEYS.some(k=>{try{return !!localStorage.getItem(k);}catch(e){return false;}});
  el('undo-load').hidden=!localStorageSafe(PREVIOUS);
  document.dispatchEvent(new CustomEvent('bookwormcard:render'));
}
function localStorageSafe(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function copyCheck(k,parent){
  const label=node('label',undefined,'check-row'),check=document.createElement('input');check.type='checkbox';check.checked=included.has(k);check.dataset.copyKey=k;
  const value=printableValue(data[k]);label.append(check,node('span',(labels.get(k)||legacyLabel(k))+' — '+(value.length>100?value.slice(0,100)+'…':value)));
  check.addEventListener('change',()=>{if(check.checked)included.add(k);else included.delete(k);persist();});parent.append(label);
}
function legacyLabel(k){const names={handle:'Player nickname from earlier card',animal:'Earlier animal form',email:'Earlier email',stats:'Earlier generated stats',quirks:'Earlier generated labels',qualityHistory:'Earlier scoring history',birthYear:'Earlier birth year',birthMonth:'Earlier birth month',birthDay:'Earlier birth day',birthHour:'Earlier birth hour',birthMinute:'Earlier birth minute',birthPlace:'Earlier birth place',mixes:'Earlier influences',horoscope:'Earlier calendar readings'};return names[k]||k.replace(/_/g,' ');}
function renderCopyOptions(){const box=el('copy-fields');box.replaceChildren();for(const f of allFields)if(data[f.id]!==undefined&&String(data[f.id]).trim())copyCheck(f.id,box);if(!box.childNodes.length)box.append(node('p','Your answers will appear here as you add them.'));}
function renderLegacy(){const known=new Set(allFields.map(f=>f.id));const extra=Object.keys(data).filter(k=>!known.has(k)&&k!=='creationRoutes');el('older-details').hidden=!extra.length;el('legacy-fields').replaceChildren();for(const k of extra){const div=node('div',undefined,'legacy-entry');copyCheck(k,div);div.append(node('pre',printableValue(data[k])));el('legacy-fields').append(div);}}
function exportPayload(){return {version:3,type:'bb_wormcard_save',data:selectData(data,included),currentState:'review',stateHistory:[],savedAt:Date.now()};}
function rememberCurrent(){if(!draftIsCurrent())return false;try{if(Object.keys(data).length)localStorage.setItem(PREVIOUS,JSON.stringify(payload()));return true;}catch(e){const message='This browser could not keep a copy of your current card. Save it as a file before opening another.';draftStatus(message,true);status('import-status',message,true);return false;}}
function previewImport(p){const d=preparedCard(p).data;pending=p;el('import-summary').textContent=printableValue(d.characterName??'Earlier character card')+'. Using this card keeps a copy of your current one first.';el('import-preview').hidden=false;status('import-status','Choose Use this card to open it.');}
function applyImport(){
 if(!pending||!rememberCurrent())return;
 const prepared=preparedCard(pending);
 data=prepared.data;
 included=new Set([...prepared.included].filter(key=>!SENSITIVE.has(key)));
 pending=null;
 modularView={view:'review',page:'start'};
 creationView={mode:'guided',step:content.core.length};
 el('import-preview').hidden=true;
 render();
 persist();
 status('import-status','Card loaded. Earlier private and generated fields are available for review. Check what you include before sharing.');
 if(!el('review-panel').hidden)el('review-title').focus();
}

API.readPdfDocument=readPdfDocument;

async function importFile(file){
  if(!file)return;const request=++importRequest;pending=null;el('import-preview').hidden=true;status('import-status','Opening your card…');
  try{
    let p;if(/\.pdf$/i.test(file.name)||file.type==='application/pdf')p=await readPdf(await file.arrayBuffer());
    else{const text=await file.text();if(/\.json$/i.test(file.name))p=JSON.parse(text);else p=decodeMarker(text);}
    if(request!==importRequest)return;if(!p)throw Error('No character save data was found in this file.');previewImport(p);
  }catch(e){if(request===importRequest)status('import-status','This file could not be opened as a character card. Try another saved file or ask your guide for help.',true);}
}
function previewPrint(){
  const p=exportPayload();try{sessionStorage.setItem(PRINT,JSON.stringify(p));}catch(e){status('save-status','The preview could not keep your card. Try Save my card as PDF.',true);return;}
  const tab=window.open('/bookwormcard/print/?preview=1','_blank');if(!tab){status('save-status','The preview was blocked. Allow this page to open it, or use Save my card as PDF.',true);}else tab.opener=null;
}
function script(url){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('The PDF tool could not load.'));document.head.append(s);});}
function wrapText(text,font,size,width){
 const lines=[];
 for(const paragraph of String(text).split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(!word)continue;const candidate=line?line+' '+word:word;if(font.widthOfTextAtSize(candidate,size)<=width){line=candidate;continue;}if(line){lines.push(line);line='';}if(font.widthOfTextAtSize(word,size)<=width){line=word;}else{for(const char of word){if(font.widthOfTextAtSize(line+char,size)>width){lines.push(line);line='';}line+=char;}}}lines.push(line);}
 return lines;
}
async function buildCardPDF(pdfLib,template,p,content,questionLabels){
  const {PDFDocument,StandardFonts,rgb}=pdfLib;
  const pdf=await PDFDocument.load(template),font=await pdf.embedFont(StandardFonts.Courier),bold=await pdf.embedFont(StandardFonts.CourierBold);
  // Browser printing preserves characters outside the built-in PDF font.
  try{for(const v of Object.values(p.data))font.encodeText(printableValue(v).replace(/[\r\n\t]/g,' '));}catch(e){const error=new Error('Use browser printing for this character set.');error.code='USE_BROWSER_PRINT';throw error;}
  const form=pdf.getForm(),appendix=[];const formNames=new Set(form.getFields().map(f=>f.getName()));for(const f of form.getFields())if(typeof f.removeMaxLength==='function')f.removeMaxLength();
  for(const [k,v]of Object.entries(p.data)){
   if(k==='creationRoutes'||k==='startingIdeas'||k==='portrait')continue;const value=printableValue(v);if(!value.trim())continue;const name='bb_'+k;
   if(formNames.has(name)){
    const f=form.getTextField(name),r=f.acroField.getWidgets()[0].getRectangle(),lines=wrapText(value,font,11,r.width-10),max=Math.floor((r.height-8)/13);
    if(lines.length>max){f.setText('Full answer in extra pages.');appendix.push([questionLabels.get(k)||legacyLabel(k),value,f]);}else f.setText(lines.join('\n'));
    f.setFontSize(11);
   }else appendix.push([questionLabels.get(k)||legacyLabel(k),value]);
  }
  if(formNames.has('bb_creationRoutes')){const routeText=[...(Array.isArray(p.data.creationRoutes)?p.data.creationRoutes.map(id=>content.routes.find(r=>r.id===id)?.name||id):typeof p.data.creationRoutes==='string'?[p.data.creationRoutes]:[]),p.data.startingIdeas||''].filter(Boolean).join(', ');if(wrapText(routeText,font,11,514).length>1){const f=form.getTextField('bb_creationRoutes');f.setText('Full answer in extra pages.');appendix.push(['Starting choices',routeText,f]);}else form.getTextField('bb_creationRoutes').setText(routeText);}
  form.updateFieldAppearances(font);
  let page,y=0,pageNo=pdf.getPageCount();
  function fresh(){page=pdf.addPage([612,792]);pageNo++;y=728;page.drawText('More about your character',{x:44,y,size:19,font:bold,color:rgb(.15,.35,.27)});y-=28;page.drawText('Included answers continued',{x:44,y,size:11,font});y-=30;page.drawText('BookwormBurrows  |  '+pageNo,{x:44,y:30,size:9,font});}
  if(appendix.length)fresh();
  for(const [label,value,field]of appendix){
   const heading=wrapText(label,bold,12,520),continued=wrapText(label+' (continued)',bold,11,520),answerLines=wrapText(value,font,11,520);
   const freshCapacity=Math.floor((670-continued.length*15-5-62)/15)+1;
   const available=Math.floor((y-heading.length*16-4-62)/15)+1;
   if(y<130||(answerLines.length<=freshCapacity&&answerLines.length>available))fresh();
   if(field){field.setText('Full answer on page '+pageNo+'.');field.setFontSize(11);}
   for(const line of heading){page.drawText(line,{x:44,y,size:12,font:bold});y-=16;}y-=4;
   let offset=0;
   while(offset<answerLines.length){
    const capacity=Math.max(1,Math.floor((y-62)/15)+1),remaining=answerLines.length-offset,pages=1+Math.ceil(Math.max(0,remaining-capacity)/freshCapacity),take=Math.min(capacity,Math.ceil(remaining/pages));
    for(let n=0;n<take;n++){page.drawText(answerLines[offset++],{x:44,y,size:11,font});y-=15;}
    if(offset<answerLines.length){fresh();for(const line of continued){page.drawText(line,{x:44,y,size:11,font:bold});y-=15;}y-=5;}
   }
   y-=22;
  }
  form.updateFieldAppearances(font);
  if(typeof p.data.portrait==='string'&&p.data.portrait.startsWith('data:image/png;base64,')){try{const pic=await pdf.embedPng(Uint8Array.from(atob(p.data.portrait.split(',')[1]),c=>c.charCodeAt(0))),draw=pdf.addPage([612,792]),size=pic.scale(Math.min(524/pic.width,600/pic.height));draw.drawText('Your character drawing',{x:44,y:735,size:18,font:bold});draw.drawImage(pic,{x:44,y:690-size.height,width:size.width,height:size.height});}catch(e){const note=pdf.addPage([612,792]);note.drawText('Drawing kept in reload data. It could not be rendered.',{x:44,y:725,size:11,font});}}
  pdf.setLanguage('en');const total=pdf.getPageCount();for(let i=0;i<total;i++){const current=pdf.getPage(i);current.drawRectangle({x:515,y:20,width:61,height:18,color:rgb(1,1,1)});current.drawText((i+1)+' / '+total,{x:529,y:27,size:9,font,color:rgb(.25,.35,.3)});}
  const saved={...p,pdfFieldValues:Object.fromEntries(form.getFields().map(f=>[f.getName(),typeof f.getText==='function'?f.getText()||'':'']))};
  await pdf.attach(new TextEncoder().encode(JSON.stringify(saved)),'bookwormcard-save.json',{mimeType:'application/json',description:'The included character answers for reopening this card.'});
  pdf.setTitle((printableValue(p.data.characterName??'').trim()||'My')+' Bookwormcard');pdf.setSubject('Character answers chosen by the player.');
  return pdf.save();
}
API.buildCardPDF=buildCardPDF;
async function savePdf(){
 const p=exportPayload(),button=el('save-pdf');button.disabled=true;status('save-status','Preparing your PDF…');
 try{
  if(!global.PDFLib)await script('/bookwormcard/vendor/pdf-lib.min.js');
  const response=await fetch('/bookwormcard/pdf/bookwormcard.pdf');if(!response.ok)throw Error('The character PDF could not be opened.');
  const bytes=await buildCardPDF(global.PDFLib,await response.arrayBuffer(),p,content,labels),url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
  const a=node('a');a.href=url;a.download='bookwormcard-'+(printableValue(p.data.characterName??'').trim()||'my-character').replace(/[^a-z0-9-]/gi,'-')+'.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  status('save-status',JSON.stringify(exportPayload().data)===JSON.stringify(p.data)?'Your PDF is ready. Check your downloads before sharing.':'Your PDF uses the earlier answers. Save again to include your latest changes.');
 }catch(e){if(e.code==='USE_BROWSER_PRINT'){el('other-save-options').open=true;status('save-status','Your answers are ready for multilingual printing. Choose Preview and print, then Print / Save as PDF. Save a backup here if you want a separate editable copy.');}else{el('other-save-options').open=true;status('save-status',String(e.message||e)+' You can also use Preview and print.',true);}}finally{button.disabled=false;}
}

function humanText(p){const parts=[];if(Array.isArray(p.data.creationRoutes)&&p.data.creationRoutes.length)parts.push('Starting choices\n'+p.data.creationRoutes.map(id=>content.routes.find(r=>r.id===id)?.name||id).join(', '));parts.push(...Object.entries(p.data).filter(([k])=>k!=='creationRoutes').map(([k,v])=>(labels.get(k)||legacyLabel(k))+'\n'+printableValue(v)));return parts.join('\n\n');}
function wire(){
 const starter=el('choose-starter');
 if(starter){
  starter.addEventListener('click',()=>{
   importRequest++;
   previewImport({version:3,type:'bb_wormcard_save',data:content.example});
   el('apply-import').focus();
  });
  starter.hidden=false;
 }

 global.addEventListener('storage',e=>{if(e.storageArea!==localStorage)return;if(e.key===KEY||e.key===null)draftIsCurrent();if(e.key===PREVIOUS||e.key===null)el('undo-load').hidden=!localStorageSafe(PREVIOUS);});
 const play=el('save-play-card');
 if(play)play.onclick=()=>global.BookwormPlayCard.downloadFrom(play,el('save-status'),exportPayload());
 el('save-pdf').onclick=savePdf;el('print-card').onclick=previewPrint;
 el('copy-card').onclick=async()=>{try{await navigator.clipboard.writeText(humanText(exportPayload()));status('save-status','Included answers copied.');}catch(e){status('save-status','Copy was unavailable. Use the print preview to select your answers.',true);}};
 el('resume-file').onchange=e=>{const file=e.target.files[0];e.target.value='';importFile(file);};
 el('save-backup').onclick=()=>{downloadData(JSON.stringify(exportPayload(),null,2),'bookwormcard-backup.json','application/json');status('save-status','Backup file prepared. You can reopen it with Continue a card.');};
 el('save-recovery').onclick=()=>{if(recoveryRaw!==null)downloadData(recoveryRaw,'bookwormcard-unreadable-draft.txt','text/plain');};
 el('dropzone').addEventListener('dragover',e=>{e.preventDefault();el('dropzone').classList.add('drag');});el('dropzone').addEventListener('dragleave',()=>el('dropzone').classList.remove('drag'));el('dropzone').addEventListener('drop',e=>{e.preventDefault();el('dropzone').classList.remove('drag');importFile(e.dataTransfer.files[0]);});
 el('apply-import').onclick=applyImport;el('cancel-import').onclick=()=>{importRequest++;pending=null;el('import-preview').hidden=true;status('import-status','Your current card is unchanged.');};
 el('load-older').onclick=()=>{try{const raw=OLD_KEYS.map(k=>localStorageSafe(k)).find(Boolean);previewImport(JSON.parse(raw));}catch(e){status('import-status','The earlier browser card could not be read. Try a saved file.',true);}};
 el('undo-load').onclick=()=>{try{const p=preparedCard(JSON.parse(localStorageSafe(PREVIOUS)));if(!rememberCurrent())return;data=p.data;creationView=p.creationView||{mode:'guided',step:content.core.length};modularView=p.modularView;included=p.included;render();persist();status('import-status','Your previous card is restored.');}catch(e){status('import-status','The previous card could not be read.',true);}};
 el('new-card').onclick=()=>{importRequest++;pending=null;el('import-preview').hidden=true;if(!rememberCurrent())return;data=Object.create(null);creationView={mode:'guided',step:-1};modularView=null;included.clear();render();persist();window.scrollTo({top:0});};
 el('clear-browser').onclick=()=>{if(!window.confirm('Remove this browser’s saved character cards, including earlier workshop drafts? Save a PDF first if you want to keep them.'))return;try{[KEY,PREVIOUS,'bb_wormcard_workshop_previous_v2',...OLD_KEYS].forEach(k=>localStorage.removeItem(k));sessionStorage.removeItem(PRINT);draftBlocked=false;draftBlockMessage='';lastDraftRaw=null;recoveryRaw=null;el('draft-recovery').hidden=true;draftStatus('Saved cards removed from this browser.');importRequest++;pending=null;el('import-preview').hidden=true;data=Object.create(null);creationView={mode:'guided',step:-1};modularView=null;included.clear();render();status('save-status','Saved cards removed from this browser.');}catch(e){status('save-status','Some browser data could not be removed.',true);}};
}
// The shared background measures real page content on change. Asynchronous
// card loading and guided steps also change that content without a field edit.
let layoutFrame=0;
function notifyLayout(){
 const notify=()=>{layoutFrame=0;document.dispatchEvent(new global.Event('change'));};
 if(global.requestAnimationFrame){if(!layoutFrame)layoutFrame=global.requestAnimationFrame(notify);}else notify();
}
function addPrintAnswer(parent,label,value){const unit=node('section',undefined,'print-unit'),answer=node('div',value,'print-answer');answer.dir='auto';unit.append(node('h2',label),answer);parent.append(unit);}
function buildPrint(){
 labels=new Map(fields().map(f=>[f.id,f.short||f.label]));const params=new URLSearchParams(location.search);let p=null;
 let printProblem='';
 if(params.get('blank')!=='1'){try{if(params.get('preview')==='1'){const raw=sessionStorage.getItem(PRINT);if(!raw)throw Error('This preview is no longer available. Return to your card and choose Preview and print again.');p=JSON.parse(raw);p={...p,data:normalize(p)};}else{const raw=localStorage.getItem(KEY);if(raw){const record=JSON.parse(raw),prepared=preparedCard(record);p={...record,data:selectData(prepared.data,prepared.included)};}}}catch(e){p=null;printProblem='This card could not be opened for printing. Return to your card to check it.';}}

 if(p)p={version:3,type:'bb_wormcard_save',data:p.data,currentState:'review',stateHistory:[],savedAt:Number.isFinite(p.savedAt)?p.savedAt:Date.now()};
 const article=el('print-content');article.append(node('p','BOOKWORMBURROWS','eyebrow'),node('h1','My Bookwormcard'));if(printProblem){article.append(node('p',printProblem));status('print-status',printProblem,true);el('print-now').disabled=true;return;}
 if(p?.data&&Object.keys(p.data).length){const d=p.data;if(Array.isArray(d.creationRoutes)&&d.creationRoutes.length)article.append(node('p',d.creationRoutes.map(id=>content.routes.find(r=>r.id===id)?.name||id).join(', ')));for(const [k,v]of Object.entries(d)){if(k==='creationRoutes')continue;if(k==='portrait'&&typeof v==='string'&&v.startsWith('data:image/png;base64,')){const img=node('img');img.src=v;img.alt=printableValue(d.portraitDescription||'Character drawing');img.className='print-drawing';article.append(img);continue;}if(printableValue(v).trim())addPrintAnswer(article,labels.get(k)||legacyLabel(k),printableValue(v));}const save=node('div',undefined,'save-data');save.setAttribute('aria-hidden','true');save.append(node('strong','Reload data for this card'),node('pre',encodeMarker(p).match(/.{1,72}/g).join('\n')));article.append(save);status('print-status','This copy contains the answers you included, plus reload data for those answers.');}
 else{article.append(node('p',content.intro));content.core.forEach((f,i)=>addPrintAnswer(article,(i+1)+'. '+f.label,''));status('print-status','Blank card. You can also download the fillable character PDF.');}
 const guide=node('section',undefined,'guide-page');guide.append(node('h2','What happens next?'),node('p',content.next),node('p',content.privacy),node('p',content.pause));article.append(guide);
 el('print-now').onclick=()=>window.print();if(params.get('autoprint')==='1')window.print();
}
async function boot(){
 try{const r=await fetch('/bookwormcard/creation-content.json?v=20261130-character-creator');if(!r.ok)throw Error('Character questions could not load.');content=await r.json();if(el('print-content')){buildPrint();notifyLayout();return;}API.notifyLayout=notifyLayout;API.getSnapshot=()=>({data:JSON.parse(JSON.stringify(data)),included:[...included]});API.getContent=()=>content;API.getFields=()=>fields();API.getCreationView=()=>creationView;API.saveCreationView=v=>{creationView={mode:v.mode,step:v.step};persist();};API.getModularView=()=>modularView;API.saveModularView=v=>{modularView=v;persist();};API.addTextField=(f,parent)=>addField(f,parent);API.setAnswer=(key,value)=>{if(!labels.has(key)||!SAFE.test(key))throw Error('Unknown character answer.');validateNewData({[key]:value});const first=!Object.prototype.hasOwnProperty.call(data,key);data[key]=JSON.parse(JSON.stringify(value));if(first&&!SENSITIVE.has(key))included.add(key);const input=el('field-'+key);if(input&&typeof value==='string')input.value=value;renderCopyOptions();persist();document.dispatchEvent(new CustomEvent('bookwormcard:change'));};readDraft();build();wire();document.dispatchEvent(new CustomEvent('bookwormcard:ready'));if(!el('draft-status').textContent)draftStatus('Your draft stays in this browser. Save a file to keep your own copy.');}
 catch(e){if(el('load-error')){el('load-error').hidden=false;el('load-error').textContent=String(e.message||e)+' Use the character PDF above.';}else status('print-status',String(e.message||e),true);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})(typeof window!=='undefined'?window:globalThis);
