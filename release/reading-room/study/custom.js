// Print only the selected questions. Personal drafts and account data stay out of the file.
async function downloadSelection(btn){
 const rows=clips();if(!rows.length||btn.disabled)return;
 const b=book,c=course,info=$('#pdfStatus'),path=slug[b],logo=$('.schoolSeal').src;
 const named=title(b);
 const groups=new Map();
 for(const {n,prior,x} of rows){
  const k=(prior?'C':'S')+n;
  if(!groups.has(k))groups.set(k,{n,prior,unit:findUnit(n,prior),name:sectionName(n,prior),limit:limitLabel(n,prior),questions:[]});
  groups.get(k).questions.push(x)
 }
 btn.disabled=true;info.textContent='Preparing the selected questions…';
 try{
 const {PDFDocument,PDFString,StandardFonts,rgb}=window.PDFLib;
 const doc=await PDFDocument.create();
 doc.setTitle(named+' | Selected questions');doc.setAuthor('Seminar Schools');
 const head=await doc.embedFont(StandardFonts.TimesRomanBold),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const ink=rgb(.09,.17,.18),accent=b==='p'?rgb(.04,.33,.36):rgb(.48,.19,.10),wash=rgb(.97,.95,.88),rule=rgb(.68,.67,.59);
 const palette=[[.70,.20,.13],[.82,.39,.08],[.9,.70,.14],[.29,.49,.18],[.07,.48,.52],[.24,.33,.64],[.45,.23,.44]].map(a=>rgb(...a));
 const bytes=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Missing local image');return new Uint8Array(await r.arrayBuffer())};
 const emblem=await doc.embedPng(await bytes(logo));
 const safe=s=>String(s).replace(/[\u00a0\u2009\u202f]/g,' ').replace(/[\u2010\u2011−]/g,'-').replaceAll('→',' to ').replaceAll('π','pi').replaceAll('…','...').replace(/\s+/g,' ').trim();
 let page;
 const box=(x,y,w,h,color)=>page.drawRectangle({x,y:792-y-h,width:w,height:h,color});
 const line=(x,y,x2,color=rule,width=.6)=>page.drawLine({start:{x,y:792-y},end:{x:x2,y:792-y},color,thickness:width});
 const paragraph=(s,f,size,width)=>{
  const result=[];let last='';
  for(const word of safe(s).split(' ')){
   const next=(last?last+' ':'')+word;
   if(f.widthOfTextAtSize(next,size)>width&&last){result.push(last);last=word}else last=next;
  }
  if(last)result.push(last);return result
 };
 const text=(s,x,y,f=font,size=11,color=ink)=>page.drawText(safe(s),{x,y:792-y-size,font:f,size,color});
 const write=(s,x,y,w,f=font,size=11,color=ink,lh=15)=>{for(const a of paragraph(s,f,size,w)){text(a,x,y,f,size,color);y+=lh}return y};
 const href=(s,x,y,w,h)=>{
  const o=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,792-y-h,x+w,792-y],Border:[0,0,0],A:{S:'URI',URI:PDFString.of(s)}});
  page.node.addAnnot(doc.context.register(o))
 };
 const cover=(pic,x,y,w,h)=>{const f=Math.min(w/pic.width,h/pic.height);page.drawImage(pic,{x:x+(w-pic.width*f)/2,y:792-y-(h+pic.height*f)/2,width:pic.width*f,height:pic.height*f})};
 const lookup=new Map();
 for(const group of groups.values()){
  const {n,prior,unit:u,questions}=group;
  if(groups.size>4){info.textContent='Preparing '+group.name+'…';await new Promise(done=>setTimeout(done,0))}
  const raw=prior?u.art:n,obs=pickArt(raw),art=frames.art[raw]||obs;
  const src=art===obs?paint(obs.file):collectiveImage(art.file);
  if(!lookup.has(src))lookup.set(src,await doc.embedJpg(await bytes(src)));
  const illustration=lookup.get(src);
  const unitURL='https://seminarschools.com/modules/novels/'+path+'/?'+(prior?'s='+Number(n.slice(1)):'lesson='+n)+'&c='+c;
  const begin=(first,x)=>{
   page=doc.addPage([612,792]);box(0,0,612,792,rgb(1,.996,.98));
   cover(emblem,38,25,38,38);text('SEMINAR SCHOOLS    /    '+named.toUpperCase(),85,30,bold,10,accent);
   text('Selected questions    /    '+(first?'Reading and response':'Continued'),85,46,font,10);
   palette.forEach((v,j)=>box(40+76*j,73,76,3,v));
   const url=unitURL+'&try='+x.code;
   const qr=qrcode(0,'M');qr.addData(url);qr.make();const count=qr.getModuleCount(),sz=60/(count+8);
   box(516,9,60,60,rgb(1,1,1));
   const blocks=[PDFLib.pushGraphicsState(),PDFLib.setFillingRgbColor(.09,.17,.18)];
   for(let i=0;i<count;i++)for(let j=0;j<count;){
    if(!qr.isDark(i,j)){j++;continue}
    const start=j;while(j<count&&qr.isDark(i,j))j++;
    blocks.push(PDFLib.rectangle(516+(start+4)*sz,783-(i+5)*sz,(j-start)*sz+.02,sz+.02))
   }
   page.pushOperators(...blocks,PDFLib.fill(),PDFLib.popGraphicsState());
   href(url,516,9,60,60);
   line(40,747,572,ink,1);text('seminarschools.com/'+(b==='p'?'lifeofpi':'klara')+(prior?'/close/'+Number(n.slice(1)):'/reading/'+(list(b).indexOf(n)+1))+'/'+c.toLowerCase(),40,755,bold,10,accent);href(url,40,749,250,23);
   text(String(doc.getPageCount()),548,755,bold,10);
   let y=write(group.name,40,90,532,head,21,ink,25);
   y=write(group.limit,40,y+4,532,bold,10,accent,14)+10;
   if(first){
    const start=y;box(40,y,166,119,wash);cover(illustration,42,y+2,162,115);
    href(art.url,40,y,166,119);
    text('FIRST READING',219,y,bold,9,accent);
    y=write(!prior&&n==='p10'?'Write your report before reading Chapter 100. Which claim could you defend?':u.opening,219,y+16,350,font,11.6,ink,15);
    y=write((prior?shortCues:frames.cues)[n],219,y+7,350,bold,10.8,accent,14);
    y=Math.max(y,start+119)+5;
    let end=write(art.title+' · '+art.credit,40,y,532,font,9,accent,12);href(art.url,40,y,532,end-y+2);y=end+13;
   }
   return y
  };
  let top=begin(true,questions[0]);
  for(const x of questions){
   const ht=paragraph(x.text,font,12,510).length*16+97;
   if(top+ht>739)top=begin(false,x);
   box(40,top,532,23,wash);box(40,top,5,23,palette[x.rank-1]);
   text('Q'+x.ix+'   /   '+steps[x.rank]+'   /   '+x.label+(x.ref?'   /   '+x.ref:''),52,top+5,bold,9.6,accent);
   if(x.url)href(x.url,48,top,422,22);
   const y=write(x.text,51,top+29,510,font,12,ink,16);
   href(unitURL+'&try='+x.code,51,top+28,510,y-top-28);
   for(const gap of [19,39,59])line(51,y+gap,560);
   top=y+75;
  }
 }
 const raw=await doc.save();
 const blob=URL.createObjectURL(new Blob([raw],{type:'application/pdf'}));
 const a=document.createElement('a');a.href=blob;a.download=path+'-my-questions.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(blob),60000);
 info.textContent='Prepared '+rows.length+(rows.length===1?' question':' questions')+' on '+doc.getPageCount()+(doc.getPageCount()===1?' page.':' pages.');
 }catch(err){console.error(err);info.textContent='The PDF could not be prepared. Your selections are still here. Reopen the complete reader and try again.'}
 finally{btn.disabled=!clips().length}
}
