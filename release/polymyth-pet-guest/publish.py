"""Publish the reviewed guest-only Flock files and exact current novel cache-token projections.
No account service, private archive, student data or network calls.
"""
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile
import hashlib,json,os,re,sys,subprocess
HERE=Path(__file__).resolve().parent
BASE='0001f581d3d5ef3849b78fe3322d044bf8f8f03e'
ARCHIVE_SHA='445dbc52a1164b22d50e0ea08130680aeaa9a2dbc0dd569d4e9791dd1a7b98e5'
PREFIXES=('klara/','lifeofpi/','modules/novels/','modules/novelstudy/')
PAT=re.compile(rb'(<script\b[^>]*\bsrc=")(\.\./(?:workshop/)?studio\.js)(?:\?v=([a-f0-9]{12}))?(")')
TOK={'../studio.js':('f6dd8d1e270d','3a1a17e381ec'),'../workshop/studio.js':('3353b50e23f6','9e31f99f3703')}
H=lambda b:hashlib.sha256(b).hexdigest() if b is not None else None
def rewrite(raw):
 def sub(m):
  old,new=map(str.encode,TOK[m[2].decode()]);assert m[3] in (None,old,new)
  return m[1]+m[2]+b'?v='+new+m[4]
 return PAT.sub(sub,raw)
def safe(root,key):
 p=root/key
 if not p.is_relative_to(root) or p.resolve()!=p:raise ValueError('Unsafe destination '+key)
 return p
def get(p):return p.read_bytes() if p.is_file() else None
def put(p,b):
 if b is None:p.unlink(missing_ok=True);return
 p.parent.mkdir(parents=True,exist_ok=True)
 with NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(b);t=Path(f.name)
 try:os.chmod(t,0o644);os.replace(t,p)
 finally:t.unlink(missing_ok=True)
def run(root):
 root=Path(root).resolve(strict=True);rec=json.loads((HERE/'receipt.json').read_text());marker=root/'site-release.json';m=json.loads(marker.read_text());candidate=m.get('commit')
 if candidate!=BASE:
  repo=HERE.parents[1]
  if not re.fullmatch('[0-9a-f]{40}',candidate or '') or subprocess.run(['git','-C',str(repo),'rev-parse','HEAD'],capture_output=True,text=True,check=True).stdout.strip()!=candidate or subprocess.run(['git','-C',str(repo),'merge-base','--is-ancestor',BASE,candidate],capture_output=True).returncode:raise ValueError('Reviewed parent not verified')
 if rec['base_commit']!=BASE or rec['sample_only'] or rec['source_aliases_checked']!=959 or len(rec['changes'])!=962:raise ValueError('Receipt scope changed')
 d=m['asset_digests'];aliases=[k for k in d if k.startswith(PREFIXES) and k.endswith('.html')];assert len(aliases)==959
 for k in aliases:
  if H(get(safe(root,k)))!=d[k]:raise ValueError('Alias marker mismatch '+k)
 states={};plan={};original={};nonalias={k for k in rec['changes'] if not (k.startswith(PREFIXES) and k.endswith('.html'))};assert len(nonalias)==5
 with ZipFile(HERE/'guest-public-assets.zip') as z:
  if len(z.namelist())!=len(nonalias) or set(z.namelist())!=nonalias:raise ValueError('Incorrect public asset set')
  for k,v in rec['changes'].items():
   p=safe(root,k);a=get(p);h=H(a)
   if h==v['after']:states[k]='after';b=a
   elif h==v['before']:states[k]='before';b=z.read(k) if k in nonalias else rewrite(a)
   else:raise ValueError('Unreviewed source '+k)
   if H(b)!=v['after'] or (k in d and d[k]!=h):raise ValueError('Candidate or marker mismatch '+k)
   original[p]=a;plan[p]=b;d[k]=v['after']
 if len(set(states.values()))!=1:raise ValueError('Mixed guest publisher state')
 evidence={'guest_only':True,'path':'/modules/polymyth-pet/flock/','source_archive_sha256':ARCHIVE_SHA,'novel_handoff_routes':100,'official_account_connection':False,'paper_learner_activities':849}
 if 'after' in states.values():
  if m.get('polymyth_pet_guest')!=evidence:raise ValueError('Final scope receipt missing')
  print('Guest Flock final 962 paths already current');return 0
 if 'polymyth_pet_guest' in m:raise ValueError('Old guest receipt conflicts')
 m['polymyth_pet_guest']=evidence;original[marker]=marker.read_bytes();plan[marker]=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
 changed=[p for p in plan if H(original[p])!=H(plan[p])];done=[]
 try:
  for p in changed:
   if H(get(p))!=H(original[p]):raise ValueError('Source changed during preflight')
   put(p,plan[p]);done.append(p)
  if any(H(get(p))!=H(plan[p]) for p in changed):raise ValueError('Final byte mismatch')
 except BaseException:
  for p in reversed(done):put(p,original[p])
  raise
 print('Guest Flock',len(changed),'paths including marker; 959 live-alias guards and 849 learner cues')
 return len(changed)
if __name__=='__main__':run(sys.argv[1])
