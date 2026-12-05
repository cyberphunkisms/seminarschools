#!/usr/bin/env python3
"""Verify exact QR payloads in source artwork and printed PDF page renders."""
from __future__ import annotations

import argparse
from dataclasses import dataclass
from fnmatch import fnmatchcase
from hashlib import sha256
from io import BytesIO
import json
from math import dist
from pathlib import Path
import sys
from urllib.parse import urlsplit
from zipfile import BadZipFile, ZipFile

import pymupdf
from PIL import Image
import zxingcpp


FORMATS = {".pdf", ".png", ".svg"}
POINTS_PER_INCH = 72
PAGE_DPI = (150, 300)
CHECK_ERRORS = (BadZipFile, KeyError, OSError, ValueError, RuntimeError)


@dataclass
class Mark:
    payload: bytes
    corners: list[tuple[int, int]]
    module_count: int

    @property
    def center(self):
        return pymupdf.Point(*(sum(corner[i] for corner in self.corners) / 4 for i in (0, 1)))

    @property
    def symbol_px(self):
        return min(dist(a, b) for a, b in zip(self.corners, self.corners[1:] + self.corners[:1]))

    def within(self, rectangle):
        return rectangle.contains(self.center) and all(
            rectangle.x0 - 2 <= x <= rectangle.x1 + 2 and rectangle.y0 - 2 <= y <= rectangle.y1 + 2
            for x, y in self.corners
        )


def decode(image):
    results = zxingcpp.read_barcodes(
        image, formats=zxingcpp.BarcodeFormat.QRCode, try_invert=False
    )
    for item in results:
        corners = (item.position.top_left, item.position.top_right,
                   item.position.bottom_right, item.position.bottom_left)
        yield Mark(item.bytes, [(p.x, p.y) for p in corners],
                   17 + 4 * int(item.extra["Version"]))


def pdf_image(page, dpi):
    pixmap = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY, alpha=False)
    return Image.frombytes("L", (pixmap.width, pixmap.height), pixmap.samples)


def artwork_image(data, suffix):
    if suffix == ".png":
        with Image.open(BytesIO(data)) as original:
            rgba = original.convert("RGBA")
            paper = Image.new("RGBA", rgba.size, "white")
            return Image.alpha_composite(paper, rgba).convert("L")
    with pymupdf.open(stream=data, filetype="svg") as document:
        page = document[0]
        scale = 1000 / max(page.rect.width, page.rect.height)
        pixmap = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale),
                                 colorspace=pymupdf.csGRAY, alpha=False)
        return Image.frombytes("L", (pixmap.width, pixmap.height), pixmap.samples)


def quiet_fraction(image, mark, modules, light_threshold):
    """Sample an outer band from the QR corners in the plane of the print."""
    if modules <= 0:
        return None
    if min(x for x, _ in mark.corners) < 0 or min(y for _, y in mark.corners) < 0:
        return 0.0
    samples_per_module = 2
    grid = (mark.module_count + 2 * modules) * samples_per_module
    top_left, top_right, bottom_right, bottom_left = mark.corners

    def interpolate(u, v):
        return tuple(round((1-u) * (1-v) * a + u * (1-v) * b + u * v * c + (1-u) * v * d)
                     for a, b, c, d in zip(top_left, top_right, bottom_right, bottom_left))

    good = total = 0
    for row in range(grid):
        for col in range(grid):
            u = ((col + .5) / samples_per_module - modules) / mark.module_count
            v = ((row + .5) / samples_per_module - modules) / mark.module_count
            if 0 <= u <= 1 and 0 <= v <= 1:
                continue
            x, y = interpolate(u, v)
            total += 1
            good += (0 <= x < image.width and 0 <= y < image.height
                     and image.getpixel((x, y)) >= light_threshold)
    return good / total if total else 0.0


def url_list(values, title):
    if not isinstance(values, list) or not values or not all(isinstance(v, str) for v in values):
        raise ValueError(f"{title} must be a nonempty list of exact HTTPS URLs")
    for value in values:
        parsed = urlsplit(value)
        if parsed.scheme != "https" or not parsed.hostname or any(x.isspace() for x in value):
            raise ValueError(f"{title} has an invalid exact HTTPS URL: {value}")
    return set(values)


