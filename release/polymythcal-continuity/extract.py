from pathlib import Path
from hashlib import sha256
import json,sys,tarfile,re
here=Path(__file__).resolve().parent;dst=Path(sys.argv[1]).resolve(strict=True)
manifest=json.loads((here/'manifest.json').read_text())
assert sha256((here/'snapshot.tar.gz').read_bytes()).hexdigest()==manifest['archive_sha256']
rows={r['path']:r for r in manifest['files'] if r['live'] is not None}
assert len(rows)==len([r for r in manifest['files'] if r['live'] is not None])
with tarfile.open(here/'snapshot.tar.gz','r:gz') as t:
 seen=set()
 for item in t:
  n=item.name
  assert item.isfile() and n in rows and n not in seen and not n.startswith('/') and '..' not in Path(n).parts
  data=t.extractfile(item).read()
  assert len(data)==rows[n]['bytes'] and sha256(data).hexdigest()==rows[n]['live']
  out=dst/n;assert out.resolve().is_relative_to(dst);out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(data);seen.add(n)
 assert seen==set(rows)
