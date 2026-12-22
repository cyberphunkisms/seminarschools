"""Check the pre-reading PDF set independently against its JSON source.

python -B verify_handouts.py JSON_PATH OUTPUT_DIR [INVENTORY_PATH]
"""
from collections import Counter
import hashlib
import itertools
import json
from pathlib import Path
import re
import sys
import unicodedata

import pymupdf as fitz
from PIL import Image
import zxingcpp

BASE='https://seminarschools.com/modules/'
CODES='ESLDO ENG2D ENG2P ENG3U ENG3C ENG3E ENG4U ENG4C ENG4E'.split()
BOOKS={'p':('lifeofpi','Life of Pi'),'k':('klara','Klara and the Sun')}
DPI=(144,216)
def check(condition,*info):
    if not condition:
        raise ValueError(info)

def normal(text):
    return ''.join(ch for ch in unicodedata.normalize('NFKC',text).lower() if ch.isalnum())

def require(text,fragment,filename):
    check(normal(fragment) in normal(text),filename,'missing',fragment)

def qr(page,x,y,url,filename):
    region=fitz.Rect(x-6,y-6,x+42,y+42)
    check(any(a.get('uri')==url and a['from'].contains(region) for a in page.get_links()),filename,'QR link',url)
    for dpi in DPI:
        p=page.get_pixmap(dpi=dpi,colorspace=fitz.csGRAY)
        image=Image.frombytes('L',(p.width,p.height),p.samples)
        image=image.crop(tuple(round(x*dpi/72) for x in region))
        match=zxingcpp.read_barcode(image,formats=zxingcpp.BarcodeFormat.QRCode)
        check(match and match.text==url,filename,dpi,'QR',url,match and match.text)

def check_layout(pg, name):
    check(pg.rect==fitz.Rect(0,0,612,792),name,pg.number,'paper')
    for word in pg.get_text('words'):
        check(fitz.Rect(25,18,587,770).contains(fitz.Rect(word[:4])),name,'margin',word[:5])
    text=[(fitz.Rect(s['bbox']),s['text']) for block in pg.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks']
          for line in block.get('lines',[]) for s in line['spans'] if s['text'].strip()]
    for (r1,t1),(r2,t2) in itertools.combinations(text,2):
        overlap=r1 & r2
        check(overlap.width<1 or overlap.height < .24*min(r1.height,r2.height),name,pg.number,'text overlap',t1,t2)
    for img in pg.get_image_info():
        r1=fitz.Rect(img['bbox'])
        check(pg.rect.contains(r1),name,pg.number,'image bounds',r1)
        for r2,t2 in text:
            check(not r1.intersects(r2),name,pg.number,'text on image',t2)
    annotations=pg.get_links()
    for link in annotations:
        check(pg.rect.contains(link['from']),name,'link bounds')
        check(link.get('uri','').startswith('https://'),name,'external links only',link)
    for a,c in itertools.combinations(annotations,2):
        check(not a['from'].intersects(c['from']),name,'overlap',a,c)
    return [link['uri'] for link in annotations]

