from collections import Counter
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import os
import re

from lxml import html

WORK = Path(__file__).resolve().parent
ROOT = Path(os.environ.get('SEMINAR_STUDY_BASE',WORK.parent/'seminar-schools-review')).resolve()
PUBLIC = ROOT / 'public'
OLD = PUBLIC / 'modules'
OVERLAY = Path(os.environ.get('SEMINAR_STUDY_OUTPUT',WORK/'overlay')).resolve()
ORIGIN = 'https://seminarschools.com'
HOME = '/modules/'
COURSE = HOME + 'cgc1w/'
BOOK = COURSE + 'CGC1W_Explore_Canada_Workbook.pdf'
WORKSHEETS = COURSE + 'cgc1w-printable-worksheets.zip'
REFERENCE_MAP = 'https://open.canada.ca/data/dataset/5a4bed82-1f5d-532f-adf0-980c212c9cd1'
REFERENCE_PDF = 'https://ftp.geogratis.gc.ca/pub/nrcan_rncan/raster/atlas_6_ed/reference/eng/can_eng.pdf'
ONTARIO = 'https://www.dcp.edu.gov.on.ca/en/curriculum/canadian-and-world-studies/courses/cgc1w/downloads'
FULL_COURSE = 'Explore Canada'
STYLES = (WORK / 'learning-library.css').read_bytes()
SCRIPT = (WORK / 'learning-library.js').read_bytes()
CSS_URL = HOME + 'assets/learning-library-' + sha256(STYLES).hexdigest()[:12] + '.css'
JS_URL = HOME + 'assets/learning-library-' + sha256(SCRIPT).hexdigest()[:12] + '.js'

SUBJECTS = {
    'english': ('English', 'Read stories, analyse dialogue and write with evidence.'),
    'esl': ('English as a Second Language', 'Practise English through clips, songs and speaking tasks.'),
    'media': ('Media Studies', 'Study what an edit, camera angle, performance or advertisement asks you to believe.'),
    'geography': ('Geography', 'Explore Canadian places, maps and data in the Grade 9 course.'),
    'history': ('History', 'Check what historical records and dramatizations can establish.'),
    'art': ('Art', 'Read paintings, photographs and animation in context.'),
    'economics': ('Economics', 'Follow linked decisions about money, incentives and risk.'),
    'law': ('Law', 'Distinguish evidence, authority and the decisions a hearing can make.'),
    'philosophy': ('Philosophy', 'Test an argument, a rule or an ethical choice against a new case.'),
    'politics': ('Politics and Civics', 'Examine voting, public authority and how institutions make decisions.'),
    'science': ('Science', 'Test what a demonstration or proposed solution can establish.'),
    'sociology': ('Sociology', 'Trace how a group, institution or social position shapes an experience.'),
}
STRANDS = {
    'A': 'Geographic Inquiry and Skill Development',
    'B': 'Physical Geography and Physical Processes in Canada',
    'C': 'Managing Canada’s Resources and Industries',
    'D': 'Changing Populations',
    'E': 'Liveable Communities',
}
SKILLS = ('Argument and evidence', 'Allusion', 'Close reading', 'Comparing sources',
          'Film form', 'Maps and data', 'Motif', 'Perspective', 'Public decisions',
          'Speaking and listening', 'Visual symbolism', 'Vocabulary', 'Writing and revision')
SOURCE_FIX = {43: 'Jean-François Millet’s The Gleaners', 45: 'Challenger hearing',
              47: 'A school clock case study', 57: 'School admissions case study'}
OLD_MANIFEST = json.loads((ROOT / 'data/public-student-modules.json').read_bytes())
ALIASES = {v: k for k, v in OLD_MANIFEST['aliases'].items()}

def parse(path):
    return html.fromstring(path.read_bytes(), parser=html.HTMLParser(encoding='utf-8'))

def words(node):
    return ' '.join(node.text_content().split())

def one(node, selector):
    values = node.xpath(selector)
    if not values:
        raise ValueError(selector)
    return values[0]

def clean(text):
    return re.sub(r"(?<=[\w])'(?=[\w])", '’', text).replace('recognise', 'recognize').replace('recognising','recognizing')

def load_edits(name, width):
    return {int(number): (values + [''] * width)[:width]
            for number,*values in (line.split('|') for line in (WORK/name).read_text().splitlines())}

