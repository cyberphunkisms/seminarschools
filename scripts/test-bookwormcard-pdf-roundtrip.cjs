'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..'),runtime=process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const pdfLib=require(runtime?path.join(runtime,'pdf-lib'):'pdf-lib');
const canvas=require(runtime?path.join(runtime,'@napi-rs/canvas'):'@napi-rs/canvas');
for(const key of ['DOMMatrix','ImageData','Path2D'])if(canvas[key])global[key]=canvas[key];
const api=require('../bookwormcard/creation.js'),content=JSON.parse(fs.readFileSync(path.join(root,'bookwormcard/creation-content.json')));
const labels=new Map([...content.core,...content.identity,...content.groups.flatMap(g=>g.fields.map(f=>({id:f[0],label:f[1]})))].map(f=>[f.id,f.short||f.label]));
const out=process.env.BB_CREATION_QA_DIR||'/tmp/bb-creation-qa';fs.mkdirSync(out,{recursive:true});
const report={scope:'the production PDF exporter and PDF importer executed locally',checks:[],browser_workflow:'outside this Node report; run test-bookwormcard-input-browser.cjs for browser verification'};
const pass=s=>{report.checks.push(s);console.log('PASS '+s);};
(async()=>{
 const pdfjs=await import(pathToFileURL(path.join(root,'bookwormcard/vendor/pdf.min.mjs')).href);pdfjs.GlobalWorkerOptions.workerSrc=pathToFileURL(path.join(root,'bookwormcard/vendor/pdf.worker.min.mjs')).href;
 async function read(bytes){const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),standardFontDataUrl:path.join(root,"bookwormcard/vendor/standard_fonts/")}).promise;return api.readPdfDocument(doc);}
 const template=fs.readFileSync(path.join(root,'bookwormcard/pdf/bookwormcard.pdf'));
 const selected={...content.example,handle:'Mapmaker'};delete selected.ideal;
 const p={version:3,type:'bb_wormcard_save',data:selected,currentState:'review',stateHistory:[]};
 let bytes=await api.buildCardPDF(pdfLib,template,p,content,labels);fs.writeFileSync(path.join(out,'sample-card.pdf'),bytes);
 let round=await read(bytes);assert.deepEqual(round.data,selected);assert(!round.data.secret&&!round.data.email&&!round.data.ideal);pass('selected answers round trip exactly through the actual PDF attachment');
 const edited=await pdfLib.PDFDocument.load(bytes),ef=edited.getForm(),courier=await edited.embedFont(pdfLib.StandardFonts.Courier);
 ef.getTextField('bb_characterName').setText('Mira II');ef.getTextField('bb_ideal').setText('Protect the crew.');ef.getTextField('bb_motivation').setText('');ef.getTextField('bb_creationRoutes').setText('A clockmaker');ef.updateFieldAppearances(courier);
 const editedRound=await read(await edited.save());assert.equal(editedRound.data.characterName,'Mira II');assert.equal(editedRound.data.ideal,'Protect the crew.');assert.equal(editedRound.data.motivation,'');assert.equal(editedRound.data.startingIdeas,'A clockmaker');assert.deepEqual(editedRound.data.creationRoutes,[]);
 let editedBytes=await api.buildCardPDF(pdfLib,template,editedRound,content,labels);let reread=await read(editedBytes);assert.deepEqual(reread.data,editedRound.data);pass('visible PDF edits, cleared fields and starting ideas override earlier reload values');

 const long='A carefully drawn map shows the river and the old bridge. '.repeat(110)+'FINAL SENTENCE.';
 const data={characterName:'Long Card',motivation:long,abilities:'Reads maps.',creationRoutes:['dnd','original','mixed','existing']};
 bytes=await api.buildCardPDF(pdfLib,template,{version:3,type:'bb_wormcard_save',data},content,labels);fs.writeFileSync(path.join(out,'long-card.pdf'),bytes);
 round=await read(bytes);assert.deepEqual(round.data,data);const loaded=await pdfLib.PDFDocument.load(bytes);assert(loaded.getPageCount()>22);pass('long answers and all four creation choices receive complete continuation pages');
 const longEdited=await pdfLib.PDFDocument.load(bytes);longEdited.getForm().getTextField('bb_characterName').setText('Long Card Edited');longEdited.getForm().updateFieldAppearances(await longEdited.embedFont(pdfLib.StandardFonts.Courier));const longRound=await read(await longEdited.save());assert.equal(longRound.data.characterName,'Long Card Edited');assert.equal(longRound.data.motivation,long);pass('unchanged continuation placeholders preserve their complete long answers after other PDF edits');
 const typed=path.join(out,'typed-starter.pdf');assert(fs.existsSync(typed),'Run verify-bookwormcard-pdfs.py first');round=await read(fs.readFileSync(typed));assert.equal(round.data.characterName,'Juniper');assert.equal(round.data.motivation,'Find the missing map.');assert.equal(round.data.startingIdeas,'D&D and a clockmaker');pass('independently filled PDF form imports through canonical AcroForm values');
 const old={version:1,type:'bb_wormcard_save',data:{handle:'Older player',animal:'fox',backstory:'Used to repair clocks.',email:'private@example.invalid',stats:{CURIOUS:3},quirks:{LOW_CONTENT:2},mixes:[{name:'A detective',quality:'Careful observation'}]}};
 const marker=api.encodeMarker(old),legacy=await pdfLib.PDFDocument.create(),font=await legacy.embedFont(pdfLib.StandardFonts.Courier),page=legacy.addPage([612,792]);let y=750;
 for(let i=0;i<marker.length;i+=90){page.drawText(marker.slice(i,i+90),{x:40,y,size:5,font});y-=7;}
 const oldBytes=await legacy.save();round=await read(oldBytes);assert.deepEqual(round,old);pass('earlier marker-format PDF, TXT and HTML-compatible save data remains readable');
 for(const name of ['Μίρα','米拉']){let error;try{await api.buildCardPDF(pdfLib,template,{version:3,type:'bb_wormcard_save',data:{characterName:name}},content,labels);}catch(e){error=e;}assert.equal(error?.code,'USE_BROWSER_PRINT');}
 pass('non-Latin answers select the browser-print fallback without dropping text');
 const unicode={version:3,type:'bb_wormcard_save',data:{characterName:'米拉 Μίρα',motivation:'Find my sister.'}};assert.deepEqual(api.decodeMarker(api.encodeMarker(unicode)),unicode);pass('Unicode reload markers preserve exact answers');
 const secret={characterName:'Mira',motivation:'Find my sister.',secret:'Private fictional note.',email:'private@example.invalid'};
 assert.deepEqual(JSON.parse(JSON.stringify(api.selectData(secret,new Set(['characterName','motivation'])))),{characterName:'Mira',motivation:'Find my sister.'});pass('private fields are absent from selected-copy data');
 fs.writeFileSync(path.join(out,'roundtrip-report.json'),JSON.stringify(report,null,2)+'\n');
})().catch(e=>{console.error(e);process.exitCode=1;});
