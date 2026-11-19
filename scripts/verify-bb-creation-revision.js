'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),crypto=require('crypto');
const {KEY,BASE,currentRevisionArtifactHash}=require('./lib/bb-creation-revision-release-binding');
const {currentSessionArtifactHash}=require('./lib/bb-session-release-binding');
const {parseDeclaredArray,parseSeedWithAddenda}=require('./lib/parse-seed-with-addenda');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const m=JSON.parse(read('RELEASE_MANIFEST.json')),u=m[KEY];assert(u);assert.equal(u.input_version,24);assert.equal(u.predecessor_sha256,BASE);
const raw=read(u.preservation_contract);assert.equal(sha(raw),u.artifact_sha256[u.preservation_contract]);const c=JSON.parse(raw);
assert.equal(c.predecessor_archive_sha256,BASE);assert.equal(c.baseline_payloads.length,21574);
for(const [k,h]of Object.entries(c.prior_release_fields))assert.equal(sha(JSON.stringify(m[k])),h,'Prior release field changed '+k);
let masters=0;
for(const f of c.baseline_payloads){if(f.path==='RELEASE_MANIFEST.json')continue;assert(fs.existsSync(path.join(root,f.path)),'Lost path '+f.path);const changed=u.predecessor_artifact_sha256[f.path];if(changed)assert.equal(changed,f.sha256,'Wrong predecessor '+f.path);assert.equal(sha(read(f.path)),currentSessionArtifactHash(m,f.path,changed?u.artifact_sha256[f.path]:f.sha256),'Unlisted change '+f.path);if(f.path.startsWith('EDITABLE_MASTERS/')){masters++;assert(!changed);}}
assert.equal(masters,116);
for(const [p,h]of Object.entries(u.artifact_sha256))assert.equal(sha(read(p)),currentSessionArtifactHash(m,p,h),'Revision artifact changed '+p);
const bb=parseDeclaredArray(read('polymyth/bookwormburrows/index.html').toString(),'const SEED'),ml=require('./lib/conversation-synthesis-release-binding').projectSynthesisPredecessor(parseSeedWithAddenda(read('polymyth/methodologylist/index.html').toString()),root);assert.equal(bb.length,246);assert.equal(ml.length,1271);
for(const p of ['polymyth/bookwormburrows/index.html','polymyth/methodologylist/index.html','CHARTER.txt'])assert(!u.predecessor_artifact_sha256[p],'Protected canon changed '+p);
for(const name of ['bookwormcard','bookwormcard-more']){const old=c.baseline_payloads.find(f=>f.path==='bookwormcard/pdf/'+name+'.pdf');assert.equal(sha(read('bookwormcard/pdf/archive/'+name+'-v24.pdf')),old.sha256,'Earlier PDF missing');}
function parity(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())parity(p);else{const rel=path.relative(root,p);assert(read(rel).equals(read('public/'+rel)),'Public mismatch '+rel);}}}parity(path.join(root,'bookwormcard'));
const browser=JSON.parse(read('scripts/reports/bb-creation-revision-browser.json'));assert(browser.checks.length>=30);assert(browser.checks.every(x=>x.status==='pass'));assert.equal(browser.buttonCoverage.length,30);assert(browser.buttonCoverage.every(x=>x.clicked));assert.equal(browser.runtime_errors.length,0);assert(browser.axe.every(x=>x.violations.length===0));
const resilience=JSON.parse(read('scripts/reports/bb-creation-revision-resilience.json'));assert.equal(resilience.checks.length,19);assert(resilience.checks.every(x=>x.status==='pass'));assert.equal(resilience.errors.length,0);
const first=Object.keys(u.predecessor_artifact_sha256)[0],bad=structuredClone(m);bad[KEY].input_version=23;assert.throws(()=>currentRevisionArtifactHash(bad,first,u.predecessor_artifact_sha256[first]));const missing=structuredClone(m);delete missing[KEY].artifact_sha256[first];assert.throws(()=>currentRevisionArtifactHash(missing,first,u.predecessor_artifact_sha256[first]));
console.log('PASS BB revision preservation, all v24 payloads and 116 masters, preserved canonical lineage and earlier release fields, PDF archives, public parity, 30 buttons, 30 browser checks, 19 additional interruption/transfer checks and two tamper rejections.');
