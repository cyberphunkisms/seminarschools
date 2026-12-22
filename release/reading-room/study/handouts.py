"""Build two pre-reading invitations and their 18 course selections from one source.

python -B handouts.py SOURCE_NOVELS_DIR JSON_PATH OUTPUT_DIR
"""
from pathlib import Path
import functools
import io
import hashlib
import json
import os
import re
import sys
from urllib.parse import urlsplit
import pymupdf as fitz
from reportlab import rl_config
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfdoc import PDFDictionary as D, PDFName as N, PDFArray as A, PDFString as S
from reportlab.graphics.barcode import qrencoder
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

INK = '#162833'
SLATE = '#415467'
HAIRLINE = '#83939d'
PAPER = '#ffffff'
PALE = '#fffaf0'
STRIP = ('#a22f35','#ca6327','#d5910c','#368265','#2c71a1','#624982')
TONE = ('','#9b332c','#8a410e','#715807','#2d6b41','#135b77','#4a4894','#773d74')
TINT = ('','#fff1e9','#fff4df','#fff8d8','#ebf6e8','#e8f6fc','#eeefff','#f9edf6')
STEPS = ('','Observation','Comprehension','Interpretation','Analysis','Argument','Synthesis','Independent inquiry')
EDITION = {
    'p':('Life of Pi', 'Yann Martel', '2001', 'life-of-pi', 'p12', '#105a69', '#e3f2ee'),
    'k':('Klara and the Sun', 'Kazuo Ishiguro', '2021', 'klara-and-the-sun', 'k01', '#914019', '#f9e9c3'),
}
COURSES = ('ESLDO','ENG2P','ENG2D','ENG3E','ENG3C','ENG3U','ENG4E','ENG4C','ENG4U')
MODULES = 'https://seminarschools.com/modules/'

def check(condition, reason):
    if not condition:
        raise ValueError(reason)

def annotation(x, y, w, h):
    return (x, 792-y-h, x+w, 792-y)

@functools.lru_cache(maxsize=2000)
def lines(words, width, font, size):
    result = []
    for p in words.splitlines():
        line = ''
        for word in p.split():
            next_line = (line + ' ' + word).strip()
            if stringWidth(next_line, font, size) > width:
                check(line, ('Unbreakable text', word))
                result.append(line)
                line = word
            else:
                line = next_line
        if line:
            check(stringWidth(line, font, size) <= width, ('Unbreakable text', line))
            result.append(line)
    # Keep a closing phrase together when left alone on a new line.
    if len(result) > 1 and stringWidth(result[-1],font,size) < .26*width:
        while stringWidth(result[-1],font,size) < .32*width:
            previous, _, word = result[-2].rpartition(' ')
            last = word+' '+result[-1]
            if stringWidth(previous,font,size) < .52*width or stringWidth(last,font,size)>width:
                break
            result[-2:] = [previous, last]
    return result

@functools.lru_cache(maxsize=128)
def qr_path(url):
    qr = qrencoder.QRCode(None, qrencoder.QRErrorCorrectLevel.M)
    qr.addData(url)
    qr.make()
    n = qr.getModuleCount()
    rectangles = []
    for j, row in enumerate(qr.modules):
        for run in re.finditer('1+', ''.join('1' if a else '0' for a in row)):
            rectangles.append(f'{run.start()} {n-j-1} {len(run.group())} 1 re')
    return n, ' '.join(rectangles) + ' f'

