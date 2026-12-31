"""Publish the reviewed student tree after all upstream asset generators.

Numbered parts form XZ streams. Each record has a JSON header, a newline
and literal bytes. Copy spans are against a named public file already in
the build. The books group provides complete print files independently of
upstream PDF generator versions. The expected SHA-256 is always for the entire rebuilt file.
Never serve the installer, its archives or a partial output.
"""
import hashlib
import json
import lzma
import os
import posixpath
import re
import runpy
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
GROUPS = {'books': 39, 'paper': 16, 'art': 5, 'activities': 20, 'pages': 5,
          'site': 5, 'corrections': 1, 'supplement': 38}
RELEASE = 'seminar-schools-design-2026-12-30-r11'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def target(root, name):
    p = root / name
    if (not name or name.startswith(('/', 'atlas/', 'private/', 'teacher-only/', 'staff/'))
            or '..' in p.parts or p.resolve() != p):
        raise ValueError('Unsafe build path ' + name)
    return p


def save(p, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=p.parent, delete=False) as f:
        f.write(data)
    tmp = Path(f.name)
    tmp.chmod(0o644)
    tmp.replace(p)


def records(name, total):
    with tempfile.TemporaryFile() as raw:
        for n in range(total):
            part = HERE / ('%s.xz.%03d' % (name, n))
            raw.write(part.read_bytes())
        raw.seek(0)
        with lzma.open(raw, 'rb') as stream:
            while True:
                line = stream.readline()
                if not line:
                    return
                key, expected, src, spans, size = json.loads(line)
                literal = stream.read(size)
                if len(literal) != size:
                    raise ValueError('Truncated record ' + key)
                yield key, expected, src, spans, literal


def rebuild(source, spans, literal):
    result = bytearray()
    cursor = 0
    for count, offset, length in spans:
        if min(count, offset, length) < 0 or offset + length > len(source):
            raise ValueError('Invalid source range')
        result.extend(literal[cursor:cursor+count])
        cursor += count
        result.extend(source[offset:offset+length])
    result.extend(literal[cursor:])
    return result


def install(root):
    files = {}
    for name, parts in GROUPS.items():
        count = 0
        for key, expected, src, spans, literal in records(name, parts):
            p = target(root, key)
            if not p.is_file() or sha(p.read_bytes()) != expected:
                if spans:
                    base = target(root, src)
                    if not base.is_file():
                        raise ValueError('Missing print source ' + src)
                    data = rebuild(base.read_bytes(), spans, literal)
                else:
                    data = literal
                if sha(data) != expected:
                    raise ValueError('Mismatched public source for ' + key)
                save(p, data)
                del data
            files[key] = expected
            count += 1
        print('School design', name, count, flush=True)
    return files


# The two search pages were updated last. Refresh the same cache key
# on every lesson that imports either copy of the teaching path helper.
REFERENCE = re.compile(rb'(\s(?:src|href)\s*=\s*)(["\x27])((?:[/.\w-]{0,116}/)?teaching-paths\.js)(?:\?v=[a-zA-Z0-9_.-]+)?\2', re.I)


def refresh(key, data, resources):
    def update(match):
        name = posixpath.normpath(posixpath.join('/', posixpath.dirname(key), match[3].decode())).lstrip('/')
        if name not in resources:
            return match[0]
        return match[1] + match[2] + match[3] + b'?v=' + resources[name] + match[2]
    return REFERENCE.sub(update, data)



def fit_book_footer(key, data):
    """Keep the page reference and Original files action readable at 200%."""
    if not key.startswith(('bb/books/shelley/workbook/', 'bb/books/klara/workbook/')) or not key.endswith('.html'):
        return data
    old = b'footer{font-size:.76rem}footer button{padding:6px;min-width:max-content}'
    fixed = (b'footer{font-size:.76rem}#reader footer{flex-wrap:wrap}'
             b'#reader footer #sourcepage{overflow-wrap:anywhere}'
             b'footer button{padding:6px;min-width:0;max-width:100%;overflow-wrap:anywhere}')
    if fixed in data:
        return data
    if data.count(old) != 1:
        raise ValueError('Workbook footer changed ' + key)
    return data.replace(old, fixed)


def check_withdrawals(root, assets, files):
    """Apply December's withdrawal to the inherited R11 inventory only."""
    record = json.loads((HERE.parent / 'december' / 'withdraw.json').read_bytes())
    withdrawn = {Path(p).relative_to('public').as_posix() for p in record}
    inherited = {
        'grammarlogic/books/English_Grammar_and_Vocabulary_Answer_Key.pdf',
        'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Answer_Key.pdf',
    }
    if len(withdrawn) != 107 or withdrawn.intersection(assets) != inherited or withdrawn.intersection(files):
        raise ValueError('Unexpected workbook withdrawal inventory')
    for key in withdrawn:
        if target(root, key).exists():
            raise ValueError('Withdrawn workbook path restored ' + key)
    for key in inherited:
        del assets[key]
    return len(withdrawn)


