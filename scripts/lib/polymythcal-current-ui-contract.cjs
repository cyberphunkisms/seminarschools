'use strict';
const assert=require('node:assert/strict');
function tags(html,tagName,attrs={}){
 const masked=html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,x=>' '.repeat(x.length));
 return [...masked.matchAll(new RegExp('<'+tagName+'\\b[^>]*>','gi'))].filter(m=>{
  const dict=Object.create(null);
  for(const a of m[0].matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))dict[a[1].toLowerCase()]=a[2]??a[3]??a[4]??true;
  return Object.entries(attrs).every(([key,value])=>key==='classToken'
    ? typeof dict.class==='string'&&dict.class.split(/\s+/).includes(value)
    : dict[key]===value);
 });
}
function one(html,tagName,attrs){return tags(html,tagName,attrs).length===1}
function closedDetail(html,className){const m=tags(html,'details',{classToken:className});return m.length===1&&!/\sopen(?:\s|=|>)/i.test(m[0][0]);}
function mainHierarchy(html){
 const more=tags(html,'details',{classToken:'pmd-more'}),popular=tags(html,'nav',{classToken:'pmd-popular'}),search=tags(html,'input',{id:'pmdSearch'}),drawer=tags(html,'details',{id:'pmdFilterDrawer'}),results=tags(html,'section',{id:'pmdResults'});
 if([more,popular,search,drawer,results].some(m=>m.length!==1)||!closedDetail(html,'pmd-more'))return false;
 let depth=0,end=-1;
 for(const e of html.slice(more[0].index).matchAll(/<\/?details\b[^>]*>/gi)){
  depth+=e[0].startsWith('</')?-1:1;
  if(depth===0){end=more[0].index+e.index+e[0].length;break;}
 }
 return more[0].index<popular[0].index&&popular[0].index<end&&end<=search[0].index&&search[0].index<drawer[0].index&&drawer[0].index<results[0].index;
}
function exactControls(){
 assert(one('<section class="pmd-search-panel pdc" aria-labelledby="pmdSearchLabel">','section',{classToken:'pmd-search-panel','aria-labelledby':'pmdSearchLabel'}));
 assert(!one('<section class="fake-pmd-search-panel" aria-labelledby="pmdSearchLabel">','section',{classToken:'pmd-search-panel','aria-labelledby':'pmdSearchLabel'}));
 assert(!one('<div class="pmd-search-panel" aria-labelledby="pmdSearchLabel">','section',{classToken:'pmd-search-panel','aria-labelledby':'pmdSearchLabel'}));
 assert(!one('<section class="pmd-search-panel" aria-labelledby="wrong">','section',{classToken:'pmd-search-panel','aria-labelledby':'pmdSearchLabel'}));
 assert(closedDetail('<details class="pmd-more pd5"><summary>More</summary></details>','pmd-more'));
 assert(!closedDetail('<details open class="pmd-more"><summary>More</summary></details>','pmd-more'));
 const good='<details class="pmd-more"><details class="pmd-focused"><nav class="pmd-popular"></nav></details></details><input id="pmdSearch"><details id="pmdFilterDrawer"></details><section id="pmdResults"></section>';
 assert(mainHierarchy(good));
 assert(!mainHierarchy(good.replace('<input id="pmdSearch">','').replace('<details class="pmd-more">','<input id="pmdSearch"><details class="pmd-more">')));
 return 8;
}
module.exports={tags,one,closedDetail,mainHierarchy,exactControls};