def read_policy(path):
    policy = json.loads(path.read_text())
    if policy.get("version") != 1 or not policy.get("rules"):
        raise ValueError("QR policy must contain version 1 and an ordered list of rules")
    for rule in policy["rules"]:
        if not isinstance(rule["glob"], str) or not rule["glob"]:
            raise ValueError("Each QR policy rule needs a nonempty glob")
        required = url_list(rule["required"], f'{rule["glob"]} required')
        allowed = url_list(rule.get("allowed", rule["required"]), f'{rule["glob"]} allowed')
        if required - allowed:
            raise ValueError(f'{rule["glob"]}: allowed must include required URLs')
        if "placement_required" in rule:
            placement_urls = url_list(rule["placement_required"], f'{rule["glob"]} placement_required')
            if placement_urls - allowed:
                raise ValueError(f'{rule["glob"]}: allowed must include placement_required URLs')
        if any(not isinstance(dpi, int) or dpi <= 0 for dpi in rule.get("dpi", PAGE_DPI)):
            raise ValueError(f'{rule["glob"]}: DPI values must be positive integers')
        if "dpi" in rule and not rule["dpi"]:
            raise ValueError(f'{rule["glob"]}: at least one PDF DPI value is required')
        quiet = rule.get("min_quiet_modules", 0)
        if not isinstance(quiet, int) or not 0 <= quiet <= 12:
            raise ValueError(f'{rule["glob"]}: min_quiet_modules must be an integer in 0–12')
        for key in ("min_light_fraction", "light_threshold", "min_symbol_in", "min_artwork_in",
                    "min_edge_clearance_in"):
            if key in rule and (not isinstance(rule[key], (float, int)) or rule[key] < 0):
                raise ValueError(f'{rule["glob"]}: {key} must be a nonnegative number')
        if rule.get("min_light_fraction", 0) > 1 or rule.get("light_threshold", 0) > 255:
            raise ValueError(f'{rule["glob"]}: invalid grayscale quiet-zone threshold')
    for name, dpis in policy.get("advisory_dpi_by_path", {}).items():
        if not isinstance(name, str) or not isinstance(dpis, list) or not dpis:
            raise ValueError("Legacy advisory DPI entries must contain exact paths and resolutions")
        if any(not isinstance(dpi, int) or dpi <= 0 for dpi in dpis):
            raise ValueError(f"{name}: invalid advisory DPI value")
    return policy


def check_mark(image, mark, dpi, rule, measure_quiet):
    evidence = {"payload": mark.payload.decode("utf-8", errors="backslashreplace"),
                "byte_hex": mark.payload.hex(), "corners_px": mark.corners,
                "module_count": mark.module_count}
    failures = []
    if dpi:
        width_in = mark.symbol_px / dpi
        evidence["symbol_width_in"] = round(width_in, 3)
        if width_in < rule.get("min_symbol_in", 0):
            failures.append(f"QR symbol is {width_in:.3f} in, below {rule['min_symbol_in']} in")
    light = quiet_fraction(
        image, mark, rule.get("min_quiet_modules") or (4 if measure_quiet else 0),
        rule.get("light_threshold", 220)
    )
    if light is not None:
        evidence["quiet_zone_light_fraction"] = round(light, 3)
        if rule.get("min_quiet_modules") and light < rule.get("min_light_fraction", 1):
            failures.append(f"QR quiet zone light fraction was {light:.3f}")
    return evidence, failures


def check_destination(image, marks, dpi, rule, measure_quiet):
    evidence, failures = [], []
    url_bytes = {url.encode("utf-8"): url for url in rule["required"]}
    allowed = {url.encode("utf-8") for url in rule.get("allowed", rule["required"])}
    for mark in marks:
        mark_evidence, mark_failures = check_mark(image, mark, dpi, rule, measure_quiet)
        evidence.append(mark_evidence)
        failures.extend(mark_failures)
    found = {mark.payload for mark in marks}
    for missing in sorted(url_bytes.keys() - found):
        failures.append(f"missing exact QR payload {url_bytes[missing]}")
    for unexpected in sorted(found - allowed):
        failures.append(f"unexpected QR payload {unexpected!r}")
    return evidence, failures


