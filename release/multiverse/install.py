"""Install the shared BB account controls on a generated site tree.

    python install.py PUBLIC --edition PATH_TO_READER_DIRECTORY --report OUTSIDE_PUBLIC.json
Only run after site generation and before transport checks. Includes no account, publishing
or deployment code. Re-running updates only this tool's labelled inserts.
"""
import argparse,collections,hashlib,html,json,os,pathlib,re,stat,tempfile
from urllib.parse import quote,urlsplit,unquote
Path=pathlib.Path
HERE=Path(__file__).resolve().parent
E=lambda s:html.escape(str(s),quote=True)
READER='/modules/multiverse/'
ACCOUNT='/bb/play/account/'
ASSETS='/modules/assets/bb-crossings/'
ROUTES={'english':'ENG','history':'HIS','social-studies':'HIS','esl':'ESL','economics':'BUS','business':'BUS','art':'ART','media':'MED','geography':'GEO','cgc1w':'GEO','aparthistory':'ART','math':'MAT','mathematics':'MAT','law':'LAW','science':'SCI','sociology':'SOC','politics':'CIV','civics':'CIV','politics-and-civics':'CIV','politics-civics':'CIV','philosophy':'PHI','grammarlogic':'ESL','fsl':'LAN','ela':'ENG','sci':'SCI','hist':'HIS','english-grammar-vocabulary':'ESL','ieltsrubric':'ESL','bb-reading':'ENG','computing':'CMP','french':'LAN'}
READING=['MV-ENG-06','MV-ENG-06','MV-RES-06','CL-213','MV-RES-06','CL-005','MV-MED-06','MV-BUS-06','MV-ENG-06','MV-ENG-06','MV-PHI-06','MV-ENG-06','CL-217','CL-217','CL-227','MV-RES-06','MV-ART-06','CL-263','MV-CAR-06','MV-CIV-06','MV-ART-06','MV-BUS-06','CL-005']
# Real page paths never go into a query string. Discard private, arbitrary and encoded routes.
def safe_from(route):
    if route.startswith(('/bb/play/account/','/404','/private/', '/atlas/', '/admin/')): return ''
    if not re.fullmatch(r'/[a-zA-Z0-9_./\-]{0,190}',route) or '//' in route or '..' in route: return ''
    return '?from='+quote(route,safe='')
def digest(data):return hashlib.sha256(data).hexdigest()
def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    if path.is_symlink():raise ValueError('Refusing symlink '+str(path))
    if path.is_file() and path.read_bytes()==data:return False
    # Replace atomically, including on a tree assembled using hard-linked source bytes.
    mode=stat.S_IMODE(path.stat().st_mode) if path.is_file() else 0o644
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(data)
    os.chmod(f.name,mode);os.replace(f.name,path);return True

def tag(name,code):
    return '<!--bb-crossings:'+name+'-->'+code+'<!--/bb-crossings:'+name+'-->'
OWNED=re.compile(r'<!--bb-crossings:(\w+)-->.*?<!--/bb-crossings:\1-->',re.S)
BODY=re.compile(r'<body\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>',re.I)
SKIP=re.compile(r'\s*(?:<a\b[^>]*(?:\bskip\b|\bskip[-_])[^>]*>.*?</a>|<!--.*?-->)',re.I|re.S)
REFRESH=re.compile(r'<meta\b[^>]*http-equiv\s*=\s*["\']?refresh\b',re.I)
HTMLHEAD=re.compile(r'</head\s*>',re.I)
def insert(s,pos,v): return s[:pos]+v+s[pos:]
def canonical_route(rel):return '/'+(rel[:-10] if rel.endswith('/index.html') or rel=='index.html' else rel)
def reader_database(file):
    book=json.loads(file.read_text(encoding='utf-8').split('id="book" type="application/json">',1)[1].split('</script>',1)[0])
    cards={x['id']:x for x in book['cards']}
    assert len(cards)==len(book['cards']) and len(book['names'])==19
    assert all('MV-%s-%02d'%(k,g) in cards for k in book['names'] for g in range(1,13))
    # Only explicit resource links become direct recommendations. Preserve each source URL.
    sources=collections.defaultdict(list)
    for card in cards.values():
        if not card.get('teacher'):continue
        source=urlsplit(card['teacher'])
        if source.hostname=='seminarschools.com' and source.path.rstrip('/')!='/teacherresources':
            sources[source.path.rstrip('/')].append(card['id'])
    prior=json.loads((HERE/'earlier-tools.json').read_text())
    assert set(prior)=={k for k in cards if not k.startswith('EX-')}
    for k,url in prior.items():
        orig=urlsplit(url)
        if orig.hostname=='seminarschools.com' and k not in sources[orig.path.rstrip('/')]:
            sources[orig.path.rstrip('/')].append(k)
    return book['names'],cards,sources
