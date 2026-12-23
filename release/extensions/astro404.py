from pathlib import Path
from hashlib import sha256
PAIRS=[
('.observatory-masthead a {', '''/* The shared Bookworm account strip precedes the masthead on generated 404s. */
body.observatory-page:has(> #bb-passport) .observatory-masthead {
  position: relative;
  inset: auto;
  margin-inline: clamp(14px, 4.2vw, 72px);
}
.observatory-masthead a {'''),('Drag to orbit. Flick the figure to spin.</span>','Drag to orbit.</span>'),
('aria-label="A figure floating upside down. Flick the figure to spin it, or turn it with the arrow keys."','aria-label="A figure floating upside down. Drag or use the arrow keys to turn it."'),
("  const motion=controls.querySelector('[data-motion]');","  const motion=controls.querySelector('[data-motion]');\n  const motionHint=controls.querySelector('.orbital-instructions');"),
('  function flick(time) {\n    const samples=gesture.history;', '  function flick(time) {\n    if (!moving) return;\n    const samples=gesture.history;'),
('    motion.dataset.paused=String(!moving);',"""    motion.dataset.paused=String(!moving);
    if (motionHint) motionHint.textContent=moving
      ? 'Drag to orbit. Flick the figure to spin.'
      : 'Drag to orbit. Movement stops when you let go.';
    figureHit.setAttribute('aria-label',moving
      ? 'A figure floating upside down. Flick the figure to spin it, or turn it with the arrow keys.'
      : 'A figure floating upside down. Drag or use the arrow keys to turn it; movement stops when you let go.');""")
]
FOOTER='<a href="/polymyth/sitemap/">Site map</a>'
FOOTER_NEW='<a href="/teaching/">Teaching library</a>\n  <a href="/search/">Search the site</a>\n  '+FOOTER
def transform(s):
 if 'href="/teaching/"' not in s and 'href="/search/"' not in s:
  assert s.count(FOOTER)==1
  s=s.replace(FOOTER,FOOTER_NEW,1)
 else:
  assert 'href="/teaching/"' in s and 'href="/search/"' in s
 for a,b in PAIRS:
  assert s.count(a)==1,repr(a)
  s=s.replace(a,b,1)
 return s
def undo(s):
 if FOOTER_NEW in s:
  assert s.count(FOOTER_NEW)==1
  s=s.replace(FOOTER_NEW,FOOTER,1)
 for a,b in reversed(PAIRS):
  assert s.count(b)==1,repr(b)
  s=s.replace(b,a,1)
 return s

from pathlib import Path
import base64,re,hashlib
SHA='2574e9a33359e42b1d789bf4bf2baf23e87338204251bd8660301ddcf677bc0f'
URL='/assets/404/sky-plate-2574e9a33359.webp'
def externalize(s):
 urls=[m for m in re.finditer(r'data:image/webp;base64,([A-Za-z0-9+/=]+)',s) if hashlib.sha256(base64.b64decode(m.group(1))).hexdigest()==SHA]
 assert len(urls)==1 and URL not in s
 token=urls[0].group(0);image=base64.b64decode(urls[0].group(1))
 assert len(image)==298756
 new=s.replace(token,URL,1)
 assert new.replace(URL,token,1)==s
 return new,image


import sys,json
CORE_SHA = 'e75e8e7b3018060ac6c1bc2bfc1cd043720aa84b79cea1e8c7a703f6f03d49af'
CORE_START = 'function fly(stage, renderer, starlight, anchors) {'
CORE_END = 'function liftOff() {'
def core_sha(s):
 return sha256(s[s.index(CORE_START):s.index(CORE_END)].encode()).hexdigest()
def run(path):
 root=Path(path).resolve(strict=True);f=root/'404.html';image=root/URL.lstrip('/');marker=root/'site-release.json'
 assert not f.is_symlink() and f.resolve().is_relative_to(root) and not image.is_symlink() and image.resolve().is_relative_to(root)
 assert not marker.is_symlink() and marker.resolve().is_relative_to(root)
 s=f.read_text();info=json.loads(marker.read_text());assert isinstance(info['asset_digests'],dict)
 assert 'data-galaxy-arena' in s and 'data-geometry="indra-web"' in s and 'id="bb-passport"' in s
 if URL in s:
  img=image.read_bytes();assert sha256(img).hexdigest()==SHA
  original=undo(s.replace(URL,'data:image/webp;base64,'+base64.b64encode(img).decode(),1))
  assert core_sha(original)==CORE_SHA
  new,decoded=externalize(transform(original));assert new==s and decoded==img
 else:
  assert not image.exists(),'Unexpected pre-existing sky asset'
  assert core_sha(s)==CORE_SHA,'Reviewed astronaut motion core changed; reconcile'
  new,img=externalize(transform(s)); original=s
  assert undo(new.replace(URL,'data:image/webp;base64,'+base64.b64encode(img).decode(),1))==original
 assert len(new.encode())<350000 and len(img)<500000
 assert new.count('href="/teaching/"')>=1 and new.count('href="/search/"')>=1
 # Existing hrefs, except original inline img src, are all retained in order.
 oldhref=re.findall(r'href="[^"]*"',original);newhref=re.findall(r'href="[^"]*"',new)
 it=iter(newhref);assert all(any(x==a for x in it) for a in oldhref)
 info['asset_digests']['404.html']=sha256(new.encode()).hexdigest();info['asset_digests'][URL.lstrip('/')]=SHA
 info['astro404_recovery']={'html_bytes':len(new.encode()),'sky_bytes':len(img),'motion_core_sha256':CORE_SHA}
 m=(json.dumps(info,ensure_ascii=False,indent=2)+'\n').encode()
 if not image.exists():image.parent.mkdir(parents=True,exist_ok=True);image.write_bytes(img)
 if new!=s:f.write_text(new)
 if marker.read_bytes()!=m:marker.write_bytes(m)
 print('Verified astronaut source projection and final asset hashes.')
if __name__=='__main__':run(sys.argv[1])