def manifest_placements(entry):
    if "placements" in entry:
        return [{"page": mark["page"], "rect": mark["points"], "destination": mark.get("destination")}
                for mark in entry["placements"]]
    if "page" in entry and "rect_points" in entry:
        return [{"page": entry["page"], "rect": entry["rect_points"],
                 "destination": entry.get("destination")}]
    return []


def page_rules(rule, entry, count, scan_all):
    positions = rule.get("placements", manifest_placements(entry))
    if scan_all or rule.get("all_pages_required"):
        pages = range(1, count + 1)
    else:
        pages = rule.get("pages", range(1, count + 1) if not positions else [])
    pages = set(pages) | set(entry.get("search_pages", []))
    by_page = {index: [(None, None)] for index in pages}
    for placement in positions:
        by_page.setdefault(placement["page"], []).append(
            (pymupdf.Rect(placement["rect"]), placement.get("destination")))
    return by_page, positions


def check_pdf(data, rule, entry, report, scan_all, measure_quiet, advisory_dpis):
    dpis = rule.get("dpi", PAGE_DPI)
    with pymupdf.open(stream=data, filetype="pdf") as document:
        page_count = document.page_count
        report["pages"] = page_count
        report["renders"] = []
        failures = report["failures"]
        if "output_pages" in entry and page_count != entry["output_pages"]:
            failures.append(f"page count {page_count} differs from expected {entry['output_pages']}")
        if not page_count:
            failures.append("PDF contains no pages")
        by_page, positions = page_rules(rule, entry, page_count, scan_all)
        global_found = {dpi: set() for dpi in dpis}
        allowed = {value.encode("utf-8") for value in rule.get("allowed", rule["required"])}
        required = {value.encode("utf-8") for value in rule["required"]}

        for page_num, regions in sorted(by_page.items()):
            if not 1 <= page_num <= page_count:
                failures.append(f"declared page {page_num} is absent")
                continue
            page = document[page_num - 1]
            if rule.get("all_pages_required") and (None, None) not in regions:
                regions = [(None, None), *regions]
            for region, destination in regions:
                if region is None:
                    continue
                if destination is not None and destination.encode("utf-8") not in allowed:
                    failures.append(f"page {page_num}: placement destination is outside of policy")
                size = min(region.width, region.height) / POINTS_PER_INCH
                if not region.is_valid or region.is_empty or not page.rect.contains(region):
                    failures.append(f"page {page_num}: artwork rectangle leaves the printable page")
                if size < rule.get("min_artwork_in", 0):
                    failures.append(f"page {page_num}: artwork is {size:.3f} in, below "
                                    f"{rule['min_artwork_in']} in")
                if rule.get("min_edge_clearance_in"):
                    distance = min(region.x0 - page.rect.x0, region.y0 - page.rect.y0,
                                   page.rect.x1 - region.x1, page.rect.y1 - region.y1) / POINTS_PER_INCH
                    if distance < rule["min_edge_clearance_in"]:
                        failures.append(f"page {page_num}: artwork edge clearance is {distance:.3f} in")
            for dpi in dpis:
                decode_issues = report["advisories"] if dpi in advisory_dpis else failures
                image = pdf_image(page, dpi)
                marks = list(decode(image))
                global_found[dpi].update(mark.payload for mark in marks)
                if not marks and regions == [(None, None)] and not rule.get("all_pages_required"):
                    continue
                scans = {"page": page_num, "dpi": dpi, "marks": [],
                         "regions_points": [list(r) for r, _ in regions if r is not None]}
                for mark in marks:
                    detail, errs = check_mark(image, mark, dpi, rule, measure_quiet)
                    scans["marks"].append(detail)
                    failures.extend(f"page {page_num} at {dpi} dpi: {err}" for err in errs)
                    if mark.payload not in allowed:
                        failures.append(f"page {page_num} at {dpi} dpi: unexpected QR payload "
                                        f"{mark.payload!r}")
                for region, destination in regions:
                    if region is None and not rule.get("all_pages_required"):
                        continue
                    factor = dpi / POINTS_PER_INCH
                    region_px = region * factor if region is not None else None
                    found = {mark.payload for mark in marks
                             if region_px is None or mark.within(region_px)}
                    if destination is not None:
                        required_here = {destination.encode("utf-8")}
                    elif region is not None and "placement_required" in rule:
                        required_here = {url.encode("utf-8") for url in rule["placement_required"]}
                    else:
                        required_here = required
                    if not required_here <= found:
                        absent = sorted(x.decode("utf-8") for x in required_here - found)
                        location = f" in rectangle {list(region)}" if region is not None else ""
                        decode_issues.append(f"page {page_num} at {dpi} dpi{location}: "
                                             f"missing exact QR payload(s) {absent}")
                report["renders"].append(scans)
        for dpi, found in global_found.items():
            if not required <= found:
                decode_issues = report["advisories"] if dpi in advisory_dpis else failures
                decode_issues.append(f"document at {dpi} dpi: missing exact QR payload(s) "
                                     f"{sorted(x.decode('utf-8') for x in required - found)}")
        if rule.get("min_artwork_in", 0) and not positions:
            failures.append("artwork size requires declared placement rectangles")


