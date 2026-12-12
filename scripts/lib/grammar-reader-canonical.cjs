'use strict';

// Workbook readers generated before metadata hygiene name the directory
// index.html explicitly. The canonical public route is its own directory.
// Neither a non-reader route nor any other target is an accepted alias.
function grammarReaderDirectoryCanonical(relative, href) {
  if (!/^grammarlogic\/pages\/[A-Za-z0-9.-]+\/index\.html$/.test(relative)) return null;
  const legacy = 'https://seminarschools.com/' + relative;
  return href === legacy ? legacy.slice(0, -'index.html'.length) : null;
}

module.exports = {grammarReaderDirectoryCanonical};