def one(data,path,b,code):
    item=data[b]
    name=path.name
    slug,book=BOOKS[b]
    all_levels=code=='complete'
    scope='All levels' if all_levels else code
    site='seminarschools.com/'+slug
    root='https://'+site+'/'
    suffix='' if all_levels else code.lower()+'/'
    invite=root+suffix
    seminar=root+'start/'+suffix
    expected=7 if all_levels else 2
    with fitz.open(path) as pdf:
        check(len(pdf)==len(pdf.get_toc())==expected,name,'pages')
        check(pdf.metadata['author']=='Seminar Schools' and book in pdf.metadata['title'] and
              scope in pdf.metadata['title'],name,'metadata')
        check(pdf.xref_get_key(pdf.pdf_catalog(),'StructTreeRoot')[0]=='xref',name,'tagged')
        alts=[pdf.xref_get_key(i,'Alt')[1] for i in range(1,pdf.xref_length())]
        check(all(i in alts for i in ('Seminar Schools',item['alt'],*[a['alt'] for a in item['plates']])),name,'art description')
        info=pdf[0].get_image_info(hashes=True)
        check(len(info)==len(set(i['digest'] for i in info))==5,name,'missing or repeated image or seal')
        texts=[page.get_text() for page in pdf]
        txt='\n'.join(texts)
        check(not re.search(r'\bXP\b|://|www\.|/workspace/|127\.0\.0\.1|localhost|\ufffd|[?&]\w+=|\bQR\b',txt,flags=re.I),name,'copy')
        for i,text in enumerate(texts):
            url=seminar if i==expected-1 else invite
            label=url[8:-1]
            check([line for line in text.splitlines() if '.com' in line]==[label],name,i,'printed address')
            require(text,scope,name)
            require(text,book,name)
            printed=pdf[i].search_for(label)
            check(len(printed)==1 and any(a['uri']==url and a['from'].contains(printed[0]) for a in pdf[i].get_links()),name,i,'address does not link to correct class')
        for key in ('change','credit','source'):
            require(texts[0],item[key],name)
        if all_levels:
            for key in ('title','lead','task'):
                require(texts[0],item[key],name)
        for plate in item['plates']:
            for key in ('title','credit','ask'):
                require(texts[0],plate[key],name)
        for key in ('make','easier','harder','return','rethink'):
            require(texts[-1],item[key],name)
        for label in ('Save for your essay','A place to begin','A harder question','Find more modules','Start '+book,'First seminar · '+scope,'paper notebook','teacher','work from the pictures on paper'):
            require(texts[-1],label,name)
        for phrase in item['notebook']:
            require(texts[-1],phrase,name)
        urls=Counter([item['url'],item['url'],BASE,seminar,seminar]+[invite]*(2*(expected-1)))
        for p in item['plates']:
            urls.update([p['url'],p['url']])
        if item.get('recordUrl'):
            urls.update([item['recordUrl']])
        body=[]
        for page in pdf:
            spans=[s for block in page.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks'] for line in block.get('lines',[]) for s in line['spans']]
            body.append(normal(''.join(s['text'] for s in spans if s['size']>=10.49)))
        check(len(item['questions'])==10 and {q['code'] for q in item['questions']}=={'own',*CODES},name,'choices')
        for field in ('lead','task','evidence'):
            check(len({normal(q['opening'][field]) for q in item['questions']})==10,name,'repeated',field)
        for i,q in enumerate(item['questions']):
            selected=all_levels or q['code']==scope
            open_page=1+i//2 if all_levels else 0
            qpage=1+i//2 if all_levels else 1
            intro=q['opening']
            quote=intro['quote']
            for record,key,index in ((intro,'lead',open_page),(intro,'task',open_page),(intro,'evidence',open_page),(q,'text',qpage),(q,'further',qpage)):
                prompt=normal(record[key])
                check(normal(txt).count(prompt)==int(selected),name,q['code'],key,'scope')
                if selected:
                    check(prompt in body[index],name,q['code'],key,'body size or page')
            if not selected:
                continue
            check(body[qpage].index(normal(q['text']))<body[qpage].index(normal(q['further'])),name,'question order')
            require(texts[open_page],intro['title'],name)
            require(body[qpage],intro['support'],name)
            for k in ('text','ask'):
                require(body[qpage],quote[k],name)
            require(texts[qpage],quote['by'],name)
            urls.update([quote['url']])
            check(any(a['uri']==quote['url'] and normal(quote['by']) in normal(pdf[qpage].get_textbox(a['from']))
                      for a in pdf[qpage].get_links()),name,'quotation credit link',q['code'])
            if q['url']:
                require(texts[qpage],q['code']+q['ref'],name)
                urls.update([q['url']])
            if all_levels:
                branch=root+q['code'].lower()+'/'
                urls.update([branch])
                check(any(a['uri']==branch and normal(intro['title']) in normal(pdf[qpage].get_textbox(a['from']))
                          for a in pdf[qpage].get_links()),name,'course mismatch',q['code'])
        found=Counter(url for pg in pdf for url in check_layout(pg,name))
        check(found==urls,name,'links',found-urls,urls-found)
        for i in range(expected-1):
            qr(pdf[i],520,702,invite,name)
        qr(pdf[-1],248,680,seminar,name)
        qr(pdf[-1],518,680,BASE,name)
        decoded=[invite]*(expected-1)+[seminar,BASE]
        return {'file':name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                'pages':len(pdf),'link_annotations':sum(found.values()),'qr':decoded}

def verify(json_path,folder,inventory=None):
    data=json.loads(json_path.read_text(encoding='utf-8'))
    expected={f'{b}-invite-{code}.pdf':(b,code) for b in BOOKS for code in ['complete',*CODES]}
    actual={f.name for f in folder.glob('[pk]-invite-*.pdf')}
    check(actual==set(expected),'inventory',actual.symmetric_difference(expected))
    files=[one(data,folder/name,b,code) for name,(b,code) in sorted(expected.items())]
    symbols=sum(len(f['qr']) for f in files)
    summary={'files':len(files),'pages':sum(f['pages'] for f in files),'bytes':sum(f['bytes'] for f in files),
             'external_link_annotations':sum(f['link_annotations'] for f in files),'qr_symbols':symbols,
             'dpi':DPI,'successful_scans':symbols*len(DPI)}
    print(json.dumps(summary))
    if inventory:
        inventory.write_text(json.dumps({'summary':summary,'files':files},indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    verify(*map(Path,sys.argv[1:]))
