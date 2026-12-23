"""Verify notebook-print replacements after every public writer; bind actual output bytes."""
from pathlib import Path
import hashlib,json,os,sys,tempfile
EXPECTED={'modules/practice/index.html':'d6c9a55ba683a1aa1bab4d53964f0932d769095464ca253df3ff33891adcb9fd','bb/study/book.js':'bd87f555a199fd6d914beb9b99bc34d08bdc0da20aa9e3b34d4619e25f55391b','bb/study/book.css':'790ddeda8d07ea5a688ecdde07d51b5dafad706949fcd8bbf91cf5c56f91e22b'}
sha=lambda x:hashlib.sha256(x).hexdigest()
def run(root,check=False):
 root=Path(root).resolve(strict=True)
 marker=root/'site-release.json'
 if marker.resolve()!=marker or not marker.is_file():raise ValueError('Missing/linked marker')
 old=marker.read_bytes(); m=json.loads(old); digests=m['asset_digests']
 for rel,expected in EXPECTED.items():
  p=root/rel
  if p.resolve()!=p or not p.is_file() or sha(p.read_bytes())!=expected:raise ValueError('Unverified notebook print file: '+rel)
  if digests.get(rel) not in (None,expected):raise ValueError('Conflicting notebook print marker: '+rel)
  digests[rel]=expected
 m['notebook_print_navigation']={'practice_header_and_footer':'same worksheet and selected grade; distinct accessible SVG identifiers','fieldbook_locked_print':'first source-evidence step only; no model answer','sha256_scope':'three final generated files'}
 new=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
 if new!=old:
  if check:raise ValueError('Final notebook print marker differs')
  with tempfile.NamedTemporaryFile(dir=root,delete=False) as f:f.write(new);p=Path(f.name)
  try:
   if marker.read_bytes()!=old:raise ValueError('Concurrent marker change')
   os.chmod(p,marker.stat().st_mode & 0o777);os.replace(p,marker)
  finally:p.unlink(missing_ok=True)
 print('Notebook print navigation: 3 final generated digests verified; marker',('unchanged' if new==old else 'bound'))
if __name__=='__main__':run(sys.argv[1],'--check' in sys.argv[2:])
