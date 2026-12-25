'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const validDate=s=>{const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s};
function validate(root){
 const id=fs.readFileSync(path.join(root,'RELEASE_ID.txt'),'utf8').trim(),m=JSON.parse(fs.readFileSync(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
 const match=id.match(/^seminar-schools-complete-(\d{4}-\d{2}-\d{2})$/)||id.match(/^(\d{4}-\d{2}-\d{2})-[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
 assert(match&&validDate(match[1]),'Release identifier malformed: '+id);
 assert.equal(m.release_id,id,'Release identifier does not match manifest');return id;
}
module.exports={validate};
