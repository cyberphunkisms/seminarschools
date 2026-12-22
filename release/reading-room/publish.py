"""Install the illustrated reading rooms after the existing module catalogue."""
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,os,sys,re,subprocess,shutil
import illustrations

HERE=Path(__file__).resolve().parent
PREVIOUS='seminar-schools-illustrated-readers-2026-12-21'
ID='seminar-schools-two-novels-stories-2026-12-22'
BASE='seminar-schools-rainbow-novels-2026-12-21'
def read(path):return json.loads(path.read_text())
def dump(data):return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def publish(path):
 root=Path(path).resolve(strict=True)
 changed=set()
 def target(name):
  f=root/name
  if f.is_symlink() or not f.resolve().is_relative_to(root):raise ValueError(str(f))
  changed.add(f)
  return f
 manifest=root/'site-release.json'
 info=read(manifest)
 assert info['release_id'] in (BASE,PREVIOUS,ID,'seminar-schools-english-first-readers-2026-12-22')
 registry=target('modules/directory.json')
 catalogue=read(registry)
 delta=read(HERE/'directory.json')
 ids={item['id']:item for item in catalogue['items']}
 assert len(ids)==len(catalogue['items']) and len(ids) in [4710,4774]
 units=json.loads((HERE/'workshop/seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))['units']
 assert len(units)==64
 for row in delta['items']:
  if row['id'].startswith('seminar-'):
   lesson=units[row['id'][8:]]
   row.update(title=lesson['title'],summary=lesson['anchor'])
 ids.update({item['id']:item for item in delta['items']})
 assert len(ids)==4774==len(delta['order']) and set(ids)==set(delta['order'])
 catalogue['items']=[ids[k] for k in delta['order']]
 registry.write_text(dump(catalogue)+'\n')
 client=target('bb/play/account/assignments.js')
 script=client.read_text()
 prefix=script[:script.index('{')]
 assert prefix.strip()=='window.BB_DATA='
 assignments=json.loads(script[len(prefix):].strip().rstrip(';'))
 tasks=assignments['tasks']
 extra=read(HERE/'client.json')
 assert len(extra)==64 and all(k.startswith('seminar-') and k in ids and (k not in tasks or tasks[k]==row) for k,row in extra.items())
 tasks.update(extra)
 assert len(tasks)==3641
 client.write_text(prefix+dump(assignments)+';\n')
 for book in ['klara','shelley']:
  original=target('bb/books/'+book+'/workbook/index.html')
  html=original.read_text()
  start=html.index('function update(){',html.index("const panel=document.getElementById('studio-panel')"))
  stop=html.index("sel.addEventListener('change',update);",start)
  original.write_text(html[:start]+(HERE/(book+'-links.js')).read_text()+html[stop:])
 for source in sorted((HERE/'student').rglob('*')):
  if source.is_dir():continue
  relative=source.relative_to(HERE/'student')
  assert not source.is_symlink() and relative.parts[0] in ['modules','bb'] and source.suffix in ['.css','.txt','.js','.html']
  out=target(relative)
  out.parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(source,out)
 for name in ('school.png','studio.js','studio.css','seminars.js','readings.js','388060.jpg','37815.jpg','k-ENG3U.pdf','k-ENG4U.pdf','p-ENG3U.pdf','p-ENG4U.pdf'):
  source=HERE/'workshop'/name
  assert source.is_file() and not source.is_symlink()
  out=target('modules/novels/workshop/'+name)
  out.parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(source,out)
 room=root/'modules/novels'
 for folder in ['art','type','pdf','pdf/legacy']:
  assert not (room/folder).is_symlink()
 illustrations.install(room)
 for book in ('life-of-pi','klara-and-the-sun'):
  page=target('modules/novels/'+book+'/index.html')
  html=page.read_text()
  for asset in ('studio.css','readings.js','seminars.js','studio.js'):
   assert html.count('"../'+asset+'"')==1
   html=html.replace('"../'+asset+'"','"../workshop/'+asset+'"')
  if os.getenv('CONTEXT')=='deploy-preview':
   # Printed handouts should stay useful after a preview expires.
   notice='<aside aria-label="Classroom preview" style="padding:.5rem 6%;font-size:.9rem;background:#142f38;color:#fff;text-align:center">Classroom preview · Share the address of an open lesson to invite another reader. Printed QR codes open the edition at seminarschools.com.</aside>'
   html=html.replace('<main id="main"',notice+'<main id="main"')
  page.write_text(html)
 for key in 'kp':
  subprocess.run([sys.executable,'-B',str(HERE/'studies.py'),str(room),key],check=True)
 subprocess.run([sys.executable,'-B',str(HERE/'books.py'),str(room),'f'],check=True)
 for folder,ext in [('art','jpg'),('type','ttf'),('pdf','pdf'),('pdf/legacy','pdf')]:
  changed.update((room/folder).glob('*.'+ext))
 for b in 'kpf':
  for course in info['novel_studies']['courses']:
   for directory in [room/'pdf',room/'pdf/legacy']:
    with (directory/(b+'-'+course+'.pdf')).open('rb') as f:assert f.read(5)==b'%PDF-'
 for path in changed:
  info['asset_digests'][str(path.relative_to(root))]=hashlib.sha256(path.read_bytes()).hexdigest()
 info['novel_studies'].update(readings=100,seminars=64,legacy_readings=36,course_questions=900,illustrations=79,media_inquiries=14,student_pdfs=54,qr_destinations=1692,worksheet_question_additions=176,optional_scenes=64,student_worksheet_supplements=4)
 info.update(release_id=ID,predecessor_release_id=PREVIOUS,generated_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),note='Life of Pi and Klara and the Sun. Reading notebooks, seminar scenes and fillable worksheets.')
 commit=os.environ.get('COMMIT_REF','')
 if re.fullmatch('[0-9a-f]{40}',commit):info['commit']=commit
 manifest.write_text(json.dumps(info,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
 print('Verified',ID,len(changed),'student files',flush=True)
if __name__=='__main__':publish(sys.argv[1])

