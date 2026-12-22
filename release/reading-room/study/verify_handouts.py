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
        p=page.get_pixmap(clip=region,dpi=dpi,colorspace=fitz.csGRAY)
        image=Image.frombytes('L',(p.width,p.height),p.samples)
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
    expected=3 if all_levels else 2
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
            check([line for line in text.splitlines() if '.com' in line]==[site],name,i,'printed address')
            require(text,scope,name)
            require(text,book,name)
            printed=pdf[i].search_for(site)
            check(len(printed)==1 and any(a['uri']==invite and a['from'].contains(printed[0]) for a in pdf[i].get_links()),name,i,'address does not link to class')
        for key in ('title','lead','task','change','credit','source'):
            require(texts[0],item[key],name)
        for plate in item['plates']:
            for key in ('title','credit','ask'):
                require(texts[0],plate[key],name)
        for key in ('make','easier','harder','return','rethink'):
            require(texts[-1],item[key],name)
        for label in ('Save for your essay','A place to begin','A harder question','Find more modules','Start '+book,'First seminar · '+scope):
            require(texts[-1],label,name)
        starts=0
        urls=Counter([item['url'],item['url'],BASE,seminar]+[invite]*(expected+1))
        for p in item['plates']:
            urls.update([p['url'],p['url']])
        if item.get('recordUrl'):
            urls.update([item['recordUrl']])
        qpage=pdf[1]
        spans=[s for block in qpage.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks'] for line in block.get('lines',[]) for s in line['spans']]
        body=normal(''.join(s['text'] for s in spans if s['size']>=10.49))
        check(len(item['questions'])==10 and {q['code'] for q in item['questions']}=={'own',*CODES},name,'choices')
        for q in item['questions']:
            selected=all_levels or q['code']==scope
            for key in ('text','further'):
                prompt=normal(q[key])
                check(normal(txt).count(prompt)==int(selected),name,q['code'],key,'scope')
                if selected:
                    check(prompt in body and body.index(prompt)>=starts,name,q['code'],key,'body size/order')
                    starts=body.index(prompt)+len(prompt)
            if selected:
                if q['url']:
                    require(qpage.get_text(),q['code']+q['ref'],name)
                    urls.update([q['url']])
                if all_levels:
                    urls.update([root+q['code'].lower()+'/' if q['code']!='own' else invite])
        found=Counter(url for pg in pdf for url in check_layout(pg,name))
        check(found==urls,name,'links',found-urls,urls-found)
        qr(pdf[0],520,702,invite,name)
        qr(pdf[-1],248,680,seminar,name)
        qr(pdf[-1],518,680,BASE,name)
        return {'file':name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                'pages':len(pdf),'link_annotations':sum(found.values()),'qr':[invite,BASE,seminar]}

def verify(json_path,folder,inventory=None):
    data=json.loads(json_path.read_text(encoding='utf-8'))
    expected={f'{b}-invite-{code}.pdf':(b,code) for b in BOOKS for code in ['complete',*CODES]}
    actual={f.name for f in folder.glob('[pk]-invite-*.pdf')}
    check(actual==set(expected),'inventory',actual.symmetric_difference(expected))
    files=[one(data,folder/name,b,code) for name,(b,code) in sorted(expected.items())]
    summary={'files':len(files),'pages':sum(f['pages'] for f in files),'bytes':sum(f['bytes'] for f in files),
             'external_link_annotations':sum(f['link_annotations'] for f in files),'qr_symbols':3*len(files),
             'dpi':DPI,'successful_scans':3*len(files)*len(DPI)}
    print(json.dumps(summary))
    if inventory:
        inventory.write_text(json.dumps({'summary':summary,'files':files},indent=2)+'\n',encoding='utf-8')

if __name__=='__main__':
    verify(*map(Path,sys.argv[1:]))
