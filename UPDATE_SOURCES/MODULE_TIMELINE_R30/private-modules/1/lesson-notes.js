import { copyNotes, downloadNotes, googleDocsArticle } from '../assets/note-files.js';
import { addGoogleDocsExport } from '../assets/google-docs.js';

const forms = [...document.querySelectorAll('textarea[data-note]')];
const controls = [...document.querySelectorAll('[data-export]')];
const status = document.getElementById('export-status');
const copyFallback = document.getElementById('copy-fallback');
const copyText = document.getElementById('copy-text');
const notesHint = document.getElementById('saved-notes-hint');
const noteLists = [...document.querySelectorAll('[data-notes-existing]')];
let exporting = false;

function link(selector, label, includeHidden = false) {
  const element = document.querySelector(selector);
  if (!element || (!includeHidden && element.closest('[data-spoiler][hidden]'))) return [];
  return [{ label, url: element.href }];
}

function earlierNotes() {
  return [...document.querySelectorAll('#previous-notes dt')].map((term) => ({
    prompt: term.textContent,
    answer: term.nextElementSibling.textContent,
  }));
}

function makeNotes(worksheet = false) {
  const still = document.querySelector('.still img');
  const sections = [
    { id: 'short-lesson', title: '15-minute lesson' },
    {
      id: 'watch', title: 'The three arrows',
      links: link('#bundle-video figcaption a', 'Ran, the three arrows scene'),
    },
    {
      id: 'analyze', title: 'The shot at 0:28',
      image: still && {
        src: still.src,
        alt: still.alt,
        width: Number(still.getAttribute('width')),
        height: Number(still.getAttribute('height')),
        caption: 'Ran at 0:28 in Composing Movement',
      },
      links: link('.still figcaption a', 'Composing Movement at 0:28'),
    },
    {
      id: 'check', title: 'Composing Movement',
      links: [
        ...link('#essay-video a', 'Composing Movement at 1:16'),
        ...link('#check a[href*="t=254s"]', 'Seven Samurai at 4:14'),
        ...link('#check a[href*="t=271s"]', 'Zhou’s comparison at 4:31', worksheet),
        ...link('#check a[href*="t=435s"]', 'Closing examples at 7:15'),
      ],
    },
    { id: 'write', title: 'Final paragraph' },
  ];

  for (const section of sections) {
    const entered = forms.filter((field) =>
      field.closest('.step')?.id === section.id && (worksheet || field.value.trim()));
    section.items = [];
    const movement = entered.filter((field) => field.closest('.movement-fields'));

    if (movement.length) {
      const prompt = document.getElementById('movement-question').textContent.trim();
      if (worksheet) {
        section.items.push(...movement.map((field, index) => ({
          prompt: (index ? '' : `${prompt}\n`) + field.labels[0].textContent.trim(),
          answerLines: 2,
        })));
      } else {
        section.items.push({
          prompt,
          answer: movement.map((field) => `${field.labels[0].textContent.trim()}\n${field.value}`).join('\n\n'),
        });
      }
    }

    for (const field of entered) {
      if (!field.closest('.movement-fields')) {
        const isParagraph = field.id === 'response';
        const prompt = isParagraph
          ? ['final-question', 'paragraph-directions'].map((id) => document.getElementById(id).textContent.trim()).join('\n')
          : field.labels[0].textContent.trim();
        section.items.push(worksheet
          ? { prompt, answerLines: isParagraph ? 9 : 3 }
          : { prompt, answer: field.value });
      }
    }

  }

  if (!worksheet) sections.push({ title: 'Earlier notes', items: earlierNotes() });
  return {
    title: worksheet ? 'Ran worksheet' : 'Ran',
    subject: worksheet ? 'ENG4U film analysis worksheet' : undefined,
    sections: sections.filter((section) => section.items.length),
  };
}

function updateControls() {
  const entered = forms.filter((field) => field.value.trim());
  const anyNotes = entered.length > 0 || earlierNotes().length > 0;
  for (const button of controls) {
    button.disabled = exporting || (button.dataset.export !== 'worksheet' && !anyNotes);
  }
  notesHint.hidden = anyNotes;
  const notedFields = new Set(entered.map((field) => field.name));
  for (const list of noteLists) {
    const entries = [...list.querySelectorAll('[data-note-for]')];
    for (const entry of entries) {
      const empty = !notedFields.has(entry.dataset.noteFor);
      entry.hidden = empty;
      entry.previousElementSibling.hidden = empty;
    }
    list.hidden = entries.every((entry) => entry.hidden);
  }
}

for (const field of forms) field.addEventListener('input', updateControls);
updateControls();

for (const button of controls) {
  button.addEventListener('click', async () => {
    const worksheet = button.dataset.export === 'worksheet';
    const notes = makeNotes(worksheet);
    if (!notes.sections.length || exporting) return;

    copyFallback.hidden = true;
    exporting = true;
    updateControls();
    status.textContent = '';

    try {
      if (button.dataset.export === 'copy') {
        status.textContent = await copyNotes(notes, copyFallback, copyText);
      } else if (button.dataset.export === 'pdf' || worksheet) {
        status.textContent = 'Preparing PDF…';
        const { createPdf } = await import('./export-pdf.js');
        downloadNotes(await createPdf(notes), worksheet ? 'Ran-worksheet.pdf' : 'Ran-notes.pdf');
        status.textContent = 'PDF ready.';
      } else {
        status.textContent = 'Preparing Word file…';
        const { createWord } = await import('./export-word.js');
        downloadNotes(await createWord(notes), 'Ran-notes.docx');
        status.textContent = 'Word file ready.';
      }
    } catch {
      status.textContent = worksheet
        ? 'The worksheet could not download. Try again.'
        : 'The download could not start. Try again or copy your notes.';
    } finally {
      exporting = false;
      updateControls();
      if (copyFallback.hidden) button.focus({ preventScroll: true });
    }
  });
}

void addGoogleDocsExport({
  copyButton: controls.find((button) => button.dataset.export === 'copy'),
  fields: forms,
  status,
  makeNotes: makeNotes,
  makeArticle: googleDocsArticle,
});
