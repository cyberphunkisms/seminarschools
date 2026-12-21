'use strict';
// The deployed site is prebuilt. Use the shared assets from its rendered home
// page, without requiring the full source site's data and artwork directories.
const fs = require('node:fs');
const path = require('node:path');
const { geometryKeyForRelativeHtmlPath, geometrySeedForKey } =
  require('../../scripts/lib/geometry-asset-version.js');
const root = path.resolve(process.argv[2]);
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const assets = ['/css/alive.css','/js/mandala.js','/js/indra.js'];
const routes = [
  ['gif/index.html', 'resource-catalog', 'relation movement', 'overview', '0.115'],
  ['gif/jimcathy/index.html', 'publication', 'relation return', 'reading', '0.130'],
];
for (const [name, type, role, motion, intensity] of routes) {
  const file = path.join(root, name);
  const key = geometryKeyForRelativeHtmlPath(name);
  const seed = geometrySeedForKey(key);
  let html = fs.readFileSync(file, 'utf8');
  const body = html.match(/<body\b[^>]*>/i)?.[0] || '';
  if (!body.includes('class="looproom"') || !body.includes('data-geometry-key="'+key+'"') ||
      !body.includes('data-geometry-seed="'+seed+'"') || !html.includes('/gif/player.js')) {
    throw new Error('Unexpected gallery markup in '+name);
  }
  const classified = body.replace(/\sdata-(?:route-type|geometry-role)="[^"]*"/g, '')
    .replace('<body ', '<body data-route-type="'+type+'" data-geometry-role="'+role+'" ')
    .replace(/data-indra-intensity="[^"]*"/, 'data-indra-intensity="'+intensity+'"')
    .replace(/data-indra-fade-source="[^"]*"/, 'data-indra-fade-source="page"')
    .replace(/data-geometry-motion-preset="[^"]*"/, 'data-geometry-motion-preset="'+motion+'"');
  html = html.replace(body, classified);
  for (const asset of assets) {
    const found = home.split('"').find(s => s.startsWith(asset+'?v=sha256-'));
    if (found && /^\?v=sha256-[a-f0-9]{12}$/.test(found.slice(asset.length))) {
      html = html.replace('"'+asset+'"', '"'+found+'"');
    }
  }
  fs.writeFileSync(file, html);
}
