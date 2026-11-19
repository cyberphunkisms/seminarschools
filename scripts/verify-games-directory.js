#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),catalog=JSON.parse(read('games/catalog.json')),model=JSON.parse(read('dominusmundi/mindmap/graph/model.json'));
const records=new Set(Object.values(model).filter(Array.isArray).flatMap(xs=>xs.map(x=>x.id))),seen=new Set();let linkCount=0;
function target(url){const u=new URL(url,'https://seminarschools.com');if(u.origin!=='https://seminarschools.com')return;const rel=decodeURIComponent(u.pathname).replace(/^\//,'');const file=rel.endsWith('/')?rel+'index.html':rel||'index.html';assert(fs.existsSync(path.join(root,file)),'Missing route '+url);if(u.hash&&u.pathname==='/dominusmundi/mindmap/'){const q=new URLSearchParams(u.hash.slice(1));if(q.has('node'))assert(records.has(q.get('node')),'Missing map record '+url);}else if(u.hash){const hash=decodeURIComponent(u.hash.slice(1)),text=read(file);assert(text.includes('id="'+hash+'"')||text.includes("id:'"+hash+"'")||text.includes('"id": "'+hash+'"'),'Missing fragment '+url);}linkCount++;}
const variants=catalog.games.flatMap(game=>(game.variants||[]).map(variant=>{assert.equal(variant.parent_game,game.id);return variant;}));
const campaigns=catalog.games.flatMap(game=>(game.campaigns||[]).map(campaign=>{assert.equal(campaign.parent_game,game.id);return campaign;}));
for(const g of [...catalog.games,...variants,...campaigns,...catalog.developing_projects.map(project=>({...project,source_paths:['data/project-catalogue/games.json']}))]){assert(!seen.has(g.id));seen.add(g.id);assert(g.status&&g.source_paths.length);target(g.url);for(const l of g.links)target(l.url);for(const p of g.source_paths)assert(fs.existsSync(path.join(root,p)),p);}
for(const p of catalog.in_development){assert(!seen.has(p.id));seen.add(p.id);assert.equal(p.status,'Original rules being recovered');assert(records.has(p.source_id));}
const categoryEntries=catalog.categories.flatMap(category=>category.entries);
assert.equal(catalog.categories.length,4);
assert.equal(categoryEntries.length,new Set(categoryEntries).size);
assert.deepEqual(new Set(categoryEntries),new Set([...seen].filter(id=>!campaigns.some(campaign=>campaign.id===id))));
assert.equal(campaigns.length,1);
assert.equal(campaigns[0].id,'scramble-for-africa');
assert.equal(campaigns[0].kind,'scenario');
assert.equal(campaigns[0].parent_game,'dominus-mundi');
assert.equal(variants.length,1);
assert.equal(variants[0].parent_game,'bookworm-burrows');
for(const scenario of variants[0].scenarios){
  assert.equal(scenario.parent_game,variants[0].id);
  target(scenario.url);
  for(const source of scenario.source_paths)assert(fs.existsSync(path.join(root,source)),source);
}
assert.equal(variants[0].preparation_rule,'/games/preparation.txt');
assert.deepEqual(catalog.in_development.find(game=>game.id==='kingdom-builders').related_games,['archipelagos','dominus-mundi']);
const bb=catalog.games.find(g=>g.id==='bookworm-burrows');for(const url of ['/bb/','/bookwormcard/','/bookwormcard/pdf/bookwormcard.pdf','/polymyth/dmboard/','/polymyth/modulecanon/','/polymyth/modulecanon/thank-you-maam/','/polymyth/campaigncodex/','/campaigns/','/bb/why/'])assert(bb.links.some(l=>l.url===url));
assert(catalog.games.find(g=>g.id==='archipelagos').url!==campaigns.find(g=>g.id==='scramble-for-africa').url);
for(const p of ['bb/index.html','Archipelagos/index.html','aitr/index.html','polymyth/bookwormburrows/index.html','polymyth/modulecanon/index.html','polymyth/campaigncodex/index.html','campaigns/index.html','dominusmundi/mindmap/index.html']){const text=read(p);assert.equal((text.match(/id="games-directory-return"/g)||[]).length,1,p);assert(text.includes('href="/games/"'));}
assert(read('js/footer.js').includes("['Games', '/games/']"));assert(read('teacherresources/index.html').includes('id="seminar-schools-games"'));
for(const route of ['/games/','/games/bbmb/','/games/bbmb/scenarios/plane-crash-island/','/games/scramble-for-africa/','/dominusmundi/','/dominusmundi/mindmap/']){assert(read('sitemap.xml').includes('<loc>https://seminarschools.com'+route+'</loc>'));const p=route.slice(1)+'index.html',h=read(p);assert(h.includes('https://seminarschools.com'+route));assert(h.includes('/css/alive.css'));assert(h.includes('/js/mandala.js'));assert(h.includes('/js/indra.js'));assert(h.includes('/js/footer.js'));}
const result={status:'passed',available_game_entries:catalog.games.length,variants:variants.length,campaign_entries:campaigns.length,named_unrecovered_games:catalog.in_development.length,internal_link_targets_checked:linkCount,bb_branch_links:bb.links.length,scope:'Directory, source routes, exact fragments, BB ownership and reciprocal navigation. No earlier 68-game-bank completeness claim.'};fs.writeFileSync(path.join(root,'data/dominusmundi/games-directory-checks.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
