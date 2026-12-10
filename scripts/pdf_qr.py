"""QR decoding, routing and non-destructive PDF repair for Seminar Schools."""
from pathlib import Path
import hashlib, io, json, re
from collections import Counter
import fitz
import qrcode
import zxingcpp
import numpy as np
from PIL import Image, ImageChops, ImageDraw
from pypdf import PdfReader

HOME='https://seminarschools.com/'
BB=HOME+'bookwormcard/'
DECODE_CACHE={}

def sha(data): return hashlib.sha256(data).hexdigest()

def destination(path):
    """Specific project routes precede generic resource routes. Unknowns fail closed."""
    p='/'+str(path).lower().replace('_','-').lstrip('/')
    geography=re.fullmatch(
        r'/modules/cgc1w/cgc1w-printable-worksheets[.]zip!worksheets/cgc1w-(0(?:0[1-9]|[1-6][0-9]|7[0-8]))-[a-z0-9-]+[.]pdf',
        p.removeprefix('/public'))
    if geography:return HOME+'modules/cgc1w/'+geography[1]+'/'
    if p.removeprefix('/public')=='/modules/cgc1w/cgc1w-explore-canada-workbook.pdf':return HOME+'modules/cgc1w/'
    if re.search(r'/modules/english/ran/(?:lesson|worksheet)\.pdf$',p):return HOME+'modules/1/'
    m=re.search(r'(?:private-modules|modules)/(\d+)(?:/|$)',p)
    if m:return HOME+'modules/'+m[1]+'/'
    if Path(p).name in ['ran-complete-teaching-module.pdf','ran-student-lesson.pdf']:return HOME+'modules/1/'
    if any(s in p for s in ['bookworm','polymyth/notebook','fang-character','adventure-notes']):return BB
    if 'archipelagos' in p:return HOME+'Archipelagos/'
    if 'ielts' in p:return HOME+'teacherresources/ieltsrubric/'
    if 'grammar' in p:return HOME+'grammarlogic/'
    if '/saul/' in p or 'saul-karim' in p or p.endswith('/cv.pdf'):return HOME+'saul/'
    if 'writing-contest-prompt-directory' in p:return HOME+'projects/teaching/writing-contest-prompt-directory/'
    if any(s in p for s in ['teacherresources/','projects/assets/teaching/','projects/assets/assessment/','seminar-schools-comprehensive-rubric','english-and-esl-one-session']):return HOME+'teacherresources/'
    if '/polymyth/' in p:return HOME+'polymyth/'
    return None

def decode(im):
    if isinstance(im,fitz.Pixmap): im=Image.frombytes('RGB' if im.n==3 else 'L',(im.width,im.height),im.samples)
    return [r for r in zxingcpp.read_barcodes(im,formats=zxingcpp.BarcodeFormat.QRCode) if r.valid]

def image_codes(doc):
    """Inspect unique embedded raster objects, then match only painted occurrences."""
    candidates={}; seen=set(); dimensions=set()
    for page in doc:
        for row in page.get_images():
            x=row[0]
            if x in seen:continue
            seen.add(x)
            if row[2]<20 or row[3]<20 or row[2]!=row[3]:continue
            # This fast extraction locates removable QR stamps. The independent
            # full-page renderer also checks vector and composite-image codes.
            obj=doc.extract_image(x)
            if not obj:continue
            data=obj['image']; h=sha(data)
            if h not in DECODE_CACHE:
                try:
                    im=Image.open(io.BytesIO(data)); im.thumbnail((1800,1800))
                    DECODE_CACHE[h]=[r.text for r in decode(im)]
                except Exception:DECODE_CACHE[h]=[]
            if DECODE_CACHE[h]:
                candidates[fitz.Pixmap(doc,x).digest]=(x,DECODE_CACHE[h]);dimensions.add((row[2],row[3]))
    out=[]
    if not candidates:return out
    for page in doc:
        if not any((im['width'],im['height']) in dimensions for im in page.get_image_info()):continue
        for im in page.get_image_info(hashes=True):
            if im['digest'] in candidates:
                x,values=candidates[im['digest']]
                out.append({'page':page.number+1,'xref':x,'rect':list(im['bbox']),'values':values})
    return out

