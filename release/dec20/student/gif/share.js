(() => {
  const msg = document.getElementById('notice');
  const fallback = document.getElementById('manual');
  let timer;
  function announce(s) {
    clearTimeout(timer);
    msg.textContent = s;
    timer = setTimeout(() => { msg.textContent = ''; }, 3600);
  }
  document.querySelectorAll('[data-copy]').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const field = document.getElementById(button.dataset.copy);
      const value = field?.value || button.dataset.copy;
      fallback.hidden = true;
      try {
        await navigator.clipboard.writeText(value);
        announce(button.dataset.confirm);
      } catch {
        fallback.value = value; fallback.hidden = false;
        fallback.focus(); fallback.select();
        announce('Select Copy to use the highlighted text.');
      }
    });
  });
  const box = document.querySelector('#lookup');
  if(box) {
    box.form.hidden = false;
    const row = document.querySelector('article'), empty = document.getElementById('empty');
    const normalize = s => s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
    const terms = normalize(row.dataset.terms+' '+row.textContent);
    function filter() {
      const hit=normalize(box.value).split(' ').every(w=>terms.includes(w));
      row.hidden=!hit;empty.hidden=hit;
    }
    box.addEventListener('input',filter);
    document.querySelector('#clear').addEventListener('click',()=>{box.value='';filter();box.focus()});
    box.form.addEventListener('submit',e=>{e.preventDefault();filter();if(!row.hidden)row.querySelector('h1 a').focus()});
    filter();
  }
})();
