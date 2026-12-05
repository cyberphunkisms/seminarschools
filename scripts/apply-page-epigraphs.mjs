import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { epigraphPageKind, withPageEpigraph } from './lib/page-epigraphs.mjs';

const target = resolve(process.argv[2] ?? 'public');
const counts = { page: 0, star: 0, redirect: 0, verification: 0, fragment: 0 };
const ids = new Set();
function apply(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) {
      apply(file);
    } else if (entry.isFile() && /\.html?$/i.test(entry.name)) {
      const page = relative(target, file).split(sep).join('/');
      const original = readFileSync(file, 'utf8');
      const kind = epigraphPageKind(page, original);
      counts[kind]++;
      if (kind !== 'page') continue;
      const result = withPageEpigraph(original, page);
      const matches = Array.from(result.matchAll(/<figure[^>]*\bdata-page-epigraph="([^"]+)"/g));
      if (matches.length !== 1) throw new Error('Expected one citation on ' + page);
      ids.add(matches[0][1]);
      if (result !== original) writeFileSync(file, result);
    }
  }
}
mkdirSync(join(target, 'css'), { recursive: true });
copyFileSync(new URL('../css/page-epigraph.css', import.meta.url), join(target, 'css/page-epigraph.css'));
apply(target);
console.log(JSON.stringify({ ...counts, distinctStaticPassages: ids.size }));