def render_codes(doc,dpi=150):
    found=[]
    for p in doc:
        pix=p.get_pixmap(dpi=dpi,colorspace=fitz.csRGB,alpha=False)
        for r in decode(pix):
            pos=r.position
            pts=[pos.top_left,pos.top_right,pos.bottom_right,pos.bottom_left]
            found.append({'page':p.number+1,'value':r.text,'rect':[min(x.x for x in pts)*72/dpi,min(x.y for x in pts)*72/dpi,max(x.x for x in pts)*72/dpi,max(x.y for x in pts)*72/dpi]})
    return found

def qr_png(url):
    qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,box_size=12,border=4)
    qr.add_data(url);qr.make(fit=True);im=qr.make_image(fill_color='black',back_color='white').convert('RGB')
    b=io.BytesIO();im.save(b,format='PNG');return b.getvalue()

def cited_destination(doc,url):
    """A deep resource citation is distinct from the document's project QR."""
    if not url.startswith(('https://','http://')):return False
    if url.startswith(HOME) and len(url[len(HOME):].strip('/').split('/'))<3:return False
    text=''.join(''.join(p.get_text().split()) for p in doc)
    return url in text and any(l.get('uri')==url for p in doc for l in p.get_links())

def _canonical(o,seen=None):
    """Hash structure without page/parent cycles; include appearance stream bytes."""
    from pypdf.generic import IndirectObject, StreamObject
    seen=set() if seen is None else seen
    if isinstance(o,IndirectObject):
        key=(o.idnum,o.generation)
        if key in seen:return {'ref':key}
        seen.add(key);return _canonical(o.get_object(),seen)
    if isinstance(o,dict):
        if o.get('/Type')=='/Page':return {'page_ref':getattr(getattr(o,'indirect_reference',None),'idnum',None)}
        out={}
        for k,v in o.items():
            if k in ['/P','/Pg','/Parent','/Length','/Filter','/DecodeParms','/ParentTreeNextKey']:continue
            if k=='/Nums':
                v=[a for i in range(0,len(v),2) if not _qr_node(v[i+1]) for a in v[i:i+2]]
            if k=='/K' and o.get('/Type')=='/StructTreeRoot' and not isinstance(v,list):v=[v]
            out[str(k)]=_canonical(v,seen)
        if isinstance(o,StreamObject):out['stream_sha256']=sha(o.get_data())
        return out
    if isinstance(o,(list,tuple)):return [_canonical(x,seen) for x in o if not _qr_node(x)]
    if isinstance(o,bytes):return {'bytes':o.hex()}
    if o is None or isinstance(o,(str,int,float,bool)):return o
    return str(o)

def _qr_node(o):
    try:o=o.get_object()
    except AttributeError:pass
    return isinstance(o,dict) and str(o.get('/ID','')).startswith('SSQR-')

