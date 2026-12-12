"""Generate the teaching edition from the verified R105 site and its approved successors."""
import hashlib, json, re, sys
from collections import defaultdict
from html import escape as esc
from pathlib import Path as P
from urllib.parse import urlsplit, unquote
from bs4 import BeautifulSoup as BS
import lesson_media, film_art, music_language, geography_revision

root = P(__file__).resolve().parents[1]
public = root / 'public'
def load(path):
    return json.loads((root/path).read_bytes())
def emit(path,html):
    assert '..' not in path and not path.startswith('/')
    for prefix in (root,public):
        f=prefix/path
        f.parent.mkdir(exist_ok=True,parents=True)
        f.write_bytes(html.encode('utf8'))
def content(route):
    return (public/route.lstrip('/')).read_text(encoding='utf8')
def page(url):
    return url.lstrip('/')+('index.html' if url.endswith('/') else '')
def soup(html):
    return BS(html,'html.parser')
def link(href,text,cls=''):
    assert href.startswith(('/','https://','http://','#')) and not href.startswith('//'), href
    return f'<a class="{cls}" href="{esc(href)}">{esc(text)}</a>'
def label(tag):
    return ' '.join(tag.stripped_strings) if tag else ''
def short(s):
    return hashlib.sha256(s.encode()).hexdigest()[:12]
def asset(key):
    value=(root/key).read_text(encoding='utf8')
    emit(key,value)
    return '/'+key+'?v='+short(value)
style=asset('css/teaching-paths.css')
script=asset('js/teaching-paths.js')
common=f'<link rel="stylesheet" href="{style}"><script src="{script}" defer></script>'
def studio_files(name):
    css=asset(f'css/{name}.css')
    js=asset(f'js/{name}.js')
    return f'<link rel="stylesheet" href="{css}"><script src="{js}" defer></script>'
studios={name:studio_files(name) for name in ('film-art','music-language','geography-revision')}
library=load('data/student-library.json')
subjects=library['subjects']
edited={**load('scripts/lessons-1-110.json'),**load('scripts/lessons-111-225.json')}
assert set(edited)=={str(i) for i in range(1,226)}
connections=load('scripts/lesson-resources.json')
entries=[]
reverse=defaultdict(list)
tree=defaultdict(list)
primary={}
for code,items in connections.items():
    for item in items:
        if item['url'].startswith('/teacherresources/'):
            geo=next((g for g in library['geography'] if g['canonical']==code),None)
            if code.isdigit():
                reverse[item['url'].split('#')[0]].append(int(code))
            elif geo:
                reverse[item['url'].split('#')[0]].append(1000+geo['n'])
def destination(n):
    if n>1000:
        g=library['geography'][n-1001]
        return [g['url'],g['title']]
    return [f'/modules/{n}/',library['numbered'][n-1]['source']+' · '+primary[n]]
def category(n):
    if n in (44,51):return 'fiction'
    if n in (55,56,58):return 'poetry'
    if n in (43,46):return 'artwork'
    if n in (45,47,57):return 'cases'
    if n in (10,11,12) or 201<=n<=216:return 'explainers'
    if n==54 or 136<=n<=200:return 'music'
    if 217<=n<=224:return 'shorts'
    return 'film'
kinds={'film':'Film and television scenes','fiction':'Short fiction','poetry':'Poems, storytelling and performance','artwork':'Paintings and photography','cases':'Cases and testimony','music':'Songs and language','explainers':'Explanatory videos','shorts':'Canadian animated shorts'}
def add(kind,title,url,info,keywords='',related=None):
    if url.startswith('/atlas') or url.startswith('/admin') or url.startswith('/private'):return
    if not (public/page(urlsplit(url).path)).is_file():return
    entries.append(dict(kind=kind,title=title,url=url,info=info,words=keywords,related=related or []))
