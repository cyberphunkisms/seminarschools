#!/usr/bin/env node
'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..');
const {resourceAccess,resourceDescription}=require('./build-search-pages');
const data=JSON.parse(fs.readFileSync(path.join(ROOT,'teacherresources/resources-data.json')));
const entries=data.groups.flatMap(g=>g.categories.flatMap(c=>c.entries));
assert.equal(entries.length,648);
const counts={};
for(const entry of entries){const a=resourceAccess(entry);counts[a.value]=(counts[a.value]||0)+1;assert.ok(a.label);if(a.source_url){assert.ok(a.note);assert.ok(a.value.startsWith('publisher-'));}}
assert.equal(resourceAccess({url:'https://www.gutenberg.org/ebooks/45',format:'gutenberg-text'}).value,'publisher-free');
assert.equal(resourceAccess({url:'https://www.gutenberg.org.evil.example/ebooks/45',host:'gutenberg.org',format:'gutenberg-text'}).value,'unknown');
assert.equal(resourceAccess({url:'https://www.gutenberg.org/unrelated',format:'gutenberg-text'}).value,'unknown');
assert.equal(resourceAccess({url:'https://openstax.org/books/biology-2e/pages/preface',format:'openstax-book'}).value,'publisher-free');
assert.equal(resourceAccess({url:'https://www.inquirygroup.org/history-lessons/example',format:'lesson-page'}).value,'publisher-account');
assert.equal(resourceAccess({url:'https://archive.org/details/example',format:'full-book'}).value,'publisher-variable');
assert.equal(resourceAccess({url:'https://www.gutenberg.org/ebooks/45',format:'gutenberg-text',access:'unavailable'}).value,'unavailable');
assert.equal(resourceAccess({url:'/teacherresources/nonexistent-file.pdf'}).value,'unknown');
assert.ok(!resourceDescription({grade:'all',format:'lesson-page'}, {},{},data).includes('Multi-grade'));
// Preserve the actual accepted direct and unavailable identifiers, not just
// an obsolete aggregate. Inferred local access must resolve to an included
// file in both editable and final public trees; a recorded external label
// is not a fresh check of the publisher's access conditions.
const direct=entries.filter(e=>resourceAccess(e).value==='direct');
const requiredDirect=['TR-0085','TR-0086',...Array.from({length:10},(_,i)=>'TR-'+String(131+i).padStart(4,'0')),'TR-0232','TR-0233','TR-0645','TR-0646','TR-0647','TR-0648'];
for(const id of requiredDirect)assert(direct.some(e=>e.id===id),'Previously direct resource missing: '+id);
assert.deepEqual(entries.filter(e=>resourceAccess(e).value==='unavailable').map(e=>e.id).sort(),['TR-0032','TR-0033','TR-0076','TR-0236']);
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
for(const e of direct){
 const u=new URL(e.url,'https://seminarschools.com');
 if(u.origin!=='https://seminarschools.com'){assert.equal(e.access,'direct','External direct label must be explicit: '+e.id);continue;}
 const relative=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');
 const source=path.join(ROOT,relative),published=path.join(ROOT,'public',relative);
 assert(fs.statSync(source).isFile(),'Missing local source '+e.id);
 assert(fs.statSync(published).isFile(),'Missing public source '+e.id);
 if(u.pathname.endsWith('.pdf'))assert.equal(sha(source),sha(published),'Public resource PDF bytes differ '+e.id);
}
assert.equal(direct.find(e=>e.id==='TR-0645').url,'/teacherresources/files/Pigeon_Monologues_Modular_Color_and_BW.pdf');
assert.equal(counts.unavailable,4);
const report={schema:'teacher-resource-metadata-coverage-v1',status:'passed',resources:entries.length,access_counts:counts,publisher_policy_records:Object.entries(counts).filter(([k])=>k.startsWith('publisher-')).reduce((n,[k,v])=>n+v,0),curriculum_unrecorded:entries.filter(e=>!e.curriculum).length,grade_unspecified:entries.filter(e=>!e.grade||e.grade==='all').length,item_level_external_review_completed:false};
fs.writeFileSync(path.join(ROOT,'scripts/reports/teacher-resource-metadata-coverage-20260928.json'),JSON.stringify(report,null,2)+'\n');
console.log('TEACHER METADATA CHECK PASSED '+JSON.stringify(report));
