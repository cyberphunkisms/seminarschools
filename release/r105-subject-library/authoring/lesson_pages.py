from collections import Counter
from hashlib import sha256
from pathlib import Path
from urllib.parse import urljoin
import re

from lxml import html
from catalogue import (OLD, ROOT, WORK, HOME, COURSE, BOOK, ORIGIN, CSS_URL, JS_URL,
                       REFERENCE_PDF, REFERENCE_MAP, SUBJECTS, STRANDS, write, one, clean,
                       collect_numbered, collect_geography, words, nav, footer, a, enc,
                       complete_quote, min_range, page)

DROP_STYLES = {'/css/alive.css','/css/site-wide-type-zoom.css','/css/page-epigraph.css','/css/calm-ux.css',
               '/modules/hub.css'}
DRIVERS = {'/js/footer.js'}
DOWNLOAD_LABELS = {'lesson.pdf': 'Lesson PDF', 'worksheet.pdf': 'Worksheet PDF'}
PAPER_NOTE = 'Notes save in this browser when storage is available. Use the worksheet on a shared device.'
STYLES = {}
NODE = html.fragment_fromstring

def drop(element):
    element.drop_tree()

def add_class(element,value):
    existing = str(element.get('class') or '').split()
    element.set('class',' '.join(dict.fromkeys([*existing, *value.split()])))

def set_text(element, text):
    for child in list(element):
        element.remove(child)
    element.text = text

def update_classes(element, remove):
    element.set('class', ' '.join(s for s in (element.get('class') or '').split() if s not in remove))

def full_html(doc):
    return html.tostring(doc,encoding='unicode',doctype='<!doctype html>',method='html')+'\n'

def local_css_url(css, relative):
    def location(match):
        quote,url=match.groups()
        if url.startswith(('data:', '#', 'http:', 'https:', '//', '/')):
            return match[0]
        return f'url({quote}{urljoin(relative,url)}{quote})'
    return re.sub(r'url\(\s*([\x22\x27]?)([^\x22\x27\s)]+)\1\s*\)',location,css)

def bundle_css(doc, public_path):
    head = one(doc,'//head')
    sources = []
    for link in head.xpath('./link[@rel="stylesheet"]'):
        uri = urljoin(public_path, link.get('href','')).split('?',1)[0]
        drop(link)
        if uri.startswith('/modules/') and uri not in DROP_STYLES:
            target=ROOT/'public'/uri.lstrip('/')
            if target.is_file() and uri not in sources: sources.append(uri)
    if sources:
        key=tuple(sources)
        if key not in STYLES:
            raw='\n'.join(local_css_url((ROOT/'public'/uri.lstrip('/')).read_text(encoding='utf-8'),uri) for uri in sources)
            signature=sha256(raw.encode()).hexdigest()[:12]
            file=f'assets/study-layout-{signature}.css'
            write(file,raw)
            STYLES[key]=HOME+file
        head.append(NODE(f'<link rel="stylesheet" href="{STYLES[key]}">'))
    head.append(NODE(f'<link rel="stylesheet" href="{CSS_URL}">'))

def set_metadata(doc,title,description,path):
    head = one(doc,'//head')
    old = head.xpath('./title')
    if old:
        old[0].text=title+' | Seminar Schools'
    else:
        head.append(NODE('<title>'+enc(title)+' | Seminar Schools</title>'))
    for kind,text in [('description',description),('og:description',description),('og:title',title),('twitter:title',title)]:
        for elt in head.xpath('./meta[@name=$kind or @property=$kind]',kind=kind):
            elt.set('content',text)
    if not head.xpath('./meta[@name="description"]'):
        head.append(NODE(f'<meta name="description" content="{enc(description)}">'))
    for link in head.xpath('./link[@rel="canonical"]'):
        drop(link)
    head.append(NODE(f'<link rel="canonical" href="{enc(ORIGIN+path)}">'))
    if not head.xpath('./script[contains(@src,"/js/theme-init.js")]'):
        head.insert(1,NODE('<script src="/js/theme-init.js?v=20260723-steady"></script>'))

