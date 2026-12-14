"""Generate the paired ISMO classroom pages. Run python3 paper/build.py.
Requires reportlab, qrcode, Pillow, PyMuPDF and zxing-cpp.
The site supplies the print fonts under public/bookwormcard/vendor/fonts.
"""
from pathlib import Path
import os, json, sys
import qrcode
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import letter
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from ismo_practice import _order

BASE = Path(__file__).resolve().parent
FONTS=Path('public/bookwormcard/vendor/fonts')
for name,font in [('H','DejaVuSans-Bold'), ('P','DejaVuSans'), ('T','DejaVuSans')]:
    pdfmetrics.registerFont(TTFont(name,str(FONTS/(font+'.ttf'))))
ink=HexColor('#233630')
green=HexColor('#294c43')
rust=HexColor('#793c28')
rule=HexColor('#b4b9aa')
w,h=letter
left,right=45,565
def measure(t,f,z):return pdfmetrics.stringWidth(t,f,z)
def wrap(t,f,z,width=520):
    lines=[]
    for p in t.splitlines():
        line=''
        for word in p.split():
            s=(line+' '+word).strip()
            if measure(s,f,z)>width:
                assert line, (word,f,z,width)
                lines.append(line)
                line=word
            else:line=s
        if line:
            if lines and len(line)<12:
                while len(line)<12 and ' ' in lines[-1]:
                    a,b=lines[-1].rsplit(' ',1)
                    if measure(b+' '+line,f,z)>width or len(a)<len(line):break
                    lines[-1]=a
                    line=b+' '+line
            lines.append(line)
    return lines
def stamp(n):return f'{n//60}:{n%60:02d}'
def link(d):
    return f'https://www.youtube.com/watch?v={d["clip"][0]}' + (f'&t={d["start"]}s' if d['start'] else '')
