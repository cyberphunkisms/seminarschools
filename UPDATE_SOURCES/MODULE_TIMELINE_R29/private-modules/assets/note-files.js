import { appendClipboardQr, seminarSchoolsUrl } from './export-brand.js';

function copyContent(notes) {
  const article = document.createElement('article');
  const lines = [];
  const add = (tag, text) => {
    const node = document.createElement(tag);
    for (const [index, line] of text.split(/\r\n|\r|\n/).entries()) {
      if (index) node.append(document.createElement('br'));
      node.append(line);
    }
    article.append(node);
    lines.push(text);
  };

  add('h1', notes.title);
  for (const section of notes.sections) {
    if (section.title) add('h2', section.title);
    for (const { prompt, answer } of section.items) {
      add('strong', prompt);
      add('p', answer);
    }
    for (const { label, url } of section.links ?? []) {
      const a = document.createElement('a');
      a.textContent = label;
      a.href = url;
      const p = document.createElement('p');
      p.append(a);
      article.append(p);
      lines.push(`${label}\n${url}`);
    }
  }
  lines.push(seminarSchoolsUrl);
  return { article, plain: lines.join('\n\n') };
}

export async function copyNotes(notes, fallback, fallbackText) {
  const { article, plain } = copyContent(notes);
  try {
    if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') {
      throw new Error('Rich copy is unavailable.');
    }
    const rich = appendClipboardQr(article).then(() => new Blob([article.outerHTML], { type: 'text/html' }));
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': rich,
      'text/plain': new Blob([plain], { type: 'text/plain' }),
    })]);
    return 'Notes copied.';
  } catch {
    try {
      await navigator.clipboard.writeText(plain);
      return 'Notes copied as text.';
    } catch {
      fallbackText.textContent = plain;
      fallback.hidden = false;
      fallbackText.focus();
      const range = document.createRange();
      range.selectNodeContents(fallbackText);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return 'Copy the selected text into your notebook.';
    }
  }
}

export function downloadNotes(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function googleDocsArticle(notes) {
  const { article } = copyContent(notes);
  const footer = document.createElement('p');
  const link = document.createElement('a');
  link.href = seminarSchoolsUrl;
  link.textContent = 'Open the original lesson';
  footer.append(link);
  article.append(footer);
  return article;
}