def shared_foot(doc,body,main,subject):
    common=NODE(footer(subject))
    for foot in doc.xpath('//body/footer|//footer[contains(concat(" ",normalize-space(@class)," ")," site-footer ")]'):
        for source in foot.xpath('./details|./section'):
            main.append(source)
        for e in foot.xpath('.//*[@id]'):
            if e.get('id'):
                main.append(NODE('<span id="'+enc(e.get("id"))+'"></span>'))
        for img in foot.xpath('.//img[@src]'):
            qr=img.getparent() if img.getparent().tag=='a' else img
            common.append(qr)
        drop(foot)
    for script in doc.xpath('//script[@src]'):
        addr = script.get('src').split('?',1)[0]
        if addr in DRIVERS:
            drop(script)
        elif addr in ('/js/indra.js','/js/mandala.js'):
            drop(script)
    for figure in doc.xpath('//figure[contains(concat(" ",normalize-space(@class)," ")," page-epigraph ")]'):
        quote = words(figure.xpath('./blockquote')[0]) if figure.xpath('./blockquote') else ''
        if quote:
            trim = quote.lstrip('“‘"')
            if quote.find('They perfect nature') >= 0 or trim[:1].islower():
                drop(figure)
                figure = NODE(complete_quote())
            else:
                update_classes(figure,{'page-epigraph'})
                add_class(figure,'study-epigraph')
            main.append(figure)
    body.append(common)

def shared_frame(doc,public_path,row,academic=False):
    body = one(doc,'//body')
    main = one(doc,'//main')
    main_id=main.get('id') or 'lesson'
    main.set('id',main_id)
    main.set('tabindex','-1')
    add_class(body,'study-page study-reading')
    add_class(main,'study-lesson')
    for skip in body.xpath('./a[starts-with(@href,"#")][contains(@class,"skip")]'):
        drop(skip)
    for heading in body.xpath('./header'):
        if academic:
            continue
        for e in heading.xpath('.//*[@id]'):
            ident=e.get('id')
            if not e.getparent() is None and ident and not e.xpath('ancestor::*[@id="progress"]'):
                main.insert(0,e)
        drop(heading)
    for node in reversed(html.fragments_fromstring(nav(row['subject'],main_id))):
        body.insert(0,node)
    set_metadata(doc,row['title'],row['desc'],row.get('canonical',row['url']))
    bundle_css(doc,public_path)
    shared_foot(doc,body,main,row['subject'])
    return body,main

STORE_PATTERN = re.compile(
    r'\b(?:notes (?:typed here |you write )?(?:may be saved|stay|save|are saved)|'
    r'your (?:notes (?:save|stay|are saved)|work (?:stays|saves|is saved))|'
    r'no sign-in required|on a shared device,? (?:use|download|copy|clear))\b',re.I
)

def replace_storage(doc,main,hero,n):
    indicator = doc.xpath('//*[@id="save-indicator"]') if n==1 else []
    chosen = indicator[0] if indicator else NODE('<p></p>')
    for block in doc.xpath('//main//*[self::p or self::small][not(ancestor::textarea)]|//p[@id="storage-note"]'):
        if block is chosen: continue
        if STORE_PATTERN.search(words(block)) or 'public-study-notice' in (block.get('class') or '').split():
            if block.get('id') or any(k.startswith('data-save') for k in block.attrib):
                block.set('hidden','')
            else:
                drop(block)
    set_text(chosen,PAPER_NOTE)
    add_class(chosen,'study-save-notice')
    hero.addnext(chosen)

def top_of_lesson(doc,main,row):
    existing = main.xpath('.//h1')
    old_title = words(existing[0]) if existing else ''
    links = []
    if main.xpath('.//*[@id="short-lesson"]'): links.append(('#short-lesson','Quick task'))
    if main.xpath('.//*[@id="full-lesson"]'): links.append(('#full-lesson','Full lesson'))
    if main.xpath('.//*[@id="write"]'): links.append(('#write','Writing task'))
    if main.xpath('.//*[@id="notes"]'): links.append(('#notes','Your notes'))
    label = f'Lesson {row["n"]} · {row["source"]}'
    size = min_range(row)
    if row['responses']:
        size += f' · {row["responses"]} response boxes'
    elif row['n']==225:
        size += ' · Paired comparison'
    main_nav = ''.join(a(h,l) for h,l in links)
    if main_nav: main_nav=f'<nav class="study-links" aria-label="In this lesson">{main_nav}</nav>'
    if row['n']==225:
        links_html=a(HOME+'rome-zulu/worksheets.html','Printable comparison')
    else:
        links_html=''.join(a(url,DOWNLOAD_LABELS[name]) for name,url in row['download'].items())
    hero=NODE(f'<header class="study-heading"><p class="study-meta">{enc(label)}</p>'
              f'<h1>{enc(row["title"])}</h1><p class="study-source">{enc(row["desc"])}</p>'
              f'<p class="study-meta">{enc(size)}</p>{main_nav}'
              f'<div class="study-links">{links_html}</div></header>')
    for heading in existing:
        if heading.get('id'):
            anchor=NODE('<span id="'+enc(heading.get('id'))+'"></span>')
            heading.addprevious(anchor)
        drop(heading)
    main.insert(0,hero)
    if old_title and old_title!=row['title'] and old_title.endswith('?') and row['n']<136:
        quick=main.xpath('.//*[@id="short-lesson"]/h2[1]')
        if quick and words(quick[0])!=old_title:
            quick[0].addnext(NODE('<p class="study-question">'+enc(old_title)+'</p>'))
    progress=main.xpath('./*[@id="progress"]')
    if progress:
        hero.append(progress[0])
        meter=one(progress[0],'.//progress')
        meter.set('aria-label','Written responses')
        meter.set('max',str(row['responses']))
        set_text(one(progress[0],'.//*[@id="progress-label"]'),f'0 of {row["responses"]} responses written')
    return hero

