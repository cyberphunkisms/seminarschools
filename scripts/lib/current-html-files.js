'use strict';
const fs=require('node:fs'),path=require('node:path');
const {sourceHtmlDocuments}=require('./source-html-inventory');
function currentHtmlFiles(root,{controls=true,verification=true}={}){
 const names=sourceHtmlDocuments(root);
 names.push(...require('./reviewed-ap-gallery.cjs').pages);
 if(controls&&fs.existsSync(path.join(root,'dashboard/index.html')))names.push('dashboard/index.html');
 if(verification)for(const name of fs.readdirSync(root))if(/^google.*\.html$/i.test(name)&&fs.statSync(path.join(root,name)).isFile())names.push(name);
 return [...new Set(names)].sort().map(name=>path.join(root,name));
}
module.exports={currentHtmlFiles};