def geometry(html,route):
    if 'data-geometry="indra-web"' not in html:
        seed=hashlib.sha256(route.encode()).hexdigest()[:16]
        html=html.replace('<body',f'<body data-geometry="indra-web" data-indra-intensity="0.115" data-indra-fade-source="page" data-geometry-role="relation return" data-geometry-key="{route}" data-geometry-seed="{seed}" data-geometry-register="quiet" data-geometry-profile="dual-field" data-geometry-motion-preset="reading" data-front-facing="general-audience"',1)
    if '/css/site-wide-type-zoom.css' not in html:
        html=html.replace('</head>','<link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=20260814-reader-word-integrity" data-site-wide-type-zoom="20260814-reader-word-integrity"></head>',1)
    if '/css/alive.css' not in html:html=html.replace('</head>','<link rel="stylesheet" href="/css/alive.css?v=sha256-89805d143332"></head>',1)
    for name in ('mandala','indra'):
        if f'/js/{name}.js' not in html:
            html=html.replace('</body>',f'<script src="/js/{name}.js?v=sha256-89805d143332"></script></body>')
    return html
def skin(html,route):
    html=geometry(html,route)
    if 'teaching-paths.css' not in html:
        html=html.replace('</head>',common+'</head>',1)
    for marker,studio in (('data-fa="','film-art'),('data-ml-lab="','music-language'),('id="geo-revision"','geography-revision')):
        if marker in html:
            html=html.replace('</head>',studios[studio]+'</head>',1)
    if 'class="study-top"' in html and 'data-library-nav' not in html:
        html=re.sub(r'(<header class="study-top">.*?<nav\b[^>]*>)(.*?)(</nav>)',lambda m:m[1]+m[2]+'<a data-library-nav href="/teaching/">Teaching library</a><a href="/teacherresources/">Teacher resources</a><a href="/search/">Search</a>'+m[3],html,count=1,flags=re.S)
    return html
def resource_box(items):
    if not items:return ''
    cards=[]
    for item in items:
        other=''
        for k in ('pdf','source'):
            if item.get(k) and item[k]!=item['url']:
                other+=' '+link(item[k],item.get(k+'Label') or ('Open PDF' if k=='pdf' else 'Original source'),'ss-text-link')
        cards.append('<li>'+link(item['url'],item['title'])+'<p>'+esc(item['why'])+'</p>'+other+'</li>')
    return '<details class="ss-resources" id="teacher-resources"><summary>Teacher resources for this lesson</summary><ul>'+''.join(cards)+'</ul></details>'
def lesson_source(s,n,record):
    key=record.get('source','')
    if n==51: return '#reading'
    if n==89:return "https://www.youtube.com/watch?v=TWkjO2g4UfY"
    if key.startswith(('https://','http://','/','#')):return key
    if n==7:return 'https://www.youtube.com/watch?v=Id6oS3L-D9A'
    if n in (43,46,44,47,51,56,57) and s.select_one('#lesson-evidence'):return '#lesson-evidence'
    a=s.select_one('a[data-source-link],a[href*="youtube.com/watch"],a[href*="youtu.be/"]')
    if a and (not 68<=n<=135 or re.search('youtu|vimeo|nfb.ca|filmsforaction',a['href'])):return a['href']
    for j in ('watch','lesson-evidence','decision','step-1','short-lesson'):
        if s.find(id=j): return '#'+j
    return '#more-practice'
