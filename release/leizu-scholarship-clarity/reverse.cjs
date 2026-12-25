'use strict';
const assert=require('node:assert/strict'),C=require('./contract.json'),I=require('./inverse-contract.json');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const routes=Object.keys(C.locales).map(seg=>'leizu/'+(seg?seg+'/':'')+'index.html');
function reverse(rel,s){
 const seg=Object.keys(C.locales).find(seg=>rel==='leizu/'+(seg?seg+'/':'')+'index.html');assert(seg!==undefined);
 for(const k of Object.keys(C.maps)){
  const pat=new RegExp(String.raw`(["']${esc(k)}["']\s*:\s*)(["'])((?:\\.|(?!\2)[\s\S])*?)\2`,'g');
  let idx=0;s=s.replace(pat,(_,prefix,q,v)=>{assert.equal(q+v+q,C.maps[k][idx].new);return prefix+I[seg][k].maps[idx++]});assert.equal(idx,7);
  const visible=new RegExp(String.raw`(<([a-z][a-z0-9:-]*)\b(?=[^>]*\bdata-i18n=["']${esc(k)}["'])[^>]*>)([\s\S]*?)(</\2>)`,'gi');
  let count=0;s=s.replace(visible,(_,open,tag,body,close)=>{count++;assert.equal(body,C.visible[seg][k].new);return open+I[seg][k].visible+close});assert.equal(count,1);
 }
 if(seg){assert.equal(s.split(C.new_source_sha).length,2);s=s.replace(C.new_source_sha,C.old_source_sha)}
 return s;
}
module.exports={routes,reverse};