def retain_workbook_guidance(root, assets):
    """Keep the R11 layout and the same corrections as the upstream PDFs."""
    workbook = runpy.run_path(str(HERE.parent / 'december' / 'workbooks.py'))
    readers = workbook['readers']
    if len(set(readers)) != 9 or b'id="workbook-sources"' not in target(
            root, 'teacherresources/english-grammar-vocabulary/index.html').read_bytes():
        raise ValueError('Workbook source routes changed')

    def correct(match):
        text = workbook['revise'](match[1])
        link = '<a href="' + workbook['source'] + '">workbook sources</a>'
        return '<p>' + text.replace('workbook sources', link) + '</p>'

    for prefix in readers:
        key = prefix + '.html'
        page = target(root, key)
        text = page.read_text(encoding='utf-8')
        corrected, count = re.subn(r'<p>([^<]*?answer key[^<]*?)</p>', correct, text)
        if count != (2 if prefix.endswith('/001') else 1) or 'answer key' in corrected.lower():
            raise ValueError('Unexpected workbook instructions ' + key)
        data = corrected.encode('utf-8')
        save(page, data)
        assets[key] = sha(data)


def preserve_aliases(root, assets):
    """Keep earlier generated copies from shadowing reviewed R11 routes."""
    rules = (root / '_redirects').read_text(encoding='utf-8').splitlines()
    if ('/modules/polymyth-pet/ /bb/opening/#matrix 302' not in rules or
            '/modules/* /bb/play/modules/:splat 302' not in rules or
            '/polymythpersonalitytest/pilot/ /polymythpersonalitytest/ 302' not in rules):
        raise ValueError('Unexpected lesson or pilot redirects')
    aliases = {
        'polymythpersonalitytest/pilot/index.html': 'polymythpersonalitytest/index.html',
        'modules/polymyth-pet/index.html': 'bb/opening/index.html',
    }
    for key in assets:
        if key.startswith('bb/play/modules/'):
            aliases[key.removeprefix('bb/play/')] = key

    # Only move unlisted copies with verified replacements. Keep the earlier
    # output outside the publish directory and leave unique resources alone.
    stage = None
    count = 0
    for name, replacement in aliases.items():
        if name in assets or replacement not in assets:
            continue
        old = target(root, name)
        if not old.is_file():
            continue
        if stage is None:
            stage = Path(tempfile.mkdtemp(prefix='.prior-lessons-', dir=root.parent))
        dest = stage / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        old.rename(dest)
        count += 1
    print('Preserved', count, 'earlier copies outside the published routes', flush=True)


def publish(root):
    root = root.resolve(strict=True)
    previous = json.loads((root / 'site-release.json').read_bytes())
    files = install(root)
    marker = root / 'site-release.json'
    release = json.loads(marker.read_bytes())
    assets = release['asset_digests']
    if (release.get('release_id') != RELEASE or len(assets) != 19560 or len(files) != 18543
            or set(files) - set(assets) != {'site-release.json'}):
        raise ValueError('Release inventory mismatch')
    release['withdrawn_answer_routes'] = check_withdrawals(root, assets, files)
    resources = {k: assets[k][:12].encode() for k in ('js/teaching-paths.js', 'bb/play/js/teaching-paths.js')}
    workbook_updates = []
    missing = []
    changed = []
    generated = 0
    for key, expected in assets.items():
        p = target(root, key)
        if not p.is_file():
            missing.append(key)
            continue
        data = p.read_bytes()
        actual = sha(data)
        if key in files and (files[key] != expected or actual != expected):
            raise ValueError('Output mismatch ' + key)
        if actual != expected:
            # Files generated upstream can have different PDF metadata.
            if not data or (key.lower().endswith('.pdf') and not data.startswith(b'%PDF-')):
                raise ValueError('Invalid generated file ' + key)
            assets[key] = actual
            generated += 1
        if key.endswith('.html') and b'teaching-paths.js' in data:
            updated = refresh(key, data, resources)
            if updated != data:
                if (REFERENCE.sub(b'', updated) != REFERENCE.sub(b'', data)
                        or refresh(key, updated, resources) != updated):
                    raise ValueError('Unexpected markup change ' + key)
                save(p, updated)
                assets[key] = sha(updated)
                changed.append(key)
        fixed = fit_book_footer(key, data)
        if fixed != data:
            if key in changed:
                fixed = fit_book_footer(key, updated)
            save(p, fixed)
            assets[key] = sha(fixed)
            workbook_updates.append(key)
    if len(workbook_updates) != 4:
        raise ValueError('Unexpected number of workbook footers')
    if missing:
        raise ValueError('Missing from prior publishers: ' + str(len(missing)) + ' ' + repr(missing[:15]))
    retain_workbook_guidance(root, assets)
    if sum(k.endswith('.html') for k in assets) != 13611:
        raise ValueError('Page count changed')
    for key, h in assets.items():
        if sha((root / key).read_bytes()) != h:
            raise ValueError('Verification failed ' + key)
    preserve_aliases(root, assets)
    for key in ('novel_studies', 'reading_room'):
        if key in previous:
            release.setdefault(key, previous[key])
    commit = os.getenv('COMMIT_REF', '')
    if re.fullmatch('[a-f0-9]{40}', commit):
        release.update(commit=commit, publication='production')
    release['predecessor_release_id'] = (previous.get('predecessor_release_id')
                                         if previous.get('release_id') == RELEASE
                                         else previous.get('release_id'))
    release['verified_assets'] = len(assets)
    release['verified_pages'] = 13611
    release['workbook_footers'] = len(workbook_updates)
    release['refreshed_lesson_pages'] = len(changed)
    print('Verified', len(assets), 'files plus release record,', generated,
          'regenerated upstream,', len(changed), 'cache refreshes', flush=True)
    save(marker, json.dumps(release, ensure_ascii=False, separators=(',', ':')).encode())


if __name__ == '__main__':
    publish(Path(sys.argv[1]))
