#!/usr/bin/env python3
from pathlib import Path
import json, os, re
from pypdf import PdfReader, PdfWriter
import fitz

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'public' if (ROOT/'public/bookwormcard').is_dir() else ROOT
QA=Path(os.environ.get('BB_CREATION_QA_DIR','/tmp/bb-creation-qa'));QA.mkdir(parents=True,exist_ok=True)
starter=PUBLIC/'bookwormcard/pdf/bookwormcard.pdf';more=PUBLIC/'bookwormcard/pdf/bookwormcard-more.pdf'
report={'pdfs':[],'checks':[]}

# Each incremental PDF save generates a second trailer ID. Compare all remaining bytes,
# including the permanent ID, page content, print artwork, annotations and field data.
SAVE_ID=re.compile(
    rb'(\ntrailer\s*<<[^<>]*?/ID\s*\[\s*<[0-9A-Fa-f]{32}>\s*<)'
    rb'[0-9A-Fa-f]{32}(>\s*\][^<>]*>>\s*startxref\s*\d+\s*%%EOF)'
)
def without_save_ids(file):
    return SAVE_ID.sub(rb'\g<1>'+b'0'*32+rb'\g<2>',file.read_bytes())

assert without_save_ids(starter)==without_save_ids(more),'Legacy download content differs from the starter'
report['checks'].append('PDF alias bytes match after normalizing generated incremental trailer IDs')
for file,count in [(starter,22),(more,22)]:
 r=PdfReader(file);doc=fitz.open(file);assert len(r.pages)==count;assert len(r.get_fields())==56
 fields=r.get_fields();assert fields
 root=r.trailer['/Root'];assert root.get('/Lang')=='en';assert root.get('/MarkInfo',{}).get('/Marked');assert root.get('/StructTreeRoot');nums=root['/StructTreeRoot']['/ParentTree']['/Nums'];parents={int(nums[i]):nums[i+1]for i in range(0,len(nums),2)}
 widgets=[]
 for pi,p in enumerate(r.pages):
  page_widgets=[]
  assert p.get('/Tabs')=='/S' and int(p['/StructParents'])in parents
  for ref in p.get('/Annots',[]):
   a=ref.get_object()
   if a.get('/Subtype')=='/Widget':
    assert '/MaxLen' not in a,'Unexpected answer-length cap'
    assert a.get('/TU') and int(a['/StructParent'])in parents
    structure=parents[int(a['/StructParent'])].get_object();assert structure['/S']=='/Form' and structure['/K']['/Obj'].get_object()==a
    page_widgets.append(a)
    widgets.append(str(a['/T']));assert a.get('/AP',{}).get('/N');x1,y1,x2,y2=map(float,a['/Rect']);assert 43<=x1<x2<=569 and 60<=y1<y2<705
    assert str(a['/T']) in fields and a.get('/V','')==fields[str(a['/T'])].get('/V','')
    assert '/BG' not in a.get('/MK',{}),'Field background covers writing lines'
    # Ruling belongs to page content so it survives typing and printing.
    left,top,right,bottom=x1,792-y2,x2,792-y1
    ruling=[item for drawing in doc[pi].get_drawings() for item in drawing['items'] if item[0]=='l' and abs(item[1].y-item[2].y)<.1 and abs(item[1].x-(left+7))<.1 and abs(item[2].x-(right-7))<.1 and top<item[1].y<bottom]
    assert ruling,('Missing writing lines',file.name,pi+1,a['/T'])
  assert page_widgets,('Page without response space',file.name,pi+1)
  for b in doc[pi].get_text('dict')['blocks']:
   for line in b.get('lines',[]):
    for span in line['spans']:
     x1,y1,x2,y2=span['bbox'];assert x1>=40 and x2<=573 and y1>=20 and y2<=774,(file.name,pi,span)
 assert sorted(widgets)==sorted(fields),file
 assert len(widgets)==len(set(widgets))
 for topic in json.loads((PUBLIC/'bookwormcard/creation-content.json').read_text())['questionTopics']:
  assert 'bb_questionTopic_'+topic['id'] in fields
 report['pdfs'].append({'file':file.name,'pages':count,'fields':len(fields),'widgets':len(widgets),'field_widget_parity':True})
 # Compare standard URI actions with an independent link parser.
 uris=[]
 for p in r.pages:
  for ref in p.get('/Annots',[]):
   a=ref.get_object();act=a.get('/A',{})
   if act.get('/S')=='/URI':uris.append(str(act['/URI']))
 links=[l['uri'] for p in doc for l in p.get_links() if l.get('uri')]
 assert uris==links,(uris,links)
 for p in doc:
  for l in p.get_links():
   if l.get('uri'):assert p.get_textbox(l['from']).strip() and l['uri'] in p.get_text()
 report['checks'].append(file.name+' lined response space on every page, logical fields, geometry, copyable URLs and two-parser links')

# Independently fill and reopen both interactive downloads for browser-import testing.
values={'bb_characterName':'Juniper','bb_concept':'Human mapmaker','bb_motivation':'Find the missing map.','bb_creationRoutes':'D&D and a clockmaker'}
for source,fixture in [(starter,'typed-starter.pdf'),(more,'typed-more.pdf')]:
 r=PdfReader(source);w=PdfWriter();w.clone_document_from_reader(r)
 w.update_page_form_field_values(None,values,auto_regenerate=False)
 typed=QA/fixture
 with typed.open('wb')as f:w.write(f)
 r2=PdfReader(typed)
 for k,v in values.items():assert r2.get_fields()[k]['/V']==v
 for p in r2.pages:
  for ref in p.get('/Annots',[]):
   a=ref.get_object();k=a.get('/T')
   if k in values:assert a['/V']==values[k] and a['/AP']['/N']
 report['checks'].append(source.name+' filled AcroForm fixture reopened with field/widget values and appearances')
for name in ['sample-card.pdf','long-card.pdf']:
 p=QA/name
 if not p.exists():continue
 r=PdfReader(p);attachments=r.attachments;assert 'bookwormcard-save.json' in attachments
 data=json.loads(attachments['bookwormcard-save.json'][0])['data']
 assert 'email' not in data and 'secret' not in data
 if name=='sample-card.pdf':assert data['characterName']=='Mira' and 'ideal' not in data
 if name=='long-card.pdf':
  assert data['motivation'].endswith('FINAL SENTENCE.');assert len(r.pages)>22
  txt='\n'.join(p.extract_text()for p in r.pages)
  assert 'FINAL SENTENCE.' in txt and r.get_fields()['bb_motivation']['/V']=='Full answer on page 23.'
 report['checks'].append(name+' exact attached answers and complete long text')
import subprocess,sys
subprocess.run([sys.executable,str(Path(__file__).with_name('verify-pdf-qrs.py')),'--root',str(PUBLIC),'--files','bookwormcard/pdf/bookwormcard.pdf','bookwormcard/pdf/bookwormcard-more.pdf','--report',str(QA/'qr-report.json')],check=True)
report['checks'].append('Both download aliases decode to the Bookwormcard destination without text or widget overlap')
(QA/'pdf-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
