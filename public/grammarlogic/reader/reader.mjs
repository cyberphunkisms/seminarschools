const paper=document.getElementById('paper');
const flow=document.getElementById('page-text');
const canvas=document.getElementById('facsimile');
const layoutButton=document.getElementById('layout');
const textButton=document.getElementById('text-view');
const printButton=document.getElementById('print-page');
const status=document.getElementById('reader-status');
const pdfLink=document.getElementById('original-page');
let rendering,ready=false;
function setView(text){
  paper.hidden=text;flow.hidden=!text;
  layoutButton.setAttribute('aria-pressed',String(!text));
  textButton.setAttribute('aria-pressed',String(text));
}
function placeLinks(annotations,viewport){
  const layer=document.getElementById('links');
  const citations=new Map();
  for(const source of document.querySelectorAll('.resource-links a[data-pdf-url]')){
    const key=new URL(source.dataset.pdfUrl,location.href).href;
    citations.set(key,source);
  }
  for(const a of annotations){
    if(!a.url||!Array.isArray(a.rect))continue;
    let target;try{target=new URL(a.url,location.href);}catch{continue;}
    if(!['https:','http:'].includes(target.protocol))continue;
    const rect=viewport.convertToViewportRectangle(a.rect);
    const citation=citations.get(target.href);
    const link=document.createElement('a');link.href=citation?.href||target.href;
    link.setAttribute('aria-label',citation?.textContent.trim()||a.contentsObj?.str||target.href);
    link.style.left=(100*Math.min(rect[0],rect[2])/viewport.width)+'%';
    link.style.top=(100*Math.min(rect[1],rect[3])/viewport.height)+'%';
    link.style.width=(100*Math.abs(rect[0]-rect[2])/viewport.width)+'%';
    link.style.height=(100*Math.abs(rect[1]-rect[3])/viewport.height)+'%';
    layer.append(link);
  }
}
function render(){
  if(rendering)return rendering;
  rendering=(async()=>{
    const lib=await import('./pdf.min.mjs');
    lib.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.mjs',import.meta.url).href;
    const doc=await lib.getDocument({url:pdfLink.href,useSystemFonts:true,isEvalSupported:false,
      standardFontDataUrl:new URL('./fonts/',import.meta.url).href}).promise;
    const page=await doc.getPage(1),base=page.getViewport({scale:1});
    const width=Math.max(640,Math.min(1224,document.documentElement.clientWidth));
    const scale=Math.min(3,Math.max(1.8,width*Math.min(devicePixelRatio||1,2.5)/base.width));
    const viewport=page.getViewport({scale});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
    const ctx=canvas.getContext('2d',{alpha:false});
    await page.render({canvasContext:ctx,viewport}).promise;
    placeLinks(await page.getAnnotations(),base);
    ready=true;document.documentElement.dataset.layoutReady='true';status.textContent='';
  })().catch(()=>{setView(true);layoutButton.disabled=true;status.textContent='The text view is available. Open the PDF for the original page layout.';});
  return rendering;
}
layoutButton.addEventListener('click',async()=>{await render();if(ready)setView(false);});
textButton.addEventListener('click',()=>setView(true));
printButton.addEventListener('click',async()=>{await render();if(ready){setView(false);window.print();}else{location.assign(pdfLink.href);}});
document.getElementById('modes').hidden=false;printButton.hidden=false;
if(window.matchMedia('(max-width: 620px)').matches){setView(true);render();}
else{status.textContent='Loading the worksheet layout…';render().then(()=>{if(ready)setView(false);});}
