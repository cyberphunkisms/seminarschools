const notes = document.querySelectorAll('[data-draft-note]');
for (const field of notes) {
  const key = `seminar-module-draft/${location.pathname}/${field.id}`;
  try {
    field.value = localStorage.getItem(key) ?? '';
    field.addEventListener('input', () => {
      try { localStorage.setItem(key, field.value); } catch { /* The open page still retains the draft. */ }
    });
  } catch { /* Storage can be unavailable in a private browsing session. */ }
}