def bar(route):
    tail=safe_from(route)
    return f'''<div id="bb-passport" lang="en" dir="ltr" role="navigation" aria-label="Bookworm Burrows account">
<a class="bb-door" href="/bb/">Bookworm Burrows</a>
<a class="bb-signup" href="{ACCOUNT}#signup{tail}">Create account</a>
<a class="bb-login" href="{ACCOUNT}#login{tail}">Sign in</a></div>'''

def hub(labels,cards):
    kinds=collections.Counter(x['kind'] for x in cards.values())
    grades=''.join(f'<a href="{READER}#grade/{g}" aria-label="Grade {g}">{g}</a>' for g in range(1,13))
    subjects=''.join(f'<a href="{READER}#subject/{k}">{E(v)}</a>' for k,v in sorted(labels.items(),key=lambda a:a[1]))
    return f'''<div id="bb-atlas" lang="en" dir="ltr" role="region" aria-labelledby="bb-series">
<div class="bb-cover"><div class="bb-covercopy">
<span class="bb-issue">Bookworm Burrows</span>
<strong role="heading" aria-level="1" id="bb-series">Module<br><i>Multiverse</i></strong>
<p>The fox just tore a hole in your book. Where does it lead?</p>
<a href="{READER}#home" class="bb-enter">Enter the story <span aria-hidden="true">→</span></a>
</div></div>
<div class="bb-paper">
<div class="bb-row"><strong>Choose a grade</strong><a href="{READER}#bag">My saved work <span aria-hidden="true">→</span></a></div>
<div class="bb-grades" role="navigation" aria-label="Grade">{grades}</div>
<div class="bb-knots">
<a href="{READER}#MV-MAT-01">Try a question as a guest</a>
<a href="{READER}#hero">Choose a character</a>
<a href="{READER}#library">Find a lesson or worksheet</a>
</div>
<div class="bb-print-link"><a href="/teacherresources/quests/#print">Printable quests and teaching guides ↗</a></div>
<details><summary>Explore all {len(labels)} subjects</summary><div class="bb-subjects">{subjects}</div>
<p>{kinds["quest"]} starting quests · {kinds["sheet"]} worksheets · {kinds["lesson"]} lesson cards. Some activities need a guide.</p></details>
</div></div>'''

def legacy_promises(s):
    # Some archived hubs actually list a smaller historical selection. Do not claim
    # that their own list is complete or alter its indexes, cards or saved IDs.
    if '<h2>All 224 numbered modules</h2>' in s and 'id="module-224"' in s:
        s=s.replace('>All 224 modules<','>Earlier catalogue<').replace('>All 224 numbered modules<','>Earlier numbered lessons<').replace('content="224 student lessons in film, history and media plus 78 Canadian geography lessons."','content="Choose a grade and subject, explore the Module Multiverse or open the earlier lesson catalogue."')
    return s

def assignment(route,s,cards):
    if not route.startswith('/modules/'):return None
    for pattern,fmt,where in [
       (r'^/modules/(\d+)(?:/|$)','L-{}',route),
       (r'^/modules/cgc1w/(\d+)(?:/|$)','L-CGC1W-{:03d}',route),
       (r'\bdata-module-id=["\'](\d+)["\']','L-{}',s[:18000]),
       (r'\bdata-bb-path=["\']ss-cgc1w-(\d+)-','L-CGC1W-{:03d}',s),
       (r'<link\b[^>]*\bhref=["\'](?:https://seminarschools.com)?/modules/(\d+)/?["\'][^>]*rel=["\']canonical', 'L-{}',s[:10000]),
       (r'<link\b[^>]*\brel=["\']canonical["\'][^>]*href=["\'](?:https://seminarschools.com)?/modules/(\d+)/?["\']','L-{}',s[:10000]),
    ]:
        m=re.search(pattern,where,re.I)
        if not m:continue
        id=fmt.format(int(m.group(1)))
        if id in cards:return id
    return None