class Inputs:
    def __init__(self, path):
        self.path = path
        self.zip = ZipFile(path) if path.suffix.lower() == ".zip" and path.is_file() else None

    def open_names(self, patterns):
        if self.zip:
            members = [item.filename for item in self.zip.infolist() if not item.is_dir()]
            if len(members) != len(set(members)):
                raise ValueError("release archive contains duplicate file paths")
        elif self.path.is_dir():
            members = (p.relative_to(self.path).as_posix() for p in self.path.rglob("*") if p.is_file())
        else:
            members = [self.path.name]
        return sorted(name for name in members if any(fnmatchcase(name, pat) for pat in patterns))

    def read(self, name):
        if not self.zip and self.path.is_file():
            return self.path.read_bytes()
        outer, delimiter, inner = name.partition("!")
        relative = Path(outer)
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError(f"unsafe archive-relative path: {name}")
        data = self.zip.read(outer) if self.zip else (self.path / relative).read_bytes()
        if delimiter:
            with ZipFile(BytesIO(data)) as nested:
                if nested.namelist().count(inner) != 1:
                    raise ValueError(f"inner path is absent or duplicated: {name}")
                return nested.read(inner)
        return data

    def close(self):
        if self.zip:
            self.zip.close()


def verify_asset(data, suffix, rule, report, measure_quiet):
    image = artwork_image(data, suffix)
    evidence, failures = check_destination(image, list(decode(image)), None, rule, measure_quiet)
    report.update({"marks": evidence, "pixels": [image.width, image.height]})
    report["failures"].extend(failures)


def select_entries(source, args, policy):
    if args.manifest and args.embedded_manifest:
        raise ValueError("choose a local or an embedded manifest")
    manifest = None
    if args.embedded_manifest:
        manifest = json.loads(source.read(args.embedded_manifest))
    if args.manifest:
        manifest = json.loads(args.manifest.read_text())
    entries = {}
    aliases = []
    if manifest is not None:
        for entry in manifest.get("direct_pdfs", []):
            name = entry.get("output", entry["path"])
            if name in entries:
                raise ValueError(f"duplicate manifest PDF path: {name}")
            entries[name] = entry
        aliases = manifest.get("packed_cv_copies", [])
        covered = set(source.open_names(policy.get("manifest_coverage", [])))
        missing = covered - entries.keys()
        if missing:
            raise ValueError(f"PDF build artifacts absent from the QR manifest: {sorted(missing)}")
    single_file = not source.zip and source.path.is_file()
    if not single_file:
        for name in source.open_names(args.include or policy.get("include", [])):
            entries.setdefault(name, {})
    for name in [*policy.get("expect", []), *args.expect] if not single_file else args.expect:
        entries.setdefault(name, {})
    if single_file:
        entries.setdefault(args.logical_path or source.path.name, {})
    if not entries:
        raise ValueError("no files selected")
    return entries, aliases