def render_task(html,n,which=None):
    record=edited[str(n)]
    if which:record=record[which]
    title,start,task,check=(record[k] for k in ('title','start','task','evidence'))
    old=soup(html)
    info=library['numbered'][n-1]
    src=info['source'] if not which else which.title()
    uid=which or str(n)
    photo=lesson_media.figure(which or n)
    assert '<img' in photo,uid
    source=lesson_source(old,n,record)
    details=''
    if 68<=n<=135:
        watch=old.select_one('#watch')
        if watch:
            cues=[label(p) for p in watch.select(':scope > p') if not p.get('class') and p.get_text(strip=True)]
            later=old.select_one('#part-b > p')
            details='<div class="ss-cues" id="scene-notes"><h2>Scene notes</h2><h3>Part A</h3>'+''.join('<p>'+esc(c)+'</p>' for c in cues)
            if later:details+='<details><summary>Part B · What happens next</summary><p>'+esc(label(later))+'</p></details>'
            details+='</div>'
            if source.startswith('#'):source='#scene-notes'
    if n==51:
        parts=[label(p) for p in old.select('#lesson-evidence > p') if label(p).startswith('Record ')]
        details='<div class="ss-cues" id="reading"><h2>The narrator’s account</h2><p>These notes paraphrase Edgar Allan Poe’s short story.</p>'+''.join('<p>'+esc(t)+'</p>' for t in parts)+'</div>'
        if parts:source='#reading'
    if source.startswith('#') and not old.find(id=source[1:]) and source not in ('#reading','#scene-notes','#more-practice'):
        source='#more-practice'
    action='See the evidence' if source.startswith('#') else 'Open the source'
    if re.search('youtu|vimeo|nfb.ca|dailymotion.com',source):action='Watch the clip'
    elif source=='#reading':action='Read the account'
    elif source=='#scene-notes':action='Read the scene notes'
    if n==225 and not which:
        destination=link('/modules/rome-zulu/rome.html','Study Rome','ss-go')+' '+link('/modules/rome-zulu/zulu.html','Study Zulu','ss-go')
    else: destination=link(source,action,'ss-go')
    if n==43: destination=link('#fa-heading','Study the painting','ss-go')+' '+link('#fa-description','Read the description')
    if n==136:
        start='Listen to Three Is a Magic Number. How does the third part complete a pattern? Try it with two lines of a story, or go straight to the song question.'
        destination=link('https://www.youtube.com/watch?v=lkkcNJaDm9Q','Play the original','ss-go')+' '+link('#ss-question','Answer about the song')
    if n==215: start='Write two complete sentences about a missed bus. Try the editor below, or watch the short lesson first to see how a semicolon works.'
    topic=esc(src)
    lesson=f'<header class="ss-title"><p class="ss-label">Lesson {n} &nbsp; / &nbsp; {topic}</p><h1>{esc(title)}</h1></header>'
    lesson+=f'<div class="ss-intro"><div class="ss-brief"><h2>Start here</h2><p>{esc(start)}</p><div class="ss-cta">{destination}</div></div>{photo}</div>'
    lesson+=details
    lesson+=film_art.activity(n)+music_language.activity(n)
    if n==1: task='Describe a single arrow and the bundle, or sketch them on paper. Explain the father’s message and how the son’s action changes it.'
    if n==136: task='Find the examples about a family and about time. Draw the three parts of each example. Write a sentence that connects the parts of each group, then read both sentences to the beat.'
    if n==53: task='Use the verbs you chose to write one final caption. Leave out any motive you cannot establish from the three shots.'
    if n==215: task='Explain your punctuation choice to a reader who prefers the other version. What would the reader understand differently?'
    heading='Finish your response' if n in (1,43,53,215) else 'Return to the recording' if n==136 else 'Your task'
    lesson+=f'''<section class="ss-response" aria-labelledby="ss-question" data-exercise="{uid}">
<h2 id="ss-question">{heading}</h2><p>{esc(task)}</p>
<label for="ss-draft">Your response</label><textarea id="ss-draft" rows="4" autocomplete="off"></textarea>
<div class="ss-actions"><button type="button" data-save-text>Save as text</button><button type="button" data-print-task>Print this activity</button><output aria-live="polite">Your draft stays in this browser.</output></div>
<details><summary>Check your answer</summary><p>{esc(check)}</p></details>
</section>'''
    lesson+=resource_box(connections.get(str(n),[]))
    # Keep every original note, print link, disclosure, deep link and classroom activity.
    # The extension is separate from the new, self-contained task.
    part=re.search(r'(<main\b[^>]*>)(.*?)(</main>)',html,re.S)
    assert part,uid
    extra=part[2]
    extra=re.sub(r'<h1\b([^>]*)>(.*?)</h1>',r'<h2\1>\2</h2>',extra,flags=re.S)
    extra=re.sub(r'<footer>\s*<p>\s*·\s*</p>\s*</footer>','',extra)
    extra=extra.replace('Compare two lessons','Optional comparisons')
    epigraph=''
    ep=re.search(r'<figure class="study-epigraph".*?</figure>',extra,re.S)
    if ep:
        epigraph=ep[0]
        extra=extra.replace(epigraph,'')
    secondary=record.get('secondary')
    intro='<p>'+esc(secondary)+'</p>' if secondary and isinstance(secondary,str) and not secondary.startswith('http') else ''
    extension='Optional comparison and practice' if secondary or n in (1,3,7,48,54,136,225) else 'More practice, notes and worksheets'
    lesson+='<details class="ss-extra" id="more-practice"><summary>'+extension+'</summary>'+intro+extra+'</details>'+epigraph
    html=html[:part.start()]+part[1]+lesson+'</main>'+html[part.end():]
    html=re.sub(r'<title>.*?</title>',lambda _:f'<title>{esc(title)} | {topic} | Seminar Schools</title>',html,count=1)
    html=re.sub(r'<meta name="description" content="[^"]*"[ /]*>',lambda _:f'<meta name="description" content="{esc(task)}">',html,count=1)
    return html
