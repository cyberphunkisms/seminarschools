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
        self.total = 3 if self.all else 2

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
            self.block(44,704,self.site,384,'B',12,self.ac,limit=1)
            self.block(44,723,self.book+'   /   '+self.edition,390,'D',9.3,SLATE,limit=1)
            self.link(self.home,44,700,400,42)
            self.qr(self.home,520,702,self.book+' · '+self.edition)
            self.link(self.home,513,695,54,54)
            self.block(494,715,str(self.page)+' / '+str(self.total),42,'B',9.4,INK,align='right',role='Artifact')
        else:
            self.line(730)
            self.block(44,736,self.site,310,'B',10,self.ac,role='Artifact',limit=1)
            self.link(self.home,44,732,328,20)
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
        self.mark('opening',f['title'])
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
        bottom=self.block(x,101,f['title'],width,'SB',15.7,INK,role='H2',limit=2)
        bottom=self.block(x,bottom+5,f['lead'],width,'S',10.8,INK,leading=14.3,limit=6)
        height=14.9*len(lines(f['task'],width-24,'SB',11.1))+15
        self.balloon(x,bottom+10,width,height)
        bottom=self.block(x+12,bottom+17,f['task'],width-24,'SB',11.1,leading=14.9,limit=5)+8
        ruled=[y for y in [bottom+30,bottom+49,bottom+68,bottom+87] if y<=336]
        for y in ruled:
            self.line(y,x,width)
        check(ruled,(self.b,'No room for first words',bottom))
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

    def choices(self):
        self.mark('choices','Questions at every level')
        self.strip(self.book+'    /    All levels    /    Before you read')
        self.block(44,57,'Which question would you like to try?',524,'H',19.5,role='H1',limit=1)
        self.block(44,90,'Choose a question you would like to discuss, then see whether the second question changes your answer. Each course code opens the Ontario curriculum guide.',524,'D',10.5,SLATE,leading=13.2,limit=2)
        questions=self.item['questions']
        w=437
        for tenths in range(110,104,-1):
            fs=tenths/10
            step=1.205*fs
            heights=[max(31,step*(len(lines(q['text'],w,'D',fs))+len(lines(q['further'],w,'D',fs)))+2) for q in questions]
            gap=(592-sum(heights))/len(heights)
            if gap>=4.3:
                break
        check(gap>=4.3,('Question group needs more space',self.b,gap,heights))
        y=126
        for q,h in zip(questions,heights):
            rank=q['rank']
            code=q['code']
            rh=h+gap
            self.line(y)
            self.rect(44,y+1,4,rh-2,TONE[rank])
            self.rect(49,y+1,76,rh-2,TINT[rank])
            self.block(53,y+(rh-25)/2,STEPS[rank] if rank!=7 else 'Inquiry',
                       69,'B',8.7,TONE[rank],role='H2',limit=1)
            self.block(53,y+(rh-25)/2+13,code+'   ·   '+q['ref'] if code!='own' else 'Your question',
                       66,'B',9.15,INK,limit=1)
            if q.get('url'):
                self.link(q['url'],49,y+1,76,rh-2)
            t=self.block(131,y+(rh-h)/2-.4,q['text'],w,'D',fs,INK,leading=step)
            self.block(131,t+2,q['further'],w,'D',fs,self.ac,leading=step)
            self.link(self.invite(code) if code!='own' else self.home,126,y+1,442,rh-2)
            y+=rh
        self.line(y)
        self.footer(invite=False)

    def closing(self):
        f=self.item
        pi=self.b=='p'
        title='What changes when the sun is your listener?' if pi else 'Which side of the window are you on?'
        self.mark('making',title)
        self.strip(self.book+'    /    '+self.edition+'    /    Before you read')
        if self.all:
            y=self.block(44,58,'Which words would you keep from your first answer?',524,'SB',15,self.ac,role='H2',limit=1)
            y=self.block(44,y+5,f['rethink'],524,'D',11.1,INK,limit=3)
            for i in range(4):
                self.line(y+22+i*19)
        else:
            q=next(n for n in f['questions'] if n['code']==self.course)
            level=q['rank']
            self.rect(44,64,524,22,TINT[level])
            self.rect(44,64,5,22,TONE[level])
            self.block(55,68,STEPS[level],285,'B',10.2,TONE[level],role='H2')
            self.block(557,68,self.course+'    /    '+q['ref'],190,'B',10.2,INK,align='right')
            self.link(q['url'],410,64,158,22)
            y=self.block(44,94,q['text'],524,'S',11,INK,leading=14.2,limit=3)
            y=self.block(44,y+5,q['further'],524,'D',10.8,self.ac,leading=13.8,limit=3)
            y=self.block(44,y+5,f['rethink'],524,'D',10.5,INK,leading=13,limit=3)
            check(y<=191,(self.b,'First response overflow',y))
            for t in [177,197]:
                if t>y+12:
                    self.line(t)
        self.block(44,206,title,524,'H',19.5,role='H1',limit=1)
        self.block(44,239,f['make'],524,'S',10.9,INK,leading=14,limit=3)
        for j,label in enumerate(('On the radio','Speaking to the sun') if pi else ('From the street','Inside the shop')):
            x=44+j*270
            self.panel(x,292,253,119)
            self.rect(x+.75,292.75,251.5,21,self.pale)
            self.block(x+10,296,label,226,'B',10.3,self.ac,role='H2')
            if pi:
                for k in range(4):
                    self.line(336+k*20,x+12,229)
        for j,(key,label) in enumerate((('easier','A place to begin'),('harder','A harder question'))):
            x=44+j*270
            self.rect(x,428,253,96,TINT[1 if j==0 else 6])
            self.rect(x,428,4,96,TONE[1 if j==0 else 6])
            self.block(x+12,434,label,229,'SB',11.5,TONE[1 if j==0 else 6],role='H2')
            self.block(x+12,454,f[key],229,'D',10.6,INK,leading=12.9,limit=5)
        self.block(44,537,'Save for your essay',524,'SB',13.8,self.ac,role='H2')
        y=self.block(44,562,f['return'],524,'D',10.9,INK,leading=13.9,limit=4)
        for t in [612,632]:
            if t>y+10:
                self.line(t)
        self.block(44,642,'Where will you go next?',524,'H',16.6,INK,role='H2')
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
