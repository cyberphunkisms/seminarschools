"""Extend the existing lesson build. Run after release/lessons/publish.py."""
from pathlib import Path as P
import json,hashlib,html,sys,shutil,re
from collections import defaultdict
from bs4 import BeautifulSoup as B
from ismo_practice import render,listening
from organize import prepare,organize,site_search
src=P(__file__).resolve().parent
H=lambda data:hashlib.sha256(data).hexdigest()
get=lambda f:json.loads(f.read_bytes())
dump=lambda x:json.dumps(x,ensure_ascii=False,indent=2)+'\n'
E=html.escape
def write(f,s):
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(s,encoding='utf8')
def code(r):return ('CGC1W-%03d'%r['n']) if r.get('geo') else str(r['n'])
def second(r):return r.get('canonical') or '/modules/'+r['alias']+'/'
def page(root,url):return root/url.lstrip('/')/'index.html'
def fragment(text):return B(text,'html.parser')
def a(url,txt,more=''):return f'<a href="{E(url)}"{more}>{E(txt)}</a>'
def lessoninfo(d):
    n=225+d['number']
    return dict(n=n,title=d['title'],alias='esl/ismo-'+d['id'],url=f'/modules/{n}/',desc=d['goal'],subject='esl',source='ISMO · '+d['topic'],series='ISMO · '+d['category'],skills=['Speaking and listening','Vocabulary']+(['Writing and revision'] if d['g'] in [2,5] else []),download={p:f'/modules/{n}/{p}' for p in ['worksheet.pdf','lesson.pdf']},raw_tags='ISMO '+d['category']+' '+d['level'],strong=d['g']==5 or d['id'] in ['down','spot'])
def words(d,r):
    return ' '.join([str(r['n']),'Lesson '+str(r['n']), 'ESL English as a Second Language',r['source'],r['series'],r['title'],d['goal'],d['level'],d['clip'][1],d['rule'],d['task'],*d['say'],*r['skills']])
def clock(s):return f'{s//60}:{s%60:02d}'
def span(d):return clock(d['start'])+' to '+(clock(d['end']) if d['end'] else 'the end')
def marker(r):
    return ' data-strong=""' if r['strong'] else ''
