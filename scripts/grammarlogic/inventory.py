"""Record reviewed Grammar Logic outputs in the editable and prebuilt website."""
from fnmatch import fnmatchcase
import hashlib
import json
import os
import runpy
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
COURSE = ROOT / 'public/grammarlogic'
PREFIX = 'public/grammarlogic/'
URL = 'https://seminarschools.com/grammarlogic/'
sys.path.insert(0, str(ROOT / 'scripts'))
from build_lock import ReleaseBuildLock


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(path.read_bytes())


def course_files():
    if COURSE.is_symlink():
        raise ValueError('Unexpected public course symlink')
    records = []
    for path in sorted(COURSE.rglob('*')):
        if path.is_symlink():
            raise ValueError(f'Unexpected symbolic link: {path}')
        if path.is_file():
            data = path.read_bytes()
            records.append([path.relative_to(COURSE).as_posix(), len(data), digest(data)])
    return records


def check_course(records, previous):
    names = {name for name, _, _ in records}
    catalogue = read_json(COURSE / 'catalog.json')
    if catalogue['public_route'] != URL:
        raise ValueError('The public Grammar Logic route changed')
    pages = read_json(COURSE / 'pages/index.json')['documents']
    issued = {f'modules/{issue["code"]}.pdf' for issue in catalogue['issues']}
    issued.update(f'practice/{activity["id"]}.html' for activity in catalogue['activities'])
    issued.update(f'games/{r["code"]}.html' for r in catalogue['resources'] if r['type'] == 'game')
    earlier = {key for key in previous if key.startswith(('modules/', 'practice/', 'games/'))}
    if missing := (earlier - issued) | (issued - names):
        raise ValueError(f'Issued code addresses missing from the rebuilt catalogue: {sorted(missing)}')
    leaves = {row[k] for doc in pages for row in doc['pages'] for k in ('pdf', 'html')}
    leaves.update(f'pages/{doc["id"]}/index.html' for doc in pages)
    if unexpected := (names - previous.keys() - issued - leaves) | (leaves - names):
        raise ValueError(f'Files outside the reviewed catalogue output or missing generated pages: {sorted(unexpected)}')


def qr_records(previous, pdfs):
    by_name = {r['path']: r for r in previous['direct_pdfs']}
    if len(by_name) != len(previous['direct_pdfs']):
        raise ValueError('Duplicate QR manifest path')
    changed = [n for n, h in pdfs.items() if by_name.get(n, {}).get('output_sha256') != h
               or by_name[n].get('status') != 'verified-digital' or by_name[n].get('destination') != URL]
    retired = {n for n in by_name if n.startswith(PREFIX) and n not in pdfs}
    if not changed and not retired:
        return previous, 0
    from verify_print_qr import read_policy, check_pdf
    policy = read_policy(ROOT / 'scripts/print-qr-policy.json')
    inspect_pdf = runpy.run_path(str(ROOT / 'scripts/verify-pdf-qrs.py'))['inspect']
    for name in changed:
        old = by_name.get(name, {})
        rule = next((r for r in policy['rules'] if fnmatchcase(name, r['glob'])), None)
        if not rule or URL not in rule['required'] or not rule.get('all_pages_required'):
            raise ValueError(f'No all-page Grammar Logic QR policy for {name}')
        data = (ROOT / name).read_bytes()
        if digest(data) != pdfs[name]:
            raise ValueError(f'Course file changed during review: {name}')
        report = {'failures': [], 'advisories': []}
        prior_placement = {k: old[k] for k in ('placements', 'page', 'rect_points', 'search_pages', 'destination') if k in old}
        check_pdf(data, rule, prior_placement, report, scan_all=True, measure_quiet=True, advisory_dpis=set())
        geometry = inspect_pdf((name, data, None, URL, 150))
        if problems := report['failures'] + report['advisories'] + geometry['errors']:
            raise ValueError(f'QR review failed for {name}: {problems}')
        record = dict(old, path=name, output=name, output_sha256=pdfs[name],
                      output_pages=report['pages'], destination=URL, status='verified-digital')
        if old.get('output_sha256') and old['output_sha256'] != pdfs[name]:
            record['previous_edition_sha256'] = old['output_sha256']
        by_name[name] = record
    return dict(previous, direct_pdfs=[by_name[n] for n in sorted(by_name.keys() - retired)]), len(changed)


