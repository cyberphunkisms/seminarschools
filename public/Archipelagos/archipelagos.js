'use strict';
(() => {
  const get=id=>document.getElementById(id);
  const status=get('briefing-status');
  const CURRENT='2026-11-07-archipelagos-21';
  const LEGACY='2026-11-04-archipelagos-11';
  const routes={[CURRENT]:'archipelagos-star.json',[LEGACY]:'editions/'+LEGACY+'/archipelagos-star.json'};
  const packs=new Map();
  const edition=()=>get('campaign-edition').value;
  const loadPack=()=>{
    const selected=edition();
    if(!routes[selected])return Promise.reject(new Error('Choose the guide edition agreed for this campaign before preparing its briefing. Your records have been kept.'));
    if(!packs.has(selected))packs.set(selected,fetch(routes[selected],{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('The matching game briefing could not be loaded.');return r.json();}).then(p=>{if(p.guide_edition!==selected)throw new Error('This briefing does not match the campaign edition. Keep your records and use the matching guide.');return p;}).catch(e=>{packs.delete(selected);throw e;}));
    return packs.get(selected);
  };
  const campaign=()=>({schema_version:'1.0',game_id:'archipelagos',campaign:get('campaign-name').value.trim(),round_or_date:get('campaign-round').value.trim(),audience:get('audience').value,records:get('campaign-record').value,guide_edition:edition()});
  const download=(name,text,type)=>{const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);};
  const format=(p,c)=>{
    const reading=p.briefing_full_text||p.instruction_text+'\n\nGUIDE EDITION\n'+p.guide_edition+'\nGUIDE SHA256\n'+p.guide_sha256+'\n\nPRINTED DEFAULT RULES\n'+JSON.stringify(p.default_rules,null,2)+'\n\nCOMPLETE GAME GUIDE\n'+p.guide_full_text;
    return reading+'\n\nCAMPAIGN RECORDS PROVIDED BY THE HUMAN DM\n'+JSON.stringify(c,null,2)+'\n\nREQUEST\nUse this campaign’s agreed guide edition and current facts to suggest one possible next scenario. Keep it proposed until the human introduces it. Preserve its accepted rules and dated amendments. Identify any indispensable missing fact before assigning it a consequence.\n';
  };
  async function briefing(){const c=campaign();const p=await loadPack();return format(p,c);}
  async function busy(action){status.textContent='Preparing the matching game briefing…';try{await action();}catch(e){status.textContent=e.message||'The file could not be prepared. Use the matching briefing link below.';}}
  get('briefing-form').addEventListener('submit',e=>{e.preventDefault();busy(async()=>{download('Archipelagos_AI_Briefing.txt',await briefing(),'text/plain;charset=utf-8');status.textContent='The matching guide and your campaign records are in the downloaded briefing. Attach it to your AI conversation.';});});
  get('copy-briefing').addEventListener('click',()=>busy(async()=>{const text=await briefing();if(!navigator.clipboard?.writeText)throw new Error('Clipboard access is unavailable here. Download the AI briefing instead.');await navigator.clipboard.writeText(text);status.textContent='The matching briefing is copied. Paste it into your AI conversation.';}));
  get('save-campaign').addEventListener('click',()=>{download('Archipelagos_Campaign.json',JSON.stringify(campaign(),null,2),'application/json;charset=utf-8');status.textContent='Your campaign records and their guide edition are saved. Load this file here when you return.';});
  get('campaign-edition').addEventListener('change',()=>{status.textContent=edition()===LEGACY?'The earlier Edition 11 guide will accompany this campaign. Keep its accepted rules and amendments.':'Edition 21 will accompany this campaign. Confirm any change of rules with its human game master.';});
  get('campaign-file').addEventListener('change',async e=>{
    const f=e.target.files[0];if(!f)return;
    try{const x=JSON.parse(await f.text());
      if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['schema_version','game_id','campaign','round_or_date','audience','records','guide_edition'].includes(k))||x.schema_version!=='1.0'||x.game_id!=='archipelagos'||typeof x.records!=='string'||typeof x.campaign!=='string'||typeof x.round_or_date!=='string'||!['public','dm-private'].includes(x.audience)||x.guide_edition!==undefined&&typeof x.guide_edition!=='string')throw new Error('Choose an Archipelagos campaign briefing saved by this form. The current entries have been kept.');
      if(x.guide_edition&&!routes[x.guide_edition])throw new Error('This record uses another guide edition. Keep its agreed rules and review the edition before combining it with this briefing. The current entries have been kept.');
      get('campaign-name').value=x.campaign;get('campaign-round').value=x.round_or_date;get('audience').value=x.audience;get('campaign-record').value=x.records;get('campaign-edition').value=x.guide_edition||'';
      status.textContent=x.guide_edition?'Campaign records loaded with their agreed guide edition. Check the latest maps, accounts and rulings before preparing a briefing.':'Campaign records loaded. Their guide edition is unstated. Choose the edition agreed for this campaign before preparing its briefing.';
    }catch(e){status.textContent=e instanceof SyntaxError?'The selected file is not valid JSON. The current entries have been kept.':e.message;}
  });
})();
