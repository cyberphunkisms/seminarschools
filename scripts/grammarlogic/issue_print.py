"""Select issue activities and preserve the page layout of the published worksheets."""
import re
from urllib.parse import urljoin, urlsplit

import issue_layout as brand

WIDTH = brand.RIGHT - brand.LEFT

# These issues rely mainly on book activities. Prefer the lesson whose exercise
# actually addresses the issue, even when the lesson is also cross-listed elsewhere.
BOOK_FOCUS = {
    'VERB-LINK':'GL1-44', 'VERB-HAVE-PART':'GL1-34', 'VERB-AUX-CHAIN':'GL2-1102',
    'VERB-COMP-PERCEPTION':'GL1-57', 'TIME-PAST':'GL1-51', 'TIME-DURATION':'GL1-52',
    'TIME-FUTURE':'GL1-53', 'CLAUSE-TIME':'GL1-67', 'CLAUSE-CAUSE':'GL1-66',
    'CLAUSE-CONTENT':'GL2-1301', 'CLAUSE-WISH':'GL2-1206', 'CLAUSE-INVERSION':'GL2-1311',
    'CLAUSE-SUBSTITUTION':'GL2-1313', 'NOUN-MEASURE':'GL1-79',
    'PRON-POSSESSIVE':'GL1-42', 'WORD-AFFIX':'GL2-1217', 'WORD-PHRASAL':'GL1-63',
    'EDIT-MIXED':'GL1-80', 'TEXT-ANALYSIS':'GL2-1404', 'ACADEMIC-CERTAINTY':'GL2-1403',
    'TEXT-DEFINITION':'GL2-1405', 'TEXT-REGISTER':'GL2-1406', 'TEXT-ATTRIBUTION':'GL2-1409',
}
NEEDS_CONTEXT = re.compile(
    r'\b(?:the (?:underlined|bolded|highlighted|circled|italicized) (?:word|phrase|part|text|sentence)|'
    r'(?:in|at|from|refer to|look at|as shown in) the (?:photo(?:graph)?|illustration|image|picture|drawing|'
    r'diagram|word bank|chart|table|passage) (?:above|below|on|provided|shown)|'
    r'(?:previous|preceding) (?:item|exercise|activity|passage|section)|listen to the (?:audio|recording)|'
    r'answer key|teacher.s (?:edition|notes))\b', re.I)
KEY = re.compile(r'\b(?:answer[- ]keys?|teacher.s (?:guide|edition|key)|solutions manual)\b', re.I)
BOOK = 'Original book section'

def clean(value):
    return str(value or '').strip()

def words(record):
    return ' '.join([clean(record.get(k)) for k in ('title','directions','rule','model')] + record['items'])

def printable(a):
    if not a.get('items') or not all(isinstance(s,str) and s.strip() for s in a['items']):
        return False
    if a.get('section_context') or NEEDS_CONTEXT.search(words(a)):
        return False
    return len(a['items']) <= 14 and all(len(s) <= 850 for s in a['items'])

def phase(a):
    if a['series'] == BOOK:
        return {'A':0,'B':1,'C':2}.get(a['id'][-1],1)
    s=a['action'].casefold()
    if 'independent' in s or 'compose' in s: return 2
    if any(v in s for v in ('repair','revise','transform','build','edit','revisit')): return 1
    return 0

def selection(issue, acts):
    code=issue['code']
    candidates=[acts[k] for k in issue.get('activities',[]) if k in acts and printable(acts[k])]
    def score(a):
        primary = a['issues'][0] == code
        local = a.get('series','')
        preferred_book = BOOK_FOCUS.get(code) in a.get('lessons',[]) and local==BOOK
        if preferred_book: return 95
        if primary and local=='Catalogue extension': return 100
        if primary and local=='Five-activity sets': return 85
        if primary and local=='Numbered practice modules': return 82
        if primary and local=='Issue module practices': return 77
        if primary and local not in (BOOK,'Spaced practice'): return 72
        if local==BOOK and primary: return 63
        if local==BOOK: return 59
        if local=='Spaced practice': return 38
        return 48
    ranked=sorted(candidates,key=score,reverse=True)
    picked=[]
    for group in (0,1,2):
        same=[a for a in ranked if phase(a)==group]
        if same: picked.append(same[0])
    # A newly authored issue can have just one task, or several tasks of the same kind.
    for a in ranked:
        if len(picked)>=3: break
        if a not in picked: picked.append(a)
    return picked

