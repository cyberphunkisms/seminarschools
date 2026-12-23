"""Public website maintenance. Keep existing account handlers, lesson builders and protections."""
from pathlib import Path
from datetime import datetime,timezone
import sys,json,os,re,hashlib,shutil,subprocess
import dotcontent,dotsearch,experience
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'multiverse'))
import install,support
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(p,s):install.save(p,s if isinstance(s,bytes) else s.encode())
def writejson(p,obj):save(p,json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def publish(root):
 root=root.resolve()
 if 'id="branch-explorer"' not in (root/'index.html').read_text():raise ValueError('Missing original homepage')
 # Only named, public media files can enter the new directory.
 files=json.loads((HERE/'media.json').read_text())
 assert len(files)==11
 for k,sha in files.items():
  assert re.fullmatch(r'gif/(?:jimcathy/)?[a-z]+\.(?:gif|mp4|html|css|js|jpg)',k)
  source=HERE/'student'/k
  if digest(source)!=sha or not (root/k).resolve().is_relative_to(root):raise ValueError(k)
  save(root/k,source.read_bytes())
 for extra in ('gif/index.html','gif/jimcathy/index.html'):
  p=root/extra
  s=p.read_text().replace('<a href="https://buymeacoffee.com/cyberphunk" rel="noopener">Support the work ↗</a>','')
  if not (root/'disentangulation/index.html').is_file():s=s.replace('<a href="/disentangulation/">Disentangulation</a>','')
  for asset in ('share.js','player.js','player.css','loops.css'):
   s=s.replace('/gif/'+asset+'"','/gif/'+asset+'?v='+digest(root/'gif'/asset)[:12]+'"')
  css='/modules/assets/bb-crossings/crossings.css'
  s=s.replace('</head>',install.tag('style',f'<link rel="stylesheet" href="{css}?v={digest(root/css[1:])[:12]}">')+'</head>',1)
  s=re.sub(r'<body\b[^>]*>',lambda m:m[0]+install.tag('nav',install.bar('/'+extra[:-10])),s,count=1)
  save(p,support.render(s.encode(),extra))
 footer=root/'js/footer.js';s=footer.read_text()
 if "'/gif/'" not in s:
  mark="['Project catalogue', '/projects/']"
  if mark not in s:raise ValueError('Unexpected Work links')
  save(footer,s.replace(mark,mark+", ['GIFs', '/gif/']",1))
 for k in ('index.html','projects/index.html','florilegium/index.html','search/index.html','modules/index.html','bb/index.html','gif/index.html','gif/jimcathy/index.html','saul/index.html','projects/books/index.html'):
  p=root/k
  if not p.is_file():continue
  s=p.read_text()
  if k.startswith('projects/'):s=s.replace('polymophousmythology','polymorphousmythology')
  if k=='saul/index.html':s=experience.render(s)
  if k in ['projects/index.html','florilegium/index.html'] and 'href="/gif/"' not in s and '</main>' in s:
   at=s.rindex('</main>');s=s[:at]+'<p style="text-align:center;padding:1rem"><a href="/gif/">Browse GIFs</a></p>'+s[at:]
  s=re.sub(r'(\bsrc="/js/footer\.js)(?:\?v=[^"]+)?(")',lambda m:m[1]+'?v='+digest(footer)[:12]+m[2],s)
  save(p,s)
 print('Search',dotsearch.apply(root))
 print('Public presentation corrections',dotcontent.apply(root))
 # Fix the paper destination only if the original public wording matches.
 paper=root/'bookwormcard/pdf/index.html'
 if paper.is_file():
  for k in ('bb/index.html','bb/opening/index.html','bbinvite/index.html','bbinvite/letters/index.html'):
   p=root/k
   if not p.is_file():continue
   s=p.read_text()
   s=re.sub(r'(<a\b[^>]*?href=")/bookwormcard/?("[^>]*>\s*(?:Start on paper|Play on paper|Print a character card)\s*</a>)',r'\1/bookwormcard/pdf/\2',s,flags=re.I)
   save(p,s)
 if (HERE.parents[1]/'scripts/apply-visible-geometry.js').is_file():
  subprocess.run(['node',str(HERE/'gallery.cjs'),str(root)],check=True)
 sitemap=root/'sitemap.xml'
 if sitemap.is_file() and '</urlset>' in sitemap.read_text():
  s=sitemap.read_text()
  for endpoint in ('gif/','gif/jimcathy/'):
   link='<loc>https://seminarschools.com/'+endpoint+'</loc>'
   if link not in s:s=s.replace('</urlset>','<url>'+link+'</url>\n</urlset>')
  save(sitemap,s)
 rec=root/'site-release.json';obj=json.loads(rec.read_bytes());ident='seminar-schools-gif-and-navigation-2026-12-20'
 if obj.get('release_id')!=ident:obj['predecessor_release_id']=obj.get('release_id')
 obj.update(release_id=ident,generated_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),note='Shareable silent loops, direct catalogue search and accessibility corrections.')
 if re.fullmatch('[a-f0-9]{40}',os.environ.get('COMMIT_REF','')):obj['commit']=os.environ['COMMIT_REF']
 assets=obj.setdefault('asset_digests',{})
 for k in set(assets)|set(files)|{'index.html','modules/index.html','saul/index.html','js/footer.js','search/index.html','polymythpersonalitytest/index.html','polymythpersonalitytest/pilot/index.html','polymythpersonalitytest/pilot/pilot.js'}:
  p=root/k
  if p.is_file() and p.resolve().is_relative_to(root):assets[k]=digest(p)
 writejson(rec,obj)
 for name in ('gif/index.html','gif/jimcathy/index.html'):
  h=(root/name).read_text()
  assert all(t in h for t in ('name="twitter:card" content="player"','/gif/jimcathy/player','/gif/player.js','id="bb-passport"','id="ss-work-credit"','muted loop playsinline'))
 assert digest(root/'gif/jimcathy.gif')=='fec8ae4e20286c0447189fbd50a32d3a14f1b02dea137bafce06470ed9045f26'
 print('Media and public maintenance complete')
if __name__=='__main__':publish(Path(sys.argv[1]))
