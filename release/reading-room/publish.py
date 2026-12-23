"""Install the illustrated reading rooms after the existing module catalogue."""
from pathlib import Path
from datetime import datetime,timezone
import json,hashlib,os,sys,re,subprocess,shutil
import illustrations

HERE=Path(__file__).resolve().parent
PREVIOUS='seminar-schools-illustrated-readers-2026-12-21'
ID='seminar-schools-illustrated-notebooks-2026-12-22'
BASE='seminar-schools-rainbow-novels-2026-12-21'
def read(path):return json.loads(path.read_text())
def dump(data):return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def invitation_routes(target,room,units,courses):
 def write(prefix,body):
  path=target(prefix+'/index.html')
  path.parent.mkdir(exist_ok=True,parents=True)
  if path.exists() and '<!-- novel invitation -->' not in path.read_text():raise ValueError('Unexpected page at '+prefix)
  path.write_text(body.replace('<head>','<head><!-- novel invitation -->',1))
 shelf=(room/'index.html').read_text().replace('<head>','<head><base href="/modules/novels/">').replace('href="#hall"','href="/modules/novelstudy/#hall"')
 write('modules/novelstudy',shelf)
 for key,book,short in [('p','life-of-pi','lifeofpi'),('k','klara-and-the-sun','klara')]:
  original=room/book/'index.html'
  body=original.read_text()
  for resource in ('studio.css','studio.js'):
   version=hashlib.sha256((room/'workshop'/resource).read_bytes()).hexdigest()[:12]
   body=body.replace('../workshop/'+resource+'"','../workshop/'+resource+'?v='+version+'"')
  original.write_text(body)
  html=body.replace('<head>','<head><base href="/modules/novels/'+book+'/">')
  assert '../workshop/studio.js?v=' in html and '../workshop/studio.css?v=' in html
  # A selected course must keep its identity even without JavaScript. The
  # short illustrated-opening aliases lead to the matching one-page PDF;
  # other selected-course modes keep their full booklet and earlier materials.
  course_codes=set(courses)
  old_fallback='<noscript>Open the <a href="../pdf/'+key+'-ENG4U.pdf">Grade 12 course PDF</a> to read and write on paper. The interactive notebook requires JavaScript.</noscript>'
  assert html.count(old_fallback)==1, ('Unexpected novel paper fallback',key)
  def page(prefix):
   result=html.replace('href="#main"','href="/'+prefix+'/#main"')
   selected=prefix.rsplit('/',1)[-1].upper()
   if selected in course_codes:
    is_sun=key=='k' and prefix=='klara/sun/'+selected.lower()
    is_pi=key=='p' and prefix=='lifeofpi/'+selected.lower()
    if is_sun or is_pi:
     pdf=prefix+'/introduction.pdf'
     label=selected+' introduction PDF'
    else:
     pdf='modules/novels/pdf/'+key+'-'+selected+'.pdf'
     label=selected+' course PDF'
    assert target(pdf).is_file(), ('Selected-course paper fallback missing',pdf)
    replacement='<noscript>Open the <a href="/'+pdf+'">'+label+'</a> to read and write on paper. The interactive notebook requires JavaScript.</noscript>'
    assert result.count(old_fallback)==1
    result=result.replace(old_fallback,replacement,1)
   write(prefix,result)
  page('modules/novelstudy/'+book)
  page(short+'/own')
  if key=='k':
   page('klara/sun')
   for c in courses:page('klara/sun/'+c.lower())
  for part in ('','start/','essay/'):
   for course in ['',*courses]:
    page((short+'/'+part+course.lower()).rstrip('/'))
  for mode,count in [('reading',sum(n[0]==key for n in units)),('close',12)]:
   for index in range(1,count+1):
    prefix=short+'/'+mode+'/'+str(index)
    page(prefix)
    for course in courses:page(prefix+'/'+course.lower())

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
 assert info['release_id'] in (BASE,PREVIOUS,ID,'seminar-schools-klara-sun-traditions-2026-12-22','seminar-schools-notebook-openings-2026-12-22','seminar-schools-invitation-art-2026-12-22','seminar-schools-invitations-2026-12-22','seminar-schools-two-novels-panels-2026-12-22','seminar-schools-collective-novels-2026-12-22','seminar-schools-two-novels-stories-2026-12-22','seminar-schools-english-first-readers-2026-12-22')
 registry=target('modules/directory.json')
 catalogue=read(registry)
 delta=read(HERE/'directory.json')
 ids={item['id']:item for item in catalogue['items']}
 assert len(ids)==len(catalogue['items']) and len(ids) in [4710,4774]
 units=json.loads((HERE/'workshop/seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))['units']
 assert len(units)==64
 frames=read(HERE/'workshop/frames.json')
 for row in delta['items']:
  if row['id'].startswith('seminar-'):
   lesson=units[row['id'][8:]]
   k=row['id'][8:]
   row.update(title=frames['safe'].get(k,lesson['title']),summary=lesson['anchor'].split('·')[0].strip())
   row['mapTitle']=row['title']
   row['mapLimit']=row['summary']
  elif row['id']=='life-of-pi':row['summary']='What could you tell someone who slept through the sunrise?'
  elif row['id']=='klara-and-the-sun':row['summary']='What can a photograph tell you about the girl at the shop?'
  elif row['id'].startswith(('novel-p-','novel-k-')):
   alias=frames['short'].get(row['id'][6]+row['id'][-2:])
   if alias:row.update(title=alias,mapTitle=alias,summary='Close reading · '+alias,mapLimit=alias)
  for rel in row.get('related',[]):
   if rel['id']=='novel-p-11' and 'second account' in rel.get('reason','').lower():rel['reason']='Continue with the interview.'
   if row['id']=='seminar-k23' and 'replacement' in rel.get('reason','').lower():rel['reason']='Compare the words Paul and Capaldi use.'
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
 for asset in frames['art'].values():
  name=asset['file']
  assert re.fullmatch(r'comparisons/[kp]\d{2}\.jpg',name)
  source=HERE/'workshop'/name
  assert not source.is_symlink() and hashlib.sha256(source.read_bytes()).hexdigest()==asset['sha256']
  assert asset['rights'] in ['Public Domain','CC0'] and asset['url'].startswith(('https://www.metmuseum.org/','https://www.nga.gov/','https://www.clevelandart.org/'))
  out=target('modules/novels/workshop/'+name)
  out.parent.mkdir(exist_ok=True,parents=True)
  shutil.copyfile(source,out)
 for name in ('frames.json','dawn.jpg','doorway.jpg','k-gallery.pdf','p-gallery.pdf','school.png','studio.js','studio.css','seminars.js','readings.js','388060.jpg','37815.jpg','k-ENG3U.pdf','k-ENG4U.pdf','p-ENG3U.pdf','p-ENG4U.pdf'):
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
 # Preserve the historical course files above. The shared books and the new
 # handouts are generated only after validating those original PDFs.
 study=HERE/'study'
 paper=room/'workshop'/'print'
 assert not paper.is_symlink() and not paper.parent.is_symlink()
 paper.mkdir(exist_ok=True)
 def run(script,*args):
  subprocess.run([sys.executable,'-B',str(study/script),*map(str,args)],check=True)
 # Keep stable URLs across rebuilds. Do not replace either earlier pre-reading path.
 master=read(study/'notebook-pages.json')
 assert set(master['codes'])==set(info['novel_studies']['courses'])
 shutil.copyfile(study/'susaki.jpg',target('modules/novels/workshop/susaki.jpg'))
 run('notebook_pages.py',root)
 for doc in master['books'].values():
  for filename in [doc['paired'],doc['base']+'/introduction.pdf',*[doc['base']+'/'+c.lower()+'/introduction.pdf' for c in master['codes']]]:
   assert target(filename).is_file()
 run('reader.py',room)
 run('handouts.py',room,study/'invitations.json',paper)
 run('verify_handouts.py',study/'invitations.json',paper)
 run('collective.py','--source',room,'--builder',HERE/'studies.py','--order',study/'order.json','--inquiry',study/'inquiry.json','--out',paper)
 names={b+'-'+prefix+c+'.pdf' for b in 'kp' for prefix in ('','invite-') for c in [*info['novel_studies']['courses'],'complete']}
 assert len(names)==40
 run('sun_print.py',room,study/'sun.json',paper)
 names.update('k-sun-'+c+'.pdf' for c in [*info['novel_studies']['courses'],'complete'])
 assert len(names)==50 and names=={item.name for item in paper.glob('*.pdf')}
 for name in names:
  with target('modules/novels/workshop/print/'+name).open('rb') as file:assert file.read(5)==b'%PDF-'
 invitation_routes(target,room,units,info['novel_studies']['courses'])
 import media_access
 changed.update(media_access.apply(root))
 for path in changed:
  info['asset_digests'][str(path.relative_to(root))]=hashlib.sha256(path.read_bytes()).hexdigest()
 info['novel_studies'].update(readings=100,seminars=64,legacy_readings=36,course_questions=900,illustrations=79,media_inquiries=14,student_pdfs=54,qr_destinations=1692,worksheet_question_additions=176,optional_scenes=64,student_worksheet_supplements=4,comparison_images=len(frames["art"]),art_workbooks=2,collective_workbooks=2,course_sections=18,collective_prompts=880,independent_inquiries=88,invitations=20,invitation_questions=20,differentiated_openings=18,open_inquiries=2,essay_workshops=2)
 info['novel_studies'].update(klara_sun_handouts=10,klara_sun_courses=9,klara_sun_open_inquiry=1)
 info['novel_studies'].update(illustrated_introductions=18,illustrated_questions=72,paired_handouts=[item['paired'] for item in master['books'].values()],illustrated_course_pdfs=22)
 info.update(release_id=ID,predecessor_release_id=PREVIOUS,generated_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),note='Klara and the Sun and Life of Pi now have illustrated pre-reading questions, single-course sheets and two-sided handouts alongside all previous activities.')
 commit=os.environ.get('COMMIT_REF','')
 if re.fullmatch('[0-9a-f]{40}',commit):info['commit']=commit
 manifest.write_text(json.dumps(info,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
 print('Verified',ID,len(changed),'student files',flush=True)
if __name__=='__main__':publish(sys.argv[1])

