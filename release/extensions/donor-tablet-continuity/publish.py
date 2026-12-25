#!/usr/bin/env python3
"""Apply reviewed donor and Tablet changes after native baseline and late publishers."""
from pathlib import Path
import argparse, hashlib, json, os, re
HERE=Path(__file__).resolve().parent
C=json.loads((HERE/'contract.json').read_text(encoding="utf-8"))
SHA=lambda b:hashlib.sha256(b).hexdigest()
GOV='data/audit45-translation-governance.json'
MARKER='public/site-release.json'
PDF='bookwormcard/tablet/Bookworm_Burrows_Pedagogical_Rubric.pdf'
PDF_SHA='47b699b79b7604e787718228e7eb667f5253f73f36442dbf5356a5d3db4a325d'
TABLET='bookwormcard/tablet/06_Tablet_Two_Sides.html'
key='donor_tablet_access_continuity'
def safe(root,rel):
 p=root/rel
 if not p.is_file() or p.resolve()!=p:raise ValueError('Missing or unsafe exact path '+rel)
 return p
def change(s,row,reverse=False):
 pairs=row['pairs']
 if reverse:pairs=[(b,a) for a,b in reversed(pairs)]
 for a,b in pairs:
  if s.count(a)!=1:raise ValueError('Reviewed content anchor changed')
  s=s.replace(a,b)
 return s
def strict(s,row):
 h=SHA(s.encode())
 if h==row['after']:
  assert SHA(change(s,row,True).encode())==row['before']
  return s
 assert h==row['before'],'Unreviewed exact source preimage'
 n=change(s,row)
 assert SHA(n.encode())==row['after'] and change(n,row,True)==s
 return n
def strict_source(rel,s,row):
 h=SHA(s.encode())
 if h in (row['before'],row['after']):return strict(s,row)
 # This is a reviewed successor of one exact source generator, not a generic
 # preimage exemption. Require the historical receipt and unchanged donor pair.
 successor=C.get('source_successors',{}).get(rel)
 assert successor and successor['historical_before']==row['before'] and successor['historical_after']==row['after'],'Unreviewed exact source preimage: '+rel
 assert h in (successor['before'],successor['after']),'Unreviewed exact composed source preimage: '+rel
 return strict(s,{'before':successor['before'],'after':successor['after'],'pairs':row['pairs']})
def jdump(x):return (json.dumps(x,ensure_ascii=False,indent=2)+'\n').encode()
def governance(old,expected_before,expected_after):
 g=json.loads(old);rows=[x for x in g['routes'] if x['source']=='leizu/donate/index.html']
 assert {x['route'] for x in rows}=={'/leizu/'+x+'/donate/' for x in ('fr','zh-hant','zh-hans','fa')} and len(rows)==4
 for row in rows:
  assert row['source_sha256'] in (expected_before,expected_after),'Unknown donor translation source'
  row['source_sha256']=expected_after
 # Preserve exact unrelated bytes, patch only the four known donor source hashes.
 if expected_before==expected_after:return old
 # Select exact route blocks, no global replacement of unrelated hash.
 s=old.decode()
 for row in rows:
  route=row['route']
  p=re.compile(r'(\{\s*"route":\s*"'+re.escape(route)+r'"[\s\S]*?"source_sha256":\s*")([0-9a-f]{64})(")')
  hits=list(p.finditer(s));assert len(hits)==1 and hits[0][2] in (expected_before,expected_after)
  s=p.sub(lambda m:m[1]+expected_after+m[3],s,count=1)
 assert json.loads(s)==g
 return s.encode()
def source_plan(root):
 rows=[]
 for rel,row in C['source'].items():
  p=safe(root,rel);old=p.read_bytes();new=strict_source(rel,old.decode(),row).encode();rows.append((p,old,new))
 p=safe(root,GOV);old=p.read_bytes();rows.append((p,old,governance(old,C['english_before'],C['english_after'])))
 return rows