def edit_general_labels(doc,main):
    for a_node in doc.xpath('//a[@href]'):
        href=a_node.get('href')
        name=href.split('#',1)[0].split('?',1)[0].rsplit('/',1)[-1]
        if name in DOWNLOAD_LABELS:
            set_text(a_node,DOWNLOAD_LABELS[name])
        elif words(a_node) in ('Teaching paths','Try two together'):
            a_node.set('href',HOME+'#teaching-paths')
            set_text(a_node,'Compare two lessons')
        elif words(a_node) in ('Teaching modules','Learning Modules','Learning modules','Modules'):
            a_node.set('href',HOME)
            set_text(a_node,'All subjects')
        elif words(a_node) in ('Short video lessons','Video lessons'):
            a_node.set('href',HOME+'esl/')
            set_text(a_node,'English as a Second Language')
    for block in main.xpath('.//*[self::h2 or self::p or self::span][not(*)]'):
        old=block.text or ''
        new=re.sub(r'^(?:Module \d+ · |Intermediate English\s*·\s*80 minutes\s*·?\s*)','',old)
        new=re.sub(r'\s*·\s*80 minutes\b','',new)
        new=re.sub(r'^(?:15-minute (?:lesson|activity)|80-minute activity)(?:\s*[·:]\s*)?', '', new)
        new=re.sub(r'\bTrade answers and identify where the second cue changed a claim\.', 
                   'Compare your two answers and name the cue that changed your claim. If you work with a partner, compare their answer too.',new)
        if new!=old:
            if not new.strip() and block.tag=='h2': new='Quick task'
            if not new.strip() and not block.get('id'): drop(block)
            else: block.text=new.lstrip(' ·')
    for h in main.xpath('.//*[@id="short-lesson"]/h2[1]'):
        if words(h) in ('15-minute activity','15-minute lesson','Short lesson'):
            set_text(h,'Quick task')
    for p in main.xpath('./p[contains(@class,"eyebrow")]'):
        # The shared heading already identifies the lesson and source.
        if not p.get('id'): drop(p)

def edit_ran(doc,main):
    quick=one(main,'.//*[@id="short-lesson"]')
    for p in quick.xpath('./p'):
        t=words(p)
        if t.startswith('Cue the demonstration'):
            set_text(p,'Watch the Ran scene upload to 0:58, when the blue prince takes the bundle. '
                       'Predict what happens when he tests it. Explain what result would support his father’s claim.')
        if t.startswith('In the still, the father sits'):
            figure=one(quick,'.//details[summary="View the 0:28 still"]/figure')
            figcaption=NODE('<figcaption>'+enc(t)+'</figcaption>')
            figure.append(figcaption)
            drop(p)
    term=one(main,'.//details[summary="Composition terms"]')
    label=one(main,'.//label[@for="frame"]')
    label.addprevious(term)
    term.set('open','')
    set_text(label,'5. What catches your eye first in the 0:28 still? Use one of the composition terms immediately above.')
    stem=quick.xpath('./p[last()]')
    for node in quick.xpath('./details/summary[text()="View the 0:28 still"]'):
        set_text(node,'View the commentary still at 0:28')
    buttons=doc.xpath('//nav[contains(concat(" ",@class," ")," lesson-nav ")]')
    full=one(main,'.//*[@id="full-lesson"]')
    if buttons:
        full.addnext(buttons[0])
        buttons[0].set('aria-label','Full lesson sections')
    for s in main.xpath('.//section[@id="watch" or @id="analyze" or @id="check" or @id="write"]/h2'):
        update_classes(s,{'visually-hidden'})
    oldscript=one(doc,'//script[@src="lesson.js" or @src="/modules/1/lesson.js"]')
    oldscript.set('src','/modules/1/lesson.js?v=student-library')