def qr_img(uri):
    qr=qrcode.QRCode(box_size=7,border=4,error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(uri)
    qr.make(fit=True)
    return qr.make_image(fill_color="black",back_color="white").convert('RGB')
def order(d,i):
    return [1+j for j in _order(225+d['number'],i+1)]
class Page:
    def __init__(self,d,kind,scale):
        self.d=d
        self.code=225+d['number']
        self.name='Student lesson' if kind=='lesson' else 'Worksheet'
        self.kind=kind
        self.uri=f'https://seminarschools.com/modules/{self.code}/'
        self.rows=[]
        self.scale=scale
        self.y=0
        self.out=BASE/'dist'/str(self.code)/(kind+'.pdf')
        self.head()
        if kind=='lesson': self.reading()
        else: self.sheet()
    def text(self,t,x,y,f='P',size=11,color=ink,href=None):
        assert x>=left and x+measure(t,f,size)<=right+0.01,(x,t,size,x+measure(t,f,size))
        self.rows.append((x,y,f,size,color,t,href))
    def para(self,t,f='P',size=11,gap=5,x=left,maxw=520,color=ink,href=None,lead=1.31):
        size*=self.scale
        self.y+=gap*self.scale
        for s in wrap(t,f,size,maxw):
            self.y+=size*lead
            self.text(s,x,self.y,f,size,color,href)
    def heading(self,t,gap=8):
        self.para(t,'H',11,gap)
    def section(self,title,t,gap=8):
        self.heading(title,gap)
        self.para(t,gap=2)
    def head(self):
        d=self.d
        self.text(f'SEMINAR SCHOOLS / {self.name.upper()} / {self.code}',left,46,'H',9)
        lines=wrap(d['title'],'T',21)
        assert len(lines)<=2
        self.y=78.61
        if len(lines)==2:
            best=[]
            parts=d['title'].split()
            for i in range(1,len(parts)):
                a,b=' '.join(parts[:i]),' '.join(parts[i:])
                wa,wb=measure(a,'T',21),measure(b,'T',21)
                if max(wa,wb)<=520:best.append((abs(wa-wb)+(24 if wb>wa else 0),a,b))
            lines=min(best)[1:]
        for i,s in enumerate(lines):
            if i:self.y+=25.5
            self.text(s,left,self.y,'T',21)
        self.y+=20.09
        bits=['ISMO',d['category'],d['level'],d['topic']]
        if d['id'] in {'spot','down'}:bits.append('Strong language')
        if d['g']==5:assert 'Strong language' in bits
        self.text(' · '.join(bits),left,self.y,'P',9)
        self.y+=7.61
        self.hr=self.y
    def cue(self):
        d=self.d
        if d['warn']: self.para(d['warn'],'H',9.8,6,color=rust)
        src=d['clip'][1]
        if len(d['clip'])==3:src+=' · '+d['clip'][2]
        when=(stamp(d['start'])+' to '+stamp(d['end'])) if d['end'] else ((stamp(d['start'])+' to the end') if d['start'] else 'Full clip')
        self.para(f'Watch · {src} · {when}',size=10.1,gap=5,color=rust,href=link(d))
    def ruled(self,weight):
        self.rows.append(('lines',self.y,weight))
    def reading(self):
        d=self.d
        self.para(d['goal'],'T',14.5,7,lead=1.26)
        self.cue()
        self.section('Listen closely',d['hear'])
        self.section('The joke in context',d['setup'])
        self.section('How the English works',d['rule'])
        self.heading('Compare the two examples')
        for line in (0,2):
            p=d['pair'][line:line+2]
            y=self.y
            self.para(p[0],'T',11.7,gap=4,maxw=250)
            last=self.y
            self.y=y
            self.para(p[1],size=10.6,gap=5,x=315,maxw=250)
            self.y=max(last,self.y)
        self.section('Speaking practice',d['drill'])
        self.section('Your turn',d['task'])
        self.heading('Language sources')
        size=9.6*self.scale
        x=left
        self.y+=size*1.55
        for name,href in d['refs']:
            wid=measure(name,'P',size)
            if x+wid>right:
                x=left
                self.y+=size*1.5
            self.text(name,x,self.y,'P',size,rust,href)
            x+=wid+15
        self.heading('Listening notes or first draft',10)
        self.ruled(1)
    def sheet(self):
        d=self.d
        self.para('Name _______________________________      Date ___________________',size=10.5,gap=8)
        self.cue()
        self.section('Listening notes',d['hear'],10)
        self.ruled(2)
        self.heading('Circle the best answer to each question.',10)
        for i,q in enumerate(d['quiz']):
            self.para(f'{i+1}.  {q[0]}','P',11,gap=5 if i==0 else 9)
            for j,key in enumerate(order(d,i)):
                y=self.y
                self.text('ABC'[j],59,y+(2+10.6*1.31)*self.scale,'H',10.1*self.scale)
                self.para(q[key],'P',10.6,2,x=78,maxw=487)
        self.section('Your turn',d['task'],11)
        self.ruled(4)
        self.section('Check and revise',d['nudge'],10)
        self.ruled(2)
    def finish(self):
        rows=sum(r[2] for r in self.rows if r[0]=='lines')
        avail=708-self.y
        line_num=int((avail-3*(3 if self.kind=='worksheet' else 1))//18)
        if line_num<rows: return None
        assert line_num>=1
        lines={'lesson':[line_num],'worksheet':[2+(line_num-8)//4,line_num-4-(line_num-8)//4-max(0,(line_num-8)//4),2+max(0,(line_num-8)//4)]}[self.kind]
        self.out.parent.mkdir(exist_ok=True,parents=True)
        c=canvas.Canvas(str(self.out),pagesize=letter,invariant=True,pageCompression=1)
        c.setTitle(f'{self.d["title"]} · {self.name} {self.code}')
        c.setSubject(f'ISMO · {self.d["category"]} · {self.d["topic"]}')
        c.setCreator('Seminar Schools')
        c.setAuthor('Seminar Schools')
        c.setFillColor(green)
        c.rect(0,h-12,w,12,fill=1,stroke=0)
        c.setStrokeColor(rule)
        c.setLineWidth(1)
        c.line(left,h-self.hr,right,h-self.hr)
        off,n=0,0
        def draw(x,y,f,z,color,t,href):
            c.setFont(f,z)
            c.setFillColor(color)
            c.drawString(x,h-y,t)
            if href:
                end=x+measure(t,f,z)
                c.setStrokeColor(color)
                c.setLineWidth(.45)
                c.line(x,h-y-1.6,end,h-y-1.6)
                c.linkURL(href,(x,h-y-2,end,h-y+z*.88),relative=0,thickness=0)
        for r in self.rows:
            if r[0]=='lines':
                c.setStrokeColor(rule)
                c.setLineWidth(.68)
                off+=3
                for k in range(lines[n]):
                    off+=18
                    c.line(left,h-off-r[1],right,h-off-r[1])
                n+=1
            else:
                draw(r[0],r[1]+off,*r[2:])
        draw(left,765.4,'P',8.4,rust,self.uri,self.uri)
        im=qr_img(self.uri)
        c.drawImage(ImageReader(im),522,24,46,46)
        c.linkURL(self.uri,(522,24,568,70),relative=0,thickness=0)
        c.showPage()
        c.save()
        return line_num
def verify(page):
    try: import pymupdf as fitz
    except ImportError: import fitz
    import zxingcpp
    d=page.d
    with fitz.open(page.out) as doc:
        assert len(doc)==1 and doc[0].rect==fitz.Rect(0,0,612,792)
        p=doc[0]
        pix=p.get_pixmap(matrix=fitz.Matrix(3,3),clip=fitz.Rect(510,707,582,779))
        qr=zxingcpp.read_barcodes(Image.frombytes('RGB',[pix.width,pix.height],pix.samples))
        assert len(qr)==1 and qr[0].text==page.uri, page.code
        assert all(44<=b[0] and b[2]<570 and b[1]>22 and b[3]<775 for b in p.get_text("blocks")), page.code
        txt=' '.join(p.get_text().split())
        assert '�' not in txt
        required=[d['title'],d['task'],d['hear'],d['warn'],d['clip'][1],str(page.code)]
        if d['g']==5 or d['id'] in ('spot','down'):required.append('Strong language')
        urls=[page.uri,page.uri,link(d)]
        if page.kind=='worksheet':
            required.extend([d['nudge'], *[s for q in d['quiz'] for s in q[:4]]])
        else:
            required.extend([d['goal'],d['rule'],d['drill'],*d['pair'],d['setup'], *[a for a,b in d['refs']]])
            urls.extend(b for a,b in d['refs'])
        for t in required:assert ' '.join(t.split()) in txt,(page.code,t)
        assert sorted(l['uri'] for l in p.get_links())==sorted(urls)
        if page.kind=='worksheet':
            for i,q in enumerate(d['quiz']):
                assert (' '.join(f"{label} {q[k]}" for label,k in zip('ABC',order(d,i)))) in txt
        rects=[fitz.Rect(span['bbox']) for b in p.get_text("dict")['blocks'] if b['type']==0 for line in b['lines'] for span in line['spans']]
        for idx,a in enumerate(rects):
            for b in rects[idx+1:]:
                c=a&b
                assert c.height<1 or c.width<1, (page.code,a,b)

def main():
    data=[row for path in sorted((BASE.parent/'lessons').glob('*.json')) for row in json.loads(path.read_text(encoding='utf-8'))]
    assert [d['number'] for d in data]==list(range(1,49))
    for d in data:
        for kind in ('lesson','worksheet'):
            for s in ((1,.98,.96,.94,.92,.90,.88,.86,.84) if kind=='lesson' else (.96,.94,.92,.90,.88,.86,.84)):
                p=Page(d,kind,s)
                count=p.finish()
                if count:
                    verify(p)
                    print(p.code,kind,s,count,round(p.y))
                    break
            else:raise ValueError((d['number'],kind,p.y))
if __name__=='__main__':main()