def semantics(s,rel):
 if rel==TABLET:
  assert s.count('href="/'+PDF+'"')==1 and 'Open the two-sided A3 Tablet PDF for printing' in s and 'printable 47-skill tablet attached' not in s
  assert 'id="m06"' in s and 'id="m07"' in s
 else:
  required=('CAD $75','CAD $480','nine paid 80-minute Starter Block classes','One additional trial class is free.','CAD $900','CAD $10,800','Support the work on Buy Me a Coffee','Ask about supporting a Leizu Scholar','href="https://buymeacoffee.com/cyberphunk"')
  bad=('from $3','Roughly 95%','Roughly 5%','Every dollar goes','Give any amount','Every contribution funds','You will receive an email receipt','Zero</strong> goes','charity registration takes','quarterly summary','Donate any amount','Les dons financent directement','Environ 95 %','約 95%','约 95%','۹۵٪','STRIPE DONATION LINK','class="amount-pill"',"querySelectorAll('.amount-pill')")
  assert all(a in s for a in required) and not any(a in s for a in bad),rel+' stale or missing donor content'
def native_plan(root,check=False):
 rows=source_plan(root);mp=safe(root,MARKER);mb=mp.read_bytes();m=json.loads(mb);assert m['release_id']=='seminar-schools-illustrated-notebooks-2026-12-22'
 assert SHA(safe(root,'public/'+PDF).read_bytes())==PDF_SHA,'Tablet PDF content changed'
 evidence=m.get(key)
 if evidence is not None:
  assert set(evidence)==set(C['native'])
 else:
  assert not check,'Missing final publication receipt'
  evidence={}
 for rel,row in C['native'].items():
  p=safe(root,'public/'+rel);old=p.read_bytes();s=old.decode();h=SHA(old)
  if rel in evidence:
   e=evidence[rel];assert h==e['after'] and m['asset_digests'].get(rel)==h,'Late page differs from receipt '+rel
   prior=change(s,row,True);assert SHA(prior.encode())==e['before'] and change(prior,row)==s,'Inverse continuity differs '+rel
   new=s
  else:
   # All changed context must match exactly. This accommodates independently
   # preserved geometry, footer and other unaffected wrappers only.
   new=change(s,row);assert change(new,row,True)==s
   assert h!=SHA(new.encode())
   assert m['asset_digests'].get(rel) in (None,h),'Prior marker disagrees '+rel
   evidence[rel]={'before':h,'after':SHA(new.encode())}
   m['asset_digests'][rel]=SHA(new.encode())
  semantics(new,rel);rows.append((p,old,new.encode()))
 m[key]=evidence
 rows.append((mp,mb,jdump(m) if not check else mb))
 return rows
def commit(rows,check):
 changed=[row for row in rows if row[1]!=row[2]]
 if check:
  assert not changed,'Source or final public continuity missing'
  return 0
 for p,old,new in changed:assert p.read_bytes()==old,'Concurrent modification '+str(p)
 done=[]
 def put(p,b):
  tmp=p.with_name(p.name+'.donor-tablet-'+str(os.getpid()))
  with tmp.open('xb') as f:f.write(b)
  os.chmod(tmp,p.stat().st_mode&0o777);os.replace(tmp,p)
 try:
  for p,old,new in changed:put(p,new);done.append((p,old))
 except BaseException:
  for p,old in reversed(done):put(p,old)
  raise
 return len(changed)
def authoring_check(root):
 for rel in C['native']:
  for pre in ('','public/'):
   semantics(safe(root,pre+rel).read_text(encoding="utf-8"),rel)
 assert SHA(safe(root,'public/'+PDF).read_bytes())==PDF_SHA
 en=SHA(safe(root,'leizu/donate/index.html').read_bytes())
 old=safe(root,GOV).read_bytes();g=json.loads(old)
 rr=[x for x in g['routes'] if x['source']=='leizu/donate/index.html'];assert len(rr)==4 and all(x['source_sha256']==en for x in rr)
 for row in rr:
  rel=row['route'].strip('/')+'/index.html'
  assert f'translation-source-sha256" content="{en}"' in safe(root,rel).read_text(encoding="utf-8")
 return 0
def run(root,mode):
 root=root.resolve()
 if mode=='authoring-check':return authoring_check(root)
 if mode=='source':return commit(source_plan(root),False)
 if mode=='source-check':return commit(source_plan(root),True)
 return commit(native_plan(root,mode=='native-check'),mode=='native-check')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('mode',choices=['source','source-check','native','native-check','authoring-check']);p.add_argument('--root',type=Path,default=HERE.parents[2]);a=p.parse_args()
 print('Donor/Tablet continuity:',a.mode,run(a.root,a.mode))
