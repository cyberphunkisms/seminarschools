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
BOOKS={'p':('life-of-pi','p12','Life of Pi'),'k':('klara-and-the-sun','k01','Klara and the Sun')}
DPI=(144,216)
def check(condition,*info):
    if not condition:
        raise ValueError(info)

def normal(text):
    return ''.join(ch for ch in unicodedata.normalize('NFKC',text).lower() if ch.isalnum())

def require(text,fragment,filename):
    check(normal(fragment) in normal(text),filename,'missing',fragment)

def qr(page,x,y,url,filename):
    region=fitz.Rect(x-6,y-6,x+50,y+50)
    check(any(a.get('uri')==url and a['from'].contains(region) for a in page.get_links()),filename,'QR link',url)
    for dpi in DPI:
        p=page.get_pixmap(clip=region,dpi=dpi,colorspace=fitz.csGRAY)
        image=Image.frombytes('L',(p.width,p.height),p.samples)
        match=zxingcpp.read_barcode(image,formats=zxingcpp.BarcodeFormat.QRCode)
        check(match and match.text==url,filename,dpi,'QR',url,match and match.text)

def one(data,path,b,code):
    item=data[b]
    name=path.name
    slug,first,book=BOOKS[b]
    all_levels=code=='complete'
    scope='ENG4U' if all_levels else code
    root=BASE+'novels/'+slug+'/'
    invite=root+'?invite=1&c='+scope+('&all=1' if all_levels else '')
    seminar=root+'?lesson='+first+'&c='+scope
    expected=3 if all_levels else 2
    with fitz.open(path) as pdf:
        check(len(pdf)==len(pdf.get_toc())==expected,name,'pages')
        check(pdf.metadata['author']=='Seminar Schools' and book in pdf.metadata['title'],name,'metadata')
        check(pdf.xref_get_key(pdf.pdf_catalog(),'StructTreeRoot')[0]=='xref',name,'tagged')
        alts=[pdf.xref_get_key(i,'Alt')[1] for i in range(1,pdf.xref_length())]
        check(item['alt'] in alts and 'Seminar Schools' in alts,name,'art description')
        check(len(pdf[0].get_image_info())==2,name,'missing image or seal')
        texts=[page.get_text() for page in pdf]
        txt='\n'.join(texts)
        check(not re.search(r'\bXP\b|file://|/workspace/|127\.0\.0\.1|localhost|\ufffd',txt),name,'copy')
        for key in ('title','lead','task','credit','source'):
            require(texts[0],item[key],name)
        for key in ('make','easier','harder','return'):
            require(texts[-1],item[key],name)
        for label in ('Save for your essay','Try this first','Try a harder question','Find more modules','Start '+book,'First seminar · '+scope):
            require(texts[-1],label,name)
        require(texts[0],invite[8:],name)
        require(texts[0],'All levels' if all_levels else code,name)
        starts=0
        urls=Counter([item['url'],item['url'],invite,invite,BASE,seminar])
        if item.get('recordUrl'):
            urls.update([item['recordUrl']])
        qpage=pdf[1 if all_levels else 0]
        spans=[s for block in qpage.get_text('dict',flags=fitz.TEXTFLAGS_TEXT)['blocks'] for line in block.get('lines',[]) for s in line['spans']]
        body=normal(''.join(s['text'] for s in spans if s['size']>=10.5))
        for q in item['questions']:
            prompt=normal(q['text'])
            selected=all_levels or q['code']==scope
            check((prompt in normal(txt))==selected,name,q['code'],'scope')
            if selected:
                check(prompt in body and body.index(prompt)>=starts,name,q['code'],'body size/order')
                starts=body.index(prompt)+len(prompt)
                if q['url']:
                    require(qpage.get_text(),q['code']+q['ref'],name)
                    urls.update([q['url']])
                if all_levels:
                    urls.update([root+'?invite=1&c='+q['code'] if q['code']!='own' else invite])
        found=Counter()
        for pg in pdf:
            check(pg.rect==fitz.Rect(0,0,612,792),name,pg.number,'paper')
            for word in pg.get_text('words'):
                check(fitz.Rect(25,18,587,770).contains(fitz.Rect(word[:4])),name,'margin',word[:5])
            annotations=pg.get_links()
            for link in annotations:
                check(pg.rect.contains(link['from']),name,'link bounds')
                if 'uri' in link:
                    found.update([link['uri']])
            for a,c in itertools.combinations(annotations,2):
                check(not a['from'].intersects(c['from']),name,'overlap',a,c)
        check(found==urls,name,'links',found-urls,urls-found)
        qr(pdf[0],514,702,invite,name)
        qr(pdf[-1],245,669,BASE,name)
        qr(pdf[-1],515,669,seminar,name)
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
