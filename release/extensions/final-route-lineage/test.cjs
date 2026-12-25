'use strict';
// Mutate only a temporary copy of the assembled receipts and their 755
// public files. Missing or altered evidence must fail closed.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const validator=require('./validate.cjs'),root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../../..');
const mv=require('../multiverse-hosted-css/reverse.cjs');
const existingMarker=JSON.parse(fs.readFileSync(path.join(root,'public/site-release.json')));
const hasMV=Boolean(existingMarker[mv.key]);assert(hasMV,'Missing required hosted Multiverse image receipt');assert(existingMarker.leizu_scholarship_waiver_clarity&&existingMarker.ap_gallery_continuity&&existingMarker.bb_clip_completion&&existingMarker.ielts_rubric_successor&&existingMarker.ran_prediction_continuity&&existingMarker.ran_section_closure&&existingMarker.saul_map_heading_continuity&&existingMarker.saul_map_archive_fallback,'Missing required composed release receipts');const flock=require('../pet-guest-media/publish.cjs');assert(existingMarker[flock.key],'Missing Flock hidden media receipt');const expected=769;
const actual=validator.validateFinal(root);assert.equal(actual.size,expected);
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ss-final-lineage-'));
let count=0;
try{
 function copy(rel){const dst=path.join(temp,rel);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(root,rel),dst)}
 for(const rel of actual.keys())copy(rel);if(hasMV)for(const name of Object.keys(mv.assets))copy('public/'+mv.prefix+name);copy('public/'+flock.media);copy('public/site-release.json');
 assert.equal(validator.validateFinal(temp).size,expected);count++;
 const marker=path.join(temp,'public/site-release.json');const original=fs.readFileSync(marker);
 const flockRoute='public/'+flock.routes[0],flockArt='public/'+flock.media;
 assert.equal(flock.native(temp,true),0);count++;assert.equal(flock.native(temp,false),0);count++;
 fs.appendFileSync(path.join(temp,flockArt),'bad');assert.throws(()=>validator.validateFinal(temp),/Flock artwork/);count++;copy(flockArt);
 let fbad=JSON.parse(original);fbad.polymyth_pet_guest.official_account_connection=true;fs.writeFileSync(marker,JSON.stringify(fbad));assert.throws(()=>validator.validateFinal(temp),/Flock guest owner changed/);count++;
 fbad=JSON.parse(original);fbad[flock.key][flock.routes[0]].before='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(fbad));assert.throws(()=>validator.validateFinal(temp),/Flock hidden media receipt changed|inverse differs/);count++;
 fs.writeFileSync(marker,original);fs.appendFileSync(path.join(temp,flockRoute),'bad');assert.throws(()=>validator.validateFinal(temp),/successor differs/);count++;copy(flockRoute);
 fbad=JSON.parse(original);delete fbad[flock.key];fs.writeFileSync(marker,JSON.stringify(fbad));assert.throws(()=>flock.native(temp,true),/Missing Flock/);count++;fs.writeFileSync(marker,original);

 const target=path.join(temp,'public/leizu/fr/index.html');fs.appendFileSync(target,'<!-- unreviewed change -->');
 assert.throws(()=>validator.validateFinal(temp),/successor differs/);count++;copy('public/leizu/fr/index.html');
 let m=JSON.parse(original);m.leizu_scholarship_application['leizu/fr/index.html'].before='0'.repeat(64);
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/inverse differs/);count++;
 m=JSON.parse(original);m.home_lesson_link_continuity['unreviewed/index.html']={before:'0'.repeat(64),after:'1'.repeat(64)};
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/receipt scope/);count++;
 const arch='public/Archipelagos/index.html';
 fs.writeFileSync(marker,original);fs.appendFileSync(path.join(temp,arch),'<!-- unreviewed Archipelagos change -->');
 assert.throws(()=>validator.validateFinal(temp),/successor differs/);count++;copy(arch);
 m=JSON.parse(original);m.native_sitemap_canonical.archipelagos.before_sha256='0'.repeat(64);
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/inverse differs/);count++;
 m=JSON.parse(original);m.native_sitemap_canonical.archipelagos.route='https://seminarschools.com/Archipelagos/';
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/receipt missing or changed/);count++;
 m=JSON.parse(original);m.asset_digests['modules/english/index.html']='0'.repeat(64);
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/marker differs/);count++;
 const ran='public/modules/1/index.html';fs.writeFileSync(marker,original);fs.appendFileSync(path.join(temp,ran),'<!-- unreviewed Ran change -->');
 assert.throws(()=>validator.validateFinal(temp),/successor differs/);count++;copy(ran);
 m=JSON.parse(original);m.ran_section_closure['modules/1/index.html'].before='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/inverse differs|Earlier final-route owner differs/);count++;
 m=JSON.parse(original);m.lesson_navigation_continuity['modules/1/index.html'].after='0'.repeat(64);
 fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/Earlier final-route owner differs/);count++;
 const cv='public/saul/index.html';fs.writeFileSync(marker,original);fs.appendFileSync(path.join(temp,cv),'<!-- old heading -->');assert.throws(()=>validator.validateFinal(temp),/successor differs/);count++;copy(cv);
 m=JSON.parse(original);m.saul_map_heading_continuity['saul/index.html'].before='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/inverse differs|predecessor/);count++;
 m=JSON.parse(original);m.saul_map_archive_fallback['saul/index.html'].before='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/inverse differs|predecessor/);count++;
 m=JSON.parse(original);m.saul_map_heading_continuity['saul/index.html'].after='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(m));assert.throws(()=>validator.validateFinal(temp),/Earlier final-route owner differs/);count++;
 if(hasMV){const image='public/'+mv.prefix+Object.keys(mv.assets)[0];fs.appendFileSync(path.join(temp,image),'bad');fs.writeFileSync(marker,original);assert.throws(()=>validator.validateFinal(temp));count++;copy(image);const changed=JSON.parse(original);changed.asset_digests[mv.prefix+Object.keys(mv.assets)[0]]='0'.repeat(64);fs.writeFileSync(marker,JSON.stringify(changed));assert.throws(()=>validator.validateFinal(temp));count++;}
 // Exercise the exact final front-facing boundary's original Ran owner,
 // including all its 732 route aggregate and original four printed files.
 const ranOwner=require('../../ran-prediction/publish.cjs'),section=require('../../ran-prediction/structure.cjs');
 const routeKeys=Object.keys(require('../lesson-navigation-continuity/contract.json').routes);
 for(const rel of [...routeKeys,...Object.keys(ranOwner.contract.pdfs)])copy('public/'+rel);
 fs.writeFileSync(marker,original);
 assert.equal(ranOwner.native(temp,true),0);count++;
 const corrupt=(mutate)=>{const bad=JSON.parse(original);mutate(bad);fs.writeFileSync(marker,JSON.stringify(bad));assert.throws(()=>ranOwner.native(temp,true));fs.writeFileSync(marker,original);count++;};
 corrupt(bad=>{bad.ran_section_aggregate.after='0'.repeat(64)});
 corrupt(bad=>{delete bad.ran_section_closure});
 corrupt(bad=>{delete bad.ran_section_aggregate});
 corrupt(bad=>{bad.ran_prediction_continuity['modules/1/index.html'].after='0'.repeat(64)});
 corrupt(bad=>{bad.ran_prediction_pdfs['modules/1/lesson.pdf'].after='0'.repeat(64)});
 const ranPDF='public/modules/1/lesson.pdf';fs.appendFileSync(path.join(temp,ranPDF),'unreviewed');
 assert.throws(()=>ranOwner.native(temp,true),/Unreviewed Ran print predecessor/);count++;copy(ranPDF);
 // Recreate the exact older prediction-only state and preserve its old proof.
 const predecessor=JSON.parse(original);
 delete predecessor.ran_section_closure;delete predecessor.ran_section_aggregate;
 predecessor.learning_modules.lesson_pages_sha256=section.contract.lesson_aggregate.before;
 for(const rel of section.routes){const file=path.join(temp,'public',rel);fs.writeFileSync(file,section.transform(rel,fs.readFileSync(file),true));predecessor.asset_digests[rel]=section.contract.routes[rel].before;}
 fs.writeFileSync(marker,JSON.stringify(predecessor,null,2)+'\n');assert.equal(ranOwner.native(temp,true),0);count++;
 for(const rel of section.routes)copy('public/'+rel);
 fs.writeFileSync(marker,original);assert.equal(ranOwner.native(temp,false),0);count++;assert(fs.readFileSync(marker).equals(original));
 console.log('Ran composed final boundary: prior print receipts, exact predecessor and final successor; six tamper controls');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
console.log('Final route lineage:',actual.size,'exact inverses,',count,'positive/negative controls passed');
// The late calendar help owner runs before this final lineage gate. Its
// focused fixture must refuse altered predecessor receipts on every locale.
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'../calendar-help/test.cjs'),root],{stdio:'inherit'});