class Invitation:
    def __init__(self, art, seal, dst, b, item, code):
        self.book, self.author, self.year, self.slug, first, self.ac, self.pale = EDITION[b]
        self.b, self.item, self.art, self.seal = b, item, art, seal
        self.all = code == 'complete'
        self.edition = 'All levels' if self.all else code
        self.course = 'ENG4U' if self.all else code
        self.site = 'seminarschools.com/' + ('lifeofpi' if b=='p' else 'klara')
        self.base = 'https://' + self.site + '/'
        self.home = self.base if self.all else self.invite(code)
        self.read = self.base+'start/'+('' if self.all else code.lower()+'/')
        self.out = dst / (b + '-invite-' + code + '.pdf')
        self.c = Canvas(str(self.out), pagesize=(612,792), invariant=1,
                        pageCompression=1, pdfVersion=(1,7), lang='en-CA')
        self.c.setTitle(f'{self.book} · Before you read · {self.edition}')
        self.c.setAuthor('Seminar Schools')
        self.c.setCreator('Seminar Schools')
        self.c.setSubject('A pre-reading invitation · ' + self.author)
        self.root = D({'Type':N('StructTreeRoot')})
        self.rootref = self.c._doc.Reference(self.root)
        self.c._doc.Catalog.StructTreeRoot = self.root
        self.c._doc.Catalog.MarkInfo = D({'Marked':'true'})
        self.document = D({'Type':N('StructElem'), 'S':N('Document'), 'P':self.rootref})
        self.ref = self.c._doc.Reference(self.document)
        self.root['K'] = self.ref
        self.children, self.parents, self.marked = [], [], []
        self.page = 1
        self.total = 7 if self.all else 2
        self.selection = None if self.all else next(q for q in item['questions'] if q['code']==code)

    def invite(self, code):
        return self.base+code.lower()+'/'

    def tag(self, role='P', alt=None):
        if role == 'Artifact':
            self.c.addLiteral('/Artifact BMC')
            return
        index = len(self.marked)
        elem = D({'Type': N('StructElem'), 'P': self.ref, 'S': N(role),
                  'K':index, 'Pg':self.c._doc.thisPageRef()})
        if alt:
            elem['Alt'] = S(alt)
        ref = self.c._doc.Reference(elem)
        self.marked.append(ref)
        self.children.append(ref)
        self.c.addLiteral(f'/{role} <</MCID {index}>> BDC')

    def end(self):
        self.c.addLiteral('EMC')

    def link(self, url, x, y, w, h):
        check(urlsplit(url).scheme == 'https', ('Unexpected link',url))
        self.c.linkURL(url, annotation(x,y,w,h))

    def block(self, x, y, words, w=524, font='D', size=11.5, colour=INK,
              leading=None, role='P', limit=None, align='left'):
        rows = lines(words, w, font, size)
        check(not limit or len(rows)<=limit, (self.out, self.page, words, len(rows), limit))
        self.tag(role)
        self.c.setFont(font,size)
        self.c.setFillColor(HexColor(colour))
        paint = {'left':self.c.drawString, 'centre':self.c.drawCentredString,
                 'right':self.c.drawRightString}[align]
        for row in rows:
            check(y+size<764, (self.page, 'Bottom overflow',row))
            paint(x,792-y-size,row)
            y += leading or size*1.28
        self.end()
        return y

    def rect(self, x,y,w,h,colour):
        self.tag('Artifact')
        self.c.setFillColor(HexColor(colour))
        self.c.rect(x,792-y-h,w,h,fill=1,stroke=0)
        self.end()

    def line(self,y,x=44,w=524,col=HAIRLINE,weight=.5):
        self.tag('Artifact')
        self.c.setLineWidth(weight)
        self.c.setStrokeColor(HexColor(col))
        self.c.line(x,792-y,x+w,792-y)
        self.end()

    def panel(self,x,y,w,h,colour=PAPER,rad=1,shadow=2):
        self.tag('Artifact')
        self.c.setFillColor(HexColor(INK))
        if shadow:
            self.c.roundRect(x+shadow,792-y-h-shadow,w,h,rad,fill=1,stroke=0)
        self.c.setFillColor(HexColor(colour))
        self.c.setStrokeColor(HexColor(INK))
        self.c.setLineWidth(1.25)
        self.c.roundRect(x,792-y-h,w,h,rad,fill=1,stroke=1)
        self.end()

    def balloon(self,x,y,w,h):
        self.panel(x,y,w,h,self.pale,12,0)
        self.tag('Artifact')
        base=792-y-h
        self.c.setStrokeColor(HexColor(INK))
        self.c.setLineWidth(1.25)
        self.c.setFillColor(HexColor(self.pale))
        p=self.c.beginPath()
        p.moveTo(x+29,base+.6);p.lineTo(x+22,base-8);p.lineTo(x+44,base+.6)
        self.c.drawPath(p,fill=1,stroke=1)
        self.end()

    def strip(self,title,w=524):
        self.rect(44,34,w,18,INK)
        for j,col in enumerate(STRIP):
            self.rect(44+w-60+j*10,34,10,18,col)
        self.block(51,37,title.upper(),w-75,'B',9,PAPER,role='Artifact',limit=1)

    def band(self,y):
        for j,col in enumerate(STRIP):
            self.rect(44+j*524/6,y,524/6+.1,2.25,col)

    def mark(self,key,label):
        self.c.bookmarkPage(key)
        self.c.addOutlineEntry(label,key)

    def qr(self,url,x,y,caption):
        side=36
        n,path=qr_path(url)
        self.rect(x-6,y-6,side+12,side+12,PAPER)
        self.tag('Figure',caption)
        self.c.saveState()
        self.c.translate(x,792-y-side)
        self.c.scale(side/n,side/n)
        self.c.setFillColor(HexColor('#000000'))
        self.c.addLiteral(path)
        self.c.restoreState()
        self.end()

    def picture(self,x,y,w,h,data):
        self.panel(x,y,w,h,PALE,shadow=2)
        self.tag('Artifact')
        c=self.c
        c.saveState()
        if not c.hasForm('screen'):
            c.beginForm('screen',0,0,332,310)
            c.setFillColor(HexColor(self.ac))
            p=c.beginPath()
            for i in range(1,53):
                for j in range(1,48):
                    p.circle(i*6+j%2*2,j*6,.35)
            c.drawPath(p,stroke=0,fill=1)
            c.endForm()
        c.translate(x,792-y-h)
        clip=c.beginPath()
        clip.rect(0,0,w,h)
        c.clipPath(clip,stroke=0,fill=0)
        c.doForm('screen')
        c.restoreState()
        self.end()
        self.tag('Figure',data['alt'])
        c.drawImage(str(self.art / (data.get('image') or data['file'])),x+4,792-y-h+4,w-8,h-8,
                    preserveAspectRatio=True,anchor='c')
        self.end()
        self.link(data['url'],x,y,w,h)

    def footer(self,invite=True):
        if invite:
            self.line(696,w=464)
            self.block(44,704,self.home[8:-1],384,'B',12,self.ac,limit=1)
            self.block(44,723,self.book+'   /   '+self.edition,390,'D',9.3,SLATE,limit=1)
            self.link(self.home,44,700,400,42)
            self.qr(self.home,520,702,self.book+' · '+self.edition)
            self.link(self.home,513,695,54,54)
            self.block(494,715,str(self.page)+' / '+str(self.total),42,'B',9.4,INK,align='right',role='Artifact')
        else:
            self.line(730)
            self.block(44,736,self.read[8:-1],310,'B',10,self.ac,role='Artifact',limit=1)
            self.link(self.read,44,732,328,20)
            self.block(568,736,self.edition.upper()+'   /   '+str(self.page)+' OF '+str(self.total),172,'B',9.4,SLATE,align='right',role='Artifact')
        self.parents.extend([self.page-1,A(self.marked)])
        self.marked=[]
        self.c.showPage()
        p=self.c._doc.Pages.pages[-1]
        p.__NoDefault__=p.__NoDefault__+['StructParents','Tabs']
        p.StructParents=self.page-1
        p.Tabs=N('S')
        self.page+=1

    def opening(self):
        f=self.item
        pi=self.b=='p'
        intro=f if self.all else self.selection['opening']
        self.mark('opening',intro['title'])
        self.strip('Seminar Schools    /    '+self.edition+'    /    Before you read',456)
        self.tag('Figure','Seminar Schools')
        self.c.drawImage(self.seal,515,708,53,53,mask='auto')
        self.end()
        self.block(44,52,self.book,282,'H',27,role='H1',limit=1)
        self.block(498,66,self.author+'   ·   '+self.year,160,'S',10.6,self.ac,align='right',limit=1)
        self.band(90)
        w=152 if pi else 207
        self.picture(44,106,w,174 if pi else 158,f)
        top=286 if pi else 271
        y=self.block(44,top,f['source'],w,'B',9.1,self.ac,limit=2)
        y=self.block(44,y+1,f['credit'],w,'D',8.7,SLATE,limit=2)
        self.link(f['url'],44,top,w,y-top)
        if f.get('recordUrl'):
            label='Wonderwerk Cave research'
            y+=4
            self.link(f['recordUrl'],44,y-1,w,15)
            y=self.block(44,y,label,w,'B',9.2,self.ac,limit=1)
        check(y<=351,(self.b,'Artwork caption overflow',y))
        x=44+w+18
        width=568-x
        evidence=('Choose one opening on pages 2–6, then use the guide on page 7 to decide what to bring to the seminar in your own paper notebook.' if self.all else intro['evidence'])
        for fs in (11.1,10.8,10.6,10.5):
            lead=len(lines(intro['lead'],width,'S',fs))*fs*1.255
            task=len(lines(intro['task'],width-24,'SB',fs))*fs*1.29+14
            notes=len(lines(evidence,width,'D',fs))*fs*1.24
            gap=(343-101-21-lead-task-notes-15-9)/3
            if gap>=5.5:
                break
        check(gap>=3.2,(self.b,self.course,'Opening too long',gap))
        gap=min(gap,12)
        self.block(x,101,intro['title'],width,'SB',15.7,INK,role='H2',limit=1)
        bottom=self.block(x,122+gap*.65,intro['lead'],width,'S',fs,INK,leading=fs*1.255)
        top=bottom+gap
        self.balloon(x,top,width,task)
        self.block(x+12,top+6,intro['task'],width-24,'SB',fs,leading=fs*1.29)
        bottom=top+task+9+gap
        self.block(x,bottom,'Where to begin' if self.all else 'Your first entry',width,'B',10.6,self.ac,role='H3')
        bottom=self.block(x,bottom+15,evidence,width,'D',fs,INK,leading=fs*1.24)
        check(bottom<=344,(self.b,self.course,'No room for evidence',bottom))
        # In print, moving a hand across a source or rereading aloud changes
        # what a reader can see or hear before the comparison gallery.
        y=self.block(44,351,f['change'],524,'D',10.8,INK,leading=13.6,limit=3)
        self.line(y+7,44,524,self.ac,1)
        label='How would you picture a god if you had to give one a body?' if pi else 'How would you caption these three paintings?'
        y=self.block(44,y+13,label,524,'SB',13.8,self.ac,role='H2',limit=1)+8
        self.gallery(y)

        self.footer()

    def gallery(self,y):
        p=self.item['plates']
        col=166
        starts=[44,223,402]
        cap=9.3
        credit=8.6
        ask=10.5
        info=[len(lines(a['title'],col,'B',cap))*11.6+len(lines(a['credit'],col,'D',credit))*10.4+3 for a in p]
        bottom=max(info)
        measure=max(len(lines(a['ask'],col,'D',ask))*13.1 for a in p)
        h=min(156,678-y-bottom-measure-14)
        check(h>=100,(self.b,'Comparison pictures too small',h))
        for x,a in zip(starts,p):
            self.picture(x,y,col,h,a)
            t=y+h+6
            t=self.block(x,t,a['title'],col,'B',cap,self.ac,leading=11.6,role='H3')
            t=self.block(x,t+2,a['credit'],col,'D',credit,SLATE,leading=10.4)
            self.link(a['url'],x,y+h+5,col,bottom)
            qy=y+h+bottom+13
            self.line(qy-3,x,col)
            t=self.block(x,qy,a['ask'],col,'D',ask,leading=13.1)
            check(t<688,(self.b,a['title'],'Gallery margin',t))

    @staticmethod
    def quoted(value):
        return value if value.startswith(('“','‘','"','«')) else '“'+value+'”'

    def pair(self,q,y,end):
        """Each route stays together, with the book's opening on the left and
        the student's evidence, an outside voice and its source on the right."""
        intro=q['opening']
        rank,code=q['rank'],q['code']
        self.rect(44,y,524,25,TINT[rank])
        self.rect(44,y,5,25,TONE[rank])
        self.block(56,y+3,intro['title'],292,'SB',13.4,TONE[rank],role='H2',limit=1)
        self.link(self.invite(code),50,y,298,25)
        self.block(558,y+5,STEPS[rank]+('    /    '+code+' · '+q['ref'] if q['url'] else ''),
                   205,'B',10.2,INK,align='right',limit=1)
        if q['url']:
            self.link(q['url'],355,y,213,25)
        top=y+33
        quote=intro['quote']
        phrase=self.quoted(quote['text'])
        # Take the largest type that keeps the source with its prompt.
        best=None
        for fs in (11.0,10.8,10.6,10.5):
            for width in (288,284,292,280,296,276,300,272):
                right=524-width-19
                line=fs*1.245
                leftsum=sum(len(lines(t,width-(10 if bold else 0),'B' if bold else 'D',fs))
                            for t,bold in ((intro['lead'],0),(intro['task'],1),(q['text'],0),(q['further'],0)))
                leftpad=(end-top-line*leftsum)/4
                rightheight=15+line*sum(len(lines(intro[k],right,'D',fs)) for k in ('evidence','support'))
                rightheight+=line*(len(lines(phrase,right-16,'S',fs))+len(lines(quote['ask'],right,'D',fs)))
                rightheight+=11.6*len(lines(quote['by'],right-16,'B',9.1))+13
                rightpad=(end-top-rightheight)/4
                score=min(leftpad,rightpad)
                if not best or score>best[0]:
                    best=score,width,right,fs,line,leftpad,rightpad
            if best[0]>=6:
                break
        score,width,right,fs,line,leftpad,rightpad=best
        check(score>=4.0,('Opening needs more space',self.b,code,best))
        leftpad=min(14,leftpad)
        rightpad=min(14,rightpad)
        t=self.block(44,top,intro['lead'],width,'D',fs,INK,leading=line)
        ty=t+leftpad
        t=self.block(54,ty,intro['task'],width-10,'B',fs,self.ac,leading=line)
        self.rect(44,ty+1,3,t-ty-2,self.ac)
        self.line(t+leftpad*.6,44,width)
        t=self.block(44,t+leftpad*1.25,q['text'],width,'D',fs,INK,leading=line)
        t=self.block(44,t+leftpad*.75,q['further'],width,'D',fs,SLATE,leading=line)
        x=568-right
        self.block(x,top,'Your first entry',right,'B',10.8,self.ac,role='H3',limit=1)
        r=self.block(x,top+15,intro['evidence'],right,'D',fs,INK,leading=line)
        r=self.block(x,r+rightpad,intro['support'],right,'D',fs,SLATE,leading=line)
        ty=r+rightpad
        height=line*len(lines(phrase,right-16,'S',fs))+11.6*len(lines(quote['by'],right-16,'B',9.1))+13
        self.rect(x,ty,right,height,self.pale)
        r=self.block(x+8,ty+4,phrase,right-16,'S',fs,INK,leading=line,role='BlockQuote')
        r=self.block(x+8,r+3,quote['by'],right-16,'B',9.1,self.ac,leading=11.6)
        self.link(quote['url'],x,ty,right,height)
        r=self.block(x,ty+height+rightpad,quote['ask'],right,'D',fs,INK,leading=line)
        check(max(t,r)<=end,(self.b,code,'Panel overflow',t,r,end))

    def choices(self):
        for j in range(0,10,2):
            group=self.item['questions'][j:j+2]
            self.mark('choice'+str(j),'  /  '.join(q['opening']['title'] for q in group))
            self.strip(self.book+'    /    All levels    /    Before you read')
            self.pair(group[0],65,366)
            self.pair(group[1],378,666)
            self.block(44,670,'Each title opens the activity online, while the course code takes you to the Ontario curriculum guide.',
                       524,'D',10.5,SLATE,limit=1)
            self.footer()

    def course_block(self,q):
        intro=q['opening']
        level=q['rank']
        self.rect(44,62,524,22,TINT[level])
        self.rect(44,62,5,22,TONE[level])
        self.block(55,65,STEPS[level],220,'B',10.5,TONE[level],role='H2')
        self.block(557,65,self.course+'    /    '+q['ref'],190,'B',10.5,INK,align='right')
        self.link(q['url'],410,62,158,22)
        y=self.block(44,90,intro['support'],524,'D',10.5,SLATE,leading=13.1)
        y=self.block(44,y+5,q['text'],524,'S',10.9,INK,leading=13.7)
        y=self.block(44,y+4,q['further'],524,'D',10.8,self.ac,leading=13.6)
        quote=intro['quote']
        phrase=self.quoted(quote['text'])
        left=244
        y+=8
        h1=13.4*len(lines(phrase,left-20,'S',10.7))+3+11.6*len(lines(quote['by'],left-20,'B',9.2))
        h2=13.7*len(lines(quote['ask'],524-left-25,'D',10.9))
        h=max(h1,h2)+13
        self.panel(44,y,524,h,self.pale,shadow=1.5)
        r=self.block(54,y+(h-h1)/2,phrase,left-20,'S',10.7,INK,leading=13.4,role='BlockQuote')
        self.block(54,r+3,quote['by'],left-20,'B',9.2,self.ac,leading=11.6)
        self.link(quote['url'],44,y,left,h)
        self.rect(44+left,y+8,1,h-16,self.ac)
        self.block(58+left,y+(h-h2)/2,quote['ask'],524-left-25,'D',10.9,INK,leading=13.7)
        return y+h

    def notebook(self,y,fs,pad):
        for i,s in enumerate(self.item['notebook']):
            self.rect(44,y+1,18,18,self.ac)
            self.block(53,y+3,str(i+1),16,'B',10,PAPER,align='centre')
            y=self.block(70,y,s,498,'D',fs,INK,leading=fs*1.24)+pad
        return y-pad

    def closing(self):
        f=self.item
        pi=self.b=='p'
        title='What changes when the sun is your listener?' if pi else 'Which side of the window are you on?'
        self.mark('making','Your reading notebook')
        self.strip(self.book+'    /    '+self.edition+'    /    Before you read')
        start=53 if self.all else self.course_block(self.selection)
        # Content sets the vertical rhythm. Keep the notebook instructions,
        # comparison and extension beside the essay, with no answer lines.
        for fs in ((12,11.8,11.5) if self.all else (11.5,11.2,11,10.8,10.6,10.5)):
            n=sum(len(lines(s,498,'D',fs)) for s in f['notebook'])
            height=fs*1.24*n
            height+=fs*1.24*sum(len(lines(f[k],524,'D',fs)) for k in ('make','rethink','return'))
            boxes=27+max(len(lines(f[k],231,'D',fs)) for k in ('easier','harder'))*fs*1.24
            height+=boxes+3*21+4
            pad=(634-start-height)/10.5
            if pad>=7.5:
                break
        check(pad>=4.5,(self.b,self.course,'Notebook overflow',pad,start,height))
        pad=min(pad,25)
        y=start+pad*1.25
        self.block(44,y,'What will you bring to the seminar?',524,'H',15.8,self.ac,role='H1',limit=1)
        self.block(44,y+22,'You can work from the pictures on paper or follow the links to explore each collection online.',
                   524,'D',10.7,SLATE,limit=1)
        y=self.notebook(y+37+pad*.5,fs,pad*.72)
        y+=pad
        self.block(44,y,title,524,'SB',14.2,self.ac,role='H2',limit=1)
        y=self.block(44,y+21+pad*.2,f['make'],524,'D',fs,INK,leading=fs*1.24)
        y+=pad
        for j,(key,label) in enumerate((('easier','A place to begin'),('harder','A harder question'))):
            x=44+j*270
            self.rect(x,y,253,boxes,TINT[1 if j==0 else 6])
            self.rect(x,y,4,boxes,TONE[1 if j==0 else 6])
            self.block(x+12,y+4,label,231,'SB',11.3,TONE[1 if j==0 else 6],role='H2')
            self.block(x+12,y+21,f[key],231,'D',fs,INK,leading=fs*1.24)
        y+=boxes+pad
        y=self.block(44,y,f['rethink'],524,'D',fs,INK,leading=fs*1.24)
        y+=pad
        self.block(44,y,'Save for your essay',524,'SB',14.2,self.ac,role='H2')
        y=self.block(44,y+21+pad*.2,f['return'],524,'D',fs,INK,leading=fs*1.24)
        check(y<636,(self.b,self.course,'Essay overflow',y))
        self.line(638)
        self.block(44,641,'Where will you go next?',524,'H',16.6,INK,role='H2')
        for j,(label,url,sub) in enumerate((('Start '+self.book,self.read,'First seminar   ·   '+self.edition),
                                          ('Find more modules',MODULES,'Seminar Schools'))):
            x=44+j*270
            self.panel(x,673,253,50,self.pale if j==0 else PAPER)
            self.qr(url,x+204,680,label)
            self.block(x+10,679,label,180,'SB',11.9,self.ac,role='H2',limit=1)
            self.block(x+10,699,sub,179,'D',9.7,INK,limit=1)
            self.link(url,x,673,253,50)
        self.footer(invite=False)

    def run(self):
        self.opening()
        if self.all:
            self.choices()
        self.closing()
        check(self.page==self.total+1,'Page count')
        self.root['ParentTree']=self.c._doc.Reference(D({'Nums':A(self.parents)}))
        self.root['ParentTreeNextKey']=self.page-1
        self.document['K']=A(self.children)
        self.c.save()

