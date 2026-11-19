'use strict';
const fs=require('fs'),path=require('path');
const {loadCatalog}=require('./lib/polymyth-coherence-context');
const root=path.resolve(__dirname,'..'),c=loadCatalog(root);
const native=(c.archived_workbooks||[]).map(v=>({version:v.version,standing:v.standing,release_authorized:false,variants:v.variants.map(x=>({variant_id:x.variant_id,label:x.label,source_status:x.source_status}))}));
const publicHistory={schema:'polymyth-coherence-public-version-history-v1',established_version:c.established_version,latest_candidate_version:c.latest_candidate_version,versions:c.versions.map(v=>({version:v.version,standing:v.standing,release_authorized:v.release_authorized,summary:v.summary})),archival_native_workbooks:native,limits:'Candidates remain unreleased. A later version number or passing package test supplies no release, completed case or certified verdict. Archival native workbook entries establish preserved availability and variant identities; they do not supply a complete extracted method or assessed result.'};
fs.writeFileSync(path.join(root,'polymyth/coherence/version-history.json'),JSON.stringify(publicHistory,null,2)+'\n');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cards=c.versions.filter(v=>['6.13.0','6.14.0','6.15.0'].includes(v.version)).map(v=>`<article class="boundary"><h3>V${esc(v.version)}</h3><p>${esc(v.summary)}</p><p class="download-meta">UNRELEASED CANDIDATE</p></article>`).join('\n');
const earlier=c.versions.filter(v=>v.standing==='unreleased-candidate'&&!['6.13.0','6.14.0','6.15.0'].includes(v.version)).map(v=>`<li><strong>V${esc(v.version)}</strong> ${esc(v.summary)}</li>`).join('\n');
const nativeRows=native.map(v=>`<li><strong>V${esc(v.version)}</strong> ${v.variants.length} preserved native ${v.variants.length===1?'variant':'variants'}. Archive availability only. Unreleased.</li>`).join('\n');
const block=`<!-- BEGIN COHERENCE VERSION HISTORY -->
<section class="section" id="version-history" aria-labelledby="version-history-heading">
 <p class="section-label">Instrument versions</p>
 <h2 id="version-history-heading">Established instrument and development history</h2>
 <p class="section-intro">V5.1.2 remains the established blank instrument linked above. The later text-native branch reaches V6.15.0. Its release remains unauthorized, and it supplies no certified Full verdict.</p>
 <div class="boundary-grid">${cards}</div>
 <details class="post-output"><summary>Earlier development candidates</summary><ul>${earlier}</ul></details>
 <details class="post-output"><summary>Earlier native workbook archive</summary><p>These historical workbook variants remain in the complete private source archive. Their identities support retrieval and comparison. An archival listing supplies no release or completed assessment.</p><ul>${nativeRows}</ul></details>
 <p class="gate-note">Keep the method version attached to each assessment. A preserved provisional categorization retains its original authority. Readiness for a complete successor rerun is a separate question. Candidate packages remain in the complete source archive with their original checksums.</p>
 <p><a href="version-history.json">Read the version and status record</a></p>
</section>
<!-- END COHERENCE VERSION HISTORY -->`;
const p=path.join(root,'polymyth/coherence/index.html');let html=fs.readFileSync(p,'utf8');
const marker=/<!-- BEGIN COHERENCE VERSION HISTORY -->[\s\S]*?<!-- END COHERENCE VERSION HISTORY -->/;
if(marker.test(html))html=html.replace(marker,block);else html=html.replace('</main>',block+'\n</main>');
fs.writeFileSync(p,html);
console.log('Coherence version history generated; established and candidate status remain distinct.');
