"""Install exact reviewed collection images and open fonts without network-dependent builds."""
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile
import hashlib,json,re,os
HERE=Path(__file__).resolve().parent
ASSETS=HERE/'illustrations-assets.zip'
MAX=8_000_000

def digest(b):return hashlib.sha256(b).hexdigest()
def expected(root):
 media=json.loads((root/'seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))['media']
 items={}
 for row in media.values():
  if not isinstance(row,dict) or 'file' not in row:continue
  name=row['file']
  if not re.fullmatch(r'art/[kpf]\d\d\.jpg',name) or row['rights']!='Public Domain Mark' or not row['source'].startswith('https://iiif.wellcomecollection.org/image/') or name in items:raise ValueError('Unapproved collection asset '+name)
  items[name]=row['sha256']
 if len(items)!=79:raise ValueError('Expected 79 approved collection assets')
 for name,(url,h) in json.loads((HERE/'fonts.json').read_text()).items():
  if not re.fullmatch(r'[A-Za-z0-9_]+\.ttf',name) or not url.startswith('https://cdn.jsdelivr.net/npm/@expo-google-fonts/'):raise ValueError('Unapproved font '+name)
  items['type/'+name]=h
 if len(items)!=88 or not all(re.fullmatch('[0-9a-f]{64}',h) for h in items.values()):raise ValueError('Unexpected illustration/font set')
 return items

def install(root):
 root=Path(root).resolve(strict=True);checks=expected(root);prepared={};targets={}
 # Complete archive and path verification before touching any output.
 if ASSETS.is_symlink() or not ASSETS.is_file():raise ValueError('Missing pinned illustration archive')
 with ZipFile(ASSETS) as archive:
  members=archive.infolist()
  if len(members)!=len(checks) or {m.filename for m in members}!=set(checks):raise ValueError('Illustration archive membership differs')
  for m in members:
   name=m.filename;dst=root/name
   if m.is_dir() or not 0<m.file_size<MAX or dst.resolve()!=dst or dst.is_symlink() or not dst.is_relative_to(root):raise ValueError('Unsafe illustration '+name)
   b=archive.read(m)
   if digest(b)!=checks[name]:raise ValueError('Pinned illustration bytes changed: '+name)
   targets[name]=dst
   if not dst.is_file() or digest(dst.read_bytes())!=checks[name]:prepared[name]=b
 # Install only the reviewed bytes. No downloads, no fallback to a new resource.
 for name,b in prepared.items():
  dst=targets[name];dst.parent.mkdir(exist_ok=True,parents=True)
  if dst.resolve()!=dst:raise ValueError('Destination changed '+name)
  with NamedTemporaryFile(dir=dst.parent,delete=False) as file:file.write(b);temp=Path(file.name)
  try:os.chmod(temp,0o644);os.replace(temp,dst)
  finally:temp.unlink(missing_ok=True)
 for name,dst in targets.items():
  if digest(dst.read_bytes())!=checks[name]:raise ValueError('Installed illustration differs '+name)
 print('Verified',len(checks),'pinned public illustrations and font assets;',len(prepared),'installed offline',flush=True)
 return len(prepared)