def run(args):
    policy = read_policy(args.policy)
    source = Inputs(args.source)
    try:
        entries, aliases = select_entries(source, args, policy)
        reports = []
        hashes = {}
        for name, entry in sorted(entries.items()):
            report = {"path": name, "failures": [], "advisories": []}
            reports.append(report)
            try:
                rule = next((r for r in policy["rules"] if fnmatchcase(name, r["glob"])), None)
                if not rule:
                    raise ValueError("no exact-destination policy matched")
                suffix = Path(name).suffix.lower()
                if suffix not in FORMATS:
                    raise ValueError(f"unsupported artifact type {suffix}")
                report["rule"] = rule["glob"]
                report["required"] = rule["required"]
                data = source.read(name)
                fingerprint = sha256(data).hexdigest()
                hashes[name] = report["sha256"] = fingerprint
                if entry.get("output_sha256", fingerprint) != fingerprint:
                    report["failures"].append("SHA-256 differs from manifest")
                if suffix == ".pdf":
                    advisory_dpis = set() if args.strict_dpi else set(
                        policy.get("advisory_dpi_by_path", {}).get(name, [])
                    )
                    check_pdf(data, rule, entry, report, args.all_pages, args.measure_quiet,
                              advisory_dpis)
                else:
                    verify_asset(data, suffix, rule, report, args.measure_quiet)
            except CHECK_ERRORS as error:
                report["failures"].append(str(error))
        alias_reports = []
        if aliases:
            nested_packs = {}
            try:
                for entry in aliases:
                    name, loose = entry["path"], entry["loose_path"]
                    failure = []
                    alias = {"path": name, "same_as": loose, "failures": failure}
                    alias_reports.append(alias)
                    outer, separator, inner = name.partition("!")
                    try:
                        if not separator:
                            raise ValueError("packed copy path lacks its ZIP member name")
                        if outer not in nested_packs:
                            nested_packs[outer] = ZipFile(BytesIO(source.read(outer)))
                        pack = nested_packs[outer]
                        if pack.namelist().count(inner) != 1:
                            raise ValueError("packed copy missing or duplicated")
                        fingerprint = sha256(pack.read(inner)).hexdigest()
                        alias["sha256"] = fingerprint
                        if fingerprint != hashes.get(loose) or fingerprint != entry["output_sha256"]:
                            failure.append("packed copy differs from the verified loose PDF or manifest")
                    except CHECK_ERRORS as error:
                        failure.append(str(error))
            finally:
                for pack in nested_packs.values():
                    pack.close()
        return reports, alias_reports
    finally:
        source.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="release ZIP, artifact tree, or single PDF/PNG/SVG")
    parser.add_argument("--policy", type=Path, required=True)
    parser.add_argument("--embedded-manifest", help="manifest path inside the ZIP or tree")
    parser.add_argument("--manifest", type=Path, help="external R24-style PDF and alias manifest")
    parser.add_argument("--include", action="append", help="glob selecting files beyond the manifest")
    parser.add_argument("--expect", action="append", default=[], help="required file at an exact path")
    parser.add_argument("--logical-path", help="policy path for a standalone file")
    parser.add_argument("--all-pages", action="store_true", help="also inspect non-placement pages")
    parser.add_argument("--strict-dpi", action="store_true", help="fail on legacy DPI advisories")
    parser.add_argument("--measure-quiet", action="store_true", help="report nominal four-module band")
    parser.add_argument("--report", type=Path, help="write the JSON report")
    args = parser.parse_args()
    try:
        reports, aliases = run(args)
    except CHECK_ERRORS as error:
        print(f"QR check could not run: {error}", file=sys.stderr)
        return 2
    failures = [report for report in [*reports, *aliases] if report["failures"]]
    advisories = [report for report in reports if report["advisories"]]
    result = {"files": reports, "aliases": aliases, "failed_files": len(failures),
              "advisory_files": len(advisories),
              "scope": "digital evidence from source artwork and rendered PDF pages"}
    if args.report:
        args.report.write_text(json.dumps(result, indent=2) + "\n")
    for report in failures:
        for failure in report["failures"]:
            print(f"{report['path']}: {failure}", file=sys.stderr)
    for report in advisories:
        for issue in report["advisories"]:
            print(f"{report['path']}: advisory: {issue}", file=sys.stderr)
    print(f"{len(reports)} files, {len(aliases)} packed aliases, {len(failures)} failed, "
          f"{len(advisories)} with legacy DPI advisories")
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
