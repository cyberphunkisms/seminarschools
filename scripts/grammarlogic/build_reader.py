"""Generate static, independently addressable HTML beside the public one-page PDFs."""
import argparse
import collections
import hashlib
import html
import json
import os
import re
import shutil
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

import fitz

e=html.escape
URL='https://seminarschools.com/grammarlogic/'
def rich(value):
    text=e(str(value))
    return re.sub(r'\*([^*]+)\*',r'<i>\1</i>',text)
def bare(s):return re.sub(r'\*+','',str(s)).strip()
def mast():return '<header class="mast"><div><a class="brand" href="../../">The Grammar Logic</a><a class="home" href="/">Seminar Schools</a></div></header>'
def head(title,rel):
    return ('<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>'+e(bare(title))+' | The Grammar Logic</title><link rel="canonical" href="'+URL+e(rel,quote=True)+'">'
            '<link rel="stylesheet" href="../../reader/reader.css"><link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=20260814-reader-word-integrity" data-site-wide-type-zoom="20260814-reader-word-integrity"></head><body data-front-facing="general-audience">'+mast())
def tail():return '<footer class="browse-footer"><a href="../../#course">All grammar modules</a></footer></body></html>'
def href(id,num):return 'pages/'+id+'/'+str(num).zfill(3)+'.html'
def short_link(doc,tar,p):
    prefix='' if tar==doc else '../'+tar+'/'
    return prefix+str(p).zfill(3)+'.html'
def pager(doc,index,pages,prevdoc,nextdoc,previous_page_count):
    nav=[]
    if index>0:nav.append('<a rel="prev" href="'+short_link(doc,doc,index)+'">Previous page</a>')
    elif prevdoc:nav.append('<a rel="prev" href="'+short_link(doc,prevdoc,previous_page_count)+'">Previous module</a>')
    if index+1<len(pages):nav.append('<a class="next" rel="next" href="'+short_link(doc,doc,index+2)+'">Next page</a>')
    elif nextdoc:nav.append('<a class="next" rel="next" href="'+short_link(doc,nextdoc,1)+'">Next module</a>')
    nav.append('<a href="index.html">Contents</a>')
    return '<nav class="pager" aria-label="Page navigation">'+''.join(nav)+'</nav>'
def safe_href(u):
    if not u:return None
    parts=urlparse(u)
    if parts.scheme in ('https','http'):return u
    if not parts.scheme and not parts.netloc and u.startswith('/grammarlogic/'):return u
    return None
def reflow_numbered_rows(blocks, page_width):
    """Read two printed exercise columns in the order of their explicit numbers."""
    output = []
    pending = []

    def flush():
        if not pending:
            return
        pairs = [pair for pair, _ in pending]
        row_order = [item for pair in pairs for item in pair]
        column_order = [pair[col] for col in (0, 1) for pair in pairs]
        for order in (row_order, column_order):
            numbers = [item[0] for item in order]
            if len(pairs) >= 2 and numbers == list(range(numbers[0], numbers[0] + len(numbers))):
                output.extend('<p>' + item[1] + '</p>' for item in order)
                break
        else:
            output.extend(paragraph for _, paragraph in pending)
        pending.clear()

    for lines, paragraph in blocks:
        pair = []
        if len(lines) >= 2:
            left, right = lines[:2]
            lx, ly, rx, _ = left[0]
            x, y, _, _ = right[0]
            if x - lx > page_width * .25 and rx <= x + 2 and abs(ly - y) <= 2:
                for bounds, text, styled in (left, right):
                    match = re.match(r'^(\d{1,3})[.)]\s+\S', text)
                    if match:
                        pair.append((int(match[1]), styled, bounds[0]))
                for bounds, text, styled in lines[2:]:
                    if len(pair) != 2:
                        break
                    side = 1 if bounds[0] >= x - 2 else 0
                    start = (left, right)[side][0]
                    if (not 0 <= bounds[0] - start[0] <= 30 or bounds[1] < start[3] - 1
                            or (side == 0 and bounds[2] > x + 2) or re.match(r'^\d{1,3}[.)]\s',text)):
                        pair = []
                        break
                    number, first_line, x0 = pair[side]
                    pair[side] = (number, first_line + ' ' + styled, x0)
        if len(pair) == 2:
            if pending and any(abs(a[2] - b[2]) > 4 for a,b in zip(pair, pending[-1][0])):
                flush()
            pending.append((pair, paragraph))
        else:
            flush()
            output.append(paragraph)
    flush()
    return ''.join(output)


