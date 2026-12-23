"""Late normalization of the exact raw HTML owners. Frozen inputs remain intact until earlier gates pass."""
from pathlib import Path
import zipfile,hashlib,json,tempfile,os,sys
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
def sha(b):return hashlib.sha256(b).hexdigest()
def safe(rel):
 p=ROOT/rel
 if rel.startswith('/') or ':' in rel or '\\' in rel or any(x in ('','.','..') for x in rel.split('/')) or p.resolve()!=p:raise ValueError('Unsafe raw owner '+rel)
 return p
def write(p,b):
 if b is None:p.unlink();return
 p.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(b);t=Path(f.name)
 try:os.chmod(t,p.stat().st_mode&0o777 if p.is_file() else 0o644);os.replace(t,p)
 finally:t.unlink(missing_ok=True)
def run(check=False):
 m=json.loads((HERE/'source-receipt.json').read_text());archive=HERE/'source-patch.zip'
 if sha(archive.read_bytes())!=m['archive_sha256']:raise ValueError('Unverified raw patch archive')
 rows=m['rows'];assert len(rows)==39
 plan=[]
 with zipfile.ZipFile(archive) as z:
  expected={side+'/'+rel for rel,r in rows.items() for side in ('before','after') if r[side] is not None}
  if set(z.namelist())!=expected or len(z.namelist())!=len(expected):raise ValueError('Unexpected archive member')
  for rel,r in rows.items():
   p=safe(rel);old=p.read_bytes() if p.is_file() else None;h=sha(old) if old is not None else None
   if h not in (r['before'],r['after']):raise ValueError('Unknown raw source '+rel)
   new=z.read('after/'+rel)
   if sha(new)!=r['after']:raise ValueError('Unexpected revised source bytes '+rel)
   if h!=r['after']:plan.append((p,old,new))
 if check and plan:raise ValueError('Raw geometry not yet applied')
 done=[]
 try:
  for p,old,new in plan:
   if (p.read_bytes() if p.is_file() else None)!=old:raise ValueError('Concurrent source edit '+str(p))
   write(p,new);done.append((p,old))
 except BaseException:
  for p,old in reversed(done):write(p,old)
  raise
 print('Raw geometry owners:',len(rows),'verified,',len(plan),'changed')
if __name__=='__main__':run('--check' in sys.argv)