def classify_skills(n, prior, title, desc, subject):
    raw = [x.strip() for x in prior.split('|') if x.strip()]
    incoming = ' '.join(raw).lower()
    context = (' '.join([title, desc]) + ' ' + incoming).lower()
    if subject == 'esl':
        return ['Vocabulary', 'Speaking and listening'] if n not in (136,147,149,151,152,153,154,155,202,206,208,213,215) else ['Vocabulary', 'Writing and revision']
    good = []
    for label, query in (
        ('Visual symbolism', r'\bsymbol\w*\b|visual metaphor'),
        ('Allusion', r'\ballusion\b'),
        ('Motif', r'\bmotif\b'),
        ('Maps and data', r'\bmap\w*\b|\bdata\b'),
        ('Film form', r'cinema|composition|framing|camera|editing|performance|juxtaposition|crosscut|mise-en-scène'),
        ('Perspective', r'point of view|perspective|narration|witness'),
        ('Public decisions', r'policy|public decision|vot\w*|law|legal'),
        ('Comparing sources', r'archiv\w*|historical record|source comparison|documents'),
        ('Writing and revision', r'edit a |rewrite|revis\w*|draft a '),
        ('Argument and evidence', r'claims?|inference|evidence|argument|proof|reasoning'),
    ):
        if re.search(query, context):
            good.append(label)
    if n == 5 and 'Allusion' not in good: good.insert(0, 'Allusion')
    if n == 33 and 'Allusion' not in good: good.insert(0, 'Allusion')
    return good[:2] or ['Close reading' if subject == 'english' else 'Argument and evidence']

def estimate_responses(page):
    body = one(page, '//main')
    responses = len(body.xpath('.//textarea[not(@disabled)]'))
    reading = max(4, round(len(words(body).split()) / 170))
    minimum = 5 * max(2, round((reading + 2.2 * responses) / 5))
    maximum = max(minimum + 10, 5 * round((reading + 3.8 * responses) / 5))
    return (responses, minimum, maximum)

def collect_numbered():
    overrides = load_edits('numbered-editorial.tsv', 3)
    old = parse(OLD/'index.html')
    records = []
    for row in old.xpath('//*[@data-lesson-entry]'):
        n = int(row.get('data-lesson-entry'))
        original_title = words(one(row,'.//h3'))
        source = clean(SOURCE_FIX.get(n, words(one(row,'.//div[contains(@class,"learning-card-meta")]/span[last()]'))))
        original_desc = words(one(row,'.//p'))
        title, desc, manual = overrides.get(n, ('','',''))
        subject = manual or ('esl' if n >= 136 else ALIASES[n].split('/')[0])
        page = parse(OLD/str(n)/'index.html')
        responses, lo, hi = estimate_responses(page)
        series = row.get('data-keywords','') if subject == 'esl' else ''
        if n == 221:
            title = 'Recognize the builders’ shared plan'
        title = clean(title or original_title)
        desc = clean(desc or original_desc)
        raw_tags = '|'.join(words(e) for e in row.xpath('.//div[contains(@class,"learning-tags")]/span'))
        skills = classify_skills(n, raw_tags, title, desc, subject)
        downloads = {a.get('href').rsplit('/',1)[-1]:a.get('href')
                     for a in row.xpath('.//div[contains(@class,"learning-downloads")]/a')}
        assert set(downloads) == {'lesson.pdf','worksheet.pdf'}
        records.append(dict(n=n, title=title, desc=desc, subject=subject, url=f'{HOME}{n}/',
                            alias=ALIASES[n], source=source, series=series, skills=skills,
                            download=downloads, raw_tags=raw_tags, responses=responses, lo=lo, hi=hi))
    paired = parse(OLD/'rome-zulu/index.html')
    records.append(dict(n=225,title='Compare appeals to duty in Rome and Zulu',
                        desc='Compare what leaders ask of their audiences before defending one difference.',
                        subject='history',url=HOME+'225/',alias='rome-zulu',
                        source='Rome and Zulu',series='',skills=['Comparing sources','Perspective'],
                        download={'print':HOME+'rome-zulu/worksheets.html'},raw_tags='History paired seminar',
                        responses=0,lo=25,hi=40))
    records.sort(key=lambda row: row['n'])
    assert [r['n'] for r in records] == list(range(1,226))
    return records