def tag_link(page,url,rect):
    """Append a named link tag without renumbering any existing structure or field."""
    doc=page.parent;root_type,root_value=doc.xref_get_key(doc.pdf_catalog(),'StructTreeRoot')
    if root_type!='xref':return
    sr=int(root_value.split()[0]);kind,tree=doc.xref_get_key(sr,'ParentTree')
    if kind!='xref':raise ValueError('Unsupported structure ParentTree')
    pt=int(tree.split()[0]);kind,nums=doc.xref_get_key(pt,'Nums')
    if kind!='array':raise ValueError('Nested ParentTree needs explicit tag review')
    # Use pypdf to inspect the number tree rather than parse nested PDF syntax.
    from pypdf import PdfReader
    reader=PdfReader(io.BytesIO(doc.tobytes()));values=reader.trailer['/Root']['/StructTreeRoot']['/ParentTree']['/Nums']
    nextkey=max([int(values[i]) for i in range(0,len(values),2)]+[-1])+1
    refs=reader.pages[page.number].get('/Annots',[])
    ref=next(a for a in reversed(refs) if str(a.get_object().get('/A',{}).get('/URI',''))==url)
    annot=ref.idnum;node=doc.get_new_xref();text=fitz.get_pdf_str(url)
    doc.update_object(node,f'<< /Type /StructElem /S /Link /P {sr} 0 R /Pg {page.xref} 0 R /Alt {text} /ID (SSQR-{node}) /K << /Type /OBJR /Obj {annot} 0 R /Pg {page.xref} 0 R >> >>')
    kt,kv=doc.xref_get_key(sr,'K')
    if kt=='xref':kv='['+kv+']'
    elif kt!='array':raise ValueError('Unsupported structure root children')
    doc.xref_set_key(sr,'K',kv[:-1]+f' {node} 0 R ]')
    doc.xref_set_key(pt,'Nums',nums[:-1]+f' {nextkey} {node} 0 R ]')
    doc.xref_set_key(sr,'ParentTreeNextKey',str(nextkey+1))
    doc.xref_set_key(annot,'StructParent',str(nextkey));doc.xref_set_key(annot,'Contents',text)

def integrity(path):
    r=PdfReader(path);root=r.trailer['/Root'];widgets=[]
    for pi,p in enumerate(r.pages):
        for ref in p.get('/Annots',[]):
            a=ref.get_object()
            if a.get('/Subtype')=='/Widget':widgets.append([pi,_canonical(a)])
    structure={k:_canonical(root.get(k)) for k in ['/Lang','/MarkInfo','/StructTreeRoot','/AcroForm']}
    return {'fields':_canonical(r.get_fields() or {}),'widgets':widgets,'structure':structure,
            'page_accessibility':[[p.get('/Tabs'),p.get('/StructParents')] for p in r.pages]}

def _artifact(page,before):
    for x in page.get_contents():
        if x not in before:page.parent.update_stream(x,b'/Artifact BMC\n'+page.parent.xref_stream(x)+b'\nEMC\n')

def blank_region(page,w=108,h=80,preferred=None):
    """Require white rendered space and avoid live widgets, links and text."""
    if page.rotation: return None
    pix=page.get_pixmap(dpi=72,colorspace=fitz.csRGB,alpha=False)
    im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
    forbidden=[fitz.Rect(x[:4]) for x in page.get_text('words')]
    forbidden += [w.rect for w in (page.widgets() or [])]
    forbidden += [x['from'] for x in page.get_links()]
    for item in page.get_image_info():
        r=fitz.Rect(item['bbox'])
        if item['width']>1 and item['height']>1 and r.get_area()<page.rect.get_area()*.90:forbidden.append(r)
    for drawing in page.get_drawings():
        r=drawing['rect']
        if drawing.get('color') is not None:
            if r.get_area()>page.rect.get_area()*.50:
                # A decorative page frame occupies its edges, not its interior.
                forbidden.extend([fitz.Rect(r.x0-1,r.y0-1,r.x1+1,r.y0+1),fitz.Rect(r.x0-1,r.y1-1,r.x1+1,r.y1+1),fitz.Rect(r.x0-1,r.y0-1,r.x0+1,r.y1+1),fitz.Rect(r.x1-1,r.y0-1,r.x1+1,r.y1+1)])
            else:forbidden.append(r+(-1,-1,1,1))
    blocked=Image.new('L',im.size);painter=ImageDraw.Draw(blocked)
    for box in forbidden:
        box=box & page.rect
        if not box.is_empty:painter.rectangle([box.x0,box.y0,box.x1,box.y1],fill=255)
    mask=(np.asarray(blocked)>0)|(np.asarray(im.convert('L'))<130)
    integral=np.pad(mask.astype(np.int32),((1,0),(1,0))).cumsum(0).cumsum(1)
    candidates=[]
    if preferred:candidates.append(fitz.Rect(preferred))
    # Keep away from crop edges. Prefer bottom/right then top corners.
    for y in range(int(page.rect.height-h-18),17,-8):
        for x in range(int(page.rect.width-w-18),17,-8):candidates.append(fitz.Rect(x,y,x+w,y+h))
    for r in candidates:
        if not page.rect.contains(r):continue
        x0,y0,x1,y1=int(r.x0),int(r.y0),min(im.width,int(r.x1+1)),min(im.height,int(r.y1+1))
        # A pale full-page paper texture is a background, not occupied content.
        # Text, writing rules, fields, links and foreground pictures are excluded above.
        if integral[y1,x1]-integral[y0,x1]-integral[y1,x0]+integral[y0,x0]==0:return r
    return None

