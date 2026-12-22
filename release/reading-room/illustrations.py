"""Pin the public collection images and open fonts used by the student editions."""
from pathlib import Path
import concurrent.futures,hashlib,urllib.request,json,re,time
HERE=Path(__file__).resolve().parent
def retrieve(item):
 dest,url,expected=item
 if dest.is_symlink() or dest.parent.is_symlink():raise ValueError(dest)
 if dest.is_file() and hashlib.sha256(dest.read_bytes()).hexdigest()==expected:return
 dest.parent.mkdir(exist_ok=True,parents=True)
 for attempt in range(4):
  try:
   with urllib.request.urlopen(url,timeout=25) as r:
    content=r.read(8_000_000)
   if hashlib.sha256(content).hexdigest()!=expected:raise ValueError('Source bytes changed')
   dest.write_bytes(content)
   return
  except Exception as e:
   if attempt==3:raise RuntimeError('Source unavailable '+str(dest.name)) from e
   time.sleep(2**attempt)
def install(root):
 media=json.loads((root/'seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))['media']
 items=[]
 for key,row in media.items():
  if not isinstance(row,dict) or 'file' not in row:continue
  assert re.fullmatch(r'art/[kpf]\d\d\.jpg',row['file']) and row['rights']=='Public Domain Mark'
  assert row['source'].startswith('https://iiif.wellcomecollection.org/image/')
  items.append((root/row['file'],row['source'],row['sha256']))
 assert len(items)==79
 for name,(url,digest) in json.loads((HERE/'fonts.json').read_text()).items():
  assert re.fullmatch(r'[A-Za-z0-9_]+\.ttf',name) and url.startswith('https://cdn.jsdelivr.net/npm/@expo-google-fonts/')
  items.append((root/'type'/name,url,digest))
 assert len(items)==88
 with concurrent.futures.ThreadPoolExecutor(6) as ex:list(ex.map(retrieve,items))
 print('Verified',len(items),'public illustrations and font assets',flush=True)