def collect_geography():
    edits = load_edits('geography-editorial.tsv', 2)
    old = parse(OLD/'cgc1w/index.html')
    records = []
    for row in old.xpath('//*[@data-lesson-entry]'):
        n = int(row.get('data-lesson-entry'))
        title, desc = edits.get(n,('', ''))
        href = one(row,'.//h3/a').get('href')
        slug = row.get('data-slug')
        alias=parse(PUBLIC/href.lstrip('/')/'index.html')
        canonical=one(alias,'//link[@rel="canonical"]').get('href').removeprefix(ORIGIN)
        assert canonical.startswith(COURSE) and (PUBLIC/canonical.lstrip('/')/'index.html').is_file(), canonical
        records.append(dict(n=n, title=clean(title or words(one(row,'.//h3'))), desc=clean(desc or words(one(row,'.//p'))),
                            subject='geography',url=href,slug=slug,canonical=canonical,steps=int(row.get('data-steps')),
                            strand=row.get('data-category'),anchor=row.get('id'),
                            geo=True,source='Explore Canada',series=STRANDS[row.get('data-category')],skills=[]))
    records.sort(key=lambda r:r['n'])
    assert [r['n'] for r in records] == list(range(1,79))
    return records

def enc(value):
    return escape(str(value),quote=True)

def a(url,label,attrs=''):
    return f'<a href="{enc(url)}"{attrs}>{enc(label)}</a>'

def write(name,data,mirror=True):
    raw = data if isinstance(data,bytes) else data.encode('utf-8')
    roots = (OVERLAY/'public/modules', OVERLAY/'modules') if mirror else (OVERLAY/'public/modules',)
    for root in roots:
        target = root / name
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(raw)

def nav(subject='',skip='main',skip_label='Skip to lesson',current=False):
    label = SUBJECTS[subject][0] if subject else ''
    link = a(HOME+subject+'/',label,' aria-current="page"' if current else '') if subject else ''
    at_home = ' aria-current="page"' if current and not subject else ''
    return (f'<a class="study-skip" href="#{skip}">{skip_label}</a><header class="study-top">'
            f'{a("/","Seminar Schools", " class=\"study-brand\"")}'
            f'<nav aria-label="Study navigation">{a(HOME,"All subjects",at_home)}{link}</nav></header>')

def footer(subject=''):
    label = SUBJECTS.get(subject,('',''))[0]
    next_link = a(HOME+subject+'/',label) if label else a('/','Seminar Schools')
    return f'<footer class="study-bottom"><nav aria-label="More lessons">{a(HOME,"All subjects")}{next_link}</nav></footer>'

def page(path,title,description,body,subject='',classes='',skip='main',skip_label='Skip to lessons',current=False,canonical=None):
    brand = ' | Seminar Schools'
    canon = ORIGIN + (canonical or path)
    return ('<!doctype html>\n<html lang="en-CA"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{enc(title+brand)}</title><meta name="description" content="{enc(description)}">'
            f'<link rel="canonical" href="{enc(canon)}">'
            '<script src="/js/theme-init.js?v=20260723-steady"></script>'
            f'<link rel="stylesheet" href="{CSS_URL}"><script defer src="{JS_URL}"></script>'
            '<noscript><style>[data-study-filter]{display:none}</style></noscript></head>'
            f'<body class="study-page study-index {classes}">'
            f'{nav(subject,skip,skip_label,current)}<main id="main" class="study-wrap" tabindex="-1">{body}</main>'
            f'{footer(subject)}</body></html>\n')

def select(name,label,default,items,ident=''):
    return (f'<label>{enc(label)}<select name="{name}"{ident} disabled><option value="">{enc(default)}</option>'
            + ''.join(f'<option value="{enc(k)}">{enc(v)}</option>' for k,v in items)+'</select></label>')

def filters(route,subjects=None,topics=None,placeholder='Try 53, ice storm or symbolism'):
    course = route == 'course'
    input_id = 'find-lesson' if course else 'module-query'
    return ('<form class="study-search" data-study-filter role="search">'
            f'<label>Search lessons<input name="q" id="{input_id}" type="search" placeholder="{enc(placeholder)}" autocomplete="off" disabled></label>'
            + (select('subject','Subject','All subjects',subjects) if subjects else '')
            + (select('topic','Strand' if course else 'Skill','All strands' if course else 'All skills',topics,
                      ' id="lesson-level"' if course else '') if topics else '')
            + f'<output id="{"found-lessons" if course else "module-results"}" aria-live="polite"></output></form>')

