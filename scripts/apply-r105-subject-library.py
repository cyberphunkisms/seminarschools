"""Restore the reviewed subject catalogue over the exact R105 production predecessor."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import json
import re
import zlib

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT / 'release/r105-subject-library'
METADATA = {
    'PUBLIC_FILES_SHA256.json',
    'PDF_QR_RELEASE_MANIFEST.json',
    'data/public-cgc1w.json',
    'data/public-student-modules.json',
    'data/student-library.json',
    'public/site-release.json',
}
ASSETS = re.compile(
    r'^(?:public/)?modules/(?:index\.html|[a-z0-9-]+(?:/[a-z0-9-]+){0,2}/index\.html'
    r'|rome-zulu/(?:rome|zulu|compare|worksheets|zulu-caption-lab)\.html'
    r'|(?:1|136|english/ran)/(?:lesson|worksheet)\.pdf|1/lesson\.js|assets/(?:learning-library-[0-9a-f]{12}\.(?:css|js)|study-layout-[0-9a-f]{12}\.css))$'
)

def digest(data):
    return sha256(data).hexdigest()

def checked_sections(manifest):
    chunks = []
    for index, record in enumerate(manifest['parts'], 1):
        file = RELEASE / f'payload-{index:02d}.base64'
        if file.name != record['file'] or file.is_symlink():
            raise ValueError('Unexpected subject library payload')
        data = b64decode(file.read_bytes().strip(), validate=True)
        if len(data) != record['bytes'] or digest(data) != record['sha256']:
            raise ValueError('Subject payload hash differs: ' + file.name)
        chunks.append(data)
    reader = zlib.decompressobj()
    raw = reader.decompress(b''.join(chunks),manifest['payload_bytes']+1)
    if (not reader.eof or reader.unused_data or len(raw) != manifest['payload_bytes']
            or digest(raw) != manifest['payload_sha256']):
        raise ValueError('Subject library patch differs')
    return json.loads(raw)

def patch(base,operations):
    output = []
    for change in operations:
        if isinstance(change, str):
            output.append(b64decode(change, validate=True))
        else:
            start, length = change
            if not 0 <= start <= start + length <= len(base):
                raise ValueError('Subject patch source range is invalid')
            output.append(base[start:start+length])
    return b''.join(output)

def install():
    manifest = json.loads((RELEASE/'manifest.json').read_bytes())
    if manifest['version'] != 1 or not 0 < manifest['payload_bytes'] < 28_000_000:
        raise ValueError('Unknown subject library patch')
    operations = checked_sections(manifest)
    successor = ROOT / 'release/r105-site-synthesis/manifest.json'
    successor_hashes = {
        entry['path']: entry['sha256'] for entry in json.loads(successor.read_bytes())['files']
    } if successor.is_file() else {}
    pending = []
    seen = set()
    for row in manifest['files']:
        name = row['path']
        path = ROOT/name
        if name in seen or (name not in METADATA and not ASSETS.fullmatch(name)) or path.resolve() != path:
            raise ValueError('Unexpected subject release path: ' + name)
        seen.add(name)
        is_file=path.is_file()
        original=path.read_bytes() if is_file else b''
        before=digest(original) if is_file else None
        if before == row['sha256'] or (before is not None and before == successor_hashes.get(name)):
            continue
        if before != row['before']:
            raise ValueError('Subject release predecessor differs: ' + name)
        result=patch(original,operations[row['patch']])
        if len(result)!=row['bytes'] or digest(result)!=row['sha256']:
            raise ValueError('Reviewed lesson bytes differ: ' + name)
        pending.append((path,result))
    for path,data in pending:
        path.parent.mkdir(parents=True,exist_ok=True)
        temporary=path.with_name(path.name+'.study-release.tmp')
        try:
            with temporary.open('xb') as out:
                out.write(data)
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    print(f'Applied the subject library to {len(pending)} files.')

if __name__=='__main__':
    install()