def insert_qr(page,rect,url):
    rect=fitz.Rect(rect)
    alltext=''.join(p.get_text() for p in page.parent)
    has_url=url.rstrip('/') in alltext or url.removeprefix('https://').rstrip('/') in alltext
    size=min(54,rect.width,rect.height if has_url else rect.height-12 if rect.width<108 else rect.height-26)
    code=fitz.Rect(rect.x1-size,rect.y0,rect.x1,rect.y0+size)
    before=set(page.get_contents())
    page.draw_rect(rect,color=None,fill=(1,1,1),overlay=True)
    page.insert_image(code,stream=qr_png(url));_artifact(page,before)
    # Visible copyable URL plus a standard URI link. Existing tagged PDFs normally
    # already supply the identical accessible URL, in which case only the artifact is added.
    if not has_url:
        compact=rect.width<108
        pieces=['Open resource'] if compact else ['https://seminarschools.com/']
        tail=url[len(HOME):]
        if tail and not compact:
            line=''
            for chunk in re.findall(r'[^/]+/?',tail):
                if fitz.get_text_length(line+chunk,fontsize=7)>rect.width and line:pieces.append(line);line=''
                line+=chunk
            if line:pieces.append(line)
        y=code.y1+9
        before=set(page.get_contents())
        for text in pieces:
            page.insert_text((rect.x0,y),text,fontsize=7,color=(0.12,0.18,0.16));y+=8
        if y-8>rect.y1:raise ValueError('QR caption exceeds reserved space')
        linkrect=fitz.Rect(rect.x0,code.y1+1,rect.x1,y-6)
        page.insert_link({'kind':fitz.LINK_URI,'from':linkrect,'uri':url})
        if page.parent.xref_get_key(page.parent.pdf_catalog(),'StructTreeRoot')[0]=='xref':
            _artifact(page,before);tag_link(page,url,linkrect)
    return list(rect)

