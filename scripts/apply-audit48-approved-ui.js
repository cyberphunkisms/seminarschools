#!/usr/bin/env node
'use strict';

/**
 * Apply the current successor to the Audit 43 UI through the repository-walk
 * policy. The frozen applicator is historical evidence and is not run here.
 * Active builds must not enter transient or generated trees.
 */
const fs = require('fs');
const {
  isGeneratedDependencyDirectory,
} = require('./repository-walk-policy');

const originalReadDir = fs.readdirSync;
fs.readdirSync = function filteredReadDir(directory, options) {
  const entries = originalReadDir.call(fs, directory, options);
  if (!options || typeof options !== 'object' || !options.withFileTypes) {
    return entries;
  }
  return entries.filter(entry => (
    !entry.isDirectory() || !isGeneratedDependencyDirectory(entry.name)
  ));
};

try {
  require('./apply-current-shared-ui');
} finally {
  fs.readdirSync = originalReadDir;
}

// Keep the finder aligned with its detail pages after the shared UI sheet is
// reinserted. The opt-out must follow that sheet in the CSS cascade.
const teacherFile = require('path').resolve(__dirname, '../teacherresources/index.html');
const teacherBefore = fs.readFileSync(teacherFile, 'utf8');
const teacherTransition = '<style data-teacherresources-transition="none">@view-transition{navigation:none}</style>';
const uiSheet = '<link rel="stylesheet" href="/css/audit43-approved.css?v=20260725-audit43">';
const teacherAfter = teacherBefore
  .replace(/<style(?: data-teacherresources-transition="none")?>@view-transition\{navigation:none\}<\/style>[ \t]*(?:\r?\n)?/g, '')
  .replace(uiSheet, uiSheet + '\n' + teacherTransition);
if (teacherAfter !== teacherBefore) fs.writeFileSync(teacherFile, teacherAfter);

// Newly recovered public routes use the same transition layer.
const path = require('path');
const { sourceHtmlDocuments } = require('./lib/source-html-inventory');
for (const row of sourceHtmlDocuments(path.resolve(__dirname, '..'))) {
  // Match the inventory's portable route before resolving a native Windows path.
  const relative = typeof row === 'string' ? row : row.relative;
  if (!/^(projects|rome|maps)\//.test(relative)) continue;
  const file = path.resolve(__dirname, '..', relative);
  let html = fs.readFileSync(file, 'utf8');
  if (/href=["']\/css\/audit43-approved\.css/.test(html)) continue;
  html = html.replace(/<\/head>/i, uiSheet + '\n</head>');
  fs.writeFileSync(file, html);
}