def entry_attributes(row):
    n = str(row['n'])
    key = f' data-lesson-entry="{n}" data-study-entry="{n}" data-subject="{row["subject"]}"'
    terms = [n,row['title'],row['desc'],row['source'],row['series'],SUBJECTS[row['subject']][0],*row['skills']]
    if row.get('geo'):
        key += f' data-topic="{row["strand"]}" data-slug="{row["slug"]}" data-steps="{row["steps"]}" data-kind="geography"'
        if row.get('anchor'): key += f' id="{enc(row["anchor"])}"'
        terms += [f'{row["n"]:03d}',row['slug']]
    else:
        key += f' id="module-{n}" data-kind="numbered"'
        terms.append(row['raw_tags'])
        if row['subject']=='esl':
            terms.append('Schoolhouse Rock' if row['n']<=200 else 'TED-Ed' if row['n']<=216 else 'Canadian animated shorts')
    return key + f' data-words="{enc(" ".join(terms))}" data-skills="{enc("|".join(row["skills"]))}"'

def min_range(row):
    return f'About {row["lo"]} to {row["hi"]} min'

def downloads(row):
    display = {'worksheet.pdf':'Worksheet PDF','lesson.pdf':'Lesson PDF','print':'Printable comparison'}
    return ''.join(a(url,display[key],f' aria-label="{enc(display[key]+" for lesson "+str(row["n"])+", "+row["title"])}"')
                   for key,url in row['download'].items())

def row_markup(row):
    if not row.get('geo'):
        title = a(row['url'],row['title'])
        return (f'<li{entry_attributes(row)}><article class="study-card">'
                f'<p class="study-meta"><span class="study-code">{row["n"]}</span> · {enc(row["source"])}</p>'
                f'<h3 class="study-card-title">{title}</h3><p>{enc(row["desc"])}</p>'
                f'<p class="study-meta">{enc(min_range(row))} · {enc(" · ".join(row["skills"]))}</p>'
                '<p class="study-matches" data-study-match hidden></p>'
                f'<div class="study-downloads">{downloads(row)}</div></article></li>')
    return (f'<li class="study-row"{entry_attributes(row)}><span class="study-code">{row["n"]:03d}</span>'
            f'<div><h3>{a(row["url"],row["title"])}</h3><p>{enc(row["desc"])}</p>'
            f'<p class="study-meta study-row-meta"><span>{row["steps"]} steps</span>'
            f'<span>{enc(STRANDS[row["strand"]])}</span><span hidden data-study-complete>✓ Completed</span></p></div></li>')

def grouped(rows,group_name,group_key,css_list='study-grid',heading='h3',prefix=''):
    groups = {}
    for row in rows:
        groups.setdefault(group_key(row),[]).append(row)
    result = []
    for key,items in groups.items():
        title = group_name(key)
        anchor = f' id="{prefix}{enc(key)}"' if prefix else ''
        content = ''.join(row_markup(item) for item in items)
        result.append(f'<section class="study-group" data-study-group{anchor}><{heading}>{enc(title)} '
                      f'<span class="study-count" data-study-count>{len(items)} lessons</span></{heading}>'
                      f'<ul class="{css_list}">{content}</ul></section>')
    return ''.join(result)

def results(body,hidden=False):
    return (f'<div id="catalogue" data-study-results{" data-open-on-search hidden" if hidden else ""}>'
            '<p data-no-results hidden>No lessons match. Try a lesson number or another word.</p>'+body+'</div>')

def complete_quote():
    return ('<figure class="study-epigraph"><blockquote cite="https://www.gutenberg.org/cache/epub/575/pg575-images.html">'
            '“Studies serve for delight, for ornament, and for ability.”</blockquote>'
            '<figcaption>Francis Bacon · <cite>Of Studies</cite></figcaption></figure>')