def refresh():
    expected_path = HERE / 'expected-output.json'
    public_path = ROOT / 'PUBLIC_FILES_SHA256.json'
    restore_path = ROOT / 'SOURCE_RESTORE_MANIFEST.json'
    qr_path = ROOT / 'PDF_QR_RELEASE_MANIFEST.json'
    expected = read_json(expected_path)
    previous = {n: h for n, _, h in expected['files']}
    records = course_files()
    check_course(records, previous)
    reviewed = {n: h for n, _, h in records}
    restore = read_json(restore_path)
    for row in restore['aliases']:
        source = row['from']
        if source.startswith(PREFIX) and not row['path'].startswith('grammarlogic/'):
            if reviewed.get(source[len(PREFIX):]) != row['sha256']:
                raise ValueError('An independent resource uses the previous edition: ' + row['path'])
    public = read_json(public_path)
    metadata_input = {'reviewed': records, 'publicInventory': public, 'sources': restore}
    rendered = subprocess.run(['node', str(HERE / 'manifest.cjs')], check=True, capture_output=True,
                              input=json.dumps(metadata_input).encode())
    next_public, next_restore = json.loads(rendered.stdout)
    qr = read_json(qr_path)
    next_qr, scans = qr_records(qr, {PREFIX+n: h for n, h in reviewed.items() if n.lower().endswith('.pdf')})

    # A source-only rebuild copies grammarlogic/ to public/. Check for independent
    # edits in that restored mirror before replacing any of its reviewed copies.
    updates = {}
    mirror = ROOT / 'grammarlogic'
    if mirror.is_symlink():
        raise ValueError('Unexpected course source symlink')
    owned = previous.keys() | reviewed.keys()
    for path in mirror.rglob('*'):
        if path.is_symlink() or (path.is_file() and path.relative_to(mirror).as_posix() not in owned):
            raise ValueError(f'Unknown or linked file in the course source mirror: {path}')
    for n in sorted(owned):
        dst = mirror / n
        if any(x.is_symlink() for x in (dst, *dst.parents) if x == mirror or mirror in x.parents):
            raise ValueError(f'Unexpected course source symlink: {n}')
        current = digest(dst.read_bytes()) if dst.exists() else None
        if current == reviewed.get(n):
            continue
        if current is not None and current != previous.get(n):
            raise ValueError(f'The restored source has an independent edit: {n}')
        updates[dst] = COURSE / n if n in reviewed else None

    for path, old, new in [(public_path, public, next_public), (restore_path, restore, next_restore),
                           (qr_path, qr, next_qr), (expected_path, expected, {'files': records})]:
        if old != new:
            compact = path == expected_path
            updates[path] = (json.dumps(new, ensure_ascii=False, indent=None if compact else 2,
                                        separators=(',', ':') if compact else None) + '\n').encode()
    # Stage everything before replacing live files, including backups for a
    # failed rename. The course inventory is committed last for safe retries.
    with tempfile.TemporaryDirectory(dir=ROOT, prefix='.grammarlogic-review-') as work:
        committed = []
        try:
            for i, (target, value) in enumerate(updates.items()):
                if target.exists():
                    shutil.copy2(target, Path(work) / f'{i}.old')
                if isinstance(value, Path):
                    shutil.copy2(value, Path(work) / f'{i}.new')
                elif value is not None:
                    (Path(work) / f'{i}.new').write_bytes(value)
            for i, (target, value) in enumerate(updates.items()):
                target.parent.mkdir(parents=True, exist_ok=True)
                if value is None:
                    target.unlink()
                else:
                    os.replace(Path(work) / f'{i}.new', target)
                committed.append((i, target))
        except BaseException:
            for i, target in reversed(committed):
                backup = Path(work) / f'{i}.old'
                if backup.exists():
                    os.replace(backup, target)
                else:
                    target.unlink(missing_ok=True)
            raise
    print(f'{len(records)} reviewed public course files. {scans} changed PDFs passed QR verification. {len(updates)} files updated.')


if __name__ == '__main__':
    with ReleaseBuildLock(ROOT):
        refresh()