def edit_70(main):
    watch=one(main,'.//*[@id="watch"]')
    for p in watch.xpath('./p'):
        if 'Use the named scene in your copy' in words(p):
            set_text(p,'Start with Part A below. Read Part B after your first response. If you have the scene, you can also view the sequence described in each part.')

ESL_SPEAKING = {
    136:'Rehearse Wednesday’s line', 137:'Explain a number to a partner', 138:'Count the animals in pairs',
    144:'Call a shot at the pool table', 147:'Give a witness a noun to identify',
    149:'Connect the same two ideas aloud', 153:'Listen for who a pronoun refers to', 154:'Give directions to a listener',
    156:'Read the chorus from two positions', 158:'Read or sing the preamble',
    160:'Play the bill’s waiting roles', 169:'Explain Pluto to a traveller', 176:'Read a weather report',
    181:'Play both sides of an interest payment', 183:'Explain a refusal', 188:'Narrate the cheque’s trip',
    192:'Practise the request for two audiences', 201:'Read the example as speech and as verse',
    202:'Give the same message two contexts', 208:'Dispatch the four bridge crossings',
    212:'Interpret a short message aloud', 215:'Read the clauses with and without the pause',
    221:'Describe the builders’ actions', 223:'Give directions for a movement',
}
ESL_INDEPENDENT = {
    136:'Draft and read a short verse',137:'Explain two examples using zero',149:'Write the exchange with two connectors',
    154:'Write directions someone can follow',181:'Explain the two interest payments',192:'Write water advice for a specific audience',
    202:'Rewrite the message with the context included',208:'Write and test the dispatcher’s instructions',
    213:'Explain the letter that survives in the spelling',215:'Join two statements and explain the connection',
    221:'Write the sequence as a set of directions',
}

def prompt_heading(section, fallback):
    first=section.xpath('./p[1]')
    if not first: return fallback
    first=words(first[0])
    end=first.find('. ')
    label=first[:end].rstrip('.!') if end>0 else ''
    return label if label and 2 <= len(label.split()) <= 7 and not label.startswith(('Use this','Start by','Work with')) else fallback

def edit_esl(main,row):
    if n := row.get('n'):
        for s in main.xpath('.//section[@id="step-1" or @id="short-lesson" or @id="step-3" or @id="step-4" or @id="step-5"]'):
            key=s.get('id')
            old_header=s.xpath('./h2')
            if old_header:
                defaults={'step-1':'Start with a prediction','short-lesson':'Find a detail in the clip',
                          'step-3':'Practise speaking','step-4':'Draft your own response','step-5':'Revise one choice'}
                title=defaults[key]
                if key=='step-3':title=ESL_SPEAKING.get(n,prompt_heading(s,title))
                if key=='step-4':title=ESL_INDEPENDENT.get(n,prompt_heading(s,title))
                set_text(old_header[0],clean(title))
            if key=='step-5' and s.xpath('./p[1]'):
                set_text(s.xpath('./p[1]')[0],'Read your work aloud or ask a partner what they understood. Revise one choice and explain what changes.')
            for check in s.xpath('.//details[summary="Check your work"]'):
                boxes=s.xpath('.//textarea')
                if boxes:
                    after=boxes[-1]
                    at=after.getparent()
                    while at is not s and at.getparent() is not s:
                        at=at.getparent()
                    target=after if after.getparent() is s else at
                    target.addnext(check)
            if n==136 and key=='step-3':
                p=one(s,'./p[1]')
                set_text(p,'Start with “On Monday a rose arrived. On Tuesday a key arrived.” '
                           'Choose comedy, romance or mystery. Add Wednesday’s line. '
                           'Ask a listener to name the genre and the word that gave it away. '
                           'If you work alone, write two versions and underline the cue in each.')
    for el in main.xpath('.//*[not(*) and (self::p or self::h2 or self::label)]'):
        if el.text:el.text=clean(el.text)