def card(d,r):
    n=r['n']
    top=f'{n} · ISMO · {d["level"]} · {d["topic"]}'
    caution='Strong language' if r['strong'] else 'Check clip timing' if d['warn'] else ''
    eta=span(d)
    return f'''<li data-kind="numbered" data-lesson-entry="{n}" data-study-entry="{n}" data-subject="esl" data-series="ismo" data-level="{d['level']}" data-category="{d['g']}" data-skills="{E('|'.join(r['skills']))}" data-words="{E(words(d,r))}" id="module-{n}"{marker(r)}>
<article class="study-card"><p class="study-meta"><span class="study-code">{n}</span> · ISMO · {E(d['level'])} · {E(d['topic'])}</p>
<h3 class="study-card-title">{a(r['url'],d['title'])}</h3><p>{E(d['goal'])}</p>
<p class="study-meta">Clip {eta} · {E(d['category'])}</p>
{('<p class="lesson-caution">'+caution+'</p>') if caution else ''}
<p class="study-matches" data-study-match="" hidden=""></p>
<div class="study-downloads"><a href="{r['url']}worksheet.pdf" aria-label="Worksheet PDF for lesson {n}">Worksheet PDF</a><a href="{r['url']}lesson.pdf" aria-label="Lesson PDF for lesson {n}">Lesson PDF</a></div></article></li>'''
def new_page(template,r,d,opener):
    n=r['n']; url=r['url']; h=fragment(template)
    title=d['title']; text=d['setup']
    h.title.string=title+' | ISMO | Seminar Schools'
    h.select_one('meta[name=description]')['content']=d['goal']
    h.select_one('link[rel=canonical]')['href']='https://seminarschools.com'+url
    h.body['data-module-id']=str(n);h.body['data-module-title']=title
    h.body['data-geometry-key']=url;h.body['data-geometry-seed']=H(url.encode())[:16]
    for old in h.select('script[src^="../assets/"]'):old['src']=old['src'].replace('../assets/','/modules/assets/')
    h.select_one('.ss-label').string=f'Lesson {n}   /   ISMO · {d["level"]} · {d["topic"]}'
    h.h1.string=title
    h.select_one('.seminar-question').string=d['goal']
    clip=d['clip']; film='https://www.youtube.com/watch?v='+clip[0]+('&t='+str(d['start'])+'s' if d['start'] else '')
    media=' · '.join(clip[1:])
    caution=d['warn']
    if r['strong'] and not caution.lower().startswith(('strong language','frequent strong')):caution='Strong language. '+caution
    warn=f'<p class="listening-note">{E(caution)}</p>' if caution else ''
    stop=' · Pause at the end of the excerpt.' if d['end'] else ''
    intro=f'''<div class="ss-intro" data-ismo=""><div class="ss-brief"><h2>Start here</h2>
<p>{E(d['hear'])}</p>{warn}<p class="clip-cue">{span(d)}{stop}</p>
<div class="ss-cta"><a class="ss-go" data-source-link="" target="_blank" rel="noopener noreferrer" href="{E(film)}">Watch on YouTube</a></div>
<details id="read-clip"><summary>Read the joke in plain English</summary><p>{E(text)}</p></details></div>
<figure class="lesson-visual"><a class="clip-preview" href="{E(film)}" target="_blank" rel="noopener noreferrer"><img alt="Watch ISMO · {E(media)}" referrerpolicy="no-referrer" decoding="async" src="https://i.ytimg.com/vi/{clip[0]}/hqdefault.jpg"/></a>
<a class="clip-poster" href="{E(film)}" target="_blank" rel="noopener noreferrer"><span>{E(d['tag'][0])}</span><span>{E(d['tag'][1])}</span></a>
<figcaption>ISMO · <a href="{E(film)}" target="_blank" rel="noopener noreferrer">{E(media)}</a></figcaption></figure></div>'''
    h.select_one('.ss-intro').replace_with(fragment(intro))
    short=h.select_one('.ss-response');short['data-exercise']=str(n)
    short.select_one('p').string=opener[0];short.select_one('details p').string=opener[1]
    ws=h.select_one('#workshop');ws['data-code']=str(n)
    ws.select_one('.eyeline small').string=f'Lesson {n}   /   {d["category"]}'
    ws.select_one('.orientation').string=d['hear']
    ws.select_one('.intro .route').replace_with(fragment('<div class="route">'+a('#read-clip','Read the joke')+a('#more-practice','Notes and worksheets')+'</div>'))
    for t in ws.select('.zero-lab,.printcontext,.intro>details'):t.decompose()
    first,second,third=ws.select('details.stage')
    def draft(key,label):
        return f'<label><span>{label}</span><textarea data-draft="{key}" data-include="" maxlength="30000" rows="3" spellcheck="true"></textarea><span class="printdraft"></span></label>'
    start=f'''<summary>1   Listen for the joke</summary><p class="focus-task" data-include="">{E(text)}</p>
<p data-include="">Which word or sound makes the joke work? What surprised you?</p>
{draft("initial","My first idea")}
<label class="paper"><input data-paper="" type="checkbox"/> I’m answering aloud or on paper.</label>
<div class="route"><button data-go="0" type="button">Compare the examples</button></div>'''
    pair=d['pair']; paired=''.join(f'<div><strong data-include="">{E(pair[i])}</strong><p data-include="">{E(pair[i+1])}</p></div>' for i in (0,2))
    contrast=f'''<summary>2   Compare and practise</summary>
<p class="snapshot" data-first-note="" data-include="" hidden=""><b>My first idea   </b><span data-first=""></span></p>
<p class="ismo-rule" data-include="">{E(d['rule'])}</p><div class="ismo-examples">{paired}</div>
{listening(d,n).replace('<p>','<p data-include="">',1)}
{render(d,n)}
<p class="focus-task" data-include="">Choose one of the two examples. What changes if you use the other one instead?</p>
{draft("revision","My explanation")}<button data-go="1" type="button">Try a new case</button>'''
    last=f'''<summary>3   Use it yourself</summary><p class="focus-task" data-include="">{E(d['task'])}</p>
{draft("new","My response")}
<details data-hint=""><summary>Check your work</summary><p data-include="">{E(d['nudge'])}</p></details>
<button data-go="2" type="button">Compare with a sample answer</button>
<p class="snapshot" data-include="" data-second-note="" hidden=""><b>My first response   </b><span data-second=""></span></p>
<details class="solution" data-hint=""><summary>One possible answer</summary><p data-include="">{E(d['model'])}</p></details>
{draft("reflection","What would you change after comparing answers? (Optional)")}'''
    for block,t in zip((first,second,third),(start,contrast,last)):
        block.clear();block.append(fragment(t))
    refs=''.join('<li>'+a(link,display,' data-source-link="" target="_blank" rel="noopener noreferrer"')+'</li>' for display,link in d['refs'])
    old=h.select_one('#more-practice');keep=str(old.find_all('section',recursive=False)[-1]).replace('hidden="" id="save-status"','id="save-status"')
    prompt1=E(d['drill']);prompt2=E(d['nudge'])
    notes=f'''<details class="ss-extra" id="more-practice"><summary>More practice, notes and worksheets</summary>
<header class="study-heading"><p class="study-meta">Lesson {n} · ISMO · {d['level']}</p><h2>{E(title)}</h2>
<div class="study-links">{a(url+'worksheet.pdf','Worksheet PDF')}{a(url+'lesson.pdf','Lesson PDF')}</div></header>
<section id="short-lesson"><h2>Practise with a partner</h2><label for="q1">{prompt1} Write the line you practised.</label>
<textarea data-note="" name="q1" id="q1" rows="2"></textarea><p class="noteprint" id="print-q1"></p>
<label for="q2">{prompt2} Write a revised version for someone who missed the joke.</label>
<textarea data-note="" name="q2" id="q2" rows="3"></textarea><p class="noteprint" id="print-q2"></p></section>
<section><h2>Check the language</h2><ul>{refs}</ul></section>{keep}</details>'''
    old.replace_with(fragment(notes))
    qr=h.select_one('footer img');qr['src']=f'/modules/assets/qr/module-{n}.png';qr['alt']=f'Open module {n}';qr.parent['href']='https://seminarschools.com'+url
    h.head.append(fragment('<link rel="stylesheet" href="/modules/assets/ismo-practice.css"/><script defer="" src="/modules/assets/ismo-practice.js"></script>'))
    return str(h)
