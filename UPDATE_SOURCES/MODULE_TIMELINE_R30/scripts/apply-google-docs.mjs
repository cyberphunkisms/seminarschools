import assert from 'node:assert/strict';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const handler = 'netlify/functions/tutoring-modules.mjs';
const moduleAsset = 'private-modules/assets/google-docs.js';
const packageRoot = fileURLToPath(new URL('../', import.meta.url));

function replaceOnce(input, before, after, path) {
  if (input.includes(after)) return input;
  assert.equal(input.split(before).length, 2, `Reconcile the Google Docs integration marker in ${path}`);
  return input.replace(before, () => after);
}

function mergeExports(input, file, { importPath, notesBuilder, copyControl, formFields }) {
  const before = `import { copyNotes, downloadNotes } from '${importPath}note-files.js';`;
  const after = `import { copyNotes, downloadNotes, googleDocsArticle } from '${importPath}note-files.js';\n` +
    `import { addGoogleDocsExport } from '${importPath}google-docs.js';`;
  const integration = `\nvoid addGoogleDocsExport({
  copyButton: ${copyControl}.find((button) => button.dataset.export === 'copy'),
  fields: ${formFields},
  status,
  makeNotes: ${notesBuilder},
  makeArticle: googleDocsArticle,
});\n`;
  const output = replaceOnce(input, before, after, file);
  return output.includes(integration) ? output : `${output.trimEnd()}\n${integration}`;
}

const buildSettings = `function googleDocsSettings(url) {
  const clientId = process.env.MODULES_GOOGLE_DOCS_CLIENT_ID ?? '';
  const approvedOrigin = process.env.MODULES_GOOGLE_DOCS_ORIGIN ?? '';
  if (url.protocol !== 'https:' || url.origin !== approvedOrigin ||
      !/^[0-9]+-[a-zA-Z0-9_-]+\\.apps\\.googleusercontent\\.com$/.test(clientId)) return null;
  return { clientId, origin: url.origin };
}

`;
const configRoute = `  const docsSettings = googleDocsSettings(url);
  if (!isTimeline && resource === 'assets/google-docs-config.json') {
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(docsSettings ?? {}), {
      headers: { ...headers, 'Content-Type': contentTypes.get('.json') },
    });
  }

`;
const responseBefore = `    headers: { ...headers, 'Content-Type': contentTypes.get(extname(path)) ?? 'application/octet-stream' },`;
const responseAfter = `    headers: {
      ...headers,
      'Content-Type': contentTypes.get(extname(path)) ?? 'application/octet-stream',
      ...(docsSettings && /^[1-9]\\d*\\/index\\.html$/.test(path) && {
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      }),
    },`;

function configureHandler(content) {
  const exportStart = 'export default async function tutoringModules(request) {';
  const routeStart = "  const path = alias ? `${alias}/${filename || 'index.html'}` : isDirectory ? indexPath : actualPath;";
  content = replaceOnce(content, exportStart, `${buildSettings}${exportStart}`, handler);
  content = replaceOnce(content, routeStart, `${configRoute}${routeStart}`, handler);
  return replaceOnce(content, responseBefore, responseAfter, handler);
}

export async function applyGoogleDocs(root) {
  const shared = 'private-modules/assets/pilot-exports.js';
  const ran = 'private-modules/1/lesson-notes.js';
  const notes = 'private-modules/assets/note-files.js';
  const noteOutput = `
export function googleDocsArticle(notes) {
  const { article } = copyContent(notes);
  const footer = document.createElement('p');
  const link = document.createElement('a');
  link.href = seminarSchoolsUrl;
  link.textContent = 'Open the original lesson';
  footer.append(link);
  article.append(footer);
  return article;
}\n`;
  const files = await Promise.all([handler, shared, ran, notes].map((path) => readFile(resolve(root, path), 'utf8')));
  const asset = await readFile(resolve(packageRoot, moduleAsset), 'utf8');
  const destinations = [
    [handler, configureHandler(files[0])],
    [shared, mergeExports(files[1], shared, { importPath: './', notesBuilder: 'notes', copyControl: 'buttons', formFields: 'fields' })],
    [ran, mergeExports(files[2], ran, { importPath: '../assets/', notesBuilder: 'makeNotes', copyControl: 'controls', formFields: 'forms' })],
    [notes, files[3].includes(noteOutput) ? files[3] : `${files[3].trimEnd()}\n${noteOutput}`],
    [moduleAsset, asset],
  ];
  for (const [file, bytes] of destinations) {
    const path = resolve(root, file);
    await mkdir(dirname(path), { recursive: true });
    const temp = `${path}.r29-docs-tmp`;
    await writeFile(temp, bytes, { flag: 'wx' });
    await rename(temp, path);
  }
  return destinations.map(([path]) => path);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv.length, 3, 'Use: node scripts/apply-google-docs.mjs <module-work-directory>');
  console.log((await applyGoogleDocs(resolve(process.argv[2]))).join('\n'));
}
