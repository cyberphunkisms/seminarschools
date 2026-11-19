#!/usr/bin/env python3
"""Package the scoped BB amendment while retaining every predecessor payload."""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import zipfile
from package_integrity import write_verified_archive
from build_lock import inherited_release_build_root, require_release_build_lock

KEY = "bb_session_context_2026_10_27"
BASE = "10b081522270af362009e12336dd392be1ab2bcf0d11ccb76bee0be741348953"

def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    require_release_build_lock(inherited_release_build_root(root))
    baseline, output = args.baseline.resolve(), args.output.resolve()
    if output.is_relative_to(root) or output == baseline:
        raise RuntimeError("Successor output must be outside the source tree and preserve the predecessor")
    if digest(baseline) != BASE:
        raise RuntimeError("Wrong predecessor archive")
    release = json.loads((root / "RELEASE_MANIFEST.json").read_text())
    update = release[KEY]
    contract = json.loads((root / update["preservation_contract"]).read_text())
    with zipfile.ZipFile(baseline) as old:
        prior = json.loads(old.read("PACKAGE_CONTENTS_SHA256.json"))
        if prior["files"] != contract["baseline_files"]:
            raise RuntimeError("Preservation contract differs from the actual predecessor inventory")
        if len(old.namelist()) != 21603:
            raise RuntimeError("Predecessor member inventory changed")
    paths = [root / item["path"] for item in prior["files"] if item["path"] != "PACKAGE_CONTENTS_SHA256.json"]
    for relative in contract["added_paths"]:
        if relative in {item["path"] for item in prior["files"]}:
            raise RuntimeError("An added path already exists in the predecessor")
        paths.append(root / relative)
    import shutil
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node is required for the preservation gate")
    subprocess.run([node, "scripts/verify-bb-session-preservation.js"], cwd=root, check=True)
    packaged = write_verified_archive(root, output, paths,
        {"release_id":update["release_id"],"generated_at":update["generated_at"]},
        prior.get("package_kind", "seminar-schools-complete-editable-site-source"))
    (root / "PACKAGE_CONTENTS_SHA256.json").write_text(json.dumps(packaged["manifest"],ensure_ascii=False,sort_keys=True,indent=2)+"\n")
    with zipfile.ZipFile(output) as archive:
        expected = {item["path"] for item in prior["files"]} | set(contract["added_paths"]) | {"PACKAGE_CONTENTS_SHA256.json"}
        if set(archive.namelist()) != expected or len(archive.namelist()) != len(expected):
            raise RuntimeError("Successor lost or duplicated a predecessor path")
        protected = {item["path"]:item for item in prior["files"] if item["path"].startswith("EDITABLE_MASTERS/") or item["path"] in contract["protected_canonical_paths"]}
        for relative,item in protected.items():
            if hashlib.sha256(archive.read(relative)).hexdigest() != item["sha256"]:
                raise RuntimeError("Protected archived source changed: "+relative)
    report = {"schema":"bb-session-amendment-archive-verification-v1","archive_sha256":packaged["archive_sha256"],
        "archive_bytes":packaged["archive_bytes"],"payload_files":packaged["file_count"],
        "preserved_predecessor_payloads":len(prior["files"]),"added_payloads":len(contract["added_paths"]),
        "all_members_crc_and_sha256_verified":True,"protected_canonical_and_master_files_preserved":len(protected),
        "scope":"Scoped BB amendment and complete predecessor preservation; no full-site or external-host certification"}
    report_path=output.with_suffix(output.suffix+".verification.json")
    report_path.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))

if __name__ == "__main__":
    main()