def lead(route,s,labels,cards,sources):
    path=route.rstrip('/');parts=path.strip('/').split('/');first=parts[0];second=parts[1] if len(parts)>1 else ''
    a=assignment(route,s,cards)
    if a:
        # Preserve the prediction sequence on the original page. A source title
        # can reveal a twist, so no preview text from answers is copied here.
        x=cards[a];tag='Check with a guide' if x.get('checkFirst') else 'Story quest'
        return tag,a,('Play workbook '+a[-3:]+' in the Multiverse' if a.startswith('L-CGC1W-') else 'Play lesson '+a[2:]+' in the Multiverse'),x['s']
    if first=='modules' and second=='bb-reading':
        hit=re.fullmatch(r'/modules/bb-reading/r(\d{2})',path,re.I)
        n=int(hit.group(1)) if hit else 0
        if 1<=n<=len(READING):
            dest=READING[n-1]
            if dest in cards and not cards[dest].get('checkFirst'):
                return 'Another Grade 6 quest',dest,cards[dest]['title'],'ENG'
        return 'Grade 6','course/ENG/6','Explore reading quests','ENG'
    if first in ('aparthistory',) or second=='aparthistory':
        return 'Try an art quest','MV-ART-12','Make the viewer part of a portrait','ART'
    if first=='modules' and second=='practice':
        return 'Keep your original worksheet here','library','Browse the illustrated quests',None
    if first=='modules' and second=='cgc1w':
        return 'Grade 9 geography','course/GEO/9','Explore mapping quests','GEO'
    if first=='modules' and second in ('rome-zulu','video-lessons'):
        return 'Compare the evidence','subject/MED','Explore film and media','MED'
    if first=='modules' and second=='english' and 'short-stories' in parts:
        return 'A second reading','L-HUGHES','Why does Roger stay?','ENG'
    if first in ('teacherresources','teaching'):
        if path.startswith('/teacherresources/quests/'):return None
        ids=sorted(sources.get(path,[]))
        if ids:
            # Keep each verified match available rather than randomly picking one.
            return 'With this resource',ids,'Related lesson cards',None
        code=ROUTES.get(second)
        if code:return 'For your class','subject/'+code,labels[code]+' quests',code
        return 'For your class','library','Find a student activity by grade and subject',None
    if first in ('grammarlogic','aparthistory') or (first=='modules' and second in ROUTES):
        code=ROUTES[first if first!='modules' else second]
        return 'Module Multiverse','subject/'+code,labels[code]+' quests',code
    if first=='campaigns' and second=='thank-you-mam':
        return 'Read with your hero','L-HUGHES','Why does Roger stay?','ENG'
    if first in ('bb','bbinvite','bookwormcard','rpg','campaigns','games'):
        return 'Module Multiverse','home','Choose your next quest',None
    if first in ('moduletimeline','modules'):
        return 'Module Multiverse','library','Browse by grade and subject',None
    if not path:return 'Grades 1–12','home','Explore the Module Multiverse',None
    return None


def links(data,labels,cards):
    if not data:return ''
    tag,dest,label,subject=data
    if isinstance(dest,list):
        items=''.join(f'<a href="{READER}#{id}">{E(id)} · {E(cards[id]["title"])}</a>' for id in dest)
        content=f'<details><summary>{E(label)} ({len(dest)})</summary><div class="bb-linked">{items}</div></details>'
    else:content=f'<a href="{READER}#{dest}">{E(label)} <span aria-hidden="true">→</span></a>'
    if subject and not (isinstance(dest,str) and dest.startswith('subject/')):
        content+=f'<a class="bb-more" href="{READER}#subject/{subject}">{E(labels[subject])}</a>'
    if dest!='home':content+=f'<a class="bb-more" href="{READER}#home">All worlds</a>'
    return f'<div id="bb-track" lang="en" dir="ltr" role="navigation" aria-label="Related Bookworm Burrows activities"><span class="bb-label">{E(tag)}</span>{content}</div>'

