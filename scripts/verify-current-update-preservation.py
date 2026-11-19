"""Bind the new catalogue and deployed paths to the verified predecessor."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
base=json.loads((ROOT/'UPDATE_SOURCES/COMPREHENSIVE_SITE_UPDATE_2026-11-06/preservation-baseline.json').read_text())
current=json.loads((ROOT/'teacherresources/resources-data.json').read_text())
rows=[e for g in current['groups'] for c in g['categories'] for e in c['entries']]
by={e['id']:e for e in rows}
assert len(by)==len(rows)==648
for previous in base['resource_records']:
    assert by[previous['id']]==previous,previous['id']
assert set(by)-{e['id'] for e in base['resource_records']}=={'TR-0648'}
missing=[p for p in base['public_paths'] if not (ROOT/'public'/p).is_file() and p not in base['retired_current_paths']]
assert not missing,missing[:20]
assert (ROOT/'public/teacherresources/english-grammar-vocabulary/index.html').is_file()
print(f"PASS all {len(base['resource_records'])} predecessor resource records and {len(base['public_paths'])} deployed file paths preserved; one new resource added.")
