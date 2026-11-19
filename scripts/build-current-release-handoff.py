#!/usr/bin/env python3
"""Generate a current handoff without relabeling historical release records."""
from pathlib import Path
import json,sys
root=Path(__file__).resolve().parents[1]
ledger=json.loads((root/'data/futureproofing/audit-repair-2026-10-29.json').read_text())
release=json.loads((root/'RELEASE_MANIFEST.json').read_text());u=release['audit_repair_2026_10_29']
if 'bookwormcard_combined_2026_10_29' in release:
    import hashlib
    update=release['bookwormcard_combined_2026_10_29']
    source=(root/update['handoff_path']).read_bytes()
    if hashlib.sha256(source).hexdigest()!=update['handoff_sha256']:
        raise ValueError('Combined Bookwormcard handoff source changed')
    (root/'START_HERE_CURRENT_RELEASE.md').write_bytes(source)
    print('Generated combined Bookwormcard handoff')
    sys.exit(0)
if 'bookwormcard_wording_2026_10_29' in release:
    import hashlib
    update=release['bookwormcard_wording_2026_10_29']
    source=(root/update['handoff_path']).read_bytes()
    if hashlib.sha256(source).hexdigest()!=update['handoff_sha256']:
        raise ValueError('Current Bookwormcard handoff source changed')
    (root/'START_HERE_CURRENT_RELEASE.md').write_bytes(source)
    print('Generated current Bookwormcard wording handoff')
    sys.exit(0)
if 'ml_writing_reconciliation_2026_10_29' in release:
    update=release['ml_writing_reconciliation_2026_10_29']
    lines=['# Current archive handoff','',
    f"Updated from canonical archive version 34, SHA-256 `{update['predecessor_sha256']}`, preserving the same archive identity. This package has not been deployed.",'',
    '## ML* writing rules and use','',
    '- The current ML* writing owner retains all 84 clauses. Its source registry organizes one general owner, 30 conditional sources and four earlier provenance routes. Existing bodies, source statuses and genre scopes remain intact.',
    '- Asking the included AI access-pack generator to follow ML* loads every current writing source in full, independently of ranked search results. The activation document carries the same bundle. General rules govern ML*-active responses; article, Diary, long-form and BB narration rules apply within their stated scopes.',
    '- Use `polymyth/methodologylist-writing.txt` for the focused complete reading, `polymyth/methodologylist-writing.json` for structured sources, or `polymyth/mephistodata-activation.md` for activation with current rules. These are generated mirrors of existing canonical owners.',
    '- To give another AI the update, provide this archive or its current activation and writing readings. The live website was not updated in this task. Source delivery does not establish that an external AI actually follows every rule.',
    '', '## Reconciled sources and routing','',
    '- The reviewed August 31 Medusa workbook is preserved byte-exact as a 117th editable master. Its 16-sheet reading and cases E065–E068 are referenced from the existing ML* article notes. Research classifications remain attributed workbook content; no new method criterion or independent case certification is implied.',
    '- MC* owns reusable modules and the Thank You, Ma’am dossier. CC* owns individual playthroughs and retains historical preparation records with current MC routing. The file map, CC reading and HF export now agree.',
    '- Coherence retains its own star page and version-specific source retrieval. Ten earlier native workbook version groups, containing 16 distinct variants, are now indexed as archival sources. An explicit variant stays identifiable; archival availability does not claim a complete extracted method or executable assessment.',
    '- The established V5.1.2 instrument, 11 recovered candidate ZIPs and their release standing remain unchanged. The latest candidate remains unreleased V6.15.0. No method release was promoted.',
    '', '## Verification and preservation','',
    '- Run `node scripts/test-writing-source-context.js`, `node scripts/test-coherence-archival-context.js` and `node scripts/verify-ml-writing-reconciliation.js` for current retrieval, source identity and predecessor preservation. Actual executed results are recorded in `UPDATE_SOURCES/ML_WRITING_RECONCILIATION_2026-10-29/validation.json`.',
    '- Exactly three existing ML* owners receive appended updates; the count remains 1,276. Original record bodies, all 116 predecessor editable masters, 580 citation positions and the standalone Bookwormcard PDFs remain preserved. Exact v34 payload recovery is bound by `v34-preservation.json` in the same update directory.',
    '- The full predecessor handoff remains at `UPDATE_SOURCES/ML_WRITING_RECONCILIATION_2026-10-29/predecessor-START_HERE_CURRENT_RELEASE.md`. Historical records keep their original dates and claims.',
    '', '## Remaining limits','',
    'Eight known older historical file versions remain unavailable. Existing research and citation uncertainty, calendar field receipts and unresolved destinations, accessibility and human-usability sign-off, fresh-chat gameplay and performance debt remain open. Exact source and preservation checks do not establish complete unseen-conversation coverage, scholarly validity or external AI compliance. Current size receipts account for exact authorized source additions; original ceilings remain unchanged.', '']
    (root/'START_HERE_CURRENT_RELEASE.md').write_text('\n'.join(lines))
    print('Generated current ML writing reconciliation handoff')
    sys.exit(0)
