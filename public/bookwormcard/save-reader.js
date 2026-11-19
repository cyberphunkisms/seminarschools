(function(global){
'use strict';
const SAFE=/^(?!__proto__$|constructor$|prototype$)[a-zA-Z0-9_ -]{1,100}$/;
function normalize(payload){
  if(!payload || typeof payload!=='object' || Array.isArray(payload)) throw Error('This file does not contain a character card.');
  if(Object.prototype.hasOwnProperty.call(payload,'data')&&(!payload.data||typeof payload.data!=='object'||Array.isArray(payload.data)))throw Error('This file has invalid character data.');
  const source=payload.data && typeof payload.data==='object' ? payload.data : payload;
  const known=['characterName','handle','animal','backstory','motivation','fear','abilities','concept','carriedObject','ideal','bond','mixes'];
  if(!known.some(k=>Object.prototype.hasOwnProperty.call(source,k)) && !(payload.version===3&&payload.type==='bb_wormcard_save')) throw Error('This file does not contain recognizable character answers.');
  const out=Object.create(null);
  for(const [k,v] of Object.entries(source)){
    if(SAFE.test(k) && v!==null && ['string','number','boolean','object'].includes(typeof v)) out[k]=JSON.parse(JSON.stringify(v));
  }
  return out;
}
function decodeMarker(text){
  const compact=String(text||'').replace(/\s/g,''), a='<<<BB_SAVE_V1_START>>>',z='<<<BB_SAVE_V1_END>>>';
  const i=compact.indexOf(a),j=compact.indexOf(z,i+a.length);
  if(i>=0&&j>=0){const raw=compact.slice(i+a.length,j);if(raw.startsWith('B64:'))return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.slice(4)),c=>c.charCodeAt(0))));}
  const x=String(text).indexOf(a),y=String(text).indexOf(z,x+a.length);
  if(x>=0&&y>=0)return JSON.parse(String(text).slice(x+a.length,y).trim());
  return null;
}

async function readPdf(bytes){
  const pdfjs=await import('/bookwormcard/vendor/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='/bookwormcard/vendor/pdf.worker.min.mjs';
  const pdf=await pdfjs.getDocument({data:new Uint8Array(bytes),standardFontDataUrl:"/bookwormcard/vendor/standard_fonts/"}).promise;
  return readPdfDocument(pdf);
}
async function readPdfDocument(pdf){
  try{
    const attachments=await pdf.getAttachments();
    const form=await pdf.getFieldObjects();const answers=Object.create(null);
    let attached=null;if(attachments){for(const a of Object.values(attachments)){if(a.filename==='bookwormcard-save.json'){attached=JSON.parse(new TextDecoder().decode(a.content));break;}}}
    if(attached){attached.data=normalize(attached);if(form&&attached.pdfFieldValues){for(const [name,widgets]of Object.entries(form)){if(!name.startsWith('bb_'))continue;const key=name.slice(3),value=widgets[0]?.value,old=attached.pdfFieldValues[name];if(!SAFE.test(key)||typeof value!=='string'||typeof old!=='string'||value.replace(/\r\n?/g,'\n')===old.replace(/\r\n?/g,'\n'))continue;if(key==='creationRoutes'){attached.data.startingIdeas=value;attached.data.creationRoutes=[];}else attached.data[key]=value;}}return attached;}
    if(form)for(const [name,widgets]of Object.entries(form)){if(name.startsWith('bb_')){const v=widgets[0]?.value,key=name.slice(3);if(SAFE.test(key)&&typeof v==='string'&&v.trim())answers[key==='creationRoutes'?'startingIdeas':key]=v;}}
    if(Object.keys(answers).length)return {version:3,type:'bb_wormcard_save',data:answers};
    let text='';for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i),c=await p.getTextContent();text+=c.items.map(i=>i.str).join(' ')+'\n';}
    const p=decodeMarker(text);if(p)return p;
    throw Error('No typed answers or reload data were found. Enter handwriting or a scanned card by hand.');
  }finally{await pdf.destroy();}
}
const API={normalize,decodeMarker,readPdf,readPdfDocument};global.BookwormSaveReader=API;if(typeof module!=='undefined')module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
