(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const form = $('#guide-fields');
  const work = $('#source-text');
  const status = $('#import-status');
  const cardStatus = $('#card-status');
  const schema = 'bb-character-return-v1';
  const amount = 6;
  const playCard = window.BookwormPlayCard;
  const ratings = playCard.ratings;
  const tablet = window.BookwormTabletReview;
  let tabletReview = null;
  let playerSave = null;
  const itemColumns = [['item','Item'],['use','What it helps me do'],['quantity','How many or what’s left'],['where','Where I keep it']];
  const hasText = value => typeof value === 'string' && Boolean(value.trim());
  const valueInput = name => form.elements.namedItem(name);
  const value = name => valueInput(name)?.value || '';
  const preparedImage = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const maxFileBytes = 80 * 1024 * 1024;
  let portrait = null;
  let sourceUrl = '';
  let importRequest = 0;
  let portraitRequest = 0;
  let referencePromise;

  function element(tag, text = '', attributes = {}) {
    const node = document.createElement(tag);
    node.textContent = text;
    for (const [key, val] of Object.entries(attributes)) node.setAttribute(key, val);
    return node;
  }
  function output(tag, name, className = '') {
    return element(tag, '', { 'data-value': name, ...(className && { class: className }) });
  }

  for (const [key, title, cue] of ratings) {
    const editor = element('div', '', {class:'rating-editor'});
    const label = element('label', title, {for:'score_' + key});
    label.append(element('small', ' · ' + key));
    editor.append(label, element('input', '', {name:'score_' + key, id:'score_' + key, type:'number', min:'0', step:'1', inputmode:'numeric'}),
      element('input', '', {name:'scope_' + key, 'aria-label':title+' specific use or limit', placeholder:cue, type:'text'}));
    $('#rating-inputs').append(editor);
    const row = element('div', '', {class:'rating-output'});
    const mid = element('div');
    mid.append(element('span', title, {class:'stat-name'}), output('span','scope_'+key,'stat-scope'));
    row.append(element('span', key, {class:'stat-code'}), mid, output('span','score_'+key,'stat-number'));
    $('#ratings-output').append(row);
  }
  const labels = element('div','',{class:'inventory-editor inventory-labels','aria-hidden':'true'});
  for (const [, title] of itemColumns) labels.append(element('span', title));
  $('#inventory-inputs').append(labels);
  for (let index = 1; index <= amount; index++) {
    const editor = element('div', '', {class:'inventory-editor'});
    const row = element('tr');
    for (const [key,title] of itemColumns) {
      const name = key + '_' + index;
      editor.append(element('input', '', {name,type:'text','aria-label':title+' '+index}));
      row.append(output('td',name));
    }
    $('#inventory-inputs').append(editor);
    $('#inventory-output').append(row);
  }

  const fields = new Map([...form.elements].filter(field => field.name).map(field => [field.name, field]));
  const outputElements = [...document.querySelectorAll('[data-value]')];
  const nameOf = field => field.labels?.[0]?.textContent.trim() || field.getAttribute('aria-label') || field.name;
  const validScore = text => /^[0-9]+$/.test(text) && Number.isSafeInteger(Number(text));
  const reviewed = () => fields.get('reviewed').checked && ratings.every(([key])=>validScore(value('score_'+key)));

  function updateCard() {
    const isReviewed = reviewed();
    for (const node of outputElements) {
      const name = node.dataset.value;
      if (name.startsWith('score_')) node.textContent = isReviewed ? String(Number(value(name))) : '—';
      else node.textContent = value(name) || node.dataset.empty || '';
    }
    $('#review-label').textContent = isReviewed ? 'Guide-reviewed card' : 'Draft · Guide review needed';
    cardStatus.textContent = isReviewed
      ? 'All eleven reviewed ratings are on the card.'
      : fields.get('reviewed').checked
        ? 'Enter all eleven reviewed whole numbers to print a reviewed card.'
        : 'Until the guide reviews the ratings, this prints as a draft.';
  }

  function setPortrait(data) {
    portrait = data;
    const pane = $('#portrait-output');
    pane.replaceChildren(data
      ? element('img','',{src:data,alt:'The player’s illustration'})
      : element('span','My portrait'));
  }

  function fillEmpty(values) {
    for (const [key, supplied] of Object.entries(values)) {
      if (fields.has(key) && hasText(supplied) && !hasText(value(key))) fields.get(key).value = supplied;
    }
  }

  function receiveRecord(record) {
    if (!record.values || typeof record.values !== 'object' || Array.isArray(record.values)
      || typeof record.playerWork !== 'string'
      || (record.portrait && (typeof record.portrait !== 'string' || !preparedImage.test(record.portrait)))) {
      throw Error('This guide record could not be read.');
    }
    for (const [key, field] of fields) {
      if (field.type === 'checkbox') field.checked = record.values[key] === true;
      else field.value = typeof record.values[key] === 'string' ? record.values[key] : '';
    }
    tabletReview = record.tablet || null;
    playerSave = record.playerSave || null;
    if (tabletReview) {
      const calculated = tablet.check(tabletReview);
      for (const [key,score] of Object.entries(calculated)) fields.get(key).value = score;
    }
    work.value = record.playerWork;
    setPortrait(record.portrait || null);
    $('#player-notes').open = hasText(work.value);
    updateCard();
  }

  function answerText(rows) {
    return rows.filter(([, text]) => hasText(text)).map(([question, text]) => question + '\n' + text).join('\n\n');
  }

  async function reference() {
    if (!referencePromise) {
      const json = async path => {
        const response = await fetch(path);
        if (!response.ok) throw Error('The question labels could not be opened.');
        return response.json();
      };
      referencePromise = Promise.all([
        json('/bbinvite/letters.json'), json('/bookwormcard/creation-content.json'),
        json('/bookwormcard/return/intake-fields.json'),
      ]).catch(error => { referencePromise = null; throw error; });
    }
    return referencePromise;
  }

  async function receiveLetters(record) {
    if (!record.answers || typeof record.answers !== 'object' || !Array.isArray(record.heroes)) {
      throw Error('This letter is missing its answers.');
    }
    const [letters] = await reference();
    const authored = record.answers;
    const show = id => authored[id]?.include === true && hasText(authored[id].value) ? authored[id].value : '';
    const questions = [];
    const appendReply = (letter, index, id) => {
      const answer = authored[id];
      const variants = answer?.promptEdition ? letter.prompts : letter.previousPrompts || letter.prompts;
      questions.push([variants[index],show(id)]);
    };
    appendReply(letters[0],0,'character-name');
    let influence = 0;
    for (const hero of record.heroes) {
      if (!hero || hero.include !== true || ![hero.name,hero.why,hero.part].some(hasText)) continue;
      influence++;
      questions.push(['Person or character '+influence,hero.name],['Why I admire them',hero.why],['What I borrowed',hero.part]);
    }
    appendReply(letters[0],2,'combined-character');
    appendReply(letters[0],3,'first-action');
    for (const letter of letters.slice(1)) {
      letter.prompts.forEach((_, index) => appendReply(letter,index,letter.id+'-reply-'+(index+1)));
    }
    const sketch = record.sketch;
    let picture = null, unreadablePicture = false;
    if (sketch?.include && (sketch.image || sketch.strokes?.length)) {
      const validSketch = (!sketch.image || (typeof sketch.image==='string' && preparedImage.test(sketch.image)))
        && Array.isArray(sketch.strokes) && sketch.strokes.length<=10000 && sketch.strokes.every(stroke =>
          /^#[a-fA-F0-9]{6}$/.test(stroke?.color) && Number.isFinite(stroke.width) && stroke.width>=1 && stroke.width<=50
          && Array.isArray(stroke.points) && stroke.points.length<=100000 && stroke.points.every(point =>
            Array.isArray(point) && point.length===2 && point.every(n=>Number.isFinite(n) && Math.abs(n)<=2000)));
      try {
        if (!validSketch) throw Error('Invalid drawing');
        picture = await window.BBPlayerWork.renderSketch(sketch);
      } catch (_) { unreadablePicture = true; }
    }
    return { text:answerText(questions), picture, unreadablePicture, values:{
      character:show('character-name'), version:record.characterId,
    }};
  }

  async function receiveBookwormcard(record) {
    const [, content] = await reference();
    const data = window.BookwormSaveReader.normalize(record);
    const allow = Array.isArray(record.included) ? new Set(record.included) : null;
    const from = key => !allow || allow.has(key) ? data[key] : undefined;
    const known = new Map([...content.core, ...content.identity].map(item=>[item.id,item.label]));
    for (const group of content.groups) for (const [name, label] of group.fields) known.set(name,label);
    for (const item of content.extraFields || []) known.set(item.id,item.label);
    const rows = [];
    for (const [key, item] of Object.entries(data)) {
      if (from(key) === undefined || ['stats','xp','qualityHistory','priorityPreferences'].includes(key)) continue;
      if (hasText(item)) rows.push([known.get(key) || key,item]);
      if (Array.isArray(item) && item.every(part=>part && typeof part.question==='string')) {
        for (const part of item) if (part.shared!==false) rows.push([part.question,part.answer]);
      }
    }
    const values = playCard.valuesFromSave({...record,data});
    return {text:answerText(rows),values,save:{...record,data}};
  }

  async function readPdf(bytes) {
    const pdfjs = await import('/bookwormcard/vendor/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = '/bookwormcard/vendor/pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({data:new Uint8Array(bytes),standardFontDataUrl:'/bookwormcard/vendor/standard_fonts/'}).promise;
    let usesOldReader = false;
    try {
      const [formValues, attachments] = await Promise.all([pdf.getFieldObjects(),pdf.getAttachments()]);
      const guide = Object.values(attachments || {}).find(item=>item.filename==='guide-record.json');
      if (guide) {
        const record = JSON.parse(new TextDecoder().decode(guide.content));
        if (record?.schema === schema) return {guide:record};
      }
      usesOldReader = Object.values(attachments || {}).some(a=>a.filename==='bookwormcard-save.json')
        || Object.keys(formValues || {}).some(name=>name.startsWith('bb_'));
      if (usesOldReader) return receiveBookwormcard(await window.BookwormSaveReader.readPdfDocument(pdf));
      const [, , fallbackLabels] = await reference();
      const typed = Object.create(null);
      const checked = Object.create(null);
      for (const [name, [field]] of Object.entries(formValues || {})) {
        if (!hasText(field?.value)) continue;
        if (field.type === 'text') typed[name] = field.value;
        if (field.type === 'checkbox' && field.value !== 'Off') checked[name] = fallbackLabels[name] || name.replaceAll('_',' ');
      }
      const rows = Object.entries(typed).map(([name, answer])=>[fallbackLabels[name] || name.replaceAll('_',' '),answer]);
      for (const answer of Object.values(checked)) rows.push(['Circled choice',answer]);
      const first = (...names) => names.map(name=>typed[name]).find(hasText);
      const chosen = prefix => Object.entries(checked).filter(([key])=>key.startsWith(prefix)).map(([,answer])=>answer);
      const role = [
        first('forms_own_form','species_or_form'), ...chosen('forms_form_'),
        first('classes_own_class','invented_class_or_role','classes_or_roles'), ...chosen('classes_class_'),
      ].filter(hasText).join(' / ');
      return {text:answerText(rows),values:{
        character:first('start_name','character-name','character_name','name'),
        role, purpose:first('card_goal','goal'), moves:first('card_ability','ability'),
        limits:first('card_limit','limit'), personal:first('card_value'),
        item_1:first('card_item_1'), use_1:first('card_use_1'),
        item_2:first('card_item_2'), use_2:first('card_use_2'),
        item_3:first('card_item_3'), use_3:first('card_use_3'),
      }};
    } finally {
      if (!usesOldReader) await pdf.destroy();
    }
  }

  function displaySource(file) {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    const link = $('#view-source');
    if (/\.pdf$/i.test(file.name)) {
      sourceUrl = URL.createObjectURL(file);
      link.href = sourceUrl;
      link.hidden = false;
    } else {
      sourceUrl = '';
      link.removeAttribute('href');
      link.hidden = true;
    }
  }

  $('#source-file').addEventListener('change', async event => {
    const [file] = event.target.files;
    if (!file) return;
    event.target.value = '';
    const request = ++importRequest;
    displaySource(file);
    status.textContent = 'Opening the submitted work…';
    try {
      if (file.size > maxFileBytes) throw Error('This file is too large to read here. Open the original and paste the player’s words below.');
      let result;
      if (/\.json$/i.test(file.name)) {
        const record = JSON.parse(await file.text());
        if (request !== importRequest) return;
        if (record?.schema === schema) {
          receiveRecord(record);
          status.textContent = 'The saved guide record is open.';
          return;
        }
        result = /^seminarschools-bbinvite-v[12]$/.test(record?.schema)
          ? await receiveLetters(record) : await receiveBookwormcard(record);
      } else if (/\.pdf$/i.test(file.name)) result = await readPdf(await file.arrayBuffer());
      else if (/\.txt$/i.test(file.name)) result = {text:await file.text(),values:{}};
      else throw Error('Choose a PDF, JSON or text file.');
      if (request !== importRequest) return;
      if (result.guide) {
        receiveRecord(result.guide);
        status.textContent = 'The saved guide record is open.';
        return;
      }
      invalidateReview();
      if (result.save) playerSave = result.save;
      if (hasText(result.text)) {
        work.value += (hasText(work.value) ? '\n\n' : '') + result.text;
        $('#player-notes').open = true;
      }
      fillEmpty(result.values);
      if (result.picture && !portrait) setPortrait(result.picture);
      updateCard();
      if (result.unreadablePicture) status.textContent = 'The written answers are open. Ask the player for the drawing separately.';
      else status.textContent = hasText(result.text) || result.picture
        ? 'The submitted work is open. Review the details and use the Skill Tablet to score the card.'
        : 'There were no typed answers to import. Open the submitted sheet to read handwriting or scans.';
    } catch (error) {
      if (request === importRequest) status.textContent = error instanceof SyntaxError
        ? 'This saved file could not be read. Keep it and try on the page that created it.'
        : error.message;
    }
  });

  $('#portrait-file').addEventListener('change', event => {
    const [file] = event.target.files;
    if (!file) return;
    const request = ++portraitRequest;
    if (!/^image\/(?:png|jpeg|webp)$/.test(file.type) || file.size > 8*1024*1024) {
      status.textContent = 'Choose a PNG, JPG or WebP image under 8 MB.';
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const image = await window.BBPlayerWork.renderSketch({image:reader.result, strokes:[]});
        if (request === portraitRequest) setPortrait(image);
      } catch (_) { if (request === portraitRequest) status.textContent = 'That illustration could not be opened.'; }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  });
  $('#remove-portrait').addEventListener('click', () => { portraitRequest++; setPortrait(null); });
  $('#starting-condition').addEventListener('click', () => {
    if (!hasText(value('headworms'))) {
      fields.get('headworms').value = 'Present; resist growth';
      updateCard();
    } else {
      fields.get('headworms').focus();
    }
  });

  function printCard(backOnly) {
    updateCard();
    const sheets = [...document.querySelectorAll(backOnly ? '.card-back' : '.card-sheet')];
    const over = sheets.some(sheet => {
      const frame = sheet.querySelector('.card-frame');
      return frame.scrollHeight > frame.clientHeight + 3 ||
        [...sheet.querySelectorAll('.rating-output')].some(row => row.scrollHeight > row.clientHeight + 3);
    });
    if (over) {
      cardStatus.textContent = 'Some text goes beyond the card. Shorten the current moves, limits, notes or rating descriptions so both pages fit. Keep the full wording in the guide record.';
      return;
    }
    document.body.classList.toggle('print-back-only', backOnly);
    window.print();
  }
  function invalidateReview() {
    if (fields.get('reviewed').checked) fields.get('reviewed').checked = false;
    tabletReview = null;
    updateCard();
  }

  function applyTabletReview(record, scores, imported) {
    if (imported && record.name && hasText(value('character'))
        && record.name.trim().toLocaleLowerCase() !== value('character').trim().toLocaleLowerCase()) {
      throw Error('This review names a different character. Open the matching character before applying it.');
    }
    if (imported) {
      fillEmpty({
        character:record.name, player:record.player, role:record.role, party:record.party, version:record.revision,
        signature:record.presentation?.signature, purpose:record.want, personal:record.presentation?.keepsake,
        challenge:record.challenge, limits:record.presentation?.limits || record.limit,
        headworms:record.worm_state?.card_text,
        moves: Array.isArray(record.presentation?.moves)
          ? record.presentation.moves.map(move=>Array.isArray(move)?move.join(' '):move).join('\n') : '',
      });
      if (!hasText(work.value)) {
        work.value = answerText(record.evidence.filter(item=>item.kind==='student_text')
          .map(item=>[item.location || 'Player writing',item.quote]));
        $('#player-notes').open = hasText(work.value);
      }
    }
    for (const [key,result] of Object.entries(scores)) fields.get(key).value = result;
    fields.get('guide').value = record.reviewed_by;
    fields.get('reviewed').checked = true;
    tabletReview = record;
    updateCard();
  }

  function guideRecord() {
    const values = Object.fromEntries([...fields].map(([key, field])=>[key,field.type==='checkbox'?field.checked:field.value]));
    return {schema,values,playerWork:work.value,portrait,tablet:tabletReview,playerSave};
  }

  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('input', event=>{
    const name=event.target.name;
    if (['character','moves','limits','role'].includes(name) || /^(?:score_|scope_)/.test(name) || (name==='reviewed' && !event.target.checked)) invalidateReview();
    else updateCard();
  });
  work.addEventListener('input',invalidateReview);
  tablet.init($('#tablet-review'),applyTabletReview,()=>{if(tabletReview)invalidateReview();});
  if (location.hash === '#tablet-review') $('#tablet-review').open = true;
  $('#download-play-card').addEventListener('click',event=>{
    const record=guideRecord();
    const accepted=reviewed();
    const values={...record.values,reviewed:accepted};
    if (accepted) for (const [key] of ratings) values['score_'+key]=Number(values['score_'+key]);
    playCard.downloadCard(event.currentTarget,cardStatus,{values,save:playerSave,guideRecord:record,portrait});
  });
  $('#print-card').addEventListener('click', () => printCard(false));
  $('#print-back').addEventListener('click', () => printCard(true));
  window.addEventListener('afterprint', () => document.body.classList.remove('print-back-only'));
  $('#save-record').addEventListener('click', () => {
    const json = JSON.stringify(guideRecord(), null, 2);
    const url = URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const file = element('a','',{href:url,download:(value('character').replace(/[^\p{L}\p{N}-]+/gu,'_').slice(0,55) || 'Bookworm')+'-guide-record.json'});
    document.body.append(file);
    file.click();
    file.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  setPortrait(null);
  updateCard();
  const incoming=playCard.readGuideHandoff();
  if(incoming) receiveBookwormcard(incoming).then(result=>{
    playerSave=result.save;
    work.value=result.text;
    $('#player-notes').open=hasText(work.value);
    fillEmpty(result.values);
    status.textContent='The character’s shared answers are ready for review.';
    updateCard();
  }).catch(()=>{status.textContent='Open the saved card to bring in the character’s answers.';});
})();
