'use strict';
// Distinct build artifacts must not certify each other. The historical
// editable source projection is useful for portable authoring/scanner tests,
// but the Netlify production pipeline must validate the complete late
// publishers and their independently reviewed route ownership receipts.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function releaseArtifactProfile(root, selected = process.env.SS_RELEASE_ARTIFACT_PROFILE || 'native') {
  assert(['native','editable-authoring'].includes(selected), 'Unknown release artifact profile: ' + selected);
  const marker = JSON.parse(fs.readFileSync(path.join(root,'public/site-release.json'),'utf8'));
  const editableRelease = fs.readFileSync(path.join(root,'RELEASE_ID.txt'),'utf8').trim();
  const nativeRoutes = ['/bb/opening/','/bb/portal/','/bb/play/account/','/bb/library/'];
  const authoring = selected === 'editable-authoring';
  if (authoring) {
    assert(marker.release_id === editableRelease
      && !marker.layout_continuity && !marker.runtime_surface_continuity
      && !nativeRoutes.some(route => fs.existsSync(path.join(root,'public',route,'index.html'))),
      'Editable-authoring requires the distinct source projection, not a native production release');
  } else {
    assert(marker.release_id !== editableRelease && marker.layout_continuity && marker.runtime_surface_continuity,
      'Native release verification requires the assembled host artifact, not the editable projection');
  }
  return Object.freeze({ authoring, nativeRoutes, marker });
}
module.exports = {releaseArtifactProfile};
