"""Propagate approved titles, leads and source corrections into a private generated tree."""
from install import *
from collections import Counter
def patch(page,rel,m):
 route=canonical_route(rel)
 code=assignment(route,page,m)
 old=page;checks={}
 # Restrict editing to the two student title/lead fields and their head equivalents.
 if code:
  card=m[code]
  def replace_field(tag,rx,new,limit=1):
   nonlocal page
   def edit(a):
    if '<' in a[2]:return a[0]
    checks[tag]=1
    return a[1]+E(new)+a[3]
   page=re.sub(rx,edit,page,count=limit,flags=re.I|re.S)
  replace_field('title',r'(<h1(?:\s[^>]*)?>)([^<]+)(</h1>)',card['title'])
  replace_field('lead',r'(<p\s+class="seminar-question">)([^<]+)(</p>)',card['lead'])
  if checks.get('title'):
   replace_field('tab',r'(<title>)([^<]+)(</title>)',card['title']+' | '+code+' | Seminar Schools')
   page=re.sub(r'(<meta content=")[^"]*(" name="description")',lambda a:a[1]+E(card['lead'])+a[2],page,1)
 if route.rstrip('/')=='/campaigns/thank-you-mam':
  page=page.replace('a boarding house, washes his face at the sink, asks him whether anyone at his house is looking after him (no one is), and feeds him lima beans and ham.', 'a boarding house. When Mrs. Jones lets him go, Roger looks at the door, looks at her and looks at the door again. He goes to the sink to wash his face. Mrs. Jones asks who is at home and feeds him lima beans and ham.')
  if 'Roger looks at the door' in page:checks['Roger']=1
 if code or checks:
  oldkeys=re.findall(r'<textarea\b[^>]*\bid="([^"]+)"',old)
  assert oldkeys==re.findall(r'<textarea\b[^>]*\bid="([^"]+)"',page)
 return page,code,checks
def run(p,ed,report):
 _,m,_=reader_database(ed/'Module-Multiverse.html')
 stats=Counter();changed=0;ids=set()
 for root in [p/'modules',p/'campaigns/thank-you-mam']:
  for file in root.rglob('*.html'):
   rel=file.relative_to(p).as_posix()
   if rel.startswith('modules/multiverse/'):continue
   prev=file.read_text();out,code,checked=patch(prev,rel,m)
   if code and checked.get('title'):ids.add(code)
   stats.update(checked)
   if prev!=out:changed+=save(file,out.encode())
 all_codes={k for k in m if k.startswith('L-') and k!='L-HUGHES'}
 data=dict(changed=changed,fields=dict(stats),ids=len(ids),other=sorted(all_codes-ids),scope='Whole original lessons only. Inputs, worksheet questions, URLs and alias IDs retained. Descriptions with embedded markup preserved.')
 print(json.dumps(data)[:540]);report.write_text(json.dumps(data,indent=1))
if __name__=='__main__':
 import sys
 run(Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]))

