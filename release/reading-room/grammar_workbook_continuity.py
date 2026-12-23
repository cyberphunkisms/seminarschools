"""Preserve the two exact published workbook QR revisions at the final native stage."""
from pathlib import Path
import hashlib,json,os,sys
from tempfile import NamedTemporaryFile
import fitz
HERE=Path(__file__).resolve().parent
CHECKS={
 'grammarlogic/books/English_Grammar_and_Vocabulary_Workbook.pdf':('816504a11f8af0e2c24b037a2cd2af138efc0239a205ede521d137ba271b6ac5','c1b49566f0ffa0c9ba1e429958757f1ffa68e16c87ac889c8dd01d6940190c98','grammar.pdf'),
 'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Workbook.pdf':('d4e81c551452fda778116904e112d3b91a0d3eb08d7885cebc46d14f29e18161','f22aeacbffdd130b19c06ba7940ab14b2af7046458ffe232fb7f7f67b03bc557','student.pdf'),
}
sha=lambda b:hashlib.sha256(b).hexdigest()
def verify_pdf(b):
 with fitz.open(stream=b,filetype='pdf') as doc:
  if len(doc)!=84:raise ValueError('Unexpected workbook page count')
  for n,p in enumerate(doc,1):
   uri=f'https://seminarschools.com/grammarlogic/pages/egv/{n:03d}.html'
   if not any(link.get('uri')==uri for link in p.get_links()):raise ValueError('Page-specific return link missing '+uri)
def run(root):
 root=Path(root).resolve(strict=True);marker=root/'site-release.json';originals={};plan={};m=json.loads(marker.read_bytes());d=m['asset_digests']
 for key,(old,new,name) in CHECKS.items():
  path=root/key;source=HERE/'grammar-assets'/name
  if path.resolve()!=path or not path.is_file() or source.resolve()!=source or not source.is_file():raise ValueError('Missing or linked workbook')
  a=path.read_bytes();b=source.read_bytes();current=sha(a)
  if current not in (old,new) or sha(b)!=new:raise ValueError('Unknown workbook predecessor or changed approved output '+key)
  if d.get(key) not in (None,old,new):raise ValueError('Unexpected workbook marker '+key)
  for n in range(1,85):
   loc=root/f'grammarlogic/pages/egv/{n:03d}.html'
   if not loc.is_file() or loc.resolve()!=loc:raise ValueError('Missing workbook return '+str(loc))
  verify_pdf(b);originals[path]=a;plan[path]=b;d[key]=new
 m['grammar_workbook_continuity']={'source_commit':'0001f581d3d5ef3849b78fe3322d044bf8f8f03e','two_workbooks':2,'page_specific_return_links':168}
 originals[marker]=marker.read_bytes();plan[marker]=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
 changed=[p for p in plan if originals[p]!=plan[p]]
 for p in changed:
  if p.read_bytes()!=originals[p]:raise ValueError('Source changed during preflight')
 def write(p,b):
  with NamedTemporaryFile(dir=p.parent,delete=False) as file:file.write(b);t=Path(file.name)
  try:os.chmod(t,p.stat().st_mode & 0o777);os.replace(t,p)
  finally:t.unlink(missing_ok=True)
 done=[]
 try:
  for p in changed:write(p,plan[p]);done.append(p)
 except BaseException:
  for p in reversed(done):write(p,originals[p])
  raise
 print('Exact workbook continuity:',len(changed),'changed paths, 168 return links verified')
 return len(changed)
if __name__=='__main__':run(sys.argv[1])