def selected_items(a):
    items=a['items']
    # Keep original item numbers visible for a book excerpt. Compact native activities are complete.
    if a['series']==BOOK and len(items)>4:
        return items[:4]
    return items

def source_kind(r):
    uri=r['url'].lower()
    typ=r['type'].casefold()
    parsed=urlsplit(uri)
    if ('.pdf' in parsed.path or parsed.path.rstrip('/').endswith(('/pdf','/download'))
            or re.search(r'(?:^|&)type=pdf(?:&|$)',parsed.query)):
        return 'Printable PDF'
    if typ=='interactive' or 'interactive' in r['title'].casefold():
        return 'Interactive practice'
    if typ in ('pdf','linked_pdf','included_pdf','publisher_pdf','print link','web worksheet','linked_worksheet'):
        return 'Web worksheet'
    if typ=='reference': return 'Publisher reference'
    return 'Online practice'

def source_rows(issue, picked, resources, books):
    issue_rows=[resources[k] for k in issue.get('resources',[]) if k in resources]
    bookrows={r['code']:r for r in issue_rows if r['url'].startswith('books/') and r['type'] in ('lesson','reference')}
    # When older practice records only named a parent lesson, resolve that permanent code too.
    for a in picked:
        for k in a.get('lessons',[]):
            if k in resources and resources[k]['url'].startswith('books/'):
                bookrows[k]=resources[k]
    priority=list(dict.fromkeys([k for a in picked for k in a.get('lessons',[])]+list(bookrows)))
    output=[]
    seen=set()
    def add(kind,r,addr):
        if addr in seen: return
        seen.add(addr)
        output.append(dict(kind=kind,code=r['code'],title=r['title'],url=addr))
    def book_ok(r):
        parts=urlsplit(r['url'])
        book=books.get(parts.path)
        if not book or book.get('audience') in ('instructor','teacher'): return False
        m=re.fullmatch(r'page=(\d+)',parts.fragment)
        if not m: return False
        page=int(m[1])
        return 1<=page<=book['pages'] and not any(low<=page<=high for low,high in book.get('instructorOnlyPages',[]))
    for k in priority:
        r=bookrows.get(k)
        if r and book_ok(r):
            add('Book lesson',r,urljoin(brand.URL,r['url']))
            if len(output)>=4: break
    # All distinct registered publisher destinations are printed, not just one link per publisher.
    external=[r for r in issue_rows if urlsplit(r['url']).scheme in ('http','https') and
              urlsplit(r['url']).hostname and not KEY.search(r['title']+' '+urlsplit(r['url']).path)]
    order={'Printable PDF':0,'Interactive practice':1,'Online practice':2,'Web worksheet':3,'Publisher reference':4}
    # Keep the established page of this credited worksheet when its publisher uses
    # its Czech name. The neutral key preserves older page-specific citations.
    print_sort = {'GLX-36EF176704': 'Central European connector worksheet'}
    for r in sorted(external, key=lambda row: (order[source_kind(row)],
                    print_sort.get(row['code'], row['title']).casefold())):
        add(source_kind(r),r,r['url'])
    return output

def note(picked,lesson_index):
    if not picked: return ('','')
    # A worked example belongs to its own rule. For book-only issues, take the first original rule paragraph.
    for a in picked:
        if a.get('rule') and len(a['rule'])<=420:
            return clean(a['rule']),clean(a.get('model'))
    for a in picked:
        for k in a.get('lessons',[]):
            for s in lesson_index.get(k,{}).get('sections',[]):
                paras=s.get('paragraphs') or []
                if s.get('kind')=='rule' and paras and 10<=len(paras[0])<=360:
                    return paras[0],''
    return ('','')

