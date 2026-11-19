'use strict';
const fs=require('node:fs'),path=require('node:path');
const {isGeneratedDependencyDirectory}=require('./repository-walk-policy');
const {SITEWIDE_KEYBOARD_VERSION}=require('./lib/sitewide-keyboard-version');
const {geometryExemptionForRelativeHtmlPath}=require('./apply-visible-geometry');
const ROOT=path.resolve(__dirname,'..');
const tag=`<script defer src="/js/site-keyboard-enhancements.js?v=${SITEWIDE_KEYBOARD_VERSION}"></script>`;
let changed=0;
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  if(['.git','.netlify','public','fixtures'].includes(item.name)||isGeneratedDependencyDirectory(item.name))continue;
  const file=path.join(dir,item.name);
  if(item.isDirectory()){walk(file);continue;}
  if(!item.isFile()||!item.name.endsWith('.html')||/^google[0-9a-f]+\.html$/.test(item.name))continue;
  const relative=path.relative(ROOT,file).replaceAll('\\','/');
  if(geometryExemptionForRelativeHtmlPath(relative))continue;
  const original=fs.readFileSync(file,'utf8');
  if(original.includes('site-keyboard-enhancements.js')||!original.includes('</body>')||/<meta[^>]+http-equiv=["']refresh["']/i.test(original))continue;
  const prior=fs.statSync(file);
  fs.writeFileSync(file,original.replace('</body>',tag+'\n</body>'));
  if(prior.mtimeMs>Date.now()+60000)fs.utimesSync(file,prior.atime,new Date(prior.mtimeMs+2000));
  changed++;
}}
walk(ROOT);console.log('SITE-WIDE KEYBOARD LINKS applied to '+changed+' source pages.');