def enhance(s,r,prev,nxt,left,right):
    connections=[]
    for i,j,question in LINKS:
        if r.get('geo') or r['n'] not in [i,j]:continue
        target=DATA[str(i if j==r['n'] else j)]
        attr=' data-strong-neighbour=""' if target.get('strong') else ''
        connections.append('<li'+attr+'>'+a(target['url'],str(target['n'])+' · '+target['title'])+'<p>'+E(question)+'</p></li>')
    if connections:
        related='<aside class="parallel-lessons" aria-label="Related lessons"><h2>Try the same idea in another clip</h2><ul>'+''.join(connections)+'</ul></aside>'
        s=s.replace('<details class="ss-extra" id="more-practice">',related+'<details class="ss-extra" id="more-practice">',1)
    geo=bool(r.get('geo'))
    key=code(r)
    assert f'data-code="{key}"' in s and 'class="lesson-steps"' not in s
    anchor='step-1' if geo else 'quick-response'
    nav=f'<nav class="lesson-steps" aria-label="In this lesson"><a href="#{anchor}">'+('Workbook' if geo else 'Quick task')+'</a><a href="#workshop">Further practice</a>'
    if not geo:nav+='<a href="#more-practice">Notes and worksheets</a>'
    nav+='<a data-resume="" hidden="" href="#workshop">Resume</a><span data-lesson-state=""></span></nav>'
    s=s.replace('</head>','<link href="/modules/assets/study-steps.css" rel="stylesheet"/><script src="/modules/assets/study-steps.js" defer=""></script></head>',1)
    if not geo:
        s=s.replace('class="ss-response"','class="ss-response" id="quick-response"',1)
        if r['subject']=='esl':s=s.replace('<output aria-live="polite">','<button type="button" hidden="" data-hear-writing="" aria-pressed="false">Hear my response</button><output aria-live="polite">',1)
    else:s=s.replace('class="cgc-layout"','class="cgc-layout" id="workbook-activities"',1)
    s,c=re.subn(r'(<p class="seminar-question">.*?</p>)',lambda m:m[0]+nav,s,count=1,flags=re.S);assert c==1,key
    s=s.replace('class="lesson-hero"','class="lesson-hero" id="lesson-start"',1) if geo else s.replace('class="ss-title"','class="ss-title" id="lesson-start"',1)
    nums=iter('123')
    s,n=re.subn('class="stage"',lambda m:m[0]+' id="practice-'+next(nums)+'"',s);assert n==3
    def neighbour(row,prev=False):
        def js(t):
            if not t:return ''
            return E(json.dumps([code(t),t['url'],t['title'],t.get('strong',False)],ensure_ascii=False))
        alt=left if prev else right
        relation=' data-prev=""' if prev else ' data-next=""'
        attrs=relation+' data-target="'+js(row)+'" data-alt="'+js(alt)+'"'
        if not row:return '<a hidden=""'+attrs+'></a>'
        label=('Previous · ' if prev else 'Next · ')+code(row)+' · '+row['title']
        return a(row['url'],label,attrs)
    foot='<nav class="lesson-finish" aria-label="Lesson progress">'+neighbour(prev,True)+'<button type="button" data-mark-lesson="" aria-pressed="false">Mark complete</button><button type="button" data-written="">Save written answers</button>'+neighbour(nxt)+'<span data-step-status="" role="status"></span></nav>'
    pos=s.find('<figure class="study-epigraph"')
    if pos<0:pos=s.rfind('</main>')
    assert pos>0
    return s[:pos]+foot+s[pos:]

