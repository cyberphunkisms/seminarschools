#!/usr/bin/env python3
"""Package the complete flat v25 successor and verify every archived payload."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT=Path(__file__).resolve().parents[1]
KEY='ml_star_charity_stone_update_2026_10_27'
IGNORED={'node_modules','.git','__pycache__'}

def digest(path: Path) -> str:
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def main() -> None:
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    output=args.output.resolve()
    assert not output.is_relative_to(ROOT),'Write the ZIP outside the source tree'
    release=json.loads((ROOT/'RELEASE_MANIFEST.json').read_text())
    amendment=release[KEY]
    assert amendment['input_version']==25 and amendment['after_canonical_count']==1275
    contract=json.loads((ROOT/amendment['preservation_contract']).read_text())
    for old in contract['baseline_payloads']:
        assert (ROOT/old['path']).is_file(),'Lost predecessor path '+old['path']
        if old['path']=='RELEASE_MANIFEST.json':
            continue
        expected=amendment['artifact_sha256'].get(old['path'],old['sha256'])
        assert digest(ROOT/old['path'])==expected,'Unlisted mutation '+old['path']
    for name,expected in amendment['artifact_sha256'].items():
        assert digest(ROOT/name)==expected,'Changed amendment artifact '+name
    payloads=[]
    for path in sorted(ROOT.rglob('*')):
        relative=path.relative_to(ROOT)
        if any(part in IGNORED for part in relative.parts) or not path.is_file():
            continue
        assert not path.is_symlink(),'Unexpected symbolic link '+str(relative)
        if str(relative)=='PACKAGE_CONTENTS_SHA256.json':
            continue
        payloads.append({'path':relative.as_posix(),'bytes':path.stat().st_size,'sha256':digest(path)})
    manifest={'file_count':len(payloads),'files':payloads}
    (ROOT/'PACKAGE_CONTENTS_SHA256.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    output.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as archive:
        for item in payloads:
            archive.write(ROOT/item['path'],item['path'])
        archive.write(ROOT/'PACKAGE_CONTENTS_SHA256.json','PACKAGE_CONTENTS_SHA256.json')
    with zipfile.ZipFile(output) as archive:
        names=archive.namelist()
        assert len(names)==len(set(names))==len(payloads)+1
        assert set(x['path'] for x in contract['baseline_payloads']).issubset(names)
        assert json.loads(archive.read('PACKAGE_CONTENTS_SHA256.json'))==manifest
        for item in payloads:
            with archive.open(item['path']) as stream:
                assert hashlib.file_digest(stream,'sha256').hexdigest()==item['sha256'],'Archived payload mismatch '+item['path']
            assert archive.getinfo(item['path']).file_size==item['bytes']
    receipt={'path':str(output),'file_count':len(payloads)+1,'bytes':output.stat().st_size,'sha256':digest(output),'all_payloads_verified':True,'all_predecessor_paths_preserved':True,'input_version':25}
    output.with_suffix('.verification.json').write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps(receipt))

if __name__=='__main__':
    main()
