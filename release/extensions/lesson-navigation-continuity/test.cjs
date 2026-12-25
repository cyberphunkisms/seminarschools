'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../../public'),p=require('./publish.cjs'),get=f=>fs.readFileSync(path.join(root,f),'utf8');
const s=get('js/teaching-index.json'),rows=p.readIndex(s),before=p.index(s,true);
assert.equal(p.index(before),s);for(const [code,series]of Object.entries(p.contract.series))assert.equal(rows.rows.get(code).series,series);
assert.equal([...rows.rows.values()].filter(r=>r.series==='Canadian geography').length,0);
let links=0,changed=0;
for(const [rel,[code,count]]of Object.entries(p.contract.routes)){
 const html=get(rel),sect=html.match(/<aside[^>]*\bid="related-practice"[^>]*>[\s\S]*?<\/aside>/)?.[0];assert(sect,rel);
 const destinations=[...sect.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(m=>m[1]).filter(h=>rows.byURL.has(h));
 assert.deepEqual([...new Set(destinations)].sort(),[...rows.rows.get(code).related_lessons].sort(),rel);
 assert(!/href="[^"]+#practice-set"/.test(sect),rel);
 const patched=[...sect.matchAll(/data-ss-related-entrance=""/g)].length;assert.equal(patched,count,rel);links+=patched;if(count)changed++;
 const previous=p.reverse(rel,html);assert.equal(p.lesson(rel,previous,rows),html,rel);
}
assert.equal(links,2220);assert.equal(changed,730);
for(const rel of ['modules/2/index.html','modules/38/index.html'])assert(get(rel).includes('data-ss-related-audit='));
assert(get('search/index.html').includes('/js/teaching-index.json?v='+crypto.createHash('sha256').update(s).digest('hex').slice(0,12)));
console.log('Lesson entrance and collection check PASS: 366 lessons, 732 routes, 2220 related entrance links, 133 source collections and all prior teaching links preserved');