def transform(s,rel,b,style):
    labels,cards,sources=b
    route=canonical_route(rel)
    if route=='/bb/opening/':
        return s,{'category':'BB opening','status':'external controls'}
    if route.rstrip('/') in [ACCOUNT.rstrip('/'),READER.rstrip('/')]:
        return s,{'category':'reader' if route.startswith(READER) else 'account','status':'external controls'}
    if re.fullmatch(r'google[a-f0-9]+\.html',rel,re.I) and s.strip().startswith('google-site-verification:'):
        return s,{'category':'domain verification','status':'non-page'}
    clean=OWNED.sub('',s)
    if '<!--bb-crossings:' in clean:raise ValueError('Incomplete insert in '+rel)
    if route=='/modules/':clean=legacy_promises(clean)
    orig=clean
    body=BODY.search(clean)
    head=HTMLHEAD.search(clean)
    # HTML allows omission of head and body tags. In that case insert immediately
    # before the first flow element and let the browser infer both elements.
    flow=body or re.search(r'<(?:nav|main|a|section|header|div|article|h1|p)\b',clean,re.I)
    if not flow or (head and flow.start()<head.end()):
        return s,{'category':'no HTML document shell','status':'inspect'}
    head_end=head.end() if head else flow.start()
    style_pos=head.start() if head else flow.start()
    redirect=bool(REFRESH.search(clean[:head_end])) or route=='/bb/progress/' and 'location.replace(' in clean
    pos=body.end() if body else flow.start()
    # Keep every existing skip link first in keyboard order.
    while (m:=SKIP.match(clean,pos)):pos=m.end()
    row={'status':'covered','category':'redirect fallback' if redirect else 'page'}
    control=bar(route)
    if not redirect:
        if route=='/modules/':
            row['category']='hub';control+=hub(labels,cards)
        else:
            context=lead(route,clean,labels,cards,sources)
            if context:
                control+=links(context,labels,cards)
                row['jump']=context[1]
            if route=='/teacherresources/':
                jump='<a id="quest-guides" href="/teacherresources/quests/">Browse all 1,096 activity guides</a>'
                assert 'id="bb-track"' in control
                control=control.rsplit('</div>',1)[0]+jump+'</div>'
    if re.search(r'(?:^|[\s,{>])body\s*\{[^}]*?display\s*:\s*flex',clean[:head_end],re.I) and not re.search(r'(?:^|[\s,{>])body\s*\{[^}]*?flex-direction\s*:\s*column',clean[:head_end],re.I):
        # Existing centred single-card success pages use a horizontal body.
        # Scope this mode to those pages rather than changing ordinary layouts.
        control='<div id="bb-account-stack">'+control+'</div>'
    clean=insert(clean,pos,tag('nav',control))
    clean=insert(clean,style_pos,tag('style',style))
    if route=='/' and 'src="/bb/play/account/return.js"' not in clean:
        start=re.search('<head\\b[^>]*>',clean,re.I)
        if not start:raise ValueError('Homepage has no head')
        charset=re.search(r'<meta\b[^>]*\bcharset\b[^>]*>',clean[:head_end],re.I)
        script=re.search('<script\\b',clean[:head_end],re.I)
        point=charset.end() if charset and (not script or charset.end()<script.start()) else start.end()
        clean=insert(clean,point,tag('callback','<script src="/bb/play/account/return.js"></script>'))
    # Require exact controls, one strip, preserved content and editor-safe paths.
    assert clean.count('id="bb-passport"')==1 and clean.count('id="bb-track"')<=1,rel
    assert len(re.findall(r'href="/bb/play/account/#(?:signup|login)(?:\?from=[^"]*)?">(?:Create account|Sign in)</a>',control))==2,rel
    assert OWNED.sub('',clean)==orig,rel
    return clean,row

def run(public,edition,report):
    if not public.is_dir() or public==Path('/') or public.name.lower() in {'edition','webwork'}:
        raise ValueError('Supply an existing generated public tree')
    if report.is_relative_to(public):raise ValueError('Keep audit files outside the site')
    b=reader_database(edition/'Module-Multiverse.html')
    css=(HERE/'crossings.css').read_bytes()
    style=f'<link rel="stylesheet" href="{ASSETS}crossings.css?v={digest(css)[:12]}">'
    for name,data in [('crossings.css',css),('rainbowship.png',(edition/'rainbowship.png').read_bytes())]:
        p=public/(ASSETS.strip('/')+'/'+name)
        if not p.resolve().is_relative_to(public):raise ValueError('Invalid output path')
        save(p,data)
    result={};stats=collections.Counter();group=collections.Counter();changed=0
    for page in sorted(p for p in public.rglob('*') if p.is_file() and p.suffix.lower() in ('.html','.htm')):
        if page.is_symlink() or not page.resolve().is_relative_to(public):raise ValueError('No links allowed in public tree')
        rel=page.relative_to(public).as_posix();data=page.read_bytes()
        s=data.decode('utf-8')
        patched,row=transform(s,rel,b,style)
        out=patched.encode()
        if out!=data:changed+=save(page,out)
        # Independent byte read catches write errors and stripped destinations.
        if page.read_bytes()!=out:raise ValueError('Stored bytes differ for '+rel)
        row['sha256']=digest(out);result[rel]=row
        stats[row['status']]+=1;group[row['category']]+=1
    summary={'html':len(result),'changed':changed,'status':dict(stats),'categories':dict(group),'contextLinks':sum('jump'in x for x in result.values()),'gradeLinks':12 if group['hub'] else 0,'subjectLinks':len(b[0]) if group['hub'] else 0,'reader_sha256':digest((edition/'Module-Multiverse.html').read_bytes()),'checks':'Static controls and destination strings. Visible layout and account behaviour need browser tests.'}
    save(report,(json.dumps({'summary':summary,'pages':result},ensure_ascii=False,indent=2)+'\n').encode())
    print(json.dumps(summary))
    if stats['inspect']:raise SystemExit('Review nonstandard documents in report')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('public',type=Path)
    parser.add_argument('--edition',type=Path,default=HERE.parent/'edition')
    parser.add_argument('--report',type=Path,required=True)
    args=parser.parse_args()
    run(args.public.resolve(),args.edition.resolve(),args.report.resolve())