def build(source, data, output):
    os.environ['SOURCE_DATE_EPOCH']='1797897600'
    rl_config.useA85=0
    output.mkdir(exist_ok=True,parents=True)
    source=source.resolve(strict=True)
    art=source/'workshop'
    for alias,name in [('D','DMSans_400Regular'),('B','DMSans_700Bold'),('S','Lora_400Regular'),
                       ('SB','Lora_700Bold'),('H','PlayfairDisplay_700Bold')]:
        registerFont(TTFont(alias,str(source/'type'/(name+'.ttf'))))
    with fitz.open(art/'school.png') as image:
        scale=320/max(image[0].rect.width,image[0].rect.height)
        seal=ImageReader(io.BytesIO(image[0].get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=True).tobytes('png')))
    items=json.loads(data.read_text(encoding='utf8'))
    for b in ['p','k']:
        info=items[b]
        questions=info['questions']
        check(info['image']==('dawn.jpg' if b=='p' else 'doorway.jpg'),'Image selection')
        check(sorted(q['code'] for q in questions)==sorted([*COURSES,'own']),'Course set')
        check(sorted(q['rank']for q in questions)==[q['rank'] for q in questions],'Level order')
        check(set(q['rank']for q in questions)==set(range(1,8)),'Missing level')
        check(len(set(q['text'] for q in questions))==10,'Repeated question')
        check(len(info['notebook'])==3 and all(info['notebook']),'Notebook instructions')
        for key in ('task','lead','evidence'):
            check(len({q['opening'][key] for q in questions})==10,'Repeated opening '+key)
        for q in questions:
            note=q['opening']
            check(note['title'] and note['support'] and all(note['quote'][k] for k in ('text','by','ask','url')),'Incomplete opening')
        plates=info['plates']
        expected=('p14','p02','p05') if b=='p' else ('k01','k14','k20')
        check([a['file'] for a in plates]==['comparisons/'+n+'.jpg' for n in expected],'Artwork order')
        for a in plates:
            img=art/a['file']
            check(not img.is_symlink() and hashlib.sha256(img.read_bytes()).hexdigest()==a['sha256'],'Artwork has changed')
            check(a['alt'] and a['url'].startswith('https://') and a['rights'] in ('CC0','Public Domain'),'Source')
        for code in ['complete',*COURSES]:
            filename=output/(b+'-invite-'+code+'.pdf')
            check(not filename.is_symlink(),'Unexpected destination')
            Invitation(art,seal,output,b,info,code).run()
    print('Built two illustrated pre-reading invitations and eighteen course selections.')

if __name__=='__main__':
    if len(sys.argv)!=4:
        raise SystemExit('Expected the novels directory, invitation data and output directory.')
    build(*map(Path,sys.argv[1:]))
