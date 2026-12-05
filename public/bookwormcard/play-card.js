(function (root) {
  'use strict';

  const ratings = [
    ['STR','Strength','Use strength for this action'], ['DEX','Dexterity','Move with control'],
    ['CON','Endurance','Withstand pressure or strain'], ['INT','Reasoning','Find and explain a connection'],
    ['WIS','Judgment','Choose how to act'], ['CHA','Influence','Persuade or reach agreement'],
    ['PER','Perception','Notice a detail'], ['RES','Resolve','Keep going or resist'],
    ['ING','Ingenuity','Adapt or make something'], ['EMP','Perspective','Understand another viewpoint'],
    ['ATT','Attunement','Sense or use magic'],
  ];
  const startingCondition = 'Present. Resist growth.';
  const stampUrl = 'https://seminarschools.com/bookwormcard/';
  const tabletUrl = stampUrl + 'tablet/';
  const handoffKey = 'bb_play_card_guide_handoff';
  const workshopFields = [
    'characterName','characterClass','species','handle','animal','abilities','abilityLimits','carriedObject',
    'backstory','motivation','flaw','bond','ideal','pivotalEvent','mixes','mixSynthesis','wildcard',
    'cognition','dilemma_friend','dilemma_stranger','dilemma_witness','teach_short','teach_long',
    'face_after','driving_principles','tuesday_mundane','register_shift','idiolect_marker',
    'unique_knowledge','writingChallenge',
  ];
  const startingText = value => typeof value === 'string' ? value.trim() : '';
  const display = (...strings) => strings.map(startingText).find(Boolean) || '';
  const hasRating = value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
  const version = '20261130';
  let assetsPromise;

  function workshopSave(data) {
    const answers = Object.fromEntries(workshopFields.filter(key =>
      startingText(data[key]) || (key === 'mixes' && data.mixes?.length)
    ).map(key => [key, data[key]]));
    return {type:'bb_wormcard_save',version:3,currentState:'review',source:'classic-matrix',data:answers,included:Object.keys(answers)};
  }

  function valuesFromSave(save) {
    const data = save.data;
    const shared = Array.isArray(save.included) ? new Set(save.included) : null;
    const answer = key => !shared || shared.has(key) ? startingText(data[key]) : '';
    const type = [answer('species') || answer('animal').replace(/-/g,' '),answer('characterClass')].filter(Boolean).join(' / ');
    const classic = save.source === 'classic-matrix' || (!!answer('animal') && !answer('characterName') && !answer('species'));
    return {
      character:display(answer('characterName'), classic ? answer('handle') : ''),
      role:display(type,answer('concept')), player:classic ? '' : answer('handle'),
      signature:answer('idiolect_marker'), purpose:answer('motivation'), moves:answer('abilities'),
      limits:display(answer('abilityLimits'),answer('flaw')), personal:display(answer('bond'),answer('ideal')),
      challenge:answer('writingChallenge'), item_1:answer('carriedObject'),
      headworms:startingCondition,
    };
  }

  function sendToGuide(payload) {
    try { root.sessionStorage.setItem(handoffKey, JSON.stringify(payload)); }
    catch (_) { /* A saved file can still be opened from the guide's page. */ }
  }

  function readGuideHandoff() {
    try {
      const raw = root.sessionStorage.getItem(handoffKey);
      if (!raw) return null;
      root.sessionStorage.removeItem(handoffKey);
      const record = JSON.parse(raw);
      record.data = root.BookwormSaveReader.normalize(record);
      return record;
    } catch (_) { return null; }
  }

  function script(name, exportName) {
    if (root[exportName]) return Promise.resolve();
    return new Promise((resolve,reject) => {
      const element = document.createElement('script');
      element.src = '/bookwormcard/' + name + '?v=' + version;
      element.onload = resolve;
      element.onerror = () => { element.remove(); reject(Error('The PDF tools did not load. Try the download again.')); };
      document.head.append(element);
    });
  }

  async function asset(path) {
    const result = await fetch('/bookwormcard/' + path);
    if (!result.ok) throw Error('A card template did not load. Try the download again.');
    return result.arrayBuffer();
  }

  function assets() {
    if (!assetsPromise) {
      assetsPromise = Promise.all([
        script('vendor/pdf-lib.min.js','PDFLib'), script('return/append-card-back.js','BookwormCardBack'),
        asset('return/card-back.pdf?v=20261128-r11'), asset('qr-ouroboros-indra.png'),
      ]).then(([, , back, qr])=>({pdfLib:root.PDFLib,appendBack:root.BookwormCardBack.appendCardBack,back,qr}))
        .catch(error => { assetsPromise = null; throw error; });
    }
    return assetsPromise;
  }

  async function portraitBytes(file) {
    if (!file) return null;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 30 * 1024 * 1024) {
      throw Error('Choose a PNG, JPEG or WebP portrait under 30 MB.');
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, 1200 / Math.max(img.naturalWidth,img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height = Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',.9);
    } catch (_) { throw Error('This portrait could not be opened. Choose another image or leave the space blank.'); }
    finally { URL.revokeObjectURL(url); }
  }

  function download(bytes, name) {
    const url = URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = (name.replace(/[^\p{L}\p{N}-]+/gu,'_').slice(0,55).replace(/_+$/,'') || 'Bookworm') + '-Character-Card.pdf';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  async function downloadFrom(button, status, save, portrait) {
    if (!Object.keys(save.data).length) {
      status.textContent = 'Add a character answer before downloading a play card.';
      return;
    }
    return downloadCard(button,status,{values:valuesFromSave(save),save},portrait);
  }

  async function downloadCard(button, status, options, file) {
    button.disabled = true;
    status.textContent = 'Preparing your two-sided card…';
    try {
      const [templates, picture] = await Promise.all([assets(),portraitBytes(file)]);
      const stored = options.portrait?.startsWith('data:image/webp') ? await portraitBytes(await (await fetch(options.portrait)).blob()) : options.portrait;
      const result = await buildPdf(templates,{...options,portrait:picture || stored});
      download(result.bytes,options.values.character || '');
      status.textContent = result.shortened
        ? 'Your card is ready. The attached work keeps the full wording that did not fit on the front.'
        : 'Your card is ready with a fillable Adventure Notes back.';
    } catch (error) { status.textContent = error.message || 'The card could not be downloaded. Try again.'; }
    finally { button.disabled = false; }
  }

  async function buildPdf(templates, options) {
    const {pdfLib,appendBack,back,qr} = templates;
    const {values,save,guideRecord,portrait} = options;
    const {PDFDocument,StandardFonts,rgb} = pdfLib;
    const reviewed = values.reviewed === true && ratings.every(([key])=>hasRating(values['score_'+key]));
    const size = {width:595.28,height:841.89};
    const front = await PDFDocument.create();
    front.setTitle(display(values.character,'Bookworm Burrows Character Card'));
    front.setSubject(reviewed ? 'Guide-reviewed Bookworm Burrows play card' : 'Bookworm Burrows play card draft');
    const page = front.addPage([size.width,size.height]);
    const regular = await front.embedFont(StandardFonts.Helvetica);
    const bold = await front.embedFont(StandardFonts.HelveticaBold);
    const frontForm = front.getForm();
    const glyphs = new Set(regular.getCharacterSet());
    const ink = rgb(.08,.08,.08), light = rgb(.90,.90,.90), gray = rgb(.39,.39,.39);
    const measure = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    const standard = value => Array.from(value).every(char=>glyphs.has(char.codePointAt(0)));
    let shortened = false;
    let pending = [];

    function measureFont(pt, strong) {
      return (strong?'bold ':'') + pt + 'px Arial, sans-serif';
    }
    function width(value, pt, strong) {
      if (standard(value)) return (strong ? bold : regular).widthOfTextAtSize(value,pt);
      if (!measure) throw Error('This text needs the browser PDF renderer.');
      measure.font = measureFont(pt,strong);
      return measure.measureText(value).width;
    }
    function text(value,x,baseline,pt,strong=false,color=ink) {
      if (!value) return;
      if (standard(value)) {
        page.drawText(value,{x,y:size.height-baseline,font:strong?bold:regular,size:pt,color});
        return;
      }
      const w = width(value,pt,strong);
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil((w+3)*3);
      canvas.height = Math.ceil(pt*2.1*3);
      const ctx=canvas.getContext('2d');
      ctx.scale(3,3);
      ctx.font=measureFont(pt,strong);
      ctx.fillStyle='#151515';
      ctx.fillText(value,1,pt*1.15);
      pending.push({png:canvas.toDataURL('image/png'),x:x-1,y:size.height-baseline-pt*.95,width:canvas.width/3,height:canvas.height/3});
    }
    function right(value,x,y,pt,strong=false) {
      text(value,x-width(value,pt,strong),y,pt,strong);
    }
    function line(x,y,toX,toY=y, color=gray, thickness=.52) {
      page.drawLine({start:{x,y:size.height-y},end:{x:toX,y:size.height-toY},color,thickness});
    }
    function box(x,y,w,h,background,border) {
      page.drawRectangle({x,y:size.height-y-h,width:w,height:h,color:background,borderColor:border,borderWidth:border?.5:0});
    }
    function wrapped(value,w,pt,strong) {
      const result=[];
      for (const paragraph of String(value || '').replace(/\r\n?/g,'\n').split('\n')) {
        let current='';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
          const candidate=current?current+' '+word:word;
          if(width(candidate,pt,strong)<=w){current=candidate;continue;}
          if(current) result.push(current);
          current='';
          for(const char of Array.from(word)){
            if(current && width(current+char,pt,strong)>w){result.push(current);current='';}
            current+=char;
          }
        }
        result.push(current);
      }
      return result;
    }
    function flow(value,x,start,w,pt,leading,lines,strong=false) {
      const all=wrapped(value,w,pt,strong);
      if(all.length>lines){
        shortened=true;
        all.length=lines;
        let last=Array.from(all[lines-1]);
        while(last.length && width(last.join('')+'…',pt,strong)>w)last.pop();
        all[lines-1]=last.join('').trimEnd()+'…';
      }
      all.forEach((piece,index)=>text(piece,x,start+index*leading,pt,strong));
    }
    function editable(name,value,x,top,w,h,pt,lines=1) {
      const original=startingText(value);
      if (original && !standard(original.replace(/[\r\n]/g,''))) {
        flow(original,x+2,top+pt,w-4,pt,pt+2,lines);
        return;
      }
      const field=frontForm.createTextField('play_'+name);
      if(lines>1) field.enableMultiline();
      field.addToPage(page,{
        x,y:size.height-top-h,width:w,height:h,font:regular,
        borderWidth:0,backgroundColor:rgb(1,1,1),textColor:ink,
      });
      field.setFontSize(pt);
      if(original){
        field.setText(lines===1?original.replace(/\s+/g,' '):original);
        if(wrapped(original,w-6,pt,false).length>lines) shortened=true;
      }
    }
    function band(label,x,y,w) {
      box(x,y,w,17,light);
      text(label,x+4,y+11.4,8.1,true);
    }
    function embedLink(url,x,top,w,h) {
      const {context}=front;
      const annotation=context.obj({
        Type:'Annot',Subtype:'Link',Border:[0,0,0],
        Rect:[x,size.height-top-h,x+w,size.height-top],
        A:{Type:'Action',S:'URI',URI:pdfLib.PDFString.of(url)},
      });
      page.node.addAnnot(context.register(annotation));
    }

    const x=34, edge=561, wide=edge-x, left=197, column=x+211, columnWidth=edge-column;
    for(const inset of [18,22]){
      const rightEdge=size.width-inset, bot=size.height-inset, cut=10;
      const perimeter=[[inset+cut,inset],[rightEdge-cut,inset],[rightEdge,inset+cut],[rightEdge,bot-cut],
        [rightEdge-cut,bot],[inset+cut,bot],[inset,bot-cut],[inset,inset+cut],[inset+cut,inset]];
      perimeter.slice(1).forEach(([cx,cy],i)=>line(...perimeter[i],cx,cy,ink,inset===18?1.1:.35));
    }
    text('BOOKWORM BURROWS',x,39,9,true);
    flow(startingText(values.party),column,39,columnWidth-82,8.3,9,1,true);
    flow(display(values.character,'Character name'),x,67,wide-83,23,24,1,true);
    flow(values.role,x,85,wide-83,10,11,2);
    const qrImage = await front.embedPng(qr);
    page.drawImage(qrImage,{x:edge-63,y:size.height-97,width:62,height:62});
    embedLink(stampUrl,edge-63,35,63,64);
    line(x,113,edge);

    if (portrait) {
      const image = portrait.startsWith('data:image/png') ? await front.embedPng(portrait) : await front.embedJpg(portrait);
      const scaled = image.scaleToFit(left,247);
      page.drawImage(image,{x:x+(left-scaled.width)/2,y:size.height-123-(247+scaled.height)/2,width:scaled.width,height:scaled.height});
    } else {
      box(x,123,left,247,undefined,light);
      text('My portrait',x+71,250,10,false,gray);
    }
    text('MY LINE, SOUND OR GESTURE',x,387,8.2,true);
    editable('signature',values.signature,x,390,left,25,9,2);
    line(x,416,x+left);
    ratings.forEach(([key,label,cue],i)=>{
      const y=121+i*27;
      if(i%2===0)box(column,y,columnWidth,26,light);
      text(key,column+6,y+10,8.3,true);
      text(label,column+39,y+11,10.7,true);
      const value = reviewed ? String(values['score_'+key]) : '–';
      const pt = value.length>6 ? 11 : 17;
      const space = Math.max(29,width(value,pt,true)+14);
      flow(reviewed?display(values['scope_'+key],cue):cue,column+39,y+20,columnWidth-43-space,8.1,8.5,1);
      right(value,edge-8,y+18,pt,true);
    });
    line(x,423,edge);
    text('PLAYER',x,437,8.1,true);
    editable('player',values.player,x+50,426,left-50,16,9);
    line(x+50,443,x+left);
    text('ASSIGNMENT XP',x,467,8.1,true);
    editable('xp',values.xp,x+91,455,left-91,17,9);
    line(x+91,473,x+left);
    text('MY PURPOSE',column,437,8.1,true);
    flow(values.purpose,column,449,columnWidth,9.25,10.5,2,true);
    text('HEAD-WORMS',column,477,8.1,true);
    editable('headworms',values.headworms,column+81,464,columnWidth-81,16,9);
    line(column+81,481,edge);

    const half=(wide-14)/2;
    band('MY CURRENT MOVES',x,487,half);
    band('MY CURRENT LIMITS',x+half+14,487,half);
    flow(values.moves,x+4,519,half-8,9.25,12,6);
    flow(values.limits,x+half+18,519,half-8,9.25,12,6);
    band('SOMEONE OR SOMETHING IMPORTANT TO ME',x,592,wide);
    editable('personal',values.personal,x+2,611,wide-4,28,9.5,2);
    line(x,640,edge);
    band('A POSSIBLE NEXT WRITING CHALLENGE',x,650,wide);
    editable('challenge',values.challenge,x+2,668,wide-4,45,9.5,3);
    line(x,714,edge);
    text('DATE',x,733,8,true);
    text('MY CHANGE AND THE WRITING THAT SHOWS IT',x+78,733,8,true);
    text('GUIDE',edge-83,733,8,true);
    editable('review_date',values.review_date,x,737,68,21,8.6);
    editable('review_change',values.review_change,x+78,734,wide-170,24,8.6,2);
    editable('guide',values.guide,edge-83,737,82,21,8.6);
    line(x,759,x+68); line(x+78,759,edge-92); line(edge-83,759,edge);

    line(x,773,edge);
    const tabletLabel='How are my stats scored? See the tablet.';
    text(tabletLabel,x,789,8.2,true);
    embedLink(tabletUrl,x,779,width(tabletLabel,8.2,true),13);
    right(reviewed ? 'Guide-reviewed card' : 'Draft. Guide review needed.',edge,789,8.5,true);
    flow(values.version,x,803,wide,7.5,9,1);
    if(shortened && (save || guideRecord)) text('The attached character work keeps the full wording.',x,814,7.4);
    for(const image of pending){
      const png=await front.embedPng(image.png);
      page.drawImage(png,{...image});
    }

    if (save) await front.attach(new TextEncoder().encode(JSON.stringify(save)), 'bookwormcard-save.json',{mimeType:'application/json',description:'Included answers for reopening this character'});
    if (guideRecord) await front.attach(new TextEncoder().encode(JSON.stringify(guideRecord)), 'guide-record.json',{mimeType:'application/json',description:'Character work and guide assessment'});
    const duplex=await PDFDocument.load(await appendBack(await front.save(),back,pdfLib));
    const form=duplex.getForm();
    const fieldFont=await duplex.embedFont(StandardFonts.Helvetica);
    for(const field of form.getFields()){
      const key=field.getName().replace(/^back_/,'');
      const name=({approval_date:'upgrade_date',guide:'upgrade_guide'})[key] || key;
      const supplied=startingText(values[name]);
      if(!supplied) continue;
      field.setText(supplied);
      if(standard(supplied.replace(/[\r\n]/g,''))) field.updateAppearances(fieldFont);
    }
    return {bytes:await duplex.save({updateFieldAppearances:false}),shortened};
  }

  const api={ratings,startingCondition,valuesFromSave,workshopSave,sendToGuide,readGuideHandoff,downloadFrom,downloadCard,buildPdf};
  if(typeof module!=='undefined') module.exports=api;
  else root.BookwormPlayCard=api;
})(typeof window==='undefined'?globalThis:window);
