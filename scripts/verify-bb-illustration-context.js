#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {assertIllustrationPlan:plan,assertIllustrationReview:review,isBBIllustrationRequest:route}=require('./lib/bb-illustration-context');
const {parseDeclaredArray}=require('./lib/parse-seed-with-addenda');
const root=path.resolve(__dirname,'..'),checks=[];
const clone=x=>JSON.parse(JSON.stringify(x));
const check=(name,fn)=>{fn();checks.push({name,status:'pass'});};
const rejects=(name,change,code)=>check(name,()=>{const p=clone(good);change(p);assert.throws(()=>plan(p),e=>e.code===code);});
const rainbow={kind:'rainbow'},local={kind:'book',world_id:'test-book'};
// Fictional test identities. No student material belongs in these fixtures.
const good={schema:'bb-illustration-plan.v1',request:'Draw the party in their original Rainbow forms',
  selection:{basis:'explicit-correction',evidence:'I want their original Rainbow forms.'},form:rainbow,
  background:'a library grove',style:'realistic materials with authored anatomy',requested_ids:['creature','robot'],excluded_ids:['absent'],
  scene_claim:'portrait',advances_campaign:false,characters:[
    {id:'creature',form:rainbow,traits:['four-legged body','wings'],references:[{character_id:'creature',form:rainbow,standing:'original-source',source:'synthetic-card-A',authority:'synthetic creator card',sha256:'a'.repeat(64)}]},
    {id:'robot',form:rainbow,traits:['metal body','masked face'],references:[{character_id:'robot',form:rainbow,standing:'accepted',source:'synthetic-card-B',authority:'synthetic accepted portrait',sha256:'b'.repeat(64)}]},
  ]};
check('positive Rainbow selection is valid',()=>assert(plan(good).ok));
rejects('active campaign cannot supply the missing illustration form',p=>p.selection={basis:'campaign-active',evidence:'The New York game is active.'},'BB_IMAGE_FORM_UNRESOLVED');
rejects('a mixing complaint cannot positively select all-human forms',p=>p.selection={basis:'complaint-only',evidence:'You mixed the two forms.'},'BB_IMAGE_FORM_UNRESOLVED');
rejects('missing form remains unresolved',p=>delete p.form,'BB_IMAGE_FORM');
rejects('a wrong-form reference fails even with the correct name',p=>p.characters[0].references[0].form=local,'BB_IMAGE_REFERENCE_FORM');
rejects('a mixed group cannot silently inherit its member forms',p=>p.characters[1].form=local,'BB_IMAGE_CHARACTER_FORM');
rejects('rejected hybrid cannot become the retry master',p=>p.characters[0].references[0].standing='rejected','BB_IMAGE_REFERENCE_STANDING');
rejects('newest generated candidate is not an accepted reference',p=>p.characters[0].references[0].standing='candidate','BB_IMAGE_REFERENCE_STANDING');
rejects('another character cannot supply an ambiguous group reference',p=>p.characters[0].references[0].character_id='robot','BB_IMAGE_REFERENCE_FORM');
rejects('missing participant cannot pass a head-count check',p=>p.characters[1].id='stranger','BB_IMAGE_ROSTER');
rejects('duplicate participant fails',p=>p.characters[1].id='creature','BB_IMAGE_ROSTER');
rejects('excluded participant fails',p=>p.excluded_ids.push('robot'),'BB_IMAGE_EXCLUSION');
rejects('an illustration cannot advance the campaign',p=>p.advances_campaign=true,'BB_IMAGE_PLAY_STATE');
rejects('accepted revelation requires its event evidence',p=>p.scene_claim='accepted-revelation','BB_IMAGE_REVELATION_EVIDENCE');
check('explicit Rainbow portrait in a book backdrop remains valid',()=>{const p=clone(good);p.background='the explicitly requested New York street';assert(plan(p).ok);});
check('an accepted masks-off book-world scene remains valid',()=>{const p=clone(good);p.background='a street inside the book';p.scene_claim='accepted-revelation';p.accepted_event_ref='synthetic-run/events/4';assert(plan(p).ok);});
check('explicit local forms use their own accepted translations',()=>{const p=clone(good);p.form=local;for(const c of p.characters){c.form=local;for(const r of c.references){r.form=local;r.standing='accepted';}}assert(plan(p).ok);});
check('explicit per-character mixed composition remains valid',()=>{const p=clone(good);p.form={kind:'mixed'};p.characters[1].form=local;p.characters[1].references[0].form=local;assert(plan(p).ok);});
rejects('implicit mixed composition needs a positive current request',p=>{p.form={kind:'mixed'};p.selection.basis='accepted-depiction-context';},'BB_IMAGE_FORM');
const bound=plan(good),inspection={plan_sha256:bound.plan_sha256,image_sha256:'c'.repeat(64),inspector:'synthetic inspection fixture',
  inspected_actual_image:true,background_matches:true,depicted_ids:good.requested_ids,
  characters:good.characters.map(c=>({id:c.id,traits:c.traits.map(trait=>({trait,matches:true,observation:'Synthetic matching observation for '+trait}))}))};