def list_markup(code):
    links=''.join('<li>'+link(u,t)+'</li>' for u,t in tree[code])
    return f'<details class="ss-folder" id="{code}"><summary>{kinds[code]} <span>{len(tree[code])}</span></summary><ul>{links}</ul></details>'
for row in library['numbered']:
    n=row['n']
    record=edited[str(n)]
    code=category(n)
    title=record['title']
    primary[n]=title
    full=row['source']+' · '+title
    tree[code].append((row['url'],full))
    tags=' '.join([kinds[code],str(n),'Lesson '+str(n),row['series'],subjects[row['subject']],row['raw_tags'],*row['skills']])
    if n==51:tags+=' Edgar Allan Poe Holt Reader TR-0014'
    related=[[c['url'],c['title']] for c in connections.get(str(n),[]) if c['url'].startswith('/teacherresources/')]
    add('Lesson',full,row['url'],record['task'],tags,related)
    path=page(row['url'])
    html=content(path)
    if 'data-exercise=' in html:raise RuntimeError('Restore the original pages before generating the edition')
    out=skin(render_task(html,n),row['url'])
    assert out.count('data-exercise=')==1
    emit(path,out)
    alias='modules/'+row['alias']+'/index.html'
    alt=content(alias)
    emit(alias,skin(render_task(alt,n),row['url']))
    if n==225:
        for what in ('rome','zulu'):
            fn='modules/rome-zulu/'+what+'.html'
            emit(fn,skin(render_task(content(fn),n,what),'/'+fn))
for g in library['geography']:
    add('Lesson',g['title'],g['url'],g['desc'],'CGC1W-'+str(g['n']).zfill(3)+' Explore Canada geography '+g['series'])
    items=connections.get(g['canonical'],connections.get(g['url'],[]))
    for u in [g['canonical'],g['url']]:
        path=page(u)
        content_geo=skin(geography_revision.adapt(content(path),g['slug']),u)
        if items:content_geo=content_geo.replace('</main>',resource_box(items)+'</main>',1)
        emit(path,content_geo)
def update_entry(m):
    block=m.group()
    n=int(re.search('data-study-entry="([0-9]+)"',block)[1])
    if 'data-kind="numbered"' not in block:return block
    rec=edited[str(n)]
    change=lambda key:esc(rec[key])
    block=re.sub(r'(<h3 class="study-card-title"><a [^>]+>).*?(</a></h3>)<p>.*?</p>',lambda t:t[1]+change('title')+t[2]+'<p>'+change('task')+'</p>',block,count=1,flags=re.S)
    block=block.replace('data-words="','data-words="'+change('title')+' '+change('task')+' '+kinds[category(n)]+' ',1)
    return block
for slug in ['',*[k+'/' for k in subjects],'cgc1w/']:
    path='modules/'+slug+'index.html'
    h=skin(content(path),'/modules/'+slug)
    h=re.sub(r'<li [^>]*data-study-entry="[0-9]+"[^>]*>.*?</li>',update_entry,h,flags=re.S)
    if slug in ('','english/','media/'):
        which=list(kinds) if not slug else ['fiction','film','poetry'] if slug=='english/' else ['film','shorts','explainers','music']
        panel='<section class="ss-shelf" aria-label="Lessons by source"><h2>Choose a source</h2>'+''.join(list_markup(k) for k in which)+'</section>'
        if not slug:
            h=h.replace('Browse by subject or find a lesson by number, source or skill.','Choose a subject or search by lesson number, title or skill. Each scene lesson takes one clip.')
            h=h.replace('<section id="teaching-paths"',panel+'<section id="teaching-paths"',1) if '<section id="teaching-paths"' in h else h.replace('</main>',panel+'</main>')
        else:h=h.replace('</h1>','</h1>'+panel,1)
    if slug=='art/':
        h=h.replace('</h1>','</h1><p class="ss-bridge">'+link('/modules/aparthistory/gallery/','Explore the AP Art History gallery')+' · Browse by date, technique or AP number.</p>',1)
    if not slug:
        h=h.replace('>Compare two lessons</h2>','>Optional comparisons</h2>')
    emit(path,h)
