'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { PUBLIC_RELEASE_ASSET_PATHS } = require('./release-asset-identity');
const { epigraphPageKind, withPageEpigraph } = require('./page-epigraphs.mjs');

const governed = new Map(Object.entries(PUBLIC_RELEASE_ASSET_PATHS)
  .filter(([, output]) => output)
  .map(([source, output]) => [output, source]));

// Match the publisher's exact order: ordinary pages gain the governed
// quotation; explicitly governed mirrors are subsequently restored byte for byte.
function expectedPublicHtml(root, relative, sourceBytes) {
  const governedSource = governed.get(relative);
  if (governedSource) {
    return governedSource === relative
      ? sourceBytes : fs.readFileSync(path.join(root, governedSource));
  }
  const original = sourceBytes.toString('utf8');
  return epigraphPageKind(relative, original) === 'page'
    ? Buffer.from(withPageEpigraph(original, relative), 'utf8') : sourceBytes;
}
module.exports = { expectedPublicHtml };
