"""Keep Leizu's confirmed full/partial-waiver pledge consistent on all home pages."""
from pathlib import Path
from hashlib import sha256
import json,re,argparse
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[1]
C=json.loads((HERE/'contract.json').read_text())
H=lambda x:sha256(x).hexdigest()
def transform(s,seg):
 for k in ('faq.a12','ch.scholar.p1'):
  pattern=re.compile(r'(["\']'+re.escape(k)+r'["\']\s*:\s*)(?P<q>["\'])(?P<v>(?:\\.|(?!(?P=q))[\s\S])*?)(?P=q)')
  seq=C['maps'][k];matches=list(pattern.finditer(s));assert len(matches)==7
  for i,m in enumerate(matches):assert m.group('q')+m.group('v')+m.group('q') in (seq[i]['old'],seq[i]['new']),'Unknown copy, reconcile new policy'
  it=iter(seq);s=pattern.sub(lambda m:m.group(1)+next(it)['new'],s)
  pattern=re.compile(r'(<(?P<tag>[a-z][a-z0-9:-]*)\b(?=[^>]*\bdata-i18n=["\']'+re.escape(k)+r'["\'])[^>]*>)(?P<body>[\s\S]*?)(</(?P=tag)>)',re.I)
  m=list(pattern.finditer(s));assert len(m)==1
  field=C['visible'][seg][k];assert m[0].group('body') in [*field['old'],field['new']],'Unexpected visible copy'
  s=pattern.sub(lambda m:m.group(1)+field['new']+m.group(4),s,count=1)
 if seg:
  old=C['old_source_sha'];new=C['new_source_sha'];assert s.count(old)+s.count(new)==1,'Unknown localized source digest'
  s=s.replace(old,new)
 return s
I=json.loads((HERE/'inverse-contract.json').read_text())
KEY='leizu_scholarship_waiver_clarity'
def reverse(s,seg):
 for k in C['maps']:
  pattern=re.compile(r'(["\']'+re.escape(k)+r'["\']\s*:\s*)(?P<q>["\'])(?P<v>(?:\\.|(?!(?P=q))[\s\S])*?)(?P=q)')
  hits=list(pattern.finditer(s));assert len(hits)==7
  for i,m in enumerate(hits):assert m['q']+m['v']+m['q']==C['maps'][k][i]['new']
  it=iter(I[seg][k]['maps']);s=pattern.sub(lambda m:m[1]+next(it),s)
  pattern=re.compile(r'(<(?P<tag>[a-z][a-z0-9:-]*)\b(?=[^>]*\bdata-i18n=["\']'+re.escape(k)+r'["\'])[^>]*>)(?P<body>[\s\S]*?)(</(?P=tag)>)',re.I)
  m=list(pattern.finditer(s));assert len(m)==1 and m[0]['body']==C['visible'][seg][k]['new']
  s=pattern.sub(lambda m:m[1]+I[seg][k]['visible']+m[4],s,count=1)
 if seg:
  assert s.count(C['new_source_sha'])==1;s=s.replace(C['new_source_sha'],C['old_source_sha'])
 return s
def publish(public,check=False):
 public=public.resolve();assert H((ROOT/'leizu/index.html').read_bytes())==C['new_source_sha'],'Canonical source changed; merge newer work before publication.'
 registry=json.loads((ROOT/'data/audit45-translation-governance.json').read_text())
 rows=[r for r in registry['routes'] if r.get('source')=='leizu/index.html']
 assert len(rows)==4 and all(r['source_sha256']==C['new_source_sha'] for r in rows)
 marker=public/'site-release.json';assert marker.is_file() and not marker.is_symlink()
 original=marker.read_bytes();m=json.loads(original);digests=m['asset_digests'];assert isinstance(digests,dict)
 changes=[]; receipts=m.get(KEY,{})
 if receipts:assert set(receipts)=={("leizu/"+(seg+"/" if seg else "")+"index.html") for seg in C["locales"]}
 for seg in C['locales']:
  p=public/'leizu'/seg/'index.html';assert p.is_file() and not p.is_symlink() and p.resolve().is_relative_to(public)
  old=p.read_bytes();new=transform(old.decode('utf-8'),seg).encode('utf-8')
  rel=p.relative_to(public).as_posix()
  if rel in digests:assert digests[rel]==H(old),'Stale prior release digest'
  if rel in receipts:
   row=receipts[rel];assert old==new and row['after']==H(old) and row['before']==H(reverse(new.decode(),seg).encode()),'Waiver receipt inverse differs'
  else:
   assert not check and old!=new and reverse(new.decode(),seg).encode()==old,'Unknown waiver predecessor; preserve earlier receipt'
   receipts[rel]={'before':H(old),'after':H(new)}
  digests[rel]=H(new)
  if old!=new:changes.append((p,new))
 m[KEY]=receipts
 updated=(json.dumps(m,ensure_ascii=False,indent=2,sort_keys=True)+'\n').encode()
 if updated!=original:changes.append((marker,updated))
 if check:assert not changes,'Leizu scholarship copy or marker differs'
 else:
  for p,d in changes:p.write_bytes(d)
 print('Leizu scholarship clarity:',len(changes),'changes')
if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('public',type=Path);ap.add_argument('--check',action='store_true');a=ap.parse_args();publish(a.public,a.check)