def catalogue_link_targets(catalogue):
    home = ('../../', 'The Grammar Logic')
    issues = {r['code']: ('../../#' + r['code'], r['title'] + ' · ' + r['code'])
              for r in catalogue['issues']}
    activities = {a['id']: ('../../' + a['reader_url'], a['title'] + ' · ' + a['id'])
                  for a in catalogue['activities']}
    books = {('/grammarlogic/' + b['path']): b for b in catalogue['books']}
    publishers = {r['url']: r['title'] for r in catalogue['resources']
                  if r.get('url', '').startswith(('https://', 'http://'))}

    def resolve(original, printed_label):
        parsed = urlparse(original)
        fallback = (original, publishers.get(original) or printed_label or original)
        if parsed.hostname and parsed.hostname.lower() not in ('seminarschools.com', 'www.seminarschools.com'):
            return fallback
        fragment = unquote(parsed.fragment)
        query = parse_qs(parsed.query)
        if parsed.path.rstrip('/') == '/grammarlogic':
            code = fragment or (query.get('activity') or query.get('issue') or [''])[0]
            if code in activities:
                return activities[code]
            if code in issues:
                return issues[code]
            if not code and not query:
                return home
            return (parsed.path + ('?' + parsed.query if parsed.query else '') +
                    ('#' + parsed.fragment if parsed.fragment else ''), printed_label or original)
        book = books.get(unquote(parsed.path))
        if book:
            page = (parse_qs(parsed.fragment).get('page') or query.get('page') or [''])[0]
            if page.isdigit() and 1 <= int(page) <= book['pages']:
                number = int(page)
                title = next((v['title'] for v in book.get('pageIndex', []) if v['page'] == number), '')
                label = book['title'] + ' · p. ' + str(number) + (' · ' + title if title else '')
                return ('../../' + href(book['id'].lower(), number), label)
            if not page and not fragment and not query:
                return ('../../pages/' + book['id'].lower() + '/index.html', book['title'] + ' · Contents')
        return fallback
    return resolve


def text_content(pg, resolve_link):
    blocks=[];link_rows=[];seen=set()
    for block in pg.get_text('dict',flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)['blocks']:
        if block.get('type')!=0:continue
        # PDF reading order preserves source tables that occupy multiple columns.
        lines=[]
        for line in block['lines']:
            spans=line['spans'];t=''.join(s['text'] for s in spans).strip()
            if not t:continue
            if t.lower() in ('the grammar logic','seminarschools.com/grammarlogic','seminarschools.com'):continue
            # Original indentation is carried by the source; reflow long text for small screens.
            styled=[]
            for sp in spans:
                v=e(sp['text']);f=sp.get('flags',0)
                if f&16:v='<b>'+v+'</b>'
                if f&2:v='<i>'+v+'</i>'
                styled.append(v)
            lines.append((line['bbox'],t,''.join(styled).strip()))
        if lines:blocks.append((lines,'<p>'+ ' '.join(x[2] for x in lines)+'</p>'))
    for l in pg.get_links():
        u=safe_href(l.get('uri')); 
        if not u or u in seen:continue
        seen.add(u);rect=l.get('from');s=' '.join(pg.get_textbox(rect+(-1,-1,1,1)).split()) if rect is not None else ''
        s=re.split(r'https?://',s,maxsplit=1)[0].strip()
        target,label=resolve_link(u,s if 3 <= len(s) <= 150 else '')
        link_rows.append('<li><a href="'+e(target,quote=True)+'" data-pdf-url="'+e(u,quote=True)+'">'+e(label)+'</a></li>')
    return reflow_numbered_rows(blocks,pg.rect.width),link_rows
