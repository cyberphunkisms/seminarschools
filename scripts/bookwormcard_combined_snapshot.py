"""Read the verified v36 stage while restoring earlier archive payloads."""
from pathlib import Path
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
 elif r.get('schema')=='lossless-payload-json-overlay-v1':
  basis=_decode(root,r['basis'],seen)
  if SHA(basis)!=r['basis_sha256']:raise ValueError('Card JSON snapshot basis changed')
  data=json.loads(basis);data.update(r['set'])
  for key in r['remove']:data.pop(key,None)
  value=(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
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
def read_v36(root,relative):
 root=Path(root);p=root/'RELEASE_MANIFEST.json'
 if not p.exists():return _inside(root,relative).read_bytes()
 st=p.stat();key=(str(p),st.st_size,st.st_mtime_ns)
 if key not in _cache:
  m=json.loads(p.read_bytes());u=m.get('bookwormcard_combined_2026_10_29');rows={}
  if u:
   if u.get('schema')!='bookwormcard-combined-document-v1'or u.get('input_version')!=36 or u.get('predecessor_sha256')!='15efa350b3a748b5770400eadc940175752284fdadfb69cba72909df6c2858b6':raise ValueError('Card snapshot predecessor changed')
   raw=_inside(root,u['receipt_path']).read_bytes()
   if SHA(raw)!=u['receipt_sha256']:raise ValueError('Card snapshot receipt changed')
   c=json.loads(raw);rows={r['path']:r for r in c['changes']}
  _cache.clear();_cache[key]=rows
 r=_cache[key].get(relative)
 if not r:return _inside(root,relative).read_bytes()
 raw=_decode(root,r['storage_path'])
 if len(raw)!=r['before_bytes']or SHA(raw)!=r['before_sha256']:raise ValueError('Card v36 predecessor mismatch '+relative)
 return raw