check('a complete recorded inspection remains an unaccepted candidate',()=>{const r=review(good,inspection);assert(r.ok);assert.equal(r.standing,'candidate');assert.equal(r.user_accepted,false);});
check('a humanized creature fails actual trait review declarations',()=>{const r=clone(inspection);r.characters[0].traits[0].matches=false;r.characters[0].traits[0].observation='Humanoid body in output';assert.throws(()=>review(good,r),e=>e.code==='BB_IMAGE_TRAIT_MISMATCH');});
check('hidden or unchecked traits cannot be declared verified',()=>{const r=clone(inspection);r.characters[0].traits.pop();assert.throws(()=>review(good,r),e=>e.code==='BB_IMAGE_REVIEW_INCOMPLETE');});
check('uninspected output fails',()=>{const r=clone(inspection);r.inspected_actual_image=false;assert.throws(()=>review(good,r),e=>e.code==='BB_IMAGE_NOT_INSPECTED');});
check('five labels cannot excuse an unexpected figure',()=>{const r=clone(inspection);r.depicted_ids=['creature','absent'];assert.throws(()=>review(good,r),e=>e.code==='BB_IMAGE_OUTPUT_ROSTER');});
check('review is bound to the selected plan',()=>{const r=clone(inspection);r.plan_sha256='d'.repeat(64);assert.throws(()=>review(good,r),e=>e.code==='BB_IMAGE_REVIEW_BINDING');});
check('BB drawing requests retrieve the visual owner',()=>{assert(route('Draw the BB party'));assert(route('Draw the party',{prior_query:'BB New York game'}));assert(route('I am asking for their Rainbow forms'));});
check('source image availability and unrelated drawings retain their own routes',()=>{assert.equal(route('Are there images in the BB website?'),false);assert.equal(route('Draw my wedding party'),false);});
check('the actual mixing complaint retrieves the visual rule in context',()=>assert(route('You mixed in game New York with out of game Rainbow World',{prior_query:'Draw the BB party'})));
check('the exact original request and complaint retain the selected BB context',()=>assert(route('You mixed in game New York with out of game Rainbow World',{prior_query:'Ok draw a picture with everyone but fang the party',module_id:'mc-thank-you-maam'})));
check('a realistic rendering follow-up preserves visual-rule retrieval',()=>assert(route('Make it realistic',{prior_query:'Draw the BB party'})));
check('an everyone-except request retrieves the visual owner',()=>assert(route('Draw everyone except the absent member',{prior_query:'Draw the BB party'})));
check('the selected BB module can supply illustration context',()=>assert(route('Draw the party',{module_id:'mc-thank-you-maam'})));
check('unrelated standalone realism and mixing complaints remain outside BB routing',()=>{assert.equal(route('Make it realistic'),false);assert.equal(route('You mixed the two worlds'),false);});
const bb=require('./lib/bb-session-context'),os=require('node:os');
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'bb-restored-owner-'));
const fixtureHtml='const SEED = '+JSON.stringify([{id:'char-006',t:'Synthetic visual owner',b:'Synthetic scoped form rule.'}])+';';
const pin=(name,b)=>({path:name,bytes:Buffer.byteLength(b),sha256:crypto.createHash('sha256').update(b).digest('hex')});
const restore={schema:'seminarschools-restorable-source-v1',packed:[],aliases:[{...pin(bb.BB_SOURCE,fixtureHtml),from:'public/'+bb.BB_SOURCE}]};
const restoreText=JSON.stringify(restore),fixtureManifest={schema:'seminarschools-restorable-upload-package-v1',files:[pin('SOURCE_RESTORE_MANIFEST.json',restoreText)]};
function reset(){fs.mkdirSync(path.join(fixture,path.dirname(bb.BB_SOURCE)),{recursive:true});fs.writeFileSync(path.join(fixture,bb.BB_SOURCE),fixtureHtml);fs.writeFileSync(path.join(fixture,'SOURCE_RESTORE_MANIFEST.json'),restoreText);fs.writeFileSync(path.join(fixture,'PACKAGE_CONTENTS_SHA256.json'),JSON.stringify(fixtureManifest));}
try{
  check('restored website sources load the complete pinned visual owner',()=>{reset();const c=bb.buildBBContext('Draw the BB party',{root:fixture});assert.equal(c.owners[0].body,'Synthetic scoped form rule.');bb.assertBBContext(c,fixture);});
  check('altered restored HTML is still rejected',()=>{reset();fs.appendFileSync(path.join(fixture,bb.BB_SOURCE),'changed');assert.throws(()=>bb.buildBBContext('Draw the BB party',{root:fixture}),e=>e.code==='BB_SOURCE_INTEGRITY');});
  check('altered restoration pins are rejected',()=>{reset();fs.appendFileSync(path.join(fixture,'SOURCE_RESTORE_MANIFEST.json'),' ');assert.throws(()=>bb.buildBBContext('Draw the BB party',{root:fixture}),e=>e.code==='BB_RESTORE_MANIFEST_INTEGRITY');});
  check('unpinned source still fails',()=>{reset();fs.writeFileSync(path.join(fixture,'PACKAGE_CONTENTS_SHA256.json'),JSON.stringify({files:[]}));assert.throws(()=>bb.buildBBContext('Draw the BB party',{root:fixture}),e=>e.code==='BB_SOURCE_INTEGRITY');});
}finally{fs.rmSync(fixture,{recursive:true,force:true});}
const {assertIllustrationAssets:assets,verifyBBIllustration:verify}=require('./lib/bb-illustration-context');
const assetRoot=fs.mkdtempSync(path.join(os.tmpdir(),'bb-source-assets-'));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function setupAssets(adjust=()=>{}){
  const p=clone(good);p.registry_source='registry.json';p.request_id='synthetic-current-portrait';
  const sourceFiles={};
  for(const c of p.characters){const source='references/'+c.id+'.dat',bytes=Buffer.from('Synthetic original source for '+c.id);sourceFiles[source]=bytes;c.references[0].source=source;c.references[0].sha256=digest(bytes);}
  const registry={schema:'bb-private-illustration-reference-registry.v2',request_record:{id:p.request_id,requested_ids:clone(p.requested_ids),excluded_ids:clone(p.excluded_ids),form:clone(p.form),selection:clone(p.selection)},
    references:p.characters.map(c=>({...clone(c.references[0]),path:c.references[0].source,character_ids:[c.id]}))};
  registry.request_record.character_traits=Object.fromEntries(p.characters.map(c=>[c.id,clone(c.traits)]));
  adjust(p,registry,sourceFiles);
  const bytes=JSON.stringify(registry);p.registry_sha256=digest(bytes);
  const all={...sourceFiles,'registry.json':Buffer.from(bytes)};
  const pins=Object.entries(all).map(([name,b])=>{const dest=path.join(assetRoot,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,b);return pin(name,b);});
  fs.writeFileSync(path.join(assetRoot,'PACKAGE_CONTENTS_SHA256.json'),JSON.stringify({files:pins}));return {p,registry};
}
function failsAsset(name,mutate,code){check(name,()=>{const {p}=setupAssets();mutate(p);assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code===code);});}
try{
  check('preflight reads the pinned registry and actual reference bytes',()=>{const {p}=setupAssets(),r=assets(p,{root:assetRoot});assert(r.assets_verified);assert.equal(r.references.length,2);});
  failsAsset('a structural plan without a registry cannot pass preflight',p=>delete p.registry_source,'BB_IMAGE_REGISTRY_REQUIRED');
  failsAsset('the plan cannot silently switch to another illustration request',p=>p.request_id='another-request','BB_IMAGE_REQUEST_BINDING');
  failsAsset('a self-consistent smaller roster cannot omit a requested member',p=>{p.requested_ids.pop();p.characters.pop();},'BB_IMAGE_REQUEST_ROSTER');
  failsAsset('anatomy cannot be omitted from the frozen comparison traits',p=>p.characters[0].traits.pop(),'BB_IMAGE_REQUEST_TRAITS');
  failsAsset('human anatomy cannot silently replace the original creature traits',p=>p.characters[0].traits=['human body','wings'],'BB_IMAGE_REQUEST_TRAITS');
  failsAsset('changed correction evidence cannot masquerade as the same request',p=>p.selection.evidence='The active campaign is New York.','BB_IMAGE_SELECTION_BINDING');
  failsAsset('the actual all-human retry fails the frozen Rainbow target',p=>{p.form=clone(local);for(const c of p.characters){c.form=clone(local);c.references[0].form=clone(local);}},'BB_IMAGE_REQUEST_FORM');
  check('relabelled Rainbow references still fail a legitimately selected book portrait',()=>{const {p}=setupAssets((p,r)=>{p.form=clone(local);r.request_record.form=clone(local);for(const c of p.characters){c.form=clone(local);c.references[0].form=clone(local);}});assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_IMAGE_REGISTERED_FORM');});
  failsAsset('caller relabelling cannot promote a reference standing',p=>p.characters[0].references[0].standing='accepted','BB_IMAGE_REGISTERED_STANDING');
  check('a rejected registry asset cannot be laundered into an accepted plan',()=>{const {p}=setupAssets((p,r)=>{p.characters[0].references[0].standing='accepted';r.references[0].standing='rejected';});assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_IMAGE_REGISTERED_STANDING');});
  check('a candidate registry asset cannot be laundered into an accepted plan',()=>{const {p}=setupAssets((p,r)=>{p.characters[0].references[0].standing='accepted';r.references[0].standing='candidate';});assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_IMAGE_REGISTERED_STANDING');});
  check('another character mapping cannot supply the missing source',()=>{const {p}=setupAssets((p,r)=>r.references[0].character_ids=['robot']);assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_IMAGE_REGISTERED_CHARACTER');});
  failsAsset('an unregistered image cannot become the identity master',p=>p.characters[0].references[0].source='some-new-image.png','BB_IMAGE_UNREGISTERED_REFERENCE');
  failsAsset('invented reference checksums are rejected against the registry',p=>p.characters[0].references[0].sha256='f'.repeat(64),'BB_IMAGE_REGISTERED_IDENTITY');
  check('altered source bytes fail even with unchanged form labels',()=>{const {p}=setupAssets();fs.appendFileSync(path.join(assetRoot,p.characters[0].references[0].source),'changed');assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_SOURCE_INTEGRITY');});
  check('altered registry bytes cannot overwrite the pinned correction',()=>{const {p}=setupAssets();fs.appendFileSync(path.join(assetRoot,p.registry_source),' ');assert.throws(()=>assets(p,{root:assetRoot}),e=>e.code==='BB_SOURCE_INTEGRITY');});
  failsAsset('another registry revision cannot be substituted silently',p=>p.registry_sha256='e'.repeat(64),'BB_IMAGE_REGISTRY_BINDING');
  check('accepted local translations remain usable with matching source records',()=>{const {p}=setupAssets((p,r)=>{p.form=clone(local);r.request_record.form=clone(local);for(const c of p.characters){c.form=clone(local);c.references[0].form=clone(local);}for(const row of r.references)row.form=clone(local);});assert(assets(p,{root:assetRoot}).ok);});
  check('explicit Rainbow forms in a book backdrop remain usable after source binding',()=>{const {p}=setupAssets();p.background='Explicitly requested book-world street';assert(assets(p,{root:assetRoot}).ok);});
  check('an explicit mixed composition retains its individual requested forms',()=>{const {p}=setupAssets((p,r)=>{p.form={kind:'mixed'};r.request_record.form={kind:'mixed'};p.characters[1].form=clone(local);p.characters[1].references[0].form=clone(local);r.references[1].form=clone(local);r.request_record.character_forms={creature:clone(rainbow),robot:clone(local)};});assert(assets(p,{root:assetRoot}).ok);});
  const makeReview=p=>({...clone(inspection),plan_sha256:plan(p).plan_sha256});
  check('a review without the actual output file cannot pass the command workflow',()=>{const {p}=setupAssets();assert.throws(()=>verify(p,{root:assetRoot,review:makeReview(p)}),e=>e.code==='BB_IMAGE_REVIEW_ASSET_REQUIRED');});
  check('a review for different output bytes is rejected',()=>{const {p}=setupAssets(),file=path.join(assetRoot,'output.dat');fs.writeFileSync(file,'Synthetic output byte fixture');assert.throws(()=>verify(p,{root:assetRoot,review:makeReview(p),imagePath:file}),e=>e.code==='BB_IMAGE_REVIEW_ASSET_BINDING');});
  check('matching bytes and a recorded review still do not grant user acceptance',()=>{const {p}=setupAssets(),file=path.join(assetRoot,'output.dat'),bytes=Buffer.from('Synthetic output byte fixture');fs.writeFileSync(file,bytes);const r=makeReview(p);r.image_sha256=digest(bytes);const checked=verify(p,{root:assetRoot,review:r,imagePath:file});assert(checked.image_bytes_verified);assert.equal(checked.user_accepted,false);assert.equal(checked.standing,'candidate');});
}finally{fs.rmSync(assetRoot,{recursive:true,force:true});}
const result={schema:'bb-illustration-verification.v1',passed:checks.length,failed:0,checks,
  scope:'Structural failure replays, contextual correction routing, pinned request and actual asset-byte checks. Synthetic observations do not certify image pixels or external-host invocation.'};
const output=path.join(root,'scripts/reports/bb-illustration-context-2026-11-19.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({passed:checks.length,failed:0,scope:result.scope}));
