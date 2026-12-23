#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),terser=require('terser');
const cssCompiler=require('./lib/polymythcal-compact-css.cjs');
const ROOT=path.resolve(__dirname,'..');
const VERSION='5.39.0';
if(require('terser/package.json').version!==VERSION)throw Error('Unexpected Polymythcal minifier version');
const appPath='js/polymythcal-discovery.js',deliveryPath='js/polymythcal-discovery.min.js';
const focus=['writingclub','writingkids','writingjuniors','writingteens','writinggrads','university','philosophy','humanities','cfps','lectures','fellowships'];
const read=k=>fs.readFileSync(path.join(ROOT,k),'utf8');
const reserved=['bindEvents', 'renderAll', 'scheduleClockRefresh', 'loadData', 'dataReady', 'loadFailed', 'payload', 'events', 'state', 'normalizeEvent', 'eventActions', 'eventCard', 'calendarMonth', 'clearFilters', 'optionCount', 'axisMarkup', 'taxonomyFromPayload', 'renderCommonFilters', 'readStateFromUrl', 'routeScope', 'eventPasses', 'eventMatchesDate', 'routeMatches', 'CORE', 'eventOccursOnDay', 'isDateRange', 'dayInSelectedWindow', 'detailHref', 'rangeList', 'renderList', 'renderCalendar', 'calendarMonthEvents', 'dayValue', 'buildResultGroups', 'filteredEvents', 'resultGroups', 'activeToday', 'axes', 'renderOption', 'eventDescription', 'promptMarkup', 'displayTime'];
const generic=['','fr/'].flatMap(locale=>['','research/','monitoring/'].map(role=>({rel:'polymythseminars/'+locale+role+'index.html',surface:role?role.slice(0,-1):'main'})));
function syncShell(html, rel, surface, version, slug=null){
 const source=surface==='monitoring'?'watchlist':'browse';
 const sourceMark='data-pmd-source="/polymythseminars/'+source+'.json"';
 if(html.split(sourceMark).length!==2||!html.includes('data-pm-app="discovery-v2"')||
    (slug&&!html.includes('data-pm-route="'+slug+'"'))||!html.includes('data-pmd-surface="'+surface+'"'))throw Error('Unexpected calendar source: '+rel);
 const key=surface==='monitoring'?'data-pmd-watch-transport':'data-pmd-browse-transport';
 const opposite=surface==='monitoring'?'data-pmd-browse-transport':'data-pmd-watch-transport';
 const compact=key+'="/polymythseminars/'+(surface==='monitoring'?'watchlist-compact-v3':'browse-compact-v2')+'.json"';
 if(html.includes(opposite+'=')||(html.includes(key+'=')&&!html.includes(compact)))throw Error('Unexpected calendar transport: '+rel);
 if(!html.includes(compact))html=html.replace(sourceMark,sourceMark+' '+compact);
 const assets=[['js/polymythcal-discovery-core.js','js/polymythcal-discovery-core.js'],['js/polymythcal-policy.js','js/polymythcal-policy.js'],['css/polymythcal-discovery.css','css/polymythcal-discovery.min.css'],['js/polymythcal-discovery.js','js/polymythcal-discovery.min.js']];
 for(const [source,target] of assets){
  const esc=x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=new RegExp('((?:src|href)="/)(?:'+[...new Set([source,target])].map(esc).join('|')+')(?:\\?v=[^"]*)?(")','g');
  if([...html.matchAll(pattern)].length!==1)throw Error('Unexpected calendar asset '+source+' '+rel);
  html=html.replace(pattern,(_,a,b)=>a+target+'?v='+version+b);
 }
 return cssCompiler.aliasMarkup(html);
}
const method=['polymythseminars/method/index.html','polymythseminars/fr/method/index.html'];
function syncMethod(html,version){const pattern=/(href="\/css\/polymythcal-discovery)(?:\.min)?\.css(?:\?v=[^"]*)?(" )?/g; if(!html.includes('pmd-method')||[...html.matchAll(pattern)].length!==1)throw Error('Unexpected calendar method stylesheet'); return cssCompiler.aliasMarkup(html.replace(/href="\/css\/polymythcal-discovery(?:\.min)?\.css(?:\?v=[^"]*)?"/,'href="/css/polymythcal-discovery.min.css?v='+version+'"'));}
async function main(){
 const check=process.argv.includes('--check');
 const release=JSON.parse(read('RELEASE_MANIFEST.json'));
 const version=String(release.polymythcal_discovery_asset_version||'');
 if(version!=='20261223-discovery-v12')throw Error('Calendar asset version is stale; run the canonical source build before publication');
 const source=read(appPath);
 const cssSource=read('css/polymythcal-discovery.css');
 const shared=['css/alive.css','css/audit43-approved.css','css/audit45-localization.css','css/calm-ux.css','css/polymythcal-features.css','css/site-wide-type-zoom.css','css/theme.css','js/footer.js','js/indra.js','js/mandala.js','js/polymythcal-discovery-core.js','js/polymythcal-features.js','js/polymythcal-policy.js','js/site-keyboard-enhancements.js','js/theme-init.js','js/theme.js'];
 const routeFiles=[...generic.map(x=>x.rel),...focus.map(x=>x+'/index.html'),...method];
 cssCompiler.assertDeadUnreferenced([[appPath,source],...shared.concat(routeFiles).map(k=>[k,read(k)])]);
 cssCompiler.assertSharedSafe(shared.map(k=>[k,read(k)]));
 const css=cssCompiler.compileCss(cssSource);
 const aliased=cssCompiler.aliasApp(source);
 const response=await terser.minify(aliased,{compress:false,mangle:{toplevel:false,reserved},format:{comments:/^!/,ascii_only:false}});
 if(typeof response.code!=='string')throw Error('No generated browser controller');
 const compiled=response.code+'\n';
 if(Buffer.byteLength(compiled)>100000)throw Error('Calendar browser controller exceeds 100 KB raw budget');
 // Generate the entire plan before mutating anything, retaining the old readable source as fallback.
 const plan=[[deliveryPath,compiled],['css/polymythcal-discovery.min.css',css.compact],...generic.map(({rel,surface})=>[rel,syncShell(read(rel),rel,surface,version)]),...focus.map(slug=>{const rel=slug+'/index.html';return [rel,syncShell(read(rel),rel,'main',version,slug)]}),...method.map(rel=>[rel,syncMethod(read(rel),version)])];
 const refresh=plan.filter(([k,v])=>!fs.existsSync(path.join(ROOT,k))||read(k)!==v);
 if(check&&refresh.length)throw Error('Stale compact calendar assets: '+refresh.map(([k])=>k).join(', '));
 for(const [k,v] of refresh)fs.writeFileSync(path.join(ROOT,k),v,'utf8');
 const h=s=>crypto.createHash('sha256').update(s).digest('hex');
 console.log(JSON.stringify({sourceBytes:Buffer.byteLength(source),transportBytes:Buffer.byteLength(compiled),sourceSha:h(source),transportSha:h(compiled),cssSourceBytes:Buffer.byteLength(cssSource),cssTransportBytes:Buffer.byteLength(css.compact),cssSha:h(css.compact),prunedSelectors:css.removed.length,focusedRoutes:focus.length,bilingualRoutes:generic.length,changed:refresh.length}));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={syncShell};
