#!/usr/bin/env python3
"""Refresh the bounded, unpaid Audit 48 report without writing calendar state."""
from __future__ import annotations

import argparse
from datetime import date, datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from verify_audit48_live_harvest import CONFIGURATION_FILES, CURRENT_REPORT, ROOT


def configuration() -> list[bytes]:
    return [sha256((ROOT / path).read_bytes()).digest() for path in CONFIGURATION_FILES]


def run(script: str, *args: object) -> None:
    subprocess.run(
        [sys.executable, "-B", str(ROOT / "scripts" / script), *map(str, args)],
        cwd=ROOT, check=True,
    )


def main() -> None:
    today = datetime.now(timezone.utc).date()
    monday = today + timedelta(days=(-today.weekday()) % 7)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run-date", type=date.fromisoformat, default=monday,
                        help="Seminar roster selection, defaulting to the next Monday UTC")
    args = parser.parse_args()
    before = configuration()
    with TemporaryDirectory(dir=CURRENT_REPORT.parent) as temp:
        work = Path(temp)
        report = work / "endpoints.json"
        structured = work / "structured.json"
        browser = work / "protest-browser.json"
        protests = work / "protests.json"
        state = work / "state.json"
        shutil.copyfile(ROOT / "data/polymythcal-protest-candidates.json", state)
        run("audit_polymythcal_live_endpoints.py", "--run-date", args.run_date,
            "--max-workers", 6, "--output", report)
        run("harvest_structured_events.py", "--run-date", args.run_date,
            "--max-pages", 8, "--max-elapsed-seconds", 45, "--max-workers", 8,
            "--http-cache", work / "structured-cache.json", "--output", structured)
        run("harvest_protests_browser_ocr.py", "--output", browser)
        run("harvest_protests.py", "--browser-ocr-input", browser, "--state", state,
            "--http-cache", work / "protest-cache.json", "--output", protests)
        if configuration() != before:
            raise RuntimeError("Source configuration changed during live audit")
        run("compose_audit48_live_harvest_evidence.py", "--report", report,
            "--structured-evidence", structured, "--browser-evidence", browser,
            "--protest-evidence", protests)
        run("verify_audit48_live_harvest.py", "--report", report, "--require-current")
        if configuration() != before:
            raise RuntimeError("Source configuration changed before report promotion")
        report.replace(CURRENT_REPORT)


if __name__ == "__main__":
    main()