# Link the originals directly to the activities they support.
teacher='teacherresources/index.html'
tr=content(teacher)
doc=soup(tr)
resources=doc.select('#catalog .entry-shell')
assert len(resources)==648,len(resources)
for tag in resources:
    a=tag.select_one('.entry-detail')
    main=tag.select_one('.entry')
    title=label(main.select_one('.entry-title'))
    url=a['href']
    paired=reverse.get(url,[])
    if 'the-tell-tale-heart' not in url:
        add('Resource',title,url,' · '.join(filter(None,[label(tag.select_one('.entry-byline')),label(tag.select_one('.entry-meta'))])),main.get('data-resource-id','')+' '+label(main.select_one('.entry-notes')),[destination(n) for n in paired])
    if not paired:continue
    links=''.join(f'<li>{link(*destination(n))}</li>' for n in sorted(set(paired)))
    if len(paired)>4:
        block='<details class="ss-linked"><summary>Use this resource with a lesson ('+str(len(paired))+')</summary><ul>'+links+'</ul></details>'
    else:
        block='<section class="ss-linked"><h2>Use this with a lesson</h2><ul>'+links+'</ul></section>'
    p=page(url)
    if (public/p).is_file():
        h=content(p).replace('</h1>','</h1>'+block,1).replace('</head>',common+'</head>',1)
        emit(p,h)
    if 51 in paired:
        tr=re.sub(r'(<a [^>]*href="'+re.escape(url)+'"[^>]*>[^<]*</a>)',r'\1<a class="entry-detail" href="/modules/51/">Read Poe and write an eyewitness account</a>',tr,count=1)
tr=tr.replace('</h1>','</h1><nav class="ss-bridge" aria-label="Teaching library">'+link('/teaching/','Teaching library')+link('/modules/','Student lessons')+link('/search/','Search lessons and resources')+'</nav>',1)
emit(teacher,tr.replace('</head>',common+'</head>',1))
for catfile in sorted((root/'data/project-catalogue').glob('*.json')):
    for row in json.loads(catfile.read_bytes()):
        url=row.get('path') or '/projects/'+catfile.stem+'/'+row['id']+'/'
        if url in ['/moduletimeline/','/modules/','/teacherresources/'] or not url.startswith('/'):continue
        add('Project',row['title'],url,row.get('summary',''),catfile.stem)
for url,name,explain in [
('/modules/aparthistory/gallery/','AP Art History gallery','Explore 1,050 works in chronological order or by medium.'),
('/leizu/intake/?source=trial','Free tutoring class','Request an 80-minute trial at Leizu Academy.'),
('/modules/cgc1w/','Explore Canada','Study geography through 78 activities, maps and a printable workbook.'),
('/polymythseminars/','Polymythcal','Find lectures, seminars, conferences and submission dates.'),
('/modules/','Lessons','Find a student activity by subject or source.'),
('/teacherresources/','Teacher resources','Find classroom readings and teaching materials.')]:
    if not any(t['url']==url for t in entries):add('Project',name,url,explain)
entries=list({e['url']:e for e in reversed(entries)}.values())[::-1]
assert sum(t['kind']=='Lesson' for t in entries)==303
assert sum(t['kind']=='Resource' for t in entries)==647
assert not any('/atlas/' in e['url'] for e in entries)
index=json.dumps(entries,ensure_ascii=False,separators=(',',':'))
emit('js/teaching-index.json',index)
def navpage(route,title,summary,body):
    nav='<a href="/teaching/">Teaching library</a><a href="/modules/">Lessons</a><a href="/teacherresources/">Teacher resources</a><a href="/search/">Search</a>'
    ep=re.search(r'<figure class="study-epigraph".*?</figure>',content('modules/index.html'),re.S)
    text=f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<script src="/js/theme-init.js?v=20260723-steady"></script><title>{esc(title)} | Seminar Schools</title>
