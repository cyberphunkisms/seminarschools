'use strict';
// Exercise the actual exporter, PDF.js importer and sharing preparation.
const fs=require('fs'),path=require('path'),assert=require('assert'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..'),out=process.env.BB_CREATION_QA_DIR||'/tmp/bb-answer-repair';
fs.mkdirSync(out,{recursive:true});
const runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const lib=require(runtime?path.join(runtime,'pdf-lib'):'pdf-lib');
const canvas=require(runtime?path.join(runtime,'@napi-rs/canvas'):'@napi-rs/canvas');
for(const key of ['DOMMatrix','ImageData','Path2D'])if(canvas[key])global[key]=canvas[key];
const api=require('../bookwormcard/creation.js'),content=JSON.parse(fs.readFileSync(path.join(root,'bookwormcard/creation-content.json')));
const definitions=api.fieldDefinitions(content),labels=new Map(definitions.map(f=>[f.id,f.short||f.label]));
const template=fs.readFileSync(path.join(root,'bookwormcard/pdf/bookwormcard.pdf'));
const report={schema:'bookwormcard-answer-preservation-v1',scope:'Production PDF exporter, PDF.js reader, import preparation, sharing selection and reload encoding. Browser observations are separate.',checks:[],length_cases:0};
const pass=name=>report.checks.push(name);
(async()=>{
 const pdfjs=await import(pathToFileURL(path.join(root,'bookwormcard/vendor/pdf.min.mjs')).href);
 pdfjs.GlobalWorkerOptions.workerSrc=pathToFileURL(path.join(root,'bookwormcard/vendor/pdf.worker.min.mjs')).href;
 const read=async b=>api.readPdfDocument(await pdfjs.getDocument({data:new Uint8Array(b),standardFontDataUrl:path.join(root,'bookwormcard/vendor/standard_fonts/')}).promise);
 const make=d=>({version:3,type:'bb_wormcard_save',data:d});
 // Regression matrix includes the exact fields and threshold lengths that failed.
 const starter=await lib.PDFDocument.load(template);
 for(const field of starter.getForm().getFields()){
  const key=field.getName().slice(3);if(key==='creationRoutes')continue;
  for(const length of [99,100,101,120,150,200]){
   const answer=('Reads old maps and follows river paths. ').repeat(8).slice(0,length);
   const data={characterName:'Length fixture',[key]:answer};
   const round=await read(await api.buildCardPDF(lib,template,make(data),content,labels));
   assert.deepEqual(round.data,data);report.length_cases++;
  }
 }
 assert.equal(report.length_cases,330);pass('330 threshold-length answers export and reopen exactly');
 // PDF source fields receive unique values, including all twelve worksheet boxes.
 const optional=await lib.PDFDocument.load(fs.readFileSync(path.join(root,'bookwormcard/pdf/bookwormcard-more.pdf'))),form=optional.getForm();
 const expected={},optionalKeys=new Set([...content.groups.flatMap(g=>g.fields.map(f=>f[0])),...content.questionTopics.map(t=>'questionTopic_'+t.id)]);
 for(const field of form.getFields()){if(!optionalKeys.has(field.getName().slice(3)))continue;
  const key=field.getName().slice(3);assert(labels.has(key),'Missing web field '+key);
  expected[key]='Answer for '+labels.get(key)+'.';field.setText(expected[key]);
 }
 form.updateFieldAppearances(await optional.embedFont(lib.StandardFonts.Courier));
 const typed=await optional.save();fs.writeFileSync(path.join(out,'typed-topic-worksheets.pdf'),typed);
 const imported=await read(typed);assert.deepEqual(imported.data,expected);
 const prepared=api.prepareImportedCard(imported,content),copy=api.selectData(prepared.data,prepared.included);
 const publicExpected={...expected};delete publicExpected.secret;
 assert.deepEqual(JSON.parse(JSON.stringify(copy)),publicExpected);
 for(const topic of content.questionTopics)assert(prepared.included.has('questionTopic_'+topic.id));
 assert(!prepared.included.has('secret'));pass('All 43 optional fields import; all 12 topic fields become editable and included while the private field stays excluded');
 const twice=await read(await api.buildCardPDF(lib,template,make(copy),content,labels));assert.deepEqual(twice.data,publicExpected);
 pass('Optional PDF to selected web copy to new PDF retains every included answer');
 const explicit=api.prepareImportedCard({...imported,included:['questionTopic_objects']},content);
 assert.deepEqual(Object.keys(api.selectData(explicit.data,explicit.included)),['questionTopic_objects']);
 const none=api.prepareImportedCard({...imported,included:[]},content);assert.equal(Object.keys(api.selectData(none.data,none.included)).length,0);
 pass('Explicit exclusions and an explicitly empty copy selection survive import');
 const long='1. An old compass.\n'+Array.from({length:120},(_,i)=>(i+2)+'. A careful record of the river path.').join('\n')+'\nFINAL ANSWER MARKER';
 const longData={characterName:'Continuation fixture',questionTopic_objects:long,abilities:'Reads old maps and follows river paths. Notices unfamiliar footprints, spots hidden doors, and keeps the group from getting lost.'};
 const longBytes=await api.buildCardPDF(lib,template,make(longData),content,labels);fs.writeFileSync(path.join(out,'answer-continuation.pdf'),longBytes);
 assert.deepEqual((await read(longBytes)).data,longData);
 const actual=await lib.PDFDocument.load(longBytes);assert(actual.getPageCount()>22);
 pass('Long worksheet and medium starter answers retain exact data with visible continuation pages');
 const latin={...make({characterName:'Mira',fear:'',creationRoutes:['dnd']})};assert.deepEqual(api.decodeMarker(api.encodeMarker(latin)),latin);
 for(const data of [{characterName:'米拉',questionTopic_objects:'地图'}, {characterName:'نقشه',questionTopic_voice:'نقشه را پیدا می‌کند.'},{characterName:'Mira',motivation:'Find 地图.'}]){
  const p=make(data);assert.deepEqual(api.decodeMarker(api.encodeMarker(p)),p);
  let error;try{await api.buildCardPDF(lib,template,p,content,labels);}catch(e){error=e;}assert.equal(error?.code,'USE_BROWSER_PRINT');
 }
 pass('Chinese, Farsi and mixed-script answers select multilingual print and retain exact reload data');
 const copied=api.selectData({customQuestions:[{id:'one',question:'A?',answer:'Visible',shared:true},{id:'two',question:'B?',answer:'Private',shared:false}],secret:'PRIVATE',characterName:'Mira'},new Set(['customQuestions','characterName']));
 assert.equal(copied.customQuestions.length,1);assert(!('secret'in copied));pass('Private chosen answers and excluded fields do not enter saved copies');
 fs.writeFileSync(path.join(out,'answer-preservation-report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
