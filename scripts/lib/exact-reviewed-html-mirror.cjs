'use strict';
// Build intentionally adds a reviewed epigraph to qualifying public pages.
// Equality remains byte-exact against the owning renderer; no normalization
// or ignored content, and any other mutation fails.
const fs=require('node:fs'),path=require('node:path');
function exactReviewedHtmlMirror(root,relative){
  if(typeof relative!=='string'||!relative.endsWith('.html')||relative.includes('\\')||relative.split('/').some(x=>!x||x==='.'||x==='..'))return false;
  const sourceFile=path.join(root,relative),publicFile=path.join(root,'public',relative);
  if(!fs.existsSync(sourceFile)||!fs.existsSync(publicFile))return false;
  const source=fs.readFileSync(sourceFile),published=fs.readFileSync(publicFile);
  if(source.equals(published))return true;
  const {epigraphPageKind,withPageEpigraph}=require('./page-epigraphs.mjs');
  const html=source.toString('utf8');
  return epigraphPageKind(relative,html)==='page'&&Buffer.from(withPageEpigraph(html,relative),'utf8').equals(published);
}
module.exports={exactReviewedHtmlMirror};
