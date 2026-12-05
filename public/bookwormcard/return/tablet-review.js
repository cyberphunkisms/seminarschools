(function(root){
  'use strict';
  const firstProfile = [
    ['D4','Coherence'],['D6','Examinable detail'],['E2','Organization'],['E3','Expressive choices'],
  ];
  const edition = 'BB-RUBRIC-7.2';
  const ratings = root.BookwormPlayCard.ratings;
  const math = root.BookwormTabletRules;
  const text = value => typeof value === 'string' ? value.trim() : '';
  const has = (value, message) => {
    if (!text(value)) throw Error(message);
    return text(value);
  };
  const sourceTypes = [
    ['source_based_inference','A capability is demonstrated'],
    ['reviewed_no_demonstration','The work was reviewed and this ability was not demonstrated'],
    ['explicit_inability','The character explicitly cannot do this in the stated conditions'],
  ];

  function check(record) {
    if (record?.edition !== edition || !Array.isArray(record.stats) || record.stats.length !== ratings.length
        || !Array.isArray(record.evidence)) throw Error('Open a BB-RUBRIC-7.2 review with a record for every ability.');
    const sources = new Map(record.evidence.map(source=>[source.id,source]));
    if (sources.size !== record.evidence.length || record.evidence.some(source=>!text(source.id))) {
      throw Error('Each piece of evidence needs its own reference.');
    }

    const values={};
    for (const [code,name] of ratings) {
      const rows=record.stats.filter(ability=>ability.attribute===code);
      if (rows.length!==1) throw Error('Supply one reviewed result for '+name+'.');
      const [ability]=rows;
      try {
        if (ability.content_weight!=null && ability.content_weight!==.3) throw Error('This edition uses a 30% content share.');
        const targets=ability.form_record?.targets || [];
        const codes=targets.map(target=>target.code);
        if (!codes.length || codes.some(code=>typeof code!=='string')) throw Error('Select the writing criteria you reviewed.');
        const references=[...(ability.evidence_ids || []),...targets.flatMap(row=>row.evidence_ids || [])];
        if (references.some(id=>!(text(sources.get(id)?.quote)||text(sources.get(id)?.location)))) {
          throw Error('Give each referenced source a quotation or location.');
        }
        if (ability.source_status==='reviewed_no_demonstration' && ability.modifier) {
          throw Error('A finding of no demonstrated ability has no feature bonus.');
        }
        const score=math.scoreAbility(ability,record.evidence,codes);
        values['score_'+code]=String(score.cardCurrent);
        values['scope_'+code]=text(ability.card_cue)||text(ability.card_scope)||text(ability.scope);
      } catch(error) { throw Error(name+' needs review. '+error.message); }
    }
    return values;
  }

  function init(host,onApply,onInvalidate) {
    const entry = host.querySelector('#tablet-abilities');
    const notice = host.querySelector('#tablet-review-status');
    const file = host.querySelector('#tablet-assessment-file');
    const confirm = host.querySelector('#confirm-tablet-review');
    const editor = host.querySelector('#tablet-review-editor');
    const upload = host.querySelector('#tablet-file-name');
    const button = host.querySelector('#apply-tablet-review');
    const reviewer = host.querySelector('#tablet-reviewer');
    const rows = new Map();
    let imported = null;
    let request = 0;

    function create(tag,textContent,parent) {
      const node=document.createElement(tag);
      if(textContent)node.textContent=textContent;
      parent.append(node);
      return node;
    }
    function field(parent,label,kind,choices) {
      const wrapper=create('label',label,parent);
      const control=create(kind==='select'?'select':kind==='area'?'textarea':'input','',wrapper);
      if (kind==='select') {
        control.add(new Option('Choose one',''));
        for(const [value,title] of choices)control.add(new Option(title,String(value)));
      } else if(kind==='number') {control.type='number';control.min='0';control.step='any';}
      else if(kind==='area') control.rows=2;
      else control.type='text';
      return control;
    }
    for(const [code,name] of ratings){
      const details=create('details','',entry);
      create('summary',name,details);
      const block=create('div','',details);
      block.className='input-grid';
      const fields={
        status:field(block,'What does the work demonstrate?','select',sourceTypes),
        potential:field(block,'Content potential (P)','number'),
        scope:field(block,'Specific use or limit on the card','text'),
        evidence:field(block,'Quote or cite the work you reviewed','area'),
        rationale:field(block,'Why does this evidence support the potential?','area'),
        writing:field(block,'Relevant words written by the player','area'),
      };
      const form=create('fieldset','',details);
      create('legend','Four writing judgments for this ability',form);
      fields.targets=firstProfile.map(([code,title])=>{
        const row=create('div','',form);
        row.className='tablet-band';
        const choices=[[0,'0 · No assessable evidence'],...[1,2,3,4].map(x=>[x,String(x)])];
        return {code,rating:field(row,code+' '+title,'select',choices),rationale:field(row,'Reason for '+code,'text')};
      });
      const features=create('details','',details);
      create('summary','Feature bonus or potential above 10',features);
      const featureFields=create('div','',features);
      featureFields.className='input-grid';
      fields.modifier=field(featureFields,'Feature bonus (B)','number');
      fields.modifierName=field(featureFields,'Feature and its source','text');
      fields.modifierScope=field(featureFields,'When the feature applies','text');
      fields.benchmark=field(featureFields,'Benchmark for potential above 10','text');
      fields.calibration=field(featureFields,'Reason for the calibration','text');
      rows.set(code,{details,fields});
    }

    function draftRecord() {
      const stats=[],evidence=[];
      for(const [code,name] of ratings){
        const {details,fields:f}=rows.get(code);
        try {
          const sourceStatus=has(f.status.value,'Choose what the evidence demonstrates.');
          const potential=Number(has(f.potential.value,'Enter content potential from the work.'));
          const quote=has(f.evidence.value,'Quote the work or give its location.');
          const reason=has(f.rationale.value,'Explain how the evidence supports this result.');
          const sourceID=code+'-content', formID=code+'-form';
          const writing=text(f.writing.value);
          const targetRows=f.targets.map(row=>{
            const rating=Number(has(row.rating.value,'Choose the band for '+row.code+'.'));
            if(rating>0 && !writing) throw Error('Quote relevant player writing before assigning a band above zero.');
            return {code:row.code,rating,rationale:has(row.rationale.value,'Give the reason for '+row.code+'.'),evidence_ids:[formID]};
          });
          const modifier=f.modifier.value===''?0:Number(f.modifier.value);
          evidence.push({id:sourceID,location:quote,kind:'reviewed_work'});
          evidence.push(writing?{id:formID,quote:writing,kind:'student_text'}:{id:formID,location:quote,kind:'reviewed_work'});
          const ability={
            attribute:code,evidence_review_complete:true,source_status:sourceStatus,evidence_ids:[sourceID],
            potential,scope:has(f.scope.value,'State the particular use or limit.'),content_rationale:reason,modifier,
            modifier_name:text(f.modifierName.value),modifier_scope:text(f.modifierScope.value),
            zero_reason:sourceStatus==='reviewed_no_demonstration'?reason:undefined,
            potential_calibration:{benchmark:text(f.benchmark.value),reason:text(f.calibration.value)},
            form_record:{profile_id:'initial-character',targets:targetRows},
          };
          math.scoreAbility(ability,evidence,firstProfile.map(([code])=>code));
          stats.push(ability);
        } catch(error) { details.open=true; details.querySelector('summary').focus(); throw Error(name+' needs review. '+error.message); }
      }
      return {edition,evidence,stats};
    }

    function clearFile() {
      imported=null; upload.textContent=''; editor.hidden=false;
    }
    host.querySelector('#clear-tablet-file').addEventListener('click',()=>{
      request++;
      clearFile();
      confirm.checked=false;
      notice.textContent='You can enter the review here or choose another file.';
      onInvalidate();
    });
    file.addEventListener('change',async()=>{
      const [selected]=file.files;
      file.value='';
      if(!selected)return;
      const sequence=++request;
      try{
        const record=JSON.parse(await selected.text());
        check(record);
        if(sequence!==request)return;
        imported=record;
        upload.textContent=selected.name;
        editor.hidden=true;
        confirm.checked=false;
        notice.textContent='The review is ready to load once you confirm it belongs to this character.';
      }catch(error){
        if(sequence!==request)return;
        notice.textContent=error instanceof SyntaxError?'That file does not contain a readable tablet review.':error.message;
      }
    });
    entry.addEventListener('input',()=>{
      onInvalidate();
      confirm.checked=false;
    });
    button.addEventListener('click',()=>{
      try{
        const name=has(reviewer.value,'Enter the guide’s name or initials.');
        if(!confirm.checked) throw Error('Confirm that you reviewed the evidence for this character.');
        const record=imported||draftRecord();
        onApply({...record,reviewed_by:name},check(record),!!imported);
        notice.textContent='All eleven play scores are on the card. You can download it or save the guide record.';
      }catch(error){ notice.textContent=error.message; }
    });
  }

  root.BookwormTabletReview={init,check};
})(window);