def repair_pdf(source,output,url,source_pages=None):
    """Remove wrong brand codes, retain valid originals, and never add a page."""
    output=Path(output);output.parent.mkdir(parents=True,exist_ok=True)
    if Path(source).resolve()==output.resolve():raise ValueError('Use a separate output path')
    output.write_bytes(Path(source).read_bytes());doc=fitz.open(output)
    if doc.needs_pass:raise ValueError('Encrypted PDF requires its password')
    if doc.get_sigflags()>0:raise ValueError('Signature-bearing PDF requires manual preservation review')
    before=integrity(source);codes=image_codes(doc);changes=[];regions={}
    incorrect=[c for c in codes if HOME in c['values'] and url!=HOME]
    for c in incorrect:regions.setdefault(c['page'],[]).append(c['rect'])
    for p in doc:
        for l in p.get_links():
            if l.get('uri')==HOME and any(p.number+1==c['page'] and fitz.Rect(c['rect']).intersects(l['from']) for c in incorrect):p.delete_link(l)
    for x in {c['xref'] for c in incorrect}:
        mask=doc.get_new_xref()
        doc.update_object(mask,'<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 >>')
        doc.update_stream(mask,b'\x00')
        doc.update_object(x,f'<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /SMask {mask} 0 R >>')
        doc.update_stream(x,b'\xff')
    if incorrect:changes.append('removed incorrect homepage QR')
    removed=[];removed_qr_links=[]
    if source_pages is not None and len(doc)>source_pages:
        for pi in range(len(doc)-1,source_pages-1,-1):
            p=doc[pi]
            if p.get_text().strip() or list(p.widgets() or []):raise ValueError('Trailing page contains protected text or fields')
            # Only a known added QR leaf may be removed.
            if not any(c['page']==pi+1 for c in incorrect):raise ValueError('Unproven trailing page')
            pix=p.get_pixmap(dpi=72,colorspace=fitz.csGRAY)
            if min(pix.samples)<245:
                # Later editions can put both site and project QRs on the same
                # known added leaf. Prove that nothing else is visible there.
                leaf_codes=[c for c in codes if c['page']==pi+1]
                check=fitz.open(stream=doc.tobytes(),filetype='pdf');cp=check[pi]
                for code in leaf_codes:cp.add_redact_annot(fitz.Rect(code['rect']),fill=(1,1,1))
                cp.apply_redactions()
                clear=min(cp.get_pixmap(dpi=72,colorspace=fitz.csGRAY).samples)>=245
                check.close()
                if not clear:raise ValueError('Trailing page contains other visible content')
                for link in p.get_links():
                    if not any(link.get('uri') in c['values'] and fitz.Rect(c['rect']).intersects(link['from']) for c in leaf_codes):raise ValueError('Trailing page contains a non-QR hyperlink')
                    removed_qr_links.append({'page':pi+1,'uri':link.get('uri'),'rect':list(link['from'])})
            doc.delete_page(pi);removed.append(pi+1)
        changes.append('removed QR-only trailing page')
    remaining=[c for c in codes if url in c['values'] and c['page']<=len(doc)]
    usable=[]
    for c in remaining:
        page=doc[c['page']-1]
        if any(r.text==url for r in decode(page.get_pixmap(dpi=150,clip=fitz.Rect(c['rect']),colorspace=fitz.csRGB))):usable.append(c)
    if not usable:
        chosen=None
        # Reuse the previous QR's occupied region after removing it.
        for c in incorrect:
            if c['page']>len(doc):continue
            r=fitz.Rect(c['rect']);w=108;h=88 if len(url)>65 else 80
            text=''.join(p.get_text() for p in doc)
            if r.width>=45 and r.height>=45:
                candidate=fitz.Rect(r.x0,r.y0,r.x0+min(54,r.width),r.y0+min(54,r.height))
                pg=doc[c['page']-1]
                obstacles=[fitz.Rect(w[:4]) for w in pg.get_text('words')]+[w.rect for w in (pg.widgets() or [])]
                # The exact former stamp rectangle can have a dark decorative
                # background. Reuse it only when no text or writing field overlaps.
                found=candidate if not any(candidate.intersects(o) for o in obstacles) else blank_region(pg,candidate.width,candidate.height,candidate)
                if found:chosen=(c['page'],found);break
            if r.width>=w and r.height>=h:
                candidate=fitz.Rect(r.x1-w,r.y0,r.x1,r.y0+h)
                found=blank_region(doc[c['page']-1],w,h,candidate)
                if found:chosen=(c['page'],found);break
        if chosen is None:
            order=list(dict.fromkeys([0,len(doc)-1]+list(range(len(doc)))))
            for pi in order:
                found=blank_region(doc[pi],108,88 if len(url)>65 else 80)
                if found:chosen=(pi+1,found);break
        if chosen is None:
            for pi in order:
                found=blank_region(doc[pi],54,66)
                if found:chosen=(pi+1,found);break
        if chosen is None:
            overrides=Path(__file__).with_name('pdf-qr-placement-overrides.json')
            override=json.loads(overrides.read_text()).get(sha(Path(source).read_bytes())) if overrides.exists() else None
            if override:
                pg=doc[override['page']-1];r=fitz.Rect(override['rect'])
                obstacles=[fitz.Rect(w[:4]) for w in pg.get_text('words')]+[w.rect for w in (pg.widgets() or [])]+[l['from'] for l in pg.get_links()]
                if not pg.rect.contains(r) or any(r.intersects(o) for o in obstacles):raise ValueError('Reviewed placement no longer clear')
                chosen=(override['page'],r)
                changes.append('used hash-bound reviewed title-area placement')
        if chosen is None and removed:
            doc.close()
            result=repair_pdf(source,output,url,None)
            result['changes'].append('retained existing QR-only leaf because original pages have no unobstructed placement')
            return result
        if chosen is None:raise ValueError('No unobstructed QR space without layout changes')
        pi,rect=chosen;new=insert_qr(doc[pi-1],rect,url);regions.setdefault(pi,[]).append(new);changes.append('added project QR')
    if changes:doc.saveIncr()
    doc.close();after=integrity(output)
    if removed:before['page_accessibility']=before['page_accessibility'][:source_pages]
    if before!=after:
        diagnostic=output.with_suffix('.integrity.json')
        diagnostic.write_text(json.dumps({'before':before,'after':after},indent=2,default=str))
        output.unlink();raise ValueError('Accessibility, form, widget or appearance integrity changed; '+str(diagnostic))
    return {'changes':changes,'removed_pages':removed,'removed_qr_links':removed_qr_links,'allowed_render_changes':regions,'source_sha256':sha(Path(source).read_bytes()),'output_sha256':sha(output.read_bytes())}