def homepage(numbered,geography):
    count = Counter(r['subject'] for r in numbered+geography)
    cards = []
    for key, (name, description) in SUBJECTS.items():
        anchor = ' id="explore-canada"' if key=='geography' else ''
        cards.append(f'<li{anchor}><h3>{a(HOME+key+"/",name)}</h3>'
                     f'<p>{enc(description)}</p><p class="study-meta">{count[key]} lessons</p></li>')
    rows = [r for key in SUBJECTS for r in numbered+geography if r['subject']==key]
    search_groups = grouped(rows,lambda key:SUBJECTS[key][0],lambda row:row['subject'])
    cases = ('<section class="study-area" id="teaching-paths"><h2>Compare two lessons</h2><ul>'
             f'<li>Compare how two filmmakers place people in a frame. {a(HOME+"1/","1 · Ran")} and {a(HOME+"5/","5 · Spider-Man 2")}.</li>'
             f'<li>Compare how the camera sets limits on a claim. {a(HOME+"52/","52 · Snack Attack")} and {a(HOME+"53/","53 · Points of View")}.</li>'
             f'<li>Compare what leaders ask of their audiences. {a(HOME+"225/","225 · Rome and Zulu")}.</li></ul></section>')
    body = ('<h1>Lessons</h1><p class="study-lead">Browse by subject or find a lesson by number, source or skill.</p>'
            '<section id="subjects" tabindex="-1"><h2 id="start">Subjects</h2>'
            f'<ul class="study-subjects">{"".join(cards)}</ul></section>'
            '<section class="study-area" id="find"><h2>Search all lessons</h2>'
            +filters('home',[(key,val[0]) for key,val in SUBJECTS.items()],[(tag,tag) for tag in SKILLS])
            +results(search_groups,True)+'</section>'+cases+complete_quote())
    write('index.html',page(HOME,'Lessons','Browse Seminar Schools lessons by subject, source, number or skill.',body,
                            skip='subjects',skip_label='Skip to subjects',current=True))

def subject_page(key, numbered):
    title, intro = SUBJECTS[key]
    rows = [r for r in numbered if r['subject']==key]
    description = intro
    if key=='esl':
        intro = ('Practise vocabulary, speaking and writing with Schoolhouse Rock, TED-Ed and Canadian animated shorts. '
                 'The films draw on language, maths, science, civics, money and the environment.')
        listings = grouped(rows,lambda series:series,lambda row:row['series'] or 'Language practice')
        section_name = 'Video lesson series'
    else:
        listings = grouped(rows,lambda _: 'Numbered lessons',lambda _:'numbered')
        section_name = 'Lessons'
    deck = ''
    if key=='geography':
        deck = (f'<section class="study-area"><h2>{a(COURSE,FULL_COURSE)}</h2>'
                '<p>Grade 9 geography · CGC1W. Work through 78 lessons on Canadian places, physical processes and communities.</p>'
                f'<div class="study-links">{a(COURSE,"Open Explore Canada", " class=\"study-action\"")}{a(BOOK,"Workbook PDF")}</div>'
                f'<p>{a(COURSE+"#physical-geography","Physical geography practice")}</p></section>')
        section_name = 'Other geography lessons'
    body = (f'<h1>{enc(title)}</h1><p class="study-lead">{enc(intro)}</p>'+deck
            +f'<section class="study-area" id="lessons" tabindex="-1"><h2>{section_name}</h2>'
            +filters('subject',topics=[(tag,tag) for tag in SKILLS if any(tag in r['skills'] for r in rows)])
            +results(listings)+'</section>')
    write(key+'/index.html',page(HOME+key+'/',title,description,body,key,skip='lessons',current=True))
    if key=='esl':
        old = parse(OLD/'video-lessons/index.html')
        old_anchors = set(old.xpath('//@id')) - {'main','lessons','module-query','module-results','catalogue'}
        legacy = ''.join(f'<span id="{enc(i)}"></span>' for i in sorted(old_anchors) if not re.fullmatch(r'module-\d+',i))
        write('video-lessons/index.html',page(HOME+'video-lessons/',title,description,legacy+body,key,
                                              skip='lessons',canonical=HOME+'esl/'))

