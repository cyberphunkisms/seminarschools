#!/usr/bin/env node
'use strict';
// Structural accession verification. Source prose is not scholarly certified.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..'),rel='EDITABLE_MASTERS/LacanDictionary/lacandictionary.json';
const bytes=fs.readFileSync(path.join(root,rel)),j=JSON.parse(bytes),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(sha(bytes),'d783cbfc226c866f6722c869b0dfeb9da48d0b43709c852704aaee69cf7e8b9d');
assert.equal(j.schema,'seminarschools.lacandictionary.star.v1');
const es=new Map(j.entries.map(e=>[e.id,e])),as=new Map(j.source_articles.map(a=>[a.id,a]));
assert.equal(es.size,977);assert.equal(as.size,1021);assert.equal(es.size,j.entries.length);assert.equal(as.size,j.source_articles.length);
assert.equal(new Set(j.entries.map(e=>e.headword)).size,j.entries.length);
let bindings=0;
for(const e of es.values()){
 for(const aid of e.source_article_ids){assert(as.get(aid)?.entry_ids.includes(e.id));bindings++;}
 for(const eid of e.related_entry_ids)assert(es.has(eid));
 for(const redirect of e.source_redirects){assert(as.has(redirect.source_article_id));for(const eid of redirect.target_entry_ids)assert(es.has(eid));}
 for(const l of e.labels)for(const aid of l.source_article_ids)assert(as.has(aid));
}
assert.equal(bindings,1024);assert.equal(bindings,j.counts.source_article_term_bindings);
const assets=new Map(j.assets.map(a=>[a.id,a]));assert.equal(assets.size,3);
for(const a of assets.values()){
 const b=Buffer.from(a.data_base64,'base64');assert.equal(sha(b),a.sha256);assert.equal(b.subarray(0,5).toString(),'%PDF-');
 const s=j.sources.find(s=>s.id===a.source_id);assert(s);assert.equal(s.sha256,a.sha256);assert.equal(s.source_pdf_asset_id,a.id);
}
const counts={};
for(const a of as.values()){
 counts[a.source_id]=(counts[a.source_id]||0)+1;
 assert.equal(sha(a.fragments.map(f=>f.text).join('\n')),a.text_sha256,a.id);
 for(const eid of a.entry_ids)assert(es.get(eid)?.source_article_ids.includes(a.id));
 for(const f of a.facsimile_refs){const asset=assets.get(f.asset_id),s=j.sources.find(s=>s.id===asset?.source_id);assert(s&&f.pdf_page>=1&&f.pdf_page<=s.pdf_page_count);}
}
assert.deepEqual(counts,{evans:185,clero:40,neologisms:796});assert.deepEqual(counts,j.counts.source_articles_by_document);
assert.equal(j.verification.source_to_output.length,as.size);
for(const row of j.verification.source_to_output){const a=as.get(row.source_article_id);assert(a);assert.equal(row.text_sha256,a.text_sha256);assert.deepEqual(row.entry_ids,a.entry_ids);}
assert.equal(j.source_indexes.length,281);for(const row of j.source_indexes)for(const eid of row.target_entry_ids)assert(es.has(eid));
assert.equal(j.source_supplements.length,6);let rows=0;
for(const s of j.source_supplements){assert.equal(s.counted_as_main_dictionary_articles,false);assert.equal(sha(s.fragments.map(f=>f.text).join('\n')),s.text_sha256);rows+=s.items.length;for(const r of s.items)for(const eid of r.target_entry_ids)assert(es.has(eid));}
assert.equal(rows,258);assert.equal(rows,j.counts.supplementary_list_row_occurrences);
assert.equal(j.scope.translations_created,false);assert.equal(j.scope.definitions_synthesized,false);assert.equal(j.scope.published,false);
assert.equal(j.route.proposed,'/lacandictionary/');assert(j.route.status.includes('tentative'));
assert(!fs.existsSync(path.join(root,'public',rel)));assert(!fs.existsSync(path.join(root,'public/UPDATE_SOURCES/INTERPRETATION_SOURCE_2026-10-16.md')));
console.log(JSON.stringify({passed:true,term_records:es.size,source_articles:as.size,article_bindings:bindings,embedded_pdfs:assets.size,index_rows:281,supplementary_lists:6,supplementary_rows:rows,exact_master_sha256:sha(bytes),public_master_present:false,limits:j.verification.validation_limits},null,2));
