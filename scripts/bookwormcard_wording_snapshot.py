"""Read the verified v35 stage while restoring earlier archive payloads."""
from pathlib import Path
from bookwormcard_combined_snapshot import read_v36
import base64,hashlib,json
SHA=lambda b:hashlib.sha256(b).hexdigest()
def _inside(root,relative):
 p=(root/relative).resolve()
 if not p.is_relative_to(root.resolve()):raise ValueError('Card snapshot escapes archive')
 return p
def _decode(root,relative,seen=None):
 seen=set()if seen is None else seen
 if relative in seen:raise ValueError('Cyclic card snapshot')
 seen.add(relative);raw=_inside(root,relative).read_bytes()
 if b'lossless-payload-'not in raw[:200]:return raw
 r=json.loads(raw)
 if r.get('schema')=='lossless-payload-reference-v1':value=_decode(root,r['target'],seen)
 elif r.get('schema')=='lossless-payload-byte-splices-v1':
  basis=_decode(root,r['basis'],seen)
  if SHA(basis)!=r['basis_sha256']:raise ValueError('Card snapshot basis changed')
  parts=[];cursor=0
  for start,stop,value in r['operations']:
   if not isinstance(start,int)or not isinstance(stop,int)or start<cursor or stop<start or stop>len(basis):raise ValueError('Invalid card snapshot delta')
   parts.extend([basis[cursor:start],base64.b64decode(value,validate=True)]);cursor=stop
  parts.append(basis[cursor:]);value=b''.join(parts)
 else:return raw
 if len(value)!=r['bytes']or SHA(value)!=r['sha256']:raise ValueError('Card snapshot reconstruction changed')
 return value
_cache={}
def read_v35(root,relative):
 root=Path(root);p=root/'RELEASE_MANIFEST.json'
 if not p.exists():return _inside(root,relative).read_bytes()
 st=p.stat();key=(str(p),st.st_size,st.st_mtime_ns)
 if key not in _cache:
  m=json.loads(p.read_bytes());u=m.get('bookwormcard_wording_2026_10_29');rows={}
  if u:
   if u.get('schema')!='bookwormcard-player-wording-v1'or u.get('input_version')!=35 or u.get('predecessor_sha256')!='73558fc50aca694fcaefbef1616347d34b15c9585bc38812c883fd506b6ceb70':raise ValueError('Card snapshot predecessor changed')
   raw=_inside(root,u['receipt_path']).read_bytes()
   if SHA(raw)!=u['receipt_sha256']:raise ValueError('Card snapshot receipt changed')
   c=json.loads(raw);rows={r['path']:r for r in c['changes']}
  _cache.clear();_cache[key]=rows
 r=_cache[key].get(relative)
 if not r:return read_v36(root,relative)
 raw=_decode(root,r['storage_path'])
 if len(raw)!=r['before_bytes']or SHA(raw)!=r['before_sha256']:raise ValueError('Card v35 predecessor mismatch '+relative)
 return raw
