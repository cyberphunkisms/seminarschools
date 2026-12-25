from pathlib import Path
import sys,hashlib,json,re
from html.parser import HTMLParser
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
root=Path(sys.argv[1]).resolve(strict=True)
m=json.load(open(root/'site-release.json'));d=m['asset_digests']
keys=['404.html','assets/404/sky-plate-2574e9a33359.webp','polymythpersonalitytest/index.html','polymythpersonalitytest/pilot/index.html','polymythpersonalitytest/pilot/pilot.js','modules/assets/practice.js','modules/pilot-notes.js','modules/2/index.html','modules/38/index.html','modules/english/mad-men-its-toasted/index.html','modules/media/mad-men-hershey/index.html','js/teaching-index.json','search/index.html']
for k in keys:
 p=root/k;assert p.is_file() and p.resolve().is_relative_to(root) and not p.is_symlink() and d.get(k)==sha(p),('Final asset digest mismatch',k)
assert (root/'404.html').stat().st_size<350000 and (root/'assets/404/sky-plate-2574e9a33359.webp').stat().st_size<500000
assert m['related_lesson_footer']['routes']==m['learning_modules']['practice_routes']==2*m['learning_modules']['practice_lessons']
assert m['geography_reflection']['lesson_paths']==156 and m['geography_reflection']['search_records']==78
assert 'data-caption-policy="on"' in (root/'modules/2/index.html').read_text() and 'data-caption-policy="on"' in (root/'modules/38/index.html').read_text()
for n,k in [(2,'modules/2/index.html'),(38,'modules/38/index.html'),(2,'modules/english/mad-men-its-toasted/index.html'),(38,'modules/media/mad-men-hershey/index.html')]:
 s=(root/k).read_text();assert s.count('id="scene-access"')==1 and s.count('href="/modules/'+str(38 if n==2 else 2)+'/"')>=1
 assert s.index('id="scene-access"')<s.index('id="related-practice"')
# All eighteen learner-facing short openings must link to their own one-page handout without JS.
courses=('esldo','eng3e','eng2p','eng2d','eng3c','eng3u','eng4e','eng4c','eng4u')
for prefix in ('klara/sun','lifeofpi'):
 for c in courses:
  path=f'{prefix}/{c}/introduction.pdf';p=root/path
  assert p.is_file() and p.resolve().is_relative_to(root) and not p.is_symlink()
  with p.open('rb') as f:assert f.read(5)==b'%PDF-'
  assert d.get(path)==sha(p),('Final course PDF digest mismatch',path)
  html=(p.parent/'index.html').read_text();expected=f'<noscript>Open the <a href="/{path}">{c.upper()} introduction PDF</a>'
  assert html.count(expected)==1,('Incorrect script-free introduction',path)
print('Combined final gate passed: 13 final digests, two related links and four reading alternatives, geography counts, 404 budget and 18 course handout paths.')