def main(public, issue, books):
    cat=json.loads((public/'catalog.json').read_text())
    resolve_link=catalogue_link_targets(cat)
    units={r['code']:r for r in cat['issues']};order=[r['code'] for r in cat['issues']];stage={v['id']:(n,v['title']) for n,v in enumerate(cat['progression'],1)}
    docs=[]
    for f in [issue,books]:docs.extend(json.loads((f/'pages.json').read_text())['documents'])
    assert len({d['id'] for d in docs})==len(docs)
    idx={d['id']:d for d in docs};bookcodes={b['id'].lower():b for b in cat['books']}
    mini=[];total=0
    for docid in order+[b['id'].lower() for b in cat['books']]:
        d=idx[docid];isissue=docid in units;pages=d['pages'];from_dir=issue if isissue else books
        assert [x['number'] for x in pages]==list(range(1,len(pages)+1))
        out=public/'pages'/docid;out.mkdir(parents=True,exist_ok=True)
        name=units[docid]['title'] if isissue else d['title']
        full='modules/'+docid+'.pdf' if isissue else bookcodes[docid]['path']
        group=stage[units[docid]['stage']] if isissue else None
        back=('../../#'+units[docid]['stage'],'Stage '+str(group[0])+' · '+group[1]) if isissue else ('../../#books','Books')
        uniturl= '../../#'+docid if isissue else '../../#books'
        opts=[]
        if isissue:
            pos=order.index(docid);prevdoc=order[pos-1] if pos else '';nextdoc=order[pos+1] if pos+1<len(order) else ''
        else:prevdoc=nextdoc=''
        for i,page in enumerate(pages):
            num=page['number'];p=sprintf=f'{num:03d}';stem=p+'.pdf'
            src=from_dir/'pages'/docid/stem;one=out/stem;shutil.copy2(src,one)
            with fitz.open(one) as pdf:
                assert len(pdf)==1,src
                excerpt,links=text_content(pdf[0],resolve_link);width,height=pdf[0].rect.width,pdf[0].rect.height
            if not isissue:
                desc=page.get('title') or name
                role='Instructor reference' if page.get('audience') in ('instructor','instructor-only','teacher','instructor_only','instructor-reference') or docid=='egv-key' or any(a<=num<=b for a,b in bookcodes[docid].get('instructorOnlyPages',[])) else 'Book page'
            else:
                desc=name;role='Worksheet' if i==0 or re.search('work|practice|exercise',str(page.get('role','')),re.I) else 'Source links'
            title=desc if not isissue else name;sub= (' · '+name) if not isissue and bare(title)!=bare(name) else ''
            folio=role+' · '+str(num)+' of '+str(len(pages))+sub
            action=pager(docid,i,pages,prevdoc,nextdoc,len(idx[prevdoc]['pages']) if prevdoc else 0)
            tools=('<div class="tools"><a id="original-page" href="'+stem+'">Open page PDF</a>'
                   '<a href="'+stem+'" download="'+e(docid)+'-p'+p+'.pdf">Download page</a><button id="print-page" type="button" hidden>Print this page</button></div>')
            top=head(str(title)+' · Page '+str(num),href(docid,num))+('<main><p class="crumb"><a href="'+back[0]+'">'+e(back[1])+'</a></p><h1>'+rich(title)+'</h1><p class="folio">'+e(folio)+'</p><div class="controls">'+action+tools+'</div>')
            body=('<div class="modes" id="modes" hidden><button id="layout" type="button" aria-pressed="false">Worksheet layout</button><button id="text-view" type="button" aria-pressed="true">Read as text</button></div>'
                  '<p class="status" id="reader-status" role="status"></p><div class="sheet"><div id="paper" class="paper" hidden>'
                  '<canvas id="facsimile" role="img" aria-label="'+e(bare(title)+' · page '+str(num),quote=True)+'"></canvas><div id="links" class="link-layer"></div></div>'
                  '<article class="reflow" id="page-text" aria-label="Page text">'+excerpt+'</article></div>')
            if links:body+='<details class="resource-links"><summary>Links on this page</summary><ul>'+''.join(links)+'</ul></details>'
            bottom='<div class="bottom">'+action+'<p><a href="../../'+full+'">Complete PDF</a>'
            if isissue:bottom+=' · <a href="'+uniturl+'">Activities for this issue</a>'
            if isissue and nextdoc and i==0:bottom+=' · <a href="'+short_link(docid,nextdoc,1)+'">Next module</a>'
            bottom+='</p></div></main><script type="module" src="../../reader/reader.mjs"></script>'+tail()
            (out/(p+'.html')).write_text(top+body+bottom,encoding='utf-8',newline='\n')
            opts.append('<li><a href="'+p+'.html">'+e(bare(page.get('title') or role))+'</a> <span class="instructor">'+e(role)+'</span></li>')
        contents=head(name+' · Contents','pages/'+docid+'/index.html')+'<main><p class="crumb"><a href="'+back[0]+'">'+e(back[1])+'</a></p><h1>'+rich(name)+'</h1><p>'+str(len(pages))+' pages · <a href="../../'+full+'">Complete PDF</a></p><ol class="page-index">'+''.join(opts)+'</ol></main>'+tail()
        (out/'index.html').write_text(contents,encoding='utf-8',newline='\n')
        mini.append({'id':docid,'title':name,'count':len(pages),'pages':[{'number':p['number'],'title':bare(p.get('title','')),'role':p.get('role',''),'html':href(docid,p['number']),'pdf':href(docid,p['number']).replace('.html','.pdf')} for p in pages]});total+=len(pages)
    (public/'pages'/'index.json').write_text(json.dumps({'documents':mini,'pages':total},ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8',newline='\n')
    print(len(docs),'documents and',total,'single-page readers')
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('public',type=Path);parser.add_argument('issue',type=Path);parser.add_argument('books',type=Path);args=parser.parse_args();main(args.public,args.issue,args.books)
