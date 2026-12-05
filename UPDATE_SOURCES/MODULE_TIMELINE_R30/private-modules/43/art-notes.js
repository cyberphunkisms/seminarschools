const fields = [...document.querySelectorAll('textarea[data-note]')];
const previousJudgment = document.querySelector('#before-context');
const sentenceCount = document.querySelector('#sentence-count');
const notice = document.querySelector('#save-indicator');
const storageKey = 'seminar-schools-lesson-43-v1';
const saved = readDraft();

function warn() {
  notice.textContent = 'This browser could not save your draft. Download or copy your notes before leaving.';
}

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? '{}') ?? {};
  } catch {
    warn();
    return {};
  }
}

function display() {
  previousJudgment.textContent = document.querySelector('#answer-q3').value.trim()
    || 'Your answer to Question 3 will appear here.';
  const text = document.querySelector('#answer-q5').value.trim();
  const count = (text.match(/[.!?]+(?=[\s”’"']|$)/g) ?? []).length;
  sentenceCount.textContent = `${count} ${count === 1 ? 'sentence' : 'sentences'} · Aim for at least six complete sentences.`;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(fields.map(field => [field.name, field.value]))));
  } catch {
    warn();
  }
  display();
}

for (const field of fields) {
  field.value = typeof saved[field.name] === 'string' ? saved[field.name] : '';
  field.addEventListener('input', save);
}
display();

document.querySelector('#confirm-clear').addEventListener('click', () => {
  for (const field of fields) {
    field.value = '';
    field.dispatchEvent(new Event('input'));
  }
  document.querySelector('#clear-notes').open = false;
  document.querySelector('#context').open = false;
  fields[0].focus();
});
