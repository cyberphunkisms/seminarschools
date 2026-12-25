#!/usr/bin/env python3
"""Prove the final native BB print aliases preserve the original interactive
character sheets even though each final PDF has its own notebook return link.

The earlier pre-publisher alias-byte check remains mandatory. Here check the
incremental source prefix, unchanged text, field data/appearance and correctly
scaled links and widgets, then independently decode both final QR destinations.
No student data is loaded, written, submitted or scored.
"""
from pathlib import Path
import argparse
import json
import re
import pymupdf
from PIL import Image
from pypdf import PdfReader
import zxingcpp

SAVE_ID=re.compile(rb'(\ntrailer\s*<<[^<>]*?/ID\s*\[\s*<[0-9A-Fa-f]{32}>\s*<)[0-9A-Fa-f]{32}(>\s*\][^<>]*>>\s*startxref\s*\d+\s*%%EOF)')
def normalize(b):return SAVE_ID.sub(rb'\g<1>'+b'0'*32+rb'\g<2>',b)
BASE='https://seminarschools.com/bookwormcard/'
PREFIX='https://seminarschools.com/modules/print/#'
SCALE=718/792
X=(612-612*SCALE)/2
def moved(rect,page):
    return tuple(rect) if page==1 else (rect[0]*SCALE+X,rect[1]*SCALE,rect[2]*SCALE+X,rect[3]*SCALE)
def close(a,b):
    return all(abs(float(x)-float(y))<0.004 for x,y in zip(a,b)) and len(a)==len(b)
def barcodes(page,rect,dpi):
    pix=page.get_pixmap(matrix=pymupdf.Matrix(dpi/72,dpi/72),clip=pymupdf.Rect(rect),alpha=False)
    return [r.text for r in zxingcpp.read_barcodes(Image.frombytes('RGB',(pix.width,pix.height),pix.samples))]
def fields(reader):
    return {key:{name:str(row.get(name,'')) for name in ('/FT','/T','/TU','/Ff','/V','/DV','/Opt')} for key,row in reader.get_fields().items()}
def widgets(reader,i):
    return {str(a['/T']):a for ref in reader.pages[i].get('/Annots',[]) if (a:=ref.get_object()).get('/Subtype')=='/Widget'}
def verify(root):
    public=root/'public'
    book_root=Path('bookwormcard/pdf')
    book_file=public/'modules/print/books.js'
    book_table=json.loads(book_file.read_text().removeprefix('const books = ').rstrip().removesuffix(';'))
    rows=[]
    for key,filename,title in [('card','bookwormcard.pdf','CHARACTER CARD'),('more','bookwormcard-more.pdf','EXTRA CHARACTER PAGES')]:
        rel=book_root/filename;original=root/rel;final=public/rel
        source=original.read_bytes();target=final.read_bytes()
        assert normalize(source)==normalize(target[:len(source)]),f'{key}: original PDF objects changed'
        assert book_table[key]['file']=='/'+rel.as_posix() and book_table[key]['count']==22,f'{key}: return route drifted'
        src,got=PdfReader(original),PdfReader(final)
        assert fields(src)==fields(got) and len(fields(got))==56,f'{key}: field values changed'
        qr=0;widget_count=0
        with pymupdf.open(original) as old,pymupdf.open(final) as new:
            assert len(old)==len(new)==22 and old.metadata==new.metadata
            for i,(p,q) in enumerate(zip(old,new)):
                n=i+1
                assert p.rect==q.rect
                original_text=p.get_text();text=q.get_text()
                if n==1:
                    assert text==original_text
                    assert q.get_pixmap().samples==p.get_pixmap().samples
                    expected=BASE;crop=[517,28,597,119]
                else:
                    expected=PREFIX+key+'/'+str(n);crop=[516,722,572,778]
                    assert text.startswith(original_text),f'{key}/{n}: original text changed'
                    footer=text[len(original_text):].splitlines()
                    assert len(footer)==3 and footer[0]==f'BOOKWORM BURROWS   /   {title}   /   {n}' and footer[2]==expected.removeprefix('https://')
                    assert footer[1] in ('Draw a line from a detail here to a moment in your adventure.',
                        'Trace the edge of this page. What could cross it with you?',
                        'What part of this sheet should travel into your next adventure?',
                        'Point to one detail. How would a stranger recognise your character?')
                before_widgets=widgets(src,i);after_widgets=widgets(got,i)
                assert before_widgets.keys()==after_widgets.keys()
                old_w={w.field_name:w for w in p.widgets()};new_w={w.field_name:w for w in q.widgets()}
                assert old_w.keys()==new_w.keys()==before_widgets.keys()
                for name,ow in old_w.items():
                    nw=new_w[name];oa=before_widgets[name];na=after_widgets[name]
                    assert close(moved(ow.rect,n),nw.rect),f'{key}/{n}: field {name} geometry changed'
                    assert oa['/AP']['/N'].get_object().get_data()==na['/AP']['/N'].get_object().get_data()
                    for tag in ('/T','/TU','/Ff','/V','/DV','/StructParent','/AS','/MK'):
                        assert str(oa.get(tag,''))==str(na.get(tag,'')),(key,n,name,tag)
                    if n>1: assert nw.rect.y1<722
                    widget_count+=1
                actual=q.get_links()
                for link in p.get_links():
                    assert any(m.get('uri')==link.get('uri') and close(moved(link['from'],n),m['from']) for m in actual),(key,n,'older link lost')
                if n>1:
                    added=[x for x in actual if x.get('uri')==expected]
                    assert len(added)==2 and any(close(x['from'],crop) for x in added),(key,n,'exact footer link missing')
                for dpi in (144,288):
                    assert barcodes(q,crop,dpi)==[expected],(key,n,dpi,'wrong or unreadable QR')
                    qr+=1
        assert widget_count==56
        rows.append({'edition':key,'pages':22,'widgets':widget_count,'qr_decodes':qr})
    assert normalize((root/book_root/'bookwormcard.pdf').read_bytes())==normalize((root/book_root/'bookwormcard-more.pdf').read_bytes())
    return rows

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('root',nargs='?',default=str(Path(__file__).resolve().parents[1]))
    args=parser.parse_args()
    print('Final native BB print integrity passed:',json.dumps(verify(Path(args.root).resolve())))