def para(value,width=WIDTH,size=11,lead=13,face='C',color=None):
    return brand.textop(brand.rich(value),width,size,lead,face,color or brand.INK)[0]

def draw(c,p,x,y):
    p.drawOn(c,x,y-p.height)
    return y-p.height

def lines_of_url(url,width):
    # Keep the exact URL, including escapes and fragments, when a printed line wraps.
    if brand.pdfmetrics.stringWidth(url,'C',9.1)<=width: return [url]
    chunks=[]
    while url:
        if brand.pdfmetrics.stringWidth(url,'C',9.1)<=width:
            chunks.append(url)
            break
        n=1
        while n<len(url) and brand.pdfmetrics.stringWidth(url[:n+1],'C',9.1)<=width: n+=1
        punct=[m.end() for m in re.finditer(r'[/_?=&.#%-]',url[:n]) if m.end()>=n*.55]
        split=punct[-1] if punct else n
        chunks.append(url[:split]);url=url[split:]
    return chunks

def draw_uri(c,url,x,y,width):
    c.setFillColor(brand.NAVY);c.setFont('C',9.1)
    for text in lines_of_url(url,width):
        c.drawString(x,y-8.4,text);s=brand.pdfmetrics.stringWidth(text,'C',9.1)
        c.linkURL(url,(x,y-10,x+s,y+1),relative=0)
        y-=11.2
    return y

def heading(c,issue,section,context,page):
    brand.footer(c,page,context)
    c.setFillColor(brand.GREY);c.setFont('CB',10);c.drawString(brand.LEFT,765,'THE GRAMMAR LOGIC')
    c.setFont('C',10);c.drawRightString(brand.RIGHT,765,section)
    y=brand.TOP
    y=draw(c,para(issue['title'],size=19,lead=21,face='CB',color=brand.NAVY),brand.LEFT,y)-4
    c.setFillColor(brand.GREY);c.setFont('CB',9.2);c.drawString(brand.LEFT,y-8.4,issue['code'])
    c.setStrokeColor(brand.NAVY);c.setLineWidth(.65);c.line(brand.LEFT,y-15,brand.RIGHT,y-15)
    return y-23

def group(a):
    number=a['id']
    its=selected_items(a)
    h=[]
    # Keep the exercise title searchable by its permanent activity ID.
    head=a['title']
    h.append(('p',para(head,WIDTH-23,13,15,'CB',brand.NAVY)))
    lab=number+'   ·   '+a['action']
    if len(its)<len(a['items']):lab+=f'   ·   Items 1–{len(its)} of {len(a["items"])}'
    h.append(('p',para(lab,WIDTH-23,9,10.5,'CB',brand.GREY)))
    h.append(('p',para(a['directions'],WIDTH-23,11.1,13.3)))
    for itemn,item in enumerate(its,1):
        text=re.sub(r'^\s*\d+[.)]\s+','',item)
        h.append(('p',para(f'{itemn}.  '+text,WIDTH-24,11,13.3)))
    # Include ruled space even for a choose/identify activity when the page has room.
    raw=dict(a,items=its)
    count=brand.min_lines(raw,0)
    if a['series']==BOOK and a['id'].endswith('-C'): count=max(count,len(its))
    if phase(a)==2 and a['series']!=BOOK: count=max(3,count)
    h.append(('lines',max(1,min(count,9))))
    return h

def block_height(g):
    return sum(16.5*v if k=='lines' else v.height+1.4 for k,v in g)+12