def settings(esl,all_lessons,new):
    opts='<label>Progress<select name="progress"><option value="">All lessons</option><option value="started">In progress</option><option value="finished">Complete</option><option value="new">Not started</option></select></label>'
    if esl or all_lessons:
        opts+='<label>Series<select name="series"><option value="">All series</option><option value="ismo">ISMO</option>'
        for g in range(6):
            name=next(d['category'] for d in new if d['g']==g)
            opts+=f'<option value="ismo-{g}">ISMO · {E(name)}</option>'
        for v,title in [('schoolhouse','Schoolhouse Rock'),('ted','TED-Ed'),('canadian','Canadian animated shorts')]:opts+=f'<option value="{v}">{title}</option>'
        opts+='</select></label><label>ISMO level<select name="level"><option value="">All levels</option><option>A2</option><option>B1</option><option>B2</option></select></label><label><input type="checkbox" name="strong"/>Hide ISMO clips with strong language</label>'
    label='Series, level and progress' if esl or all_lessons else 'Filter by progress'
    return f'<details class="study-more" data-study-options=""><summary>{label}</summary><div class="study-choices">'+opts+'<button type="button" data-reset-study="">Reset filters</button></div></details>'
def catalogue(h,url,extra,records,new,geography):
    esl=url in ['/modules/esl/','/modules/video-lessons/']
    hub=url=='/modules/'
    region=h.select_one('[data-study-results]')
    if esl or hub:
        for li in region.select('li[data-subject=esl]'):
            old=records[li['data-study-entry']]
            li['data-series']={'Canadian animated shorts':'canadian','TED-Ed':'ted'}.get(old['series'],'schoolhouse')
        if esl:
            h.select_one('.study-lead').string='Practise listening, speaking and writing with ISMO, Schoolhouse Rock, TED-Ed and Canadian animated shorts.'
            h.select_one('input[name=q]')['placeholder']='Try 226, ISMO or silent letters'
            first=region.select_one('[data-study-group]')
            for i in range(6):
                group=[d for d in new if d['g']==i]
                items=''.join(card(d,records[str(225+d['number'])]) for d in group)
                first.insert_before(fragment(f'<section class="study-group" data-study-group="" id="ismo-{i}"><h3>ISMO · {E(group[0]["category"])} <span class="study-count" data-study-count="">{len(group)} lessons</span></h3><ul class="study-grid">{items}</ul></section>'))
            picker='<div class="ismo-pick" aria-label="Video series">'+''.join(f'<button type="button" data-pick-series="{k}">{t}</button>' for k,t in [('','All 137 lessons'),('ismo','ISMO'),('schoolhouse','Schoolhouse Rock'),('ted','TED-Ed'),('canadian','Canadian shorts')])+'</div>'
            h.select_one('form[data-study-filter]').insert_before(fragment(picker))
        else:
            parent=region.select_one('[data-study-entry="136"]').find_parent('section')
            parent.select_one('ul').append(fragment(''.join(card(d,records[str(225+d['number'])])for d in new)))
            parent.select_one('[data-study-count]').string='137 lessons'
            a1=h.select_one('li h3 a[href="/modules/esl/"]').find_parent('li')
            a1.select_one('.study-meta').string='137 lessons'
            a1.select_one('p').string='Practise English through comedy, songs, films and conversation.'
    for row in region.select('li[data-study-entry]'):
        meta=row.select_one('p.study-meta') or row.select_one('p') or row.select_one('h3')
        if meta:meta.append(fragment('<span data-state-name=""></span>'))
    form=h.select_one('form[data-study-filter]')
    (h.select_one('.study-lead') or form).insert_after(fragment('<div class="study-tools"><a data-continue="" hidden="" href="#catalogue">Resume</a><span data-progress-summary=""></span></div>'))
    form.select_one('output').insert_before(fragment(settings(esl,hub,new)))
    h.head.append(fragment('<link rel="stylesheet" href="/modules/assets/study-steps.css"/>'))
    scr=h.select_one('script[src*="learning-library-"]');assert scr,url
    scr['src']='/modules/assets/study-catalogue.js'
    organize(h,url,records,geography)
    return str(h)