def edit_numbered(row,name):
    doc=html.fromstring((OLD/name/'index.html').read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
    if not doc.xpath('//main'):
        refresh = doc.xpath('//meta[@http-equiv="refresh"]/@content')
        assert refresh and urljoin(HOME+name+'/',refresh[0].split('url=',1)[-1].strip())==row['url'], (name,refresh)
        content = (f'<h1>{enc(row["title"])}</h1><p>{enc(row["desc"])}</p>'
                   +a(row['url'],'Open lesson '+str(row['n']),' class="study-action"'))
        shell=page(HOME+name+'/',row['title'],row['desc'],content,row['subject'],canonical=row['url'])
        shell=shell.replace('</head>', f'<meta http-equiv="refresh" content="{enc(refresh[0])}"></head>',1)
        write(name+'/index.html',shell)
        return
    body,main = shared_frame(doc,HOME+name+'/',row)
    hero=top_of_lesson(doc,main,row)
    edit_general_labels(doc,main)
    replace_storage(doc,main,hero,row['n'])
    if row['n']==1:edit_ran(doc,main)
    if row['n']==70:edit_70(main)
    if row['n']>=136:edit_esl(main,row)
    if body.get('data-module-title'):
        body.set('data-module-title',row['title'])
    write(name+'/index.html',full_html(doc))

def edit_pair(row):
    alias=row['alias']
    p=OLD/alias/'index.html'
    doc=html.fromstring(p.read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
    body,main=shared_frame(doc,HOME+alias+'/',row)
    top_of_lesson(doc,main,row)
    edit_general_labels(doc,main)
    for element in doc.xpath('//*[@href or @src]'):
        for key in ('href','src'):
            value=element.get(key,'')
            if value and not value.startswith(('#','/','?','https:','http:','mailto:')):
                element.set(key,urljoin(HOME+alias+'/',value))
    raw=full_html(doc)
    write('225/index.html',raw)
    write(alias+'/index.html',raw)
    for file in sorted((OLD/alias).glob('*.html')):
        if file.name=='index.html': continue
        doc=html.fromstring(file.read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
        main_name=doc.xpath('string(//main//h1[1])').strip() or row['title']
        sub=dict(row,title=main_name,canonical=HOME+alias+'/'+file.name)
        shared_frame(doc,HOME+alias+'/'+file.name,sub)
        edit_general_labels(doc,one(doc,'//main'))
        write(alias+'/'+file.name,full_html(doc))

GEO_STEP_PRODUCT = {
    21:'Add a caption to one connection on your annotated map. Name the two observations that support it.',
    22:'Record two observations at each stop. Give the time and place so another student could repeat your walk.',
    23:'Use the same photograph for four lenses. Write what each lens draws your attention to.',
    41:'Plot your field notes on a route map. Use arrows to explain two connections, then suggest a change worth checking.',
    42:'Group the people in the case by who is affected, who holds a relevant right and who decides.',
    43:'Pick a participation barrier and propose an accommodation. Explain how the group will hear what happened next.',
    64:'Draft a survey or meeting prompt. Ask who can use it, then revise one feature and record why.',
}

def edit_geography(row,by_slug):
    name=row['canonical'].removeprefix(HOME)+'index.html'
    doc=html.fromstring((OLD/name).read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
    canon=HOME+name.removesuffix('index.html')
    body,main=shared_frame(doc,canon,dict(row,canonical=canon),academic=True)
    for crumb in main.xpath('./nav[contains(@class,"crumbs")]'):drop(crumb)
    for h in main.xpath('.//h1'):set_text(h,row['title'])
    for p in main.xpath('.//p[@class="objective"]'):set_text(p,row['desc'])
    tag=main.xpath('.//header//p[@class="tag"]')
    if tag:
        set_text(tag[0],f'CGC1W-{row["n"]:03d} · {row["steps"]} steps')
        tag[0].addnext(NODE(f'<p class="study-meta">{a(COURSE+"#strand-"+row["strand"],STRANDS[row["strand"]])}</p>'))
    for step_number in main.xpath('.//h2/span[contains(@class,"step-number")]'):
        step_number.tail=' '+(step_number.tail or '').lstrip()
    for summary in main.xpath('.//summary[text()="Source pages"]'):
        set_text(summary,'Readings for this step')
    for small in main.xpath('.//figcaption/small'):
        if not small.getprevious() and small.getparent().text:
            small.getparent().text=small.getparent().text.rstrip()+' '
        add_class(small,'study-credit')
    if row['n']==1:
        for p in main.xpath('.//section[@class="study-start"]/p'):
            set_text(p,'Start with a blank page. Keep it beside you so you can mark what changes in your second sketch.')
        photo=one(main,'.//*[@id="step-2"]//figure')
        photo.addnext(NODE(f'<p class="study-links">{a(REFERENCE_PDF,"Canada Political Divisions reference map PDF")}'
                           f'{a(REFERENCE_MAP,"Map source and other formats")}</p>'))
    if row['n'] in GEO_STEP_PRODUCT:
        steps=main.xpath('.//p[contains(concat(" ",normalize-space(@class)," ")," activity ")]')
        steps[-1].addnext(NODE('<p class="study-note">'+enc(GEO_STEP_PRODUCT[row['n']])+'</p>'))
    for link in main.xpath('.//a[@href]'):
        href=link.get('href').removeprefix(COURSE)
        if href.startswith(('lessons/','sustainability-lens/')) and href.count('/')==2 and href.endswith('/'):
            slug=href.split('/')[1]
            if slug in by_slug:
                old=words(link)
                prefix='Next lesson · ' if old.startswith('Next ·') else 'Previous lesson · ' if old.startswith('Previous ·') else ''
                set_text(link,prefix+by_slug[slug]['title'])
        elif words(link)=='Source pages':
            set_text(link,'Readings, maps and data')
    raw=full_html(doc)
    write(name,raw)
    # The original numbered URL serves the complete lesson. The slug remains the canonical URL.
    write(f'cgc1w/{row["n"]:03d}/index.html',raw)

def edit_source_index(geography):
    path='cgc1w/sources/index.html'
    row={'title':'Readings, maps and data','desc':'Open the original maps, readings and worksheets used in Explore Canada.',
         'canonical':COURSE+'sources/','url':COURSE+'sources/','subject':'geography'}
    doc=html.fromstring((OLD/path).read_bytes(),parser=html.HTMLParser(encoding='utf-8'))
    _,main=shared_frame(doc,COURSE+'sources/',row,academic=True)
    main.insert(1,NODE('<p>'+a(REFERENCE_PDF,'Natural Resources Canada’s Canada Political Divisions reference map PDF')+'</p>'))
    byslug={r['slug']:r for r in geography}
    for e in main.xpath('.//a[@href]'):
        match=re.fullmatch(COURSE+'lessons/([a-z0-9-]+)/',e.get('href'))
        if match and match[1] in byslug:
            set_text(e,byslug[match[1]]['title'])
    write(path,full_html(doc))

def edit_ran_driver():
    text=(OLD/'1/lesson.js').read_text()
    a=text.index('function updateProgress()')
    b=text.index('\nfunction updateRecord()',a)
    text=text[:a]+'''function updateProgress() {
  const fields = [...document.querySelectorAll('textarea[data-note]')];
  const written = fields.filter(field => field.value.trim()).length;
  meter.max = fields.length;
  meter.value = written;
  progressLabel.textContent = `${written} of ${fields.length} responses written`;
}

document.addEventListener('input', event => {
  if (event.target.matches('textarea[data-note]')) updateProgress();
});
'''+text[b:]
    text=text.replace("const message = storageAvailable\n    ? 'Notes save in this browser. Download or copy them to share your work.'","const message = storageAvailable\n    ? 'Notes save in this browser when storage is available. Use the worksheet on a shared device.'")
    text=text.replace('window.scrollTo(0, 0);', "const navigation = document.querySelector('.lesson-nav');\n      (navigation || current).scrollIntoView({ block: 'start' });")
    write('1/lesson.js',text)

def build_lessons():
    numbered,geography=collect_numbered(),collect_geography()
    for row in numbered:
        if row['n']==225:
            edit_pair(row)
            continue
        edit_numbered(row,str(row['n']))
        edit_numbered(row,row['alias'])
    by_slug={r['slug']:r for r in geography}
    for row in geography:
        edit_geography(row,by_slug)
    edit_source_index(geography)
    edit_ran_driver()
    print(f'Updated {len(numbered)} numbered lessons, {len(geography)} geography lessons and their aliases.')
    print(f'Merged legacy styles into {len(STYLES)} distinct activity style sheets.')

if __name__=='__main__':
    build_lessons()
