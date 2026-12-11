"""Install the reviewed course revision over the restored R105 publication."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZIP_STORED, ZipFile, ZipInfo
import zlib

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / 'release/r105-course-revision'
METADATA = {
    'PUBLIC_FILES_SHA256.json',
    'PDF_QR_RELEASE_MANIFEST.json',
    'data/public-cgc1w.json',
    'data/public-student-modules.json',
    'public/site-release.json',
}
COURSE = re.compile(
    r'^(?:public/)?modules/(?:index\.html|hub\.css|hub-search\.js|cgc1w/'
    r'(?:CGC1W_Explore_Canada_Workbook\.pdf|cgc1w-printable-worksheets\.zip|index\.html|'
    r'(?:sources|[0-9]{3}|lessons|sustainability-lens)(?:/[a-z0-9-]+)?/index\.html))$'
)

def digest(data):
    return sha256(data).hexdigest()

def patch_bytes(base, edits):
    result = []
    for edit in edits:
        if isinstance(edit, str):
            result.append(b64decode(edit, validate=True))
        else:
            offset, size = edit
            if not 0 <= offset <= offset + size <= len(base):
                raise ValueError('Course patch refers outside its original file')
            result.append(base[offset:offset + size])
    return b''.join(result)

def patch_zip(base, edits):
    output = BytesIO()
    with ZipFile(BytesIO(base)) as old, ZipFile(output, 'w', ZIP_STORED) as new:
        if old.namelist() != [x['name'] for x in edits]:
            raise ValueError('Worksheet list changed during restoration')
        for entry in edits:
            name = entry['name']
            raw = old.read(name)
            if digest(raw) != entry['before']:
                raise ValueError('Original worksheet has changed: ' + name)
            data = patch_bytes(raw, entry['edits'])
            if digest(data) != entry['after']:
                raise ValueError('Restored worksheet does not match: ' + name)
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            new.writestr(info, data)
    return output.getvalue()

def main():
    manifest = json.loads((DIRECTORY / 'manifest.json').read_bytes())
    if manifest['version'] != 1 or not 0 < manifest['payload_bytes'] < 40_000_000:
        raise ValueError('Unrecognized course manifest')
    pieces = []
    for index, entry in enumerate(manifest['parts'], 1):
        part = DIRECTORY / f'payload-{index:02}.base64'
        if part.name != entry['file'] or part.is_symlink():
            raise ValueError('Unexpected course patch part')
        data = b64decode(part.read_bytes().strip(), validate=True)
        if len(data) != entry['bytes'] or digest(data) != entry['sha256']:
            raise ValueError('Course patch part failed verification: ' + part.name)
        pieces.append(data)
    unpack = zlib.decompressobj()
    payload = unpack.decompress(b''.join(pieces), manifest['payload_bytes'] + 1)
    if not unpack.eof or unpack.unused_data or len(payload) != manifest['payload_bytes']:
        raise ValueError('Expanded course patch size differs')
    if digest(payload) != manifest['payload_sha256']:
        raise ValueError('Expanded course patch differs')
    patch = json.loads(payload)
    successors = [ROOT / 'release' / name / 'manifest.json' for name in
                  ('r105-subject-library', 'r105-site-synthesis')]
    successor_hashes = {}
    for successor in successors:
        if successor.is_file():
            for entry in json.loads(successor.read_bytes())['files']:
                successor_hashes.setdefault(entry['path'], set()).add(entry['sha256'])

    staged = []
    seen = set()
    for row in manifest['files']:
        name = row['path']
        target = ROOT / name
        if (name in seen or not (name in METADATA or COURSE.fullmatch(name))
                or target.resolve() != target):
            raise ValueError('Unexpected course revision file: ' + name)
        seen.add(name)
        current = target.read_bytes()
        before = digest(current)
        if before == row['sha256'] or before in successor_hashes.get(name, ()):
            continue
        if before != row['before']:
            raise ValueError('Course revision base differs: ' + name)
        edits = patch[row['patch']]
        updated = patch_zip(current, edits) if row['kind'] == 'zip' else patch_bytes(current, edits)
        if digest(updated) != row['sha256'] or len(updated) != row['bytes']:
            raise ValueError('Course revision content differs: ' + name)
        staged.append((target,updated))
    for target,data in staged:
        temporary = target.with_name(target.name + '.course-revision.tmp')
        try:
            with temporary.open('xb') as stream:
                stream.write(data)
            temporary.replace(target)
        finally:
            temporary.unlink(missing_ok=True)
    print(f'Applied the reviewed course revision to {len(staged)} files.')

if __name__ == '__main__':
    main()