def pupil_page(c,record,context,page,picked,first,ru,model):
    y=heading(c,record,'Issue print selection',context,page)
    if first:
        y=draw_uri(c,brand.URL+'#'+record['code'],brand.LEFT,y,WIDTH)-5
        if ru or model:
            val=('Rule   '+ru if ru else '')+('\nExample   '+ model if model else '')
            paragraphs=[para(s,WIDTH-16,10.8,12.8) for s in val.strip().splitlines()]
            ht=sum(p.height for p in paragraphs)+10
            c.setFillColor(brand.PALE);c.roundRect(brand.LEFT,y-ht,WIDTH,ht,2,fill=1,stroke=0)
            yy=y-5
            for p in paragraphs: yy=draw(c,p,brand.LEFT+8,yy)
            y-=ht+8
    chunks=[]
    while picked:
        a,parts=picked[0];h=block_height(parts)
        if y-sum(block_height(p) for _,p in chunks)-h < brand.BOTTOM and chunks: break
        if y-h<brand.BOTTOM:
            # Tall, multi-item editorial additions are available from the catalogue by permanent code.
            # A large task can occupy additional pages with its original item numbering intact.
            room=y-brand.BOTTOM-26
            need=0;cut=0
            for j,(kind,val) in enumerate(parts):
                size=val*16.5 if kind=='lines' else val.height+1.4
                if need+size>room:break
                need+=size;cut=j+1
            if cut<=3: raise ValueError(f'Activity instruction exceeds one page: {a["id"]}')
            chunks.append((a,parts[:cut]))
            remain=parts[cut:]
            if remain:
                resume=[('p',para(a['title']+' · continued',WIDTH-23,13,15,'CB',brand.NAVY)),
                        ('p',para(a['id'],WIDTH-23,9,10.5,'CB',brand.GREY))]
                picked[0]=(a,resume+remain)
            else: picked.pop(0)
            break
        chunks.append(picked.pop(0))
    used=sum(block_height(g) for _,g in chunks)
    indices=[i for i,(_,parts) in enumerate(chunks) if parts[-1][0]=='lines']
    spare=int(max(0,y-brand.BOTTOM-used-3)//16.5)
    extra={k:0 for k in indices}
    if indices:
        for n in range(spare):extra[indices[n%len(indices)]]+=1
    for j,(a,parts) in enumerate(chunks):
        c.setFillColor(brand.NAVY);c.rect(brand.LEFT,y-12,12,12,fill=1,stroke=0)
        c.setFont('CB',8.3);c.setFillColor(brand.colors.white)
        c.drawCentredString(brand.LEFT+6,y-9,str(j+1))
        c.linkURL(brand.URL+'#'+a['id'],(brand.LEFT,y-15,brand.LEFT+18,y+1),relative=0)
        for typ,v in parts:
            if typ=='p': y=draw(c,v,brand.LEFT+20,y)-1.4
            else:
                c.setStrokeColor(brand.RULE);c.setLineWidth(.4)
                for _ in range(v+extra.get(j,0)):
                    c.line(brand.LEFT+20,y-12,brand.RIGHT,y-12);y-=16.5
        y-=12
    if y<brand.BOTTOM-.2: raise ValueError(f'Page overflow in {record["code"]}')
    c.showPage()

def source_pages(c,record,rows,context,page):
    remaining=list(rows)
    while True:
        y=heading(c,record,'Book and publisher sources',context,page)
        y=draw(c,para('Complete activity list and source index',size=11.7,lead=14,face='CB',color=brand.NAVY),brand.LEFT,y)
        y=draw_uri(c,brand.URL+'#'+record['code'],brand.LEFT,y-2,WIDTH)-10
        page_start=len(remaining)
        while remaining:
            r=remaining[0]
            p=para(r['title'],WIDTH,11.5,13.4,'CB')
            lab=para(r['kind']+'   ·   '+r['code'],WIDTH,9,10.5,'CB',brand.GREY)
            url=r['url'];nl=len(lines_of_url(url,WIDTH))
            height=p.height+lab.height+nl*11.2+11
            if y-height<brand.BOTTOM:
                if len(remaining)==page_start:
                    raise ValueError('Source title or address exceeds one page: '+r['code'])
                break
            remaining.pop(0)
            y=draw(c,lab,brand.LEFT,y)
            y=draw(c,p,brand.LEFT,y)-1.5
            y=draw_uri(c,url,brand.LEFT,y,WIDTH)-9.5
        c.showPage()
        if not remaining: return
        page+=1

