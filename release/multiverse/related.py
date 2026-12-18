"""Add public quest results to the site search and the project catalogue."""
from install import Path,save,reader_database,ASSETS,READER,digest,HERE
import argparse,re,json,collections
def discover(s,activity_json,script_src):
    if not re.search(r'<input\b[^>]*(?:type=["\']search["\']|id=["\']project-query["\'])',s,re.I):return s
    content='<script id="bb-public-activities" type="application/json">'+activity_json+'</script><script defer src="'+script_src+'"></script>'
    s=re.sub(r'<!--bb-discover-->.*?<!--/bb-discover-->', '', s,flags=re.S)
    return s.replace('</body>','<!--bb-discover-->'+content+'<!--/bb-discover--></body>')

def run(public,edition,report):
    if not public.is_dir() or report.is_relative_to(public):raise ValueError('Use a generated public directory and a separate report')
    changes=[];seen=collections.Counter();checks={}
    def patch(rel,handler,*args):
        file=public/rel
        if not file.is_file():return False
        if file.is_symlink() or not file.resolve().is_relative_to(public):raise ValueError('Invalid path '+rel)
        old=file.read_bytes();s=handler(old.decode(),*args);seen[handler.__name__]+=1
        if s.encode()!=old:save(file,s.encode());changes.append(rel)
        return True
    labels,cards,_=reader_database(edition/'Module-Multiverse.html')
    activities=[[x['id'],x['title'],'Grade '+str(x['home'])+' · '+labels[x['s']],READER+'#'+x['id']] for x in cards.values() if x['kind']=='sheet' and not x['checkFirst']]
    if (public/'modules/292/index.html').exists() and 'L-292' in cards:
        activities.append(['L-292',cards['L-292']['title'],'Short story · Read with a guide','/modules/292/'])
    data=json.dumps(activities,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    code=(HERE/'find.js').read_bytes()
    asset=public/ASSETS.strip('/')/'find.js'
    if not asset.resolve().is_relative_to(public):raise ValueError('Invalid asset path')
    save(asset,code)
    for route in ('projects','search'):
        p=route+'/index.html';patch(p,discover,data,ASSETS+'find.js?v='+digest(code)[:12])
        checks[route]=bool((public/p).exists() and 'id="bb-public-activities"' in (public/p).read_text(encoding='utf-8'))
    print('Activity search', len(activities), checks)