def verify_preservation(source,output,changes,dpi=100):
    a=fitz.open(source);b=fitz.open(output);errors=[]
    if len(b)>len(a):errors.append('page count increased')
    regions={int(k):v for k,v in changes.get('allowed_render_changes',{}).items()}
    for pi,old in enumerate(a):
        for link in old.get_links():
            if any(x['page']==pi+1 and x['uri']==link.get('uri') and fitz.Rect(x['rect'])==link['from'] for x in changes.get('removed_qr_links',[])):continue
            # Only obsolete homepage QR links may be removed.
            if link.get('uri')==HOME and any(fitz.Rect(r).intersects(link['from']) for r in regions.get(pi+1,[])):continue
            if pi>=len(b):errors.append(f'page {pi+1} non-QR link removed');continue
            def signature(l):return {k:str(v) if isinstance(v,(fitz.Rect,fitz.Point)) else v for k,v in l.items() if k not in ['xref','id']}
            if signature(link) not in [signature(x) for x in b[pi].get_links()]:errors.append(f'page {pi+1} non-QR link changed')
    for pi,p in enumerate(b):
        old=a[pi]
        if old.rect!=p.rect or old.mediabox!=p.mediabox:errors.append(f'page {pi+1} geometry changed')
        def characters(page):
            raw=page.get_text('rawdict',flags=fitz.TEXT_PRESERVE_LIGATURES|fitz.TEXT_PRESERVE_WHITESPACE)
            return Counter((c['c'],round(c['origin'][0],2),round(c['origin'][1],2)) for block in raw['blocks'] for line in block.get('lines',[]) for span in line['spans'] for c in span['chars'] if not c['c'].isspace())
        if characters(old)-characters(p):errors.append(f'page {pi+1} original characters or text positions changed')
        x=old.get_pixmap(dpi=dpi,colorspace=fitz.csRGB);y=p.get_pixmap(dpi=dpi,colorspace=fitz.csRGB)
        im1=Image.frombytes('RGB',(x.width,x.height),x.samples);im2=Image.frombytes('RGB',(y.width,y.height),y.samples)
        diff=ImageChops.difference(im1,im2);draw=ImageDraw.Draw(diff)
        for r in regions.get(pi+1,[]):draw.rectangle([int(r[0]*dpi/72)-2,int(r[1]*dpi/72)-2,int(r[2]*dpi/72)+2,int(r[3]*dpi/72)+2],fill='black')
        # PDF renderer antialiasing can shift a colour channel by 1-2 units when
        # an image's transparency group disappears. Larger changes are rejected.
        if diff.point(lambda v:255 if v>4 else 0).getbbox():errors.append(f'page {pi+1} pixels changed outside QR area')
    return errors