if 'coherence_update_2026_10_29' in release:
    update=release['coherence_update_2026_10_29']
    lines=['# Current archive handoff','',
    f"Updated from canonical archive version 33, SHA-256 `{update['predecessor_sha256']}`, preserving the same archive identity. This package has not been deployed.",'',
    '## Coherence update','',
    '- The established blank V5.1.2 instrument, formulas and method criteria remain unchanged.',
    '- Eleven original candidate ZIPs from the September inventory are restored at their historical paths with matching hashes. Their extracted text-native sources are private archive material.',
    '- The star page identifies the development history through V6.15.0. Every candidate remains unreleased and noncertifying.',
    '- Coherence and polymythcoherent requests load complete version-specific text, schemas and source tables independently of ranking. V5.1.2 is the default; an explicit candidate or comparison retains its own version and authority. Unknown, altered or missing sources block selection.',
    '- The V5.1.2 reading export preserves every non-formula cell in all 35 sheets. The native workbook retains all 85,768 formulas; loading the reading export does not execute them.',
    '- Existing canonical ML* and BB records, the 116 editable masters, reading-list positions and Bookwormcard PDFs remain preserved.',
    '', '## Verification and remaining work','',
    'Run `node scripts/test-polymyth-coherence-context.js` and `node scripts/verify-coherence-update.js` for retrieval, source identity, status, restored archives, predecessor payloads and canonical preservation. Current executed results are recorded in `UPDATE_SOURCES/COHERENCE_UPDATE_2026-10-29/validation.json`.',
    '',
    'The existing research, citation, historical-byte, calendar-evidence, accessibility, fresh-chat gameplay, human-usability and performance limits remain open. A later candidate, schema check or saved archive supplies no release, completed case assessment, empirical reliability or complete unseen-conversation coverage.',
    '',
    'The full predecessor handoff and its detailed pending work remain at `UPDATE_SOURCES/COHERENCE_UPDATE_2026-10-29/predecessor-START_HERE_CURRENT_RELEASE.md`. The new source ledger, version catalog and preservation receipt identify this update without relabelling earlier reports.', '']
    (root/'START_HERE_CURRENT_RELEASE.md').write_text('\n'.join(lines))
    print('Generated current Coherence update handoff')
    sys.exit(0)
lines=['# Current archive handoff','',f"Prepared from verified canonical archive version {u['input_version']}. Its SHA-256 is `{u['predecessor_sha256']}`. The canonical archive identity is `{u['canonical_archive_library_file_id']}`. This package preserves the October calendar repair and all currently available conversation work. It has not been deployed.",'','The older root release ID and dated reports describe their original stages. This handoff and the audit issue ledger describe the current repair. No report of fixture success establishes fresh-chat gameplay, a human trial or full scholarly verification.','','| Audit item | Current result |','| --- | --- |']
for row in ledger['issues']:lines.append('| '+row['topic']+' | '+row['result'].replace('|','\\|')+' |')
lines+=['','The current ML owner count is 1276. All records retain their input v32 content. The 116 editable masters remain direct, unchanged files. The citation list retains 580 supplied positions and 177 uncertainty labels.','','## Use and verification','','- `bookwormcard.pdf` and `bookwormcard-more.pdf` at the root are the exact saved PDF versions. Their alignment record identifies the unsigned website assets and saved hashes.','- The complete editable website source is at the archive root. `public/` is the generated deployment tree. Private archive material and audit scripts are excluded from that tree.','- Run `npm run dev` for a local preview. `npm run build` runs the canonical build.','- PDF verification uses Python pypdf, PyMuPDF and reportlab. The Node round-trip test was run with pdf-lib 1.17.1 and @napi-rs/canvas 0.1.100 from CODEX_PRIMARY_RUNTIME_NODE_MODULES. A local installation of those test dependencies is the fallback outside that runtime. These packages are for verification, and the website uses its existing vendored browser libraries.',
'- Run `node scripts/test-current-rule-context.js`, `node scripts/test-bookwormcard-answer-preservation.cjs` and `python3 scripts/verify-bookwormcard-pdfs.py` for the new targeted checks.','- Run `node scripts/verify-audit-historical-payloads.js` to verify available older payloads and report the eight known missing historical versions.','- Run `python3 scripts/restore-audit-predecessor.py --verify-only` to verify every v32 payload and its exact original integrity manifest from this package. Use `--output NEW_DIRECTORY` to restore those files without overwriting existing work.','','## Preservation and outstanding work','','`UPDATE_SOURCES/AUDIT_REPAIR_2026-10-29/` contains exact byte restoration recipes. Four identical private machine snapshots use checked references and three similar snapshots use checked byte deltas. These represent the complete original bytes. Current canonical content and editable masters are not replaced with descriptors. The standard content manifest hashes the actual packaged representation.','','6185 older file variants were recovered by exact hashes from the separately saved v9 ZIP. Seven additional variants were recovered from retained v32 objects. Eight earlier file versions remain unavailable in the accessible archives. Their paths and expected hashes are recorded in `data/source-evidence/audit-repair-2026-10-29/historical-recovery.json`. Strict legacy whole-history checks may therefore report those gaps. This package makes no claim of access to every unseen conversation.','','The historical size limits remain visible. Passing the current regression check means the exact listed outliers did not grow beyond the recorded repair baseline. It does not mean those original ceilings have been met.','','See `scripts/reports/audit-repair-validation-2026-10-29.json` for actual check results, `data/futureproofing/audit-repair-2026-10-29.json` for the complete issue ledger and `data/futureproofing/audit-repair-human-acceptance-2026-10-29.md` for pending live and human trials. Citation metadata checks and remaining uncertainty are recorded separately in the reading-list verification ledger.','','The inherited calendar ledger still records 2084 legacy entries without retained field receipts and 893 unresolved destinations. Retention ownership and native-client/accessibility sign-off remain pending. No old unresolved item is silently converted into a pass.','']
(root/'START_HERE_CURRENT_RELEASE.md').write_text('\n'.join(lines))
print('Generated START_HERE_CURRENT_RELEASE.md from the current ledger and verified predecessor')
