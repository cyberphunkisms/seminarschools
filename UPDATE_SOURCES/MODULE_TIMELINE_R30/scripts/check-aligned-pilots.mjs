import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const moduleDir = new URL('../private-modules/', import.meta.url);
const storageKey = 'seminar-schools-lesson-43-v1';
const fields = Array.from({ length: 5 }, (_, index) => ({ name: `q${index + 1}`, value: '', listeners: {},
  addEventListener(type, listener) { this.listeners[type] = listener; },
  dispatchEvent(event) { this.listeners[event.type]?.(); }, focus() { this.focused = true; },
}));
const elements = new Map([
  ['#before-context', {}], ['#sentence-count', {}], ['#save-indicator', {}],
  ['#answer-q3', fields[2]], ['#answer-q5', fields[4]], ['#clear-notes', { open: true }], ['#context', { open: true }],
  ['#confirm-clear', { addEventListener(type, callback) { this[type] = callback; } }],
]);
const oldJudgment = 'The distance between the figures changes the way I read the picture.';
const local = new Map([[storageKey, JSON.stringify({ q3: oldJudgment })]]);
runInNewContext(await readFile(new URL('43/art-notes.js', moduleDir), 'utf8'), {
  document: { querySelector: key => elements.get(key), querySelectorAll: () => fields },
  localStorage: { getItem: key => local.get(key), setItem: (key, value) => local.set(key, value) },
  Event: class { constructor(type) { this.type = type; } },
});
assert.equal(fields[2].value, oldJudgment);
assert.equal(elements.get('#before-context').textContent, oldJudgment);
fields[2].value = 'My revised initial answer.';
fields[2].dispatchEvent({ type: 'input' });
assert.equal(elements.get('#before-context').textContent, fields[2].value);
assert.equal(JSON.parse(local.get(storageKey)).q3, fields[2].value);
fields[4].value = 'This is one sentence. This is a second one.';
fields[4].dispatchEvent({ type: 'input' });
assert.match(elements.get('#sentence-count').textContent, /^2 sentences/);
elements.get('#confirm-clear').click();
assert.deepEqual(Object.values(JSON.parse(local.get(storageKey))), ['', '', '', '', '']);
assert.equal(elements.get('#context').open, false);
assert.equal(fields[0].focused, true);
console.log('Checked student draft restoration, Q3-to-Q4 comparison, updating, sentence feedback and start-fresh.');

const ids = ['q1', 'q2', 'q3', 'q4', 'q5', 'response'];
const newFields = ids.map(id => ({ id, name: id, value: '', handlers: {},
  addEventListener(type, listener) { this.handlers[type] = listener; },
  dispatchEvent(event) { this.handlers[event.type]?.(); }, focus() { this.focused = true; },
}));
const earlierPanel = { hidden: true };
const earlierAnswer = { dataset: { compareNote: 'q1' }, closest: () => earlierPanel };
const noClip = new Map(newFields.map(field => [field.id, field]));
noClip.set('sentence-count', {});
noClip.set('save-indicator', {});
noClip.set('confirm-clear', { addEventListener(type, listener) { this[type] = listener; } });
noClip.set('clear-notes', { open: true });
const noClipStorage = new Map();
runInNewContext(await readFile(new URL('pilot-notes.js', moduleDir), 'utf8'), {
  document: {
    body: { dataset: { moduleId: '37' } },
    getElementById: id => noClip.get(id),
    querySelector: key => key === '[data-pilot-note-preview]' ? { querySelectorAll: () => [] } : null,
    querySelectorAll: key => key === '[data-note]' ? newFields : [earlierAnswer],
  },
  localStorage: { getItem: key => noClipStorage.get(key), setItem: (key, value) => noClipStorage.set(key, value) },
  Event: class { constructor(type) { this.type = type; } },
});
assert.equal(earlierPanel.hidden, true);
newFields[0].value = 'I notice the regular spacing before I notice the words.';
newFields[0].dispatchEvent({ type: 'input' });
assert.equal(earlierPanel.hidden, false);
assert.equal(earlierAnswer.textContent, newFields[0].value);
assert.equal(noClipStorage.get('seminar-schools-lesson-37-v1/q1'), newFields[0].value);
newFields[5].value = 'First sentence. Second sentence.';
newFields[5].dispatchEvent({ type: 'input' });
assert.equal(noClip.get('sentence-count').textContent, '2 sentences · Minimum 6');
noClip.get('confirm-clear').click();
assert.equal(earlierPanel.hidden, true);
assert.equal(newFields[0].focused, true);
console.log('Checked a reading-only visit, optional earlier-answer display, sentence counting and shared-device clearing.');

const qr = await readFile(new URL('assets/qr/module-43.png', moduleDir));
globalThis.location = { pathname: '/modules/43/' };
globalThis.fetch = async url => {
  assert.match(String(url), /\/assets\/qr\/module-43\.png$/);
  return new Response(qr, { headers: { 'content-type': 'image/png' } });
};
const { createPdf } = await import(new URL('1/export-pdf.js', moduleDir));
const { createWord } = await import(new URL('1/export-word.js', moduleDir));
const content = { title: 'Look at a painting', sections: [{ title: 'Your notes', items: [{ prompt: 'Q3', answer: oldJudgment }] }] };
const pdf = Buffer.from(await (await createPdf(content)).arrayBuffer());
assert.equal(pdf.toString('ascii', 0, 5), '%PDF-');
const { PDFDocument, PDFDict, PDFName } = await import(new URL('1/vendor/pdf-lib.esm.min.js', moduleDir));
const parsedPdf = await PDFDocument.load(pdf);
const destinations = parsedPdf.getPages().flatMap(page => {
  const annotations = page.node.Annots();
  if (!annotations) return [];
  return Array.from({ length: annotations.size() }, (_, i) =>
    annotations.lookup(i, PDFDict).lookup(PDFName.of('A'), PDFDict).lookup(PDFName.of('URI')).decodeText());
});
assert.ok(destinations.includes('https://seminarschools.com/modules/43/'));
const word = Buffer.from(await (await createWord(content)).arrayBuffer());
assert.equal(word.toString('ascii', 0, 2), 'PK');
assert.ok(word.includes(Buffer.from('word/document.xml')));
console.log('Generated a notes PDF and Word file with the new module address and QR asset.');
