(() => {
  'use strict';
  function mount() {
    document.querySelectorAll('[data-fa]').forEach(section => {
      const fields = [...section.querySelectorAll('textarea[data-fa-field]')];
      const status = section.querySelector('.fa-status');
      const warn = () => { status.textContent = 'Storage is unavailable. Save a text copy before leaving.'; };
      fields.forEach(field => {
        const key = 'ss.film-art.v1.' + section.dataset.fa + '.' + field.dataset.faField;
        try {
          field.value = localStorage.getItem(key) || '';
          if (field.value && field.closest('details')) field.closest('details').open = true;
        } catch { warn(); }
        field.addEventListener('input', () => {
          try {
            if (field.value) localStorage.setItem(key, field.value);
            else localStorage.removeItem(key);
            status.textContent = field.value ? 'Notes saved in this browser.' : 'This response has been cleared.';
          } catch { warn(); }
        });
      });
      document.addEventListener('ss:collect', e => {
        const notes = fields.filter(field => field.value.trim() || !field.closest('details:not([open])')).map(field =>
          field.closest('label').querySelector('span').textContent + '\n' + (field.value || '______________________________')
        );
        if (notes.length) e.detail.parts.push(section.querySelector('h2').textContent + '\n\n' + notes.join('\n\n'));
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
  else mount();
})();