<meta name="description" content="{esc(summary)}"><link rel="canonical" href="https://seminarschools.com{route}"><link rel="stylesheet" href="/modules/assets/learning-library-9c4af91ffd1f.css"></head>
<body class="study-page study-index ss-hub"><a class="study-skip" href="#main">Skip to content</a>
<header class="study-top"><a href="/" class="study-brand">Seminar Schools</a><nav data-library-nav aria-label="Main">{nav}</nav></header>
<main class="study-wrap" id="main"><h1>{esc(title)}</h1><p class="study-lead">{esc(summary)}</p>
{body}{ep[0] if ep else ''}</main><footer class="study-bottom"><nav aria-label="Explore"><a href="/">Seminar Schools</a><a href="/projects/">Project catalogue</a><a href="/leizu/">Tutoring</a></nav></footer></body></html>'''
    emit(page(route),skin(text,route))
def form(search=False):
    extra='<label>Show<select name="kind"><option value="">All results</option><option value="Lesson">Lessons</option><option value="Resource">Teacher resources</option><option value="Project">Projects</option></select></label>' if search else ''
    return f'''<form action="/search/" class="ss-find" role="search"><label>Search by title, subject or lesson number<input type="search" name="q" placeholder="Try Ran or CGC1W" maxlength="180"></label>{extra}<button type="submit">Search</button></form>'''
directory='<ul class="ss-subjects">'+''.join('<li>'+link('/modules/'+k+'/',v)+'</li>' for k,v in subjects.items())+'</ul>'
navpage('/teaching/','Teaching library','Start with a student activity or find the reading, worksheet or guide you need to teach it.',form()+'''
<div class="ss-paths"><section><h2><a href="/modules/">Student lessons</a></h2><p>Choose a scene, reading, song or image. Make a claim and support it with a detail from the source.</p></section>
<section><h2><a href="/teacherresources/">Teacher resources</a></h2><p>Find texts, worksheets and lesson plans by grade, subject and format. Check the source notes before assigning a reading.</p></section></div>
<h2>Browse by subject</h2>'''+directory+'''
<section class="ss-shelf"><h2>Browse by source</h2>'''+''.join(list_markup(k)for k in kinds)+'''</section>
<h2>Courses and collections</h2><ul class="ss-subjects"><li><a href="/modules/cgc1w/">Explore Canada</a></li><li><a href="/modules/aparthistory/gallery/">AP Art History gallery</a></li><li><a href="/grammarlogic/">Grammar practice</a></li></ul>''')
navpage('/search/','Search Seminar Schools','Find a lesson, a teacher resource or a project.',form(True)+f'''
<div id="ss-results" data-index="/js/teaching-index.json?v={short(index)}"><p role="status" aria-live="polite"></p><ol></ol><button type="button" hidden>Show more</button></div>
<noscript><p>The combined search needs JavaScript. Browse the <a href="/teaching/">teaching library</a> or the <a href="/projects/">project catalogue</a>.</p></noscript>'''+directory)
for f in ('projects/index.html','projects/teaching/index.html','404.html'):
    h=content(f)
    h=h.replace('</h1>','</h1><nav class="ss-bridge" aria-label="Find materials">'+link('/search/','Search Seminar Schools')+link('/teaching/','Teaching library')+'</nav>',1)
    if f=='404.html':h=h.replace('/polymyth/methodologylist.txt/','/polymyth/methodologylist.txt')
    emit(f,h.replace('</head>',common+'</head>',1))
footer=content('js/footer.js')
assert "[copy.teacher, '/teacherresources/']" in footer
emit('js/footer.js',footer.replace("[copy.teacher, '/teacherresources/']","['Teaching library', '/teaching/'], ['Lessons', '/modules/'], [copy.teacher, '/teacherresources/'], ['Search', '/search/']",1))
sitemap=content('sitemap.xml')
for url in ('/teaching/','/search/'):
    sitemap=sitemap.replace('</urlset>',f'  <url><loc>https://seminarschools.com{url}</loc></url>\n</urlset>')
emit('sitemap.xml',sitemap)
print(f'Published {len(entries)} search destinations, {len(edited)} numbered activities, {len(library["geography"])} geography lessons and {len(reverse)} linked resource pages.')
# An optional Docs export remains inactive until a valid site-specific client is provided.
if not (public/'modules/assets/google-docs-config.json').exists():
    emit('modules/assets/google-docs-config.json','{}\n')
