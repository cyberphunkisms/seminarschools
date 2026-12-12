"""Withdraw only the reviewed public answer pages after the original release checks.
Retain all source books. Check the corrected printables and learner routes before publishing.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
import fitz

here=Path(__file__).resolve().parent
root=Path('public')
source='https://seminarschools.com/teacherresources/english-grammar-vocabulary/#workbook-sources'
folios=[1,4,15,26,37,48,59,70,84]
books=['grammarlogic/books/English_Grammar_and_Vocabulary_Workbook.pdf',
       'teacherresources/english-grammar-vocabulary/English_Grammar_and_Vocabulary_Workbook.pdf']
readers=['grammarlogic/pages/egv/%03d'%i for i in folios]
revisions=[
 ('Check your work with the separate answer key.',
  'Check your work against the examples. Explain one correction, cover the example and write the sentence again. Revisit difficult items later.'),
 ('The workbook exercises and examples are original.',
  'The exercises and examples are original. See the workbook sources for references. Established British and American spellings are accepted.'),
 ('Try these without the reference pages.',
  'Try these without the reference pages. Leave an item blank if you have not learned it. Use this first check to choose a unit to review.'),
 ('Work without earlier pages first.',
  'Work without earlier pages first. Then compare your answers with the examples and explain each correction. These items mix recent and earlier learning.'),
 ('The companion answer key gives',
  'See the workbook sources for grammar references and research.'),
]
def revise(text):
    old=' '.join(text.split())
    for start,new in revisions:
        if old.startswith(start):
            return new
    if old.startswith('Reference G') and old.endswith('Sources are listed in the answer key.'):
        return old.replace('Sources are listed in the answer key.','See the workbook sources.')
    raise ValueError('Unexpected workbook wording')

def revise_pdf(file,expected):
    with fitz.open(file) as doc:
        count=len(doc)
        toc=doc.get_toc()
        old_links=[(p.number,l.get('uri'),l.get('page')) for p in doc for l in p.get_links()]
        changed=0
        for page in doc:
            edits=[]
            for block in page.get_text('blocks'):
                if 'answer key' not in block[4].lower():
                    continue
                rect=fitz.Rect(block[:4])
                edits.append((rect,revise(block[4])))
                page.add_redact_annot(rect,fill=False,cross_out=False)
            if not edits:
                continue
            changed+=1
            page.apply_redactions(images=0,graphics=0)
            for box,text in edits:
                size=9.4 if box.height>=24 else 8
                width=508
                lines=['']
                for word in text.split():
                    line=(lines[-1]+' '+word).strip()
                    if fitz.get_text_length(line,fontname='helv',fontsize=size)>width:
                        lines.append(word)
                    else:
                        lines[-1]=line
                assert (len(lines)-1)*size*1.23+size<=box.height+1
                for i,line in enumerate(lines):
                    page.insert_text((box.x0,box.y0+size+i*size*1.23),line,fontsize=size,fontname='helv',color=(.11,.16,.18))
                if 'workbook sources' in text:
                    page.insert_link({'kind':fitz.LINK_URI,'from':box,'uri':source})
        assert changed==expected,(file,changed)
        revised=doc.tobytes(garbage=3,deflate=True,no_new_id=True)
    with fitz.open(stream=revised,filetype='pdf') as check:
        assert len(check)==count and check.get_toc()==toc
        assert all('answer key' not in page.get_text().lower() for page in check)
        links=[(p.number,l.get('uri'),l.get('page')) for p in check for l in p.get_links()]
        assert all(link in links for link in old_links)
    return revised

def prepare():
    removals=json.loads((here/'withdraw.json').read_bytes())
    assert len(removals)==107
    for name,digest in removals.items():
        p=Path(name)
        assert p.resolve().is_relative_to(root.resolve()) and p.is_file() and not p.is_symlink()
        assert hashlib.sha256(p.read_bytes()).hexdigest()==digest,p
    results={}
    for name,n in zip(books,[9,39]):
        results[name]=revise_pdf(root/name,n)
    for prefix in readers:
        results[prefix+'.pdf']=revise_pdf(root/(prefix+'.pdf'),1)
        html=(root/(prefix+'.html')).read_text(encoding='utf-8')
        def para(m):
            new=revise(m[1]).replace('workbook sources','<a href="'+source+'">workbook sources</a>')
            return '<p>'+new+'</p>'
        html,n=re.subn(r'<p>([^<]*?answer key[^<]*?)</p>',para,html)
        assert n and 'answer key' not in html.lower()
        results[prefix+'.html']=html.encode()
    xml=(root/'sitemap.xml').read_text(encoding='utf-8')
    for name in removals:
        relative=name[len('public/'):]
        target='https://seminarschools.com/'+relative
        for url in {target,target.removesuffix('index.html')}:
            xml=re.sub(r' *<url><loc>'+re.escape(url)+r'</loc>.*?</url>\s*\n','',xml)
    results['sitemap.xml']=xml.encode()
    return removals,results

def publish():
    removals,results=prepare()
    for name,data in results.items():
        (root/name).write_bytes(data)
    # The tracked source copies and private teacher archive are outside public.
    for name in removals:
        Path(name).unlink()
    assert not any(Path(name).exists() for name in removals)
    for name in ['grammarlogic/pages/gl2/100.html','grammarlogic/pages/gl2/100.pdf',
                 'grammarlogic/pages/egv/index.html','teacherresources/english-grammar-vocabulary/index.html',*results]:
        assert (root/name).is_file()
    assert 'id="workbook-sources"' in (root/'teacherresources/english-grammar-vocabulary/index.html').read_text(encoding='utf-8')
    subprocess.run([sys.executable,'scripts/verify-pdf-qrs.py','--jobs','1','--root','public','--routes-root','public',
                    '--report','scripts/reports/revised-grammar-qr.json','--files',
                    *[name for name in results if name.endswith('.pdf')]],check=True)
    print('Withdrew 107 verified answer paths. Preserved both books and nine learner pages with their PDF copies.')

if __name__=='__main__':
    publish()
