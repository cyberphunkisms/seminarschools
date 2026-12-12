(() => {
  'use strict';
  for (const lab of document.querySelectorAll('[data-ml-lab]')) {
    const $ = sel => lab.querySelector(sel);
    const fields = Object.fromEntries([...lab.querySelectorAll('[data-ml]')].map(el=>[el.dataset.ml,el]));
    const get = name => fields[name].value.trim();
    const song = lab.dataset.mlLab === '136';
    const key = 'ss.writing-lab.v1.' + lab.dataset.mlLab;
    const message = $('.ml-notice');
    const failSave = () => { $('.ml-storage small').textContent = 'Storage is unavailable. Save a text copy before leaving.'; };
    let stage='write', choice='', report='';
    try {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      for (const [name,el] of Object.entries(fields)) {
        if (el.type==='checkbox') el.checked=state[name]===true;
        else if (typeof state[name]==='string') el.value=state[name];
      }
      if (['listen','result'].includes(state.stage)) stage=state.stage;
      if (['period','semi'].includes(state.choice)) choice=state.choice;
    } catch { failSave(); }
    function save() {
      const state={stage,choice};
      for (const [name,el] of Object.entries(fields)) state[name]=el.type==='checkbox' ? el.checked : el.value;
      try { localStorage.setItem(key,JSON.stringify(state)); } catch { failSave(); }
    }
    function story() {
      const solo=get('mode')==='solo';
      $('[data-ml-line]').textContent='On Wednesday '+(get('line')||'…');
      $('[data-ml-pair]').hidden=solo;
      $('[data-ml-solo]').hidden=!solo;
      lab.querySelectorAll('[data-ml-stage]').forEach(el=>{ el.hidden=el.dataset.mlStage!==stage; });
      const lines=['On Monday a rose arrived.','On Tuesday a key arrived.','On Wednesday '+(get('line') || '________')];
      if (solo) {
        lines.push('First ending · '+get('genre')+' · '+get('cue1'),'On Wednesday '+(get('line2')||'________'),'Second ending · '+get('genre2')+' · '+get('cue2'));
      } else {
        if (get('guess') || get('clue')) lines.push('Listener’s guess · '+get('guess'),'Spoken clue · '+get('clue'));
        if (stage==='result') lines.push('Writer’s choice · '+get('genre'));
      }
      $('[data-ml-result]').textContent=stage==='result'?lines.slice(3).join('\n'):'';
      if (stage==='result' && get('reason')) lines.push(get('reason'));
      if (get('original')||get('cover')||get('listening')) lines.push('Original · '+get('original'),'Blind Melon · '+get('cover'),get('listening'));
      return lines;
    }
    const statement = name => get(name).replace(/[.;!?,:]+$/u,'').trim().replace(/^\p{L}/u,c=>c.toLocaleUpperCase('en-CA'));
    function punctuate() {
      const a=statement('first')||'________', b=statement('second')||'________';
      const keep=fields.capital.checked || /^I\b|^\p{Lu}{2}/u.test(b);
      const second=keep ? b : b.replace(/^\p{L}/u,c=>c.toLocaleLowerCase('en-CA'));
      const readings={period:a+'. '+b+'.',semi:a+'; '+second+'.'};
      for (const [id,line] of Object.entries(readings)) {
        const el=$('[data-ml-reading="'+id+'"]');
        el.querySelector('p').textContent=line;
        el.classList.toggle('ml-current',choice===id);
        $('[data-ml-click="'+id+'"]').setAttribute('aria-pressed',String(choice===id));
      }
      return ['Full stop · '+readings.period,'Semicolon · '+readings.semi,
        choice?'My choice · '+readings[choice]:'Choose a reading.',
        'Connection · '+get('link'),'The bus was late. Our cat has green eyes.','Why separate them? '+get('separate')];
    }
    function render() {
      report=[$('#ml-heading').textContent,...(song?story():punctuate())].join('\n');
      $('.ml-paper').textContent=report;
    }
    function error(name,text) {
      fields[name].setAttribute('aria-invalid','true');
      message.textContent=text;
      fields[name].focus();
    }
    const words = str => (str.toLocaleLowerCase('en-CA').replace(/[’']/gu,'').match(/[\p{L}\p{N}]+/gu)||[]).join(' ');
    function matches(line,clue) {
      const fragment=words(get(clue));
      return fragment && (' '+words(get(line))+' ').includes(' '+fragment+' ');
    }
    function handle(action) {
      message.textContent='';
      if (action==='clear') {
        if (!window.confirm('Clear this activity’s answers from this browser?')) return;
        for (const el of Object.values(fields)) {
          if (el.type==='checkbox') el.checked=false;
          else if (el.tagName==='SELECT') el.selectedIndex=0;
          else el.value='';
          el.removeAttribute('aria-invalid');
        }
        stage='write'; choice='';
        try { localStorage.removeItem(key); } catch { failSave(); }
        render(); message.textContent='Activity cleared.'; return;
      }
      if (!song) {
        for (const k of ['first','second']) if (!words(statement(k))) return error(k,'Enter both complete statements before choosing.');
        choice=action;
        message.textContent=choice==='semi'?'You chose the semicolon.':'You chose the full stop.';
      } else if (action==='edit') {
        stage='write';
      } else if (action==='reveal') {
        if (!get('guess')) return error('guess','Choose the genre you heard.');
        if (!matches('line','clue')) return error('clue','Quote a word or phrase from the end of Wednesday’s line.');
        stage='result';
      } else {
        if (!get('genre')) return error('genre','Choose a secret genre.');
        if (!words(get('line'))) return error('line','Finish Wednesday’s line.');
        if (action==='hide') {
          stage='listen';
          for (const k of ['guess','clue','reason']) fields[k].value='';
        } else {
          if (!matches('line','cue1')) return error('cue1','Quote a word or phrase from the first ending.');
          if (!get('genre2')||get('genre2')===get('genre')) return error('genre2','Choose a different genre for the second ending.');
          if (!words(get('line2'))||words(get('line2'))===words(get('line'))) return error('line2','Write a different ending.');
          if (!matches('line2','cue2')) return error('cue2','Quote a word or phrase from the second ending.');
          stage='result';
        }
      }
      render(); save();
      if (song) (stage==='write'?fields.mode:$('[data-ml-stage="'+stage+'"] h3')).focus();
    }
    lab.addEventListener('input',e=>{
      e.target.removeAttribute('aria-invalid');
      message.textContent='';
      render(); save();
    });
    lab.addEventListener('click',e=>{
      const action=e.target.closest('[data-ml-click]');
      if (action) handle(action.dataset.mlClick);
    });
    document.addEventListener('ss:collect',e=>{if (Array.isArray(e.detail?.parts)) e.detail.parts.push(report);});
    render();
  }
})();
