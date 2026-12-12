"""Verify the calendar's governed compatibility files and rendered mirrors."""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
from pathlib import Path

EMPTY_UNDATED = (
    b"BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"
    b"PRODID:-//Seminar Schools//Polymythcal//EN\r\nCALSCALE:GREGORIAN\r\n"
    b"X-WR-CALNAME:Date not yet announced\r\nEND:VCALENDAR\r\n"
)


def preserved_undated_downloads(root: Path) -> dict[str, bytes]:
    contract = json.loads((root / "data/futureproofing/preserved-public-downloads.json").read_text(encoding="utf-8"))
    if contract["schema"] != "seminarschools-preserved-public-downloads-v1":
        raise ValueError("Unknown public download preservation contract")
    preserved = {}
    for row in contract["files"]:
        if row.get("kind") != "undated-feed-placeholder":
            continue
        path = row["path"]
        source = "data/futureproofing/r39-preserved-public/" + path
        if (
            not re.fullmatch(r"polymythseminars/ics/[a-z0-9-]+\.ics", path)
            or row["source"] != source or path in preserved
            or row["bytes"] != len(EMPTY_UNDATED)
            or row["sha256"] != hashlib.sha256(EMPTY_UNDATED).hexdigest()
            or (root / source).read_bytes() != EMPTY_UNDATED
        ):
            raise ValueError(f"Invalid undated calendar preservation row: {path}")
        preserved[path] = EMPTY_UNDATED
    return preserved


def has_unapproved_download(path: Path, approved: bytes | None) -> bool:
    return path.exists() and (approved is None or path.read_bytes() != approved)


def rendered_monitoring_mismatches(root: Path, routes: list[str]) -> list[str]:
    """Require exact publisher-rendered bytes, including its governed epigraph."""
    relative = sorted(set(routes))
    if any(not re.fullmatch(r"polymythseminars/(?:fr/)?events/[A-Za-z0-9_.%-]+/index\.html", p) for p in relative):
        raise ValueError("Unrecognized monitoring route")
    result = subprocess.run(
        ["node", "--input-type=module", "-e", r"""
import fs from 'node:fs';
import {withPageEpigraph} from './scripts/lib/page-epigraphs.mjs';
const paths=JSON.parse(fs.readFileSync(0,'utf8'));
const failures=[];
for (const relative of paths) {
  const target='public/'+relative;
  if (!fs.existsSync(relative) || !fs.existsSync(target) ||
      !Buffer.from(withPageEpigraph(fs.readFileSync(relative,'utf8'),relative),'utf8').equals(fs.readFileSync(target))) failures.push(relative);
}
process.stdout.write(JSON.stringify(failures));
"""],
        cwd=root, input=json.dumps(relative), text=True, encoding="utf-8",
        capture_output=True, check=True, timeout=120,
    )
    return json.loads(result.stdout)
