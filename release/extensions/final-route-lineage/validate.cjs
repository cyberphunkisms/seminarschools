'use strict';
// Later link/copy repairs must prove the exact predecessor already bound by
// layout, runtime and geometry owners. Never replace their reviewed digests.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const locale=['fr','zh-hant','zh-hans','fa'];
const arch=require('../../../scripts/lib/archipelagos-native-canonical.cjs');
const multiverse=require('../multiverse-hosted-css/reverse.cjs');
const flock=require('../pet-guest-media/publish.cjs');
const contracts=[
 {key:'native_sitemap_canonical',routes:[arch.physical],reverse:arch.reverse,rows(marker){
  const m=marker.native_sitemap_canonical;if(!m)return null;
  const a=m.archipelagos;assert(a&&a.physical===arch.physical&&a.route===arch.lower,'Archipelagos exact final-route receipt missing or changed');
  return {[arch.physical]:{before:a.before_sha256,after:a.after_sha256}};
 }},
 {key:'leizu_scholarship_application',routes:['leizu/scholarship/index.html',...locale.flatMap(l=>['leizu/'+l+'/scholarship/index.html','leizu/'+l+'/index.html'])],reverse:require('../leizu-scholarship/publish.cjs').reverse},
 {key:'home_lesson_link_continuity',routes:['index.html','modules/index.html','modules/english/index.html'],reverse:require('../home-lesson-links/publish.cjs').reverse},
 {key:'dynamic_link_continuity',routes:['bookwormcard/return/index.html','modules/aparthistory/gallery/index.html'],reverse:require('../dynamic-link-continuity/publish.cjs').reverse},
 {key:'ml_rename_link_continuity',routes:['polymyth/methodologylist/index.html',...require('../ml-rename-links/publish.cjs').staticRoutes],reverse:require('../ml-rename-links/publish.cjs').reverse},
 {key:'lesson_navigation_continuity',routes:require('../lesson-navigation-continuity/publish.cjs').changedRoutes,reverse:require('../lesson-navigation-continuity/publish.cjs').reverse},
 {key:'clip_access_continuity',routes:require('../clip-access-continuity/publish.cjs').routes,reverse:require('../clip-access-continuity/publish.cjs').reverse},
 {key:multiverse.key,routes:[multiverse.route],reverse:multiverse.reverse},
 {key:'leizu_scholarship_waiver_clarity',routes:require('../../leizu-scholarship-clarity/reverse.cjs').routes,reverse:require('../../leizu-scholarship-clarity/reverse.cjs').reverse},
 {key:'ap_gallery_continuity',routes:require('../ap-gallery-continuity/publish.cjs').routes,reverse:require('../ap-gallery-continuity/publish.cjs').reverse},
 {key:'bb_clip_completion',routes:require('../bb-clip-completion/publish.cjs').routes,reverse:require('../bb-clip-completion/publish.cjs').reverse},
 {key:'ielts_rubric_successor',routes:require('../../ielts-rubric-successor/publish.cjs').routes,reverse:require('../../ielts-rubric-successor/publish.cjs').reverse},
 {key:'ran_prediction_continuity',routes:require('../../ran-prediction/publish.cjs').routes,reverse:require('../../ran-prediction/publish.cjs').reverse},
 {key:'ran_section_closure',routes:require('../../ran-prediction/structure.cjs').routes,reverse:require('../../ran-prediction/structure.cjs').reverse},
 {key:'saul_map_heading_continuity',routes:require('../../saul-map-heading/publish.cjs').routes,reverse:require('../../saul-map-heading/publish.cjs').reverse},
 {key:'saul_map_archive_fallback',routes:require('../../saul-map-archive-fallback/publish.cjs').routes,reverse:require('../../saul-map-archive-fallback/publish.cjs').reverse},
 {key:flock.key,routes:flock.routes,reverse:flock.reverse}
];
function validateFinal(root=path.resolve(__dirname,'../../..')){
 const publicRoot=path.join(root,'public'),marker=JSON.parse(fs.readFileSync(path.join(publicRoot,'site-release.json'),'utf8')),map=new Map();
 // Compose only the explicitly known later clip-access successor with the
 // earlier lesson-navigation receipt; exact hashes still bind both transformations.
 for(const c of [...contracts].reverse()){
  const rows=c.rows?c.rows(marker):marker[c.key];if(!rows)continue;
  assert.deepEqual(Object.keys(rows).sort(),[...c.routes].sort(),'Unexpected final-route receipt scope '+c.key);
  for(const rel of c.routes){
   const r=rows[rel],key='public/'+rel,f=path.join(publicRoot,rel);
   assert(fs.realpathSync(f)===f&&fs.lstatSync(f).isFile(),'Unsafe final route '+rel);
   const later=map.get(key);
   if(later)assert((c.key==='ran_prediction_continuity'&&later.owner==='ran_section_closure'&&require('../../ran-prediction/structure.cjs').routes.includes(rel))||(c.key==='lesson_navigation_continuity'&&later.owner==='clip_access_continuity')||(c.key==='lesson_navigation_continuity'&&later.owner==='ran_prediction_continuity'&&require('../../ran-prediction/publish.cjs').routes.includes(rel))||(c.key==='leizu_scholarship_application'&&later.owner==='leizu_scholarship_waiver_clarity')||(c.key==='dynamic_link_continuity'&&later.owner==='ap_gallery_continuity')||(c.key==='saul_map_heading_continuity'&&later.owner==='saul_map_archive_fallback'&&require('../../saul-map-archive-fallback/publish.cjs').routes.includes(rel)),'Unknown overlapping final-route owners '+key);
   assert(/^[a-f0-9]{64}$/.test(r.before)&&/^[a-f0-9]{64}$/.test(r.after));
   const current=later?later.previous:fs.readFileSync(f,'utf8');
   if(later)assert.equal(later.before,r.after,'Earlier final-route owner differs from exact later predecessor '+key);
   assert.equal(sha(current),r.after,'Final-route successor differs '+key);
   if(!later&&marker.asset_digests[rel])assert.equal(marker.asset_digests[rel],r.after,'Final-route marker differs '+key);
   let previous;if(r.before===r.after){assert(c.key==='home_lesson_link_continuity'&&rel==='index.html','Unchanged receipt outside exact allowed current home tree');previous=current}
   else previous=c.reverse(rel,current,publicRoot,marker);
   assert.equal(sha(previous),r.before,'Final-route inverse differs '+key);map.set(key,{before:r.before,after:later?.after||r.after,previous,owner:c.key});
  }
 }
 return map;
}
module.exports={validateFinal};
