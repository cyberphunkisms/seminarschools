#!/usr/bin/env python3
"""Render preserved project writing without rewriting its source text."""
from pathlib import Path
import re, json, hashlib, html
from markdown_it import MarkdownIt
from mdit_py_plugins.footnote import footnote_plugin
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / 'data/project-readings'
SPEECH = '/projects/teaching/great-speeches-in-the-seminar/'
pages = [
    ('etymological-ironmanner-principles', '/projects/tools/etymological-fallacy-ironmanner/principles/', 'Etymological Fallacy Ironmanner · App principles', 'Design principles for a proposed app. This page preserves the existing concept.'),
    ('carried-across-spoken-forth', '/projects/books/carried-across-spoken-forth/read/', 'Carried Across, Spoken Forth', 'Preserved project essay.'),
    *[(f'speech-analyses-volume-{i}', SPEECH+f'volume-{i}/', f'Speech Analyses · Volume {i}',
       'Entries 241–283 retain their preliminary status.' if i==3 else 'Source and version qualifications remain part of each analysis.') for i in range(1,5)],
    ('be-kind-while-we-exploit-you', '/projects/books/be-kind-while-we-exploit-you/read/', 'Be Kind While We Exploit You', 'Working draft. Final acceptance and publication remain unverified.'),
    ('the-struggle-to-control-ai', '/projects/books/struggle-to-control-ai/read/', 'The Struggle to Control AI', 'Working draft. Final acceptance and publication remain unverified.'),
]
page_links = {}
for stem, route, *_ in pages:
    meta = SOURCES/(stem+'.source.json')
    if meta.exists():
        obj=json.loads(meta.read_text()); page_links['https://chatgpt.com/space/'+obj['page_id']]=route

engine=MarkdownIt('commonmark', {'html':True}).enable('table').use(footnote_plugin)
receipts=[]
for stem, route, title, status in pages:
    source=SOURCES/(stem+'.md')
    if not source.exists(): source=ROOT/'polymyth/articles'/(stem+'.md')
    original=source.read_text(); rendered_source=original
    for old,new in page_links.items(): rendered_source=rendered_source.replace(old,new)
    soup=BeautifulSoup(engine.render(rendered_source),'html.parser')
    for unsafe in soup.find_all(['script','style','iframe','object','embed']):
        unsafe.decompose()
    for tag in soup.find_all(True):
        for attr in list(tag.attrs):
            if attr.lower().startswith('on'):
                del tag[attr]
        for attr in ['src','href']:
            value=tag.get(attr,'')
            if value.lower().startswith(('javascript:','vbscript:')):
                del tag[attr]
            elif value.startswith('assets/') and source.parent==ROOT/'polymyth/articles':
                tag[attr]='/polymyth/articles/'+value
    headings=[]; used=set()
    for h in soup.find_all(re.compile('^h[1-6]$')):
        level=min(6,int(h.name[1])+1);h.name='h'+str(level)
        text=h.get_text(' ',strip=True)
        key=h.get('id') or re.sub('[^a-z0-9]+','-',text.lower()).strip('-') or 'section'
        base=key; i=2
        while key in used:key=f'{base}-{i}';i+=1
        used.add(key);h['id']=key
        if level<=3:headings.append((key,text))
    toc='<details class="reading-contents"><summary>Contents</summary><ol>'+''.join(f'<li><a href="#{html.escape(k)}">{html.escape(t)}</a></li>' for k,t in headings)+'</ol></details>' if headings else ''
    cross=''
    if stem.startswith('speech-analyses-'):
        cross='<nav aria-label="Speech volumes">'+''.join(f'<a href="{SPEECH}volume-{i}/">Volume {i}</a> ' for i in range(1,5))+'</nav>'
    doc='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+f'<title>{html.escape(title)} · Seminar Schools</title><meta name="description" content="{html.escape(title+". "+status)}"><link rel="canonical" href="https://seminarschools.com{route}"><link rel="stylesheet" href="/projects/reading.css"></head><body data-route-type="publication"><a class="skip-link" href="#reading">Skip to reading</a><header class="reading-header"><a href="/">Seminar Schools</a><nav aria-label="Main"><a href="/projects/">All projects</a><a href="{SPEECH if stem.startswith("speech-") else route.rsplit("/",2)[0]+"/"}">Project</a></nav></header><main id="reading" class="project-reading"><h1>{html.escape(title)}</h1><p class="reading-status">{html.escape(status)}</p>{cross}{toc}<article>{soup}</article><footer><p><a href="source.md" download>Download the preserved source text</a></p>{cross}</footer></main></body></html>\n'
    out=ROOT/route.lstrip('/');out.mkdir(parents=True,exist_ok=True)
    (out/'index.html').write_text(doc, newline="")
    (out/'source.md').write_text(original, newline="")
    record={'source':str(source.relative_to(ROOT)), 'route':route, 'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(), 'source_characters':len(original), 'headings':len(headings), 'status':status}
    if stem.startswith('speech-analyses-'):
        numbers=[int(x) for x in re.findall(r'^#{1,6}\s+(\d+)\s+',original,re.M)]
        expected={1:(1,103),2:(104,199),3:(200,283),4:(284,348)}[int(stem[-1])]
        assert numbers==list(range(expected[0],expected[1]+1)),(stem,numbers)
        record['entries']=len(numbers);record['first_entry'],record['last_entry']=expected
    receipts.append(record)

for section in ['teaching','books','tools']:
    p=ROOT/'data/project-catalogue'/f'{section}.json';records=json.loads(p.read_text())
    for row in records:
        if row['id']=='great-speeches-in-the-seminar':
            row['links']=[x for x in row.get('links',[]) if '/volume-' not in x['href']]+[
                {'label':f'Read Volume {i} · entries {a}–{b}','href':SPEECH+f'volume-{i}/'} for i,a,b in [(1,1,103),(2,104,199),(3,200,283),(4,284,348)]]
            note='The four preserved analysis volumes cover candidates 1–348. Entries 241–283 remain preliminary. Catalogue numbers are not rankings.'
            if note not in row.setdefault('details',[]):row['details'].append(note)
        for stem,route,title,status in pages:
            if row['id']==stem or (row['id']=='struggle-to-control-ai' and stem=='the-struggle-to-control-ai') or row['id']=='etymological-fallacy-ironmanner' and stem=='etymological-ironmanner-principles':
                row.setdefault('links',[])
                if not any(x['href']==route for x in row['links']): row['links'].insert(0,{'label':'Read the app principles' if stem=='etymological-ironmanner-principles' else 'Read the preserved text','href':route})
    p.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n', newline="")
receipt_path = ROOT/'UPDATE_SOURCES/WEBSITE_COMPLETION_2026-11-14/reader-preservation.json'
receipt_path.parent.mkdir(parents=True, exist_ok=True)
receipt_path.write_text(json.dumps(receipts,ensure_ascii=False,indent=2)+'\n', newline="")
print(f'Rendered {len(receipts)} complete readers; 348 numbered speech entries preserved.')
