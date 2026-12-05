#!/usr/bin/env python3
"""Decode the actual artwork used by registered browser-print pages."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urljoin,urlsplit,unquote
import argparse,json,sys,base64,io
from PIL import Image
from pdf_qr import BB,HOME,decode,destination

class Links(HTMLParser):
    def __init__(self):super().__init__();self.anchor=None;self.marks=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='a':self.anchor=a
        if tag=='img' and ((self.anchor and (any(c in self.anchor.get('class','') for c in ['ss-print-brand-link','matrix-stamp']) or 'data-bb-qr' in self.anchor)) or 'qr-img' in a.get('class','')):
            self.marks.append(((self.anchor or {}).get('href',''),a.get('src','')))
    def handle_endtag(self,tag):
        if tag=='a':self.anchor=None

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--root',type=Path,default=Path('public'));ap.add_argument('--report',type=Path,default=Path('print-qr-assets-report.json'));a=ap.parse_args()
    required=json.loads(Path(__file__).with_name('print-qr-required-pages.json').read_text())
    rows=[];cache={}
    for name in required:
        row={'path':name,'errors':[]};p=a.root/name
        if not p.is_file():row.update(status='inaccessible',errors=['Required print page is missing']);rows.append(row);continue
        parser=Links();parser.feed(p.read_text());row['marks']=[]
        if not parser.marks:row['errors'].append('Required print QR is missing')
        expected=HOME+'leizu/' if name.startswith('leizu/') else BB if name.startswith(('bbinvite/','bookwormcard/')) else destination(name)
        for href,src in parser.marks:
            href=urljoin(HOME+name,href) if href else None
            embedded=src.startswith('data:image/')
            asset='embedded PNG' if embedded else unquote(urlsplit(urljoin(HOME+name,src)).path).lstrip('/')
            file=io.BytesIO(base64.b64decode(src.split(',',1)[1])) if embedded else a.root/asset
            try:
                key=src if embedded else asset
                if key not in cache:cache[key]=[r.text for r in decode(Image.open(file))]
                values=cache[key];row['marks'].append({'asset':asset,'link':href,'decoded':values})
                if values!=[expected] or (href is not None and href!=expected):row['errors'].append('Image, link and project destination do not agree')
            except Exception as e:row['errors'].append(str(e))
        row['status']='failed' if row['errors'] else 'verified-digital';rows.append(row)
    report={'items':rows,'counts':{s:sum(r['status']==s for r in rows) for s in ['verified-digital','failed','inaccessible']}}
    a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text(json.dumps(report,indent=2)+'\n');print(report['counts'])
    return int(any(r['status']!='verified-digital' for r in rows))

if __name__=='__main__':sys.exit(main())
