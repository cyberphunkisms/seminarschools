"""Run after the existing BB site builder. Only browser files go into public."""
from pathlib import Path
import shutil,sys,re
HERE=Path(__file__).resolve().parent
def install(root,source=None):
 root=Path(root).resolve(strict=True)
 incoming=Path(source or HERE/'public').resolve(strict=True)
 live=root/'bb/play/account'
 old=root/'bb/play/school-account'
 def put(p,data):
  if p.is_symlink() or not p.resolve().is_relative_to(root):raise ValueError('Unsafe account asset '+str(p))
  if p.is_file() and p.read_bytes()==data:return
  p.parent.mkdir(parents=True,exist_ok=True)
  tmp=p.with_name(p.name+'.bb-new')
  if tmp.exists() or tmp.is_symlink():raise ValueError('Unexpected temporary asset')
  tmp.write_bytes(data);tmp.replace(p)
 # Preserve generated school client, including its original Identity, assignment
 # registry, and style files. Existing server data never passes through this build.
 if not (old/'account.js').is_file():
  required={'index.html','account.js','account.css','assignments.js','identity.js','book.svg','signin.css','type.css'}
  present={p.name for p in live.iterdir() if p.is_file()}
  if not required<=present:raise ValueError('Missing original account assets '+str(sorted(required-present)))
  legacy=(live/'account.js').read_text()
  if 'X-BB-View' in legacy or '/api/bb-account' not in legacy:raise ValueError('Expected original school client before the BB upgrade')
  for p in sorted(live.iterdir()):
   if p.is_symlink():raise ValueError('Unexpected legacy symlink')
   if p.is_file() and p.suffix.lower() in {'.js','.css','.html','.svg','.txt','.webp','.png','.woff2'}:
    put(old/p.name,p.read_bytes())
 if 'X-BB-View' in (old/'account.js').read_text():raise ValueError('Legacy notebook lost')
 legacyjs=old/'account.js'
 script=legacyjs.read_text().replace("const multiverse='/modules/multiverse/'","const multiverse='/modules/school-multiverse/'")
 if '/modules/school-multiverse/' not in script:raise ValueError('Missing earlier reader destination')
 put(legacyjs,script.encode())
 school=(old/'index.html').read_text()
 if '/bb/play/account/">' not in school:
  if '<span id="session">' not in school:raise ValueError('Missing original account navigation')
  school=school.replace('<span id="session">','<a href="/bb/play/account/">BB characters and XP</a><span id="session">',1)
  put(old/'index.html',school.encode())
 # Preserve the original authenticated reader contract and its static URL.
 reader=live/'multiverse.js'
 if reader.is_file():
  script=reader.read_text()
  if not re.search('x-bb-view',script,re.I):
   script=script.replace("const account='/bb/play/account/'","const account='/bb/play/school-account/'")
   if '/bb/play/school-account/' not in script:raise ValueError('Unknown school reader')
   script=script.replace(r'^\/modules\/multiverse\/',r'^\/modules\/(?:school-)?multiverse\/')
   script=script.replace("%2Fmodules%2Fmultiverse%2F","%2Fmodules%2Fschool-multiverse%2F")
   hook="  if(typeof accountChanged==='function')accountChanged(!!active)"
   for marker in ["  active=hero.id", "  active=selected=checkpoint=''"]:
    if marker+'\n'+hook not in script:
     if script.count(marker+'\n')!=1:raise ValueError('Unknown school reader session lifecycle')
     script=script.replace(marker+'\n',marker+'\n'+hook+'\n',1)
   if '(?:school-)?multiverse' not in script or script.count(hook)!=2:raise ValueError('Missing reader privacy controls')
   put(reader,script.encode())
 # Do not clear other previously generated client files, including reader bridges.
 assets=[incoming/'bb/sources.js',*(incoming/'bb/play/account').iterdir()]
 for p in assets:
  if not p.is_file() or p.is_symlink() or p.suffix.lower() not in {'.js','.css','.html','.svg','.txt','.webp'}:
   raise ValueError('Unexpected account asset '+str(p))
  put(root/p.relative_to(incoming),p.read_bytes())
 for folder in [live,old]:
  for url in re.findall(r"""(?:href|src)=["']([A-Za-z0-9_-]+\.(?:css|js|svg))(?:\?[^"']*)?["']""",(folder/'index.html').read_text()):
   if not (folder/url).is_file():raise ValueError('Missing account dependency '+url)
 for name in ('account.js','assignments.js','notebook-tasks.js','rainbow.js','paper.webp','storm.webp'):
  if not (live/name).is_file():raise ValueError('Missing required account asset '+name)
 return {'client_assets':len(assets),'school_notebook':True,'server_route':'/api/bb-account'}
if __name__=='__main__':print(install(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else None))