def course_materials():
    materials = (
        (BOOK,'Explore Canada Workbook PDF','One printable book with all 78 lessons.'),
        (WORKSHEETS,'Download 78 separate worksheet PDFs','Choose this ZIP when you want to print or assign individual lessons.'),
        (COURSE+'lessons/','Lessons that use original source worksheets','Open these 28 lessons to find the publisher’s pages assigned in each activity.'),
        (COURSE+'sustainability-lens/','Sustainability lens lessons','Follow 27 lessons on how people use resources and make decisions about places.'),
        (COURSE+'sources/','Readings, maps and data','Find the original sources, their page numbers and the Canada reference map.'),
    )
    return ('<section id="study-materials" class="study-area"><h2>Study materials</h2><div class="study-resources">'
            +''.join(f'<article><h3>{a(url,label)}</h3><p>{enc(desc)}</p></article>' for url,label,desc in materials)
            +'</div></section>')

def make_course(rows,path,title,intro,main=False):
    body = (f'<p class="study-meta">Grade 9 geography · CGC1W</p><h1>{enc(title)}</h1>'
            f'<p class="study-course-intro">{enc(intro)}</p>'
            f'<div class="study-links">{a(rows[0]["url"],"Start lesson "+str(rows[0]["n"]).zfill(3), " class=\"study-action\"")}'
            f'{a(BOOK,"Workbook PDF (10 MB)"," class=\"study-action secondary\"")}'
            + (a('#study-materials','Study materials') + a('#physical-geography','Physical geography practice') if main else '')
            + '</div>')
    if main:
        body += ('<nav class="study-links study-topic-list" aria-label="Course strands">'
                 +''.join(a('#strand-'+str(k), name) for k,name in STRANDS.items())
                 +'</nav><p class="study-meta">Use Next lesson inside a lesson to follow the numbers in order.</p>')
    ordered = [r for key in STRANDS for r in rows if r['strand']==key]
    body += (f'<section class="study-area" id="lessons" tabindex="-1"><h2>{len(rows)} lessons by curriculum strand</h2>'
             +filters('course',topics=[(key,label) for key,label in STRANDS.items() if any(r['strand']==key for r in rows)],
                      placeholder='Try 012, ice storm or rainfall')
             +results(grouped(ordered,lambda key:STRANDS[key],lambda row:row['strand'],'study-rows',prefix='strand-'))
             +'</section>')
    if main:
        body += ('<section id="physical-geography" class="study-area"><h2>Physical geography practice</h2>'
                 '<p>Investigate relief, river basins, climate, flooding and permafrost using Canadian maps and data.</p>'
                 +a(HOME+'geography/physical-geography/','Open six field studies')+'</section>'+
                 course_materials()+f'<p class="study-meta">{a(ONTARIO,"Read Ontario’s Grade 9 geography curriculum")}</p>')
    file = path.removeprefix(HOME)+'index.html'
    write(file,page(path,title,intro,body,'geography','study-course',skip='lessons'))

def course_index(geography):
    original = {'lessons/':'Lessons with original source worksheets',
                'sustainability-lens/':'Sustainability lens lessons'}
    make_course(geography,COURSE,FULL_COURSE,
                'Sketch Canada from memory. In a later lesson, decide what would count as recovery after the 1998 ice storm.',True)
    for folder,name in original.items():
        c = parse(OLD/'cgc1w'/folder/'index.html')
        selections = {int(r.get('data-lesson-entry')):r.get('id') for r in c.xpath('//*[@data-lesson-entry]')}
        items = [dict(r, anchor=selections[r['n']]) for r in geography if r['n'] in selections]
        intro = ('Open a lesson to find the original worksheet pages assigned with its activities.' if folder=='lessons/'
                 else 'Use maps, readings and cases to see how people shape the places they live.')
        make_course(items,COURSE+folder,name,intro)

def build_catalogues():
    numbered, geography = collect_numbered(), collect_geography()
    homepage(numbered,geography)
    for subject in SUBJECTS: subject_page(subject,numbered)
    course_index(geography)
    write(CSS_URL.removeprefix(HOME),STYLES)
    write(JS_URL.removeprefix(HOME),SCRIPT)
    manifest = {'version':1,'numbered':numbered,'geography':geography,'subjects':{k:v[0] for k,v in SUBJECTS.items()}}
    output = OVERLAY/'data/student-library.json'
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('Subjects',Counter(r['subject'] for r in numbered+geography))
    print('Geography strands',Counter(r['strand'] for r in geography))
    print('Catalogue styles',CSS_URL,JS_URL)

if __name__=='__main__':
    build_catalogues()