def shared(s,u):
    if 'data-geometry="indra-web"' not in s:
        s=s.replace('<body','<body data-front-facing="general-audience" data-geometry="indra-web" data-indra-intensity="0.115" data-geometry-register="quiet" data-geometry-seed="'+H(u.encode())[:16]+'" data-geometry-key="'+u+'"',1)
    if '/alive.css' not in s:s=s.replace('</head>','<link rel="stylesheet" href="/css/alive.css?v=sha256-89805d143332"/></head>')
    if 'mandala.js' not in s:s=s.replace('</body>','<script src="/js/mandala.js?v=sha256-89805d143332"></script><script src="/js/indra.js?v=sha256-89805d143332"></script></body>')
    if '<footer' not in s:
        s=s.replace('</body>','<footer class="study-bottom"><a href="/modules/">All subjects</a></footer></body>')
    if '/js/teaching-paths.js' not in s and 'data-study-filter=' in s:s=s.replace('</head>','<link rel="stylesheet" href="/css/teaching-paths.css?v=0ecd165942d8"/><script defer="" src="/js/teaching-paths.js?v=f6ad896eb00c"></script></head>')
    return s
def run(base,site,store):
    lib=get(store)
    extra=[r for p in sorted((src/'lessons').glob('*.json')) for r in get(p)]
    prompts=get(src/'openers.json')
    assert len(extra)==len(prompts)==48 and [o['number'] for o in extra]==list(range(1,49))
    rows=lib['numbered']+lib['geography'];assert len(rows)==303
    additions=[lessoninfo(d) for d in extra]
    records={code(r):r for r in rows+additions};assert len(records)==351
    prepare(records,lib)
    global LINKS, DATA
    LINKS=get(src/'connections.json')
    DATA=records
    tpl=page(base,'/modules/137/').read_text()
    assert 'A hero worth nothing?' in tpl and 'class="lesson-steps"' not in tpl
    for r in rows:
        text=page(base,r['url']).read_text()
        m=re.search(r'<h1[^>]*>(.*?)</h1>',text,re.DOTALL)
        if m:r['title']=html.unescape(re.sub('<[^>]+>','',m[1])).strip()
    current=page(base,'/modules/').read_text()
    assert current.count('data-study-entry=')==303
    for r in additions:
        for u in [r['url'],second(r)]:
            if page(base,u).exists():raise ValueError(f'An existing lesson occupies {u}. Review before merging.')
    if site!=base:
        shutil.copytree(base/'modules',site/'modules',dirs_exist_ok=True)
        for f in ['search/index.html','sitemap.xml','teaching/index.html','js/teaching-index.json','js/teaching-paths.js']:
            write(site/f,(base/f).read_text())
    assets=site/'modules/assets'
    for f in ['study-steps.js','ismo-practice.css','ismo-practice.js']:shutil.copyfile(src/f,assets/f)
    write(assets/'study-steps.css',(src/'study-steps.css').read_text()+'\n'+(src/'native-print.css').read_text())
    brand=assets/'export-brand.js'
    brand_src=brand.read_text()
    old="globalThis.document?.querySelector('base[href]')?.href.match(modulePath);"
    assert old in brand_src
    write(brand,brand_src.replace(old,old[:-1]+''' ??
  globalThis.document?.querySelector('link[rel="canonical"]')?.href.match(modulePath);'''))
    for name in ['lesson-search.js','source-view.js']:
        shutil.copyfile(src/name,assets/name)
    write(assets/'study-steps.js',(src/'study-steps.js').read_text()+'\n'+(src/'routes.js').read_text())
    filt=(assets/'learning-library-c6bfbe67a633.js').read_text()
    physical=filt[filt.index('  for (const field of document.querySelectorAll('):]
    write(assets/'study-catalogue.js',(src/'catalogue.js').read_text()+'\n(() => {\n'+physical)
    geography=fragment(page(base,'/modules/cgc1w/').read_text())
    groups=defaultdict(list)
    for r in records.values():
        g='geography-course' if r.get('geo') else ('ismo' if 'strong' in r else (r['series'] if r['subject']=='esl' else r['subject']))
        groups[g].append(r)
    import qrcode
    for group in groups.values():
        for i,r in enumerate(group):
            before=group[i-1] if i else None;after=group[i+1] if i+1<len(group) else None
            if 'strong' in r:
                d=extra[r['n']-226]
                original=new_page(tpl,r,d,prompts[d['id']])
                qrpath=assets/'qr'/f'module-{code(r)}.png'
                qrcode.make('https://seminarschools.com'+r['url'],box_size=6,border=4).save(qrpath)
                for p in r['download']:
                    q=page(site,r['url']).parent/p
                    q.parent.mkdir(parents=True,exist_ok=True)
                    f=src/'paper/dist'/code(r)/p
                    assert f.is_file(),(r['n'],p)
                    shutil.copyfile(f,q)
            for url in [r['url'],second(r)]:
                s=original if 'strong' in r else page(base,url).read_text()
                prior=next((v for v in reversed(group[:i]) if not v.get('strong')),None)
                following=next((v for v in group[i+1:] if not v.get('strong')),None)
                write(page(site,url),enhance(s,r,before,after,prior,following))
    for p in sorted((site/'modules').rglob('*.html')):
        u='/'+p.relative_to(site).as_posix().removesuffix('index.html')
        s=p.read_text()
        if 'data-study-filter=' in s:
            if u=='/modules/video-lessons/':
                s=page(base,'/modules/esl/').read_text() if base!=site else originalESL
                s=s.replace('<h1>English as a Second Language','<span id="find-video"></span><span id="result-count"></span><span id="video-group"></span><h1>English as a Second Language')
            if u=='/modules/esl/':originalESL=s
            s=catalogue(fragment(s),u,additions,records,extra,geography)
        write(p,shared(s,u))
    idx=site/'js/teaching-index.json'
    data=get(idx);assert sum(row['kind']=='Lesson' for row in data)==303
    for d,r in zip(extra,additions):
        data.append(dict(kind='Lesson',title='ISMO · '+r['title'],url=r['url'],info=r['desc'],words=words(d,r),related=[]))
    site_search(site,data,records)
    write(idx,dump(data))
    search=site/'search/index.html'
    s,k=re.subn('/js/teaching-index.json[?]v=[0-9a-f]+','/js/teaching-index.json?v='+H(idx.read_bytes())[:12],search.read_text());assert k==1
    write(search,s)
    sitemap=site/'sitemap.xml';xml=sitemap.read_text()
    newentries=['https://seminarschools.com'+u for u in ['/modules/']+['/modules/'+key+'/' for key in lib['subjects']]+[r.get('canonical') or r['url'] for r in records.values()]]
    write(sitemap,xml.replace('</urlset>',''.join('  <url><loc>'+u+'</loc></url>\n'for u in newentries if '<loc>'+u+'</loc>' not in xml)+'</urlset>'))
    # Keep the verified predecessor manifest separate from the new route inventory.
    prior=base/'site-release.json'
    if prior.is_file():
        from datetime import datetime,timezone
        release=get(prior)
        release['predecessor_release_id']=release['release_id']
        release['release_id']='seminar-schools-lessons-ismo-2026-12-14'
        release['generated_at']=datetime.now(timezone.utc).isoformat(timespec='seconds')
        release['note']='Added 48 ISMO lessons to ESL and linked progress across the 351 lessons.'
        meta=release['learning_modules']
        meta.update(practice_lessons=351,practice_routes=702,numbered_student_lessons=273,esl_lessons=137)
        for name in list(release['asset_digests'])+['modules/index.html','modules/esl/index.html','modules/video-lessons/index.html','js/teaching-index.json','search/index.html','sitemap.xml','modules/assets/study-steps.js','modules/assets/study-steps.css','modules/assets/study-catalogue.js','modules/assets/export-brand.js','modules/assets/lesson-search.js','modules/assets/site-search.js','teaching/index.html']:
            if (site/name).is_file():release['asset_digests'][name]=H((site/name).read_bytes())
        manifest={}
        for r in records.values():
            for url in (r['url'],second(r)):
                f=page(site,url)
                raw=f.read_bytes()
                assert ('data-code="'+code(r)+'"').encode() in raw and b'data-mark-lesson=' in raw
                manifest[url]=H(raw)
        assert len(manifest)==702
        meta['lesson_pages_sha256']=H(dump(manifest).encode())
        write(site/'site-release.json',dump(release))
    print('Updated',len(records),'lessons. New ESL lessons:',len(extra))
if __name__=='__main__':
    base=P(sys.argv[1]).resolve()
    run(base,P(sys.argv[2]).resolve() if len(sys.argv)>2 else base,base.parent/'data/student-library.json')
