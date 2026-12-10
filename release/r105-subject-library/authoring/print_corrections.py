"""Synchronize a short exercise in the existing printable lesson."""
from pathlib import Path
import json
import re
import subprocess
from hashlib import sha256

import fitz
from pypdf import PdfReader
from catalogue import ROOT, OLD, OVERLAY, WORK, write

RAN = ('Watch the scene from Ran to 0:58, when the blue prince takes the bundle. His father uses a single arrow '
       'and the bundle to make a claim about his sons. Predict what the prince’s test will show. '
       'Explain what result would support his father’s claim.')
WED = ('Start with “On Monday a rose arrived. On Tuesday a key arrived.” Choose comedy, romance or mystery. '
       'Add Wednesday’s line. Ask a listener which word suggested the genre, or underline the cue in two versions you write yourself.')
REVISIONS=(
    ('1/lesson.pdf','Cue the demonstration in Ran through 0:58',RAN,'Liberation Sans', ['english/ran/lesson.pdf']),
    ('1/worksheet.pdf','Cue the demonstration in Ran through 0:58',RAN,'Liberation Sans', ['english/ran/worksheet.pdf']),
    ('136/lesson.pdf','Change the third line.',WED,'DejaVu Sans', []),
)

def delta_color(rgb):
    return tuple(((rgb >> sh)&255)/255 for sh in (16,8,0))

def signature(p):
    return [(l['kind'],l.get('uri'),l.get('page'),l.get('nameddest'),tuple(l['from'])) for l in p.get_links()]

def patch(name,needle,wording,font_name,aliases):
    fontfile=subprocess.run(['fc-match','-f','%{file}',font_name],check=True,capture_output=True,text=True).stdout
    font=fitz.Font(fontfile=fontfile)
    source=OLD/name
    orig=fitz.open(source)
    doc=fitz.open(stream=source.read_bytes(),filetype='pdf')
    touched=[]
    for page in doc:
        found=[b for b in page.get_text('dict')['blocks'] if 'lines' in b and
               needle in ' '.join(s['text'] for l in b['lines'] for s in l['spans'])]
        if not found:continue
        assert len(found)==1,(name,page.number)
        block=found[0]
        spans=[s for l in block['lines'] for s in l['spans']]
        assert len(spans)==len(block['lines'])==3,(name,spans)
        font_size=spans[0]['size']
        margins=fitz.Rect(block['bbox'])
        max_width=min(page.rect.width-margins.x0*2,margins.width+15)
        lines=[]; line=''
        for word in wording.split():
            candidate=line+' '+word if line else word
            if font.text_length(candidate,fontsize=font_size) > max_width:
                lines.append(line);line=word
            else:line=candidate
        if line: lines.append(line)
        assert len(lines)<=len(spans),(name,lines,max_width)
        for t in spans:
            page.add_redact_annot(fitz.Rect(t['bbox']),fill=False)
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,graphics=fitz.PDF_REDACT_LINE_ART_NONE)
        for text,position in zip(lines,spans):
            page.insert_text(position['origin'],text,fontname='StudyText',fontfile=fontfile,fontsize=font_size,color=delta_color(position['color']))
        touched.append(page.number)
    assert touched==[0],(name,touched)
    data=doc.tobytes(garbage=3,deflate=True)
    result=fitz.open(stream=data,filetype='pdf')
    assert len(orig)==len(result)
    assert orig.get_toc()==result.get_toc()
    assert [signature(p) for p in orig]==[signature(p) for p in result],name
    assert [len(list(p.widgets() or [])) for p in orig]==[len(list(p.widgets() or [])) for p in result]
    assert wording in ' '.join(result[0].get_text(sort=True).split()),name
    assert needle not in ' '.join(result[0].get_text().split()),name
    assert len(PdfReader(source).pages)==len(result)
    visual=WORK/'print-checks'
    visual.mkdir(exist_ok=True)
    result[0].get_pixmap(matrix=fitz.Matrix(1.2,1.2)).save(visual/(name.replace('/','-')+'.png'))
    for a in [name,*aliases]:
        write(a,data)
    return {f'public/modules/{a}':sha256(data).hexdigest() for a in [name,*aliases]}

def record():
    modified={}
    for name,needle,words,font,aliases in REVISIONS:
        modified.update(patch(name,needle,words,font,aliases))
    manifest=json.loads((ROOT/'PDF_QR_RELEASE_MANIFEST.json').read_bytes())
    for record in manifest['direct_pdfs']:
        if record['path'] in modified:
            record['editorial_predecessor_sha256']=record['output_sha256']
            record['output_sha256']=modified.pop(record['path'])
    assert not modified,modified
    (OVERLAY/'PDF_QR_RELEASE_MANIFEST.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('Three corrected PDFs checked for page count, text, form fields, link targets and outline destinations.')

if __name__=='__main__':
    record()
