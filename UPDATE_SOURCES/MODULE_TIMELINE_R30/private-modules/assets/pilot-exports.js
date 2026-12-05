import { copyNotes, downloadNotes, googleDocsArticle } from './note-files.js';
import { addGoogleDocsExport } from './google-docs.js';

const main = document.querySelector('main');
const fields = [...main.querySelectorAll('textarea[data-note]')];
const buttons = [...main.querySelectorAll('[data-export]')];
const status = document.getElementById('export-status');
const fallback = document.getElementById('copy-fallback');
const fallbackText = document.getElementById('copy-text');
const title = document.body.dataset.moduleTitle || main.querySelector('h1').textContent.trim();
let exporting = false;

function answers() {
  return fields.filter((field) => field.value.trim()).map((field) => {
    const label = field.labels[0].textContent.trim();
    const alternative = document.getElementById(`if-reading-${field.id}`)?.textContent.trim();
    return { prompt: alternative ? `${label} ${alternative}` : label, answer: field.value };
  });
}

function updateControls() {
  const hasNotes = fields.some((field) => field.value.trim());
  for (const button of buttons) button.disabled = exporting || !hasNotes;
}

function notes() {
  const links = [...main.querySelectorAll('[data-source-link]')]
    .filter((link) => !link.closest('details:not([open])'))
    .map((link) => ({ label: link.textContent.trim(), url: link.href }));
  return { title, subject: 'Seminar Schools lesson notes', sections: [{ title: 'Your notes', items: answers(), links }] };
}

for (const field of fields) field.addEventListener('input', updateControls);
updateControls();

const exportName = title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
for (const button of buttons) {
  button.addEventListener('click', async () => {
    const content = notes();
    if (exporting || !content.sections[0].items.length) return;
    exporting = true;
    fallback.hidden = true;
    updateControls();
    try {
      if (button.dataset.export === 'copy') {
        status.textContent = await copyNotes(content, fallback, fallbackText);
      } else if (button.dataset.export === 'pdf') {
        status.textContent = 'Preparing PDF…';
        const { createPdf } = await import('../1/export-pdf.js');
        downloadNotes(await createPdf(content), `${exportName}-notes.pdf`);
        status.textContent = 'PDF ready.';
      } else {
        status.textContent = 'Preparing Word file…';
        const { createWord } = await import('../1/export-word.js');
        downloadNotes(await createWord(content), `${exportName}-notes.docx`);
        status.textContent = 'Word file ready.';
      }
    } catch {
      status.textContent = 'The download could not start. Try again or copy your notes.';
    } finally {
      exporting = false;
      updateControls();
      if (fallback.hidden) button.focus({ preventScroll: true });
    }
  });
}

void addGoogleDocsExport({
  copyButton: buttons.find((button) => button.dataset.export === 'copy'),
  fields: fields,
  status,
  makeNotes: notes,
  makeArticle: googleDocsArticle,
});
