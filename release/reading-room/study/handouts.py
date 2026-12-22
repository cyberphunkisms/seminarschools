"""Build two pre-reading invitations and their 18 course selections from one source.

python -B handouts.py SOURCE_NOVELS_DIR JSON_PATH OUTPUT_DIR
"""
from pathlib import Path
import functools
import io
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
        self.base = MODULES + 'novels/' + self.slug + '/'
        self.home = self.invite(self.course) + ('&all=1' if self.all else '')
        self.read = self.base + '?lesson=' + first + '&c=' + self.course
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
        return self.base + '?invite=1&c=' + code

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

    def balloon(self,y,h):
        self.panel(44,y,524,h,self.pale,15,0)
        self.tag('Artifact')
        base=792-y-h
        self.c.setStrokeColor(HexColor(INK))
        self.c.setLineWidth(1.25)
        self.c.setFillColor(HexColor(self.pale))
        p=self.c.beginPath()
        p.moveTo(84,base+.6);p.lineTo(74,base-10);p.lineTo(100,base+.6)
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
        side=44
        n,path=qr_path(url)
        self.rect(x-6,y-6,side+12,side+12,PAPER)
        self.tag('Figure',caption + '. ' + url)
        self.c.saveState()
        self.c.translate(x,792-y-side)
        self.c.scale(side/n,side/n)
        self.c.setFillColor(HexColor('#000000'))
        self.c.addLiteral(path)
        self.c.restoreState()
        self.end()

    def picture(self,x,y,w,h):
        data=self.item
        self.panel(x,y,w,h,self.pale,shadow=3)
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
        c.drawImage(str(self.art / data['image']),x+4,792-y-h+4,w-8,h-8,
                    preserveAspectRatio=True,anchor='c')
        self.end()
        self.link(data['url'],x,y,w,h)

    def footer(self,invite=True):
        if invite:
            self.line(697,w=443)
            self.block(44,706,'Open the invitation and try any level',405,'B',11,self.ac,limit=1)
            self.block(44,727,self.home[8:],425,'D',9,SLATE,limit=1)
            self.link(self.home,44,702,425,40)
            self.qr(self.home,514,702,'Open the invitation')
            self.link(self.home,507,695,58,58)
            self.block(481,725,str(self.page)+' / '+str(self.total),41,'B',10,INK,align='right',role='Artifact')
        else:
            self.line(731)
            self.block(44,740,'SEMINAR SCHOOLS     /     '+self.edition.upper(),300,'B',9,self.ac,role='Artifact')
            self.block(568,738,str(self.page)+' / '+str(self.total),44,'B',10,INK,align='right',role='Artifact')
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
        self.mark('opening',f['title'])
        self.strip('Seminar Schools    /    '+self.edition+'    /    Before you read',444)
        self.tag('Figure','Seminar Schools')
        self.c.drawImage(self.seal,502,694,66,66,mask='auto')
        self.end()
        self.block(44,55,self.book,446,'H',40,role='H1',limit=1)
        self.block(45,108,self.author+'    /    '+self.year,440,'S',13,self.ac,limit=1)
        self.band(138)
        width=195 if self.b=='p' else 288
        self.picture(44,156,width,228)
        x=44+width+22
        w=568-x
        y=self.block(x,153,f['title'],w,'SB',17.5,INK,role='H2',limit=2)
        y=self.block(x,y+7,f['lead'],w,'S',11.9,INK,limit=8)
        note=('If you prefer, let an imaginary traveller describe the morning.' if self.b=='p' else
              'When you cross out a word, use a single line so you can still read it later.')
        y=self.block(x,y+5,note,w,'D',10.7,SLATE,limit=3)
        self.line(y+7,x,w,self.ac,.8)
        y+=13
        top=y
        y=self.block(x,y,f['source'],w,'B',9.8,self.ac,limit=2)
        y=self.block(x,y+2,f['credit'],w,'D',9.3,SLATE,limit=2)
        self.link(f['url'],x,top,w,y-top+1)
        if f.get('recordUrl'):
            y+=6
            label='Wonderwerk Cave research record'
            self.link(f['recordUrl'],x,y-1,stringWidth(label,'B',9.6),15)
            y=self.block(x,y,label,w,'B',9.6,self.ac,limit=1)
            self.line(y+1,x,stringWidth(label,'B',9.6),self.ac,.65)
        check(y<=389,(self.b,'Artwork caption overflow',y))
        task_lines=lines(f['task'],488,'SB',12.7)
        check(len(task_lines)<=3,'Long first response prompt')
        self.balloon(403,65)
        self.block(62,403+(65-len(task_lines)*16.3)/2-1,f['task'],488,'SB',12.7,leading=16.3)
        if self.all:
            for i in range(4):
                self.line(503+24*i)
            self.block(44,596,'Which word would you keep?',524,'SB',14,self.ac,role='H2')
            text=('Circle one word that would help your listener feel the morning. On the next page, choose a question that might make you change it.' if self.b=='p' else
                  'Circle the word in your caption you would most like to ask the girl about. On the next page, choose a question that might change your caption.')
            self.block(44,623,text,524,'D',11.9,INK,limit=3)
            self.c.linkAbsolute('Choose a question','choices',annotation(44,592,524,88))
        else:
            for i in range(3):
                self.line(498+22*i)
            q=next(n for n in f['questions'] if n['code']==self.course)
            level=q['rank']
            self.rect(44,558,524,22,TINT[level])
            self.rect(44,558,5,22,TONE[level])
            self.block(55,562,str(level)+'   '+STEPS[level],285,'B',10.5,TONE[level],role='H2')
            self.block(557,562,self.course+'    /    '+q['ref'],190,'B',10.5,INK,align='right')
            self.link(q['url'],410,558,158,22)
            bottom=self.block(44,588,q['text'],524,'D',12.1,INK,limit=3)
            for y in [654,676]:
                if y>bottom+13:
                    self.line(y)
        self.footer()

    def choices(self):
        self.mark('choices','Questions at every level')
        self.strip(self.book+'    /    All levels    /    Before you read')
        self.block(44,60,'Which question would you like to try?',524,'H',24,role='H1',limit=1)
        self.block(44,103,'Start anywhere and write your answer in your notebook. The numbers show the level of the question. Each course code links to its Ontario curriculum guide.',524,'D',11.4,SLATE,limit=2)
        questions=self.item['questions']
        for tenths in range(119,104,-1):
            fs=tenths/10
            step=1.24*fs
            heights=[max(34,step*len(lines(q['text'],405,'D',fs))) for q in questions]
            gap=(566-sum(heights))/len(heights)
            if gap>=7:
                break
        check(gap>=7,'Question group needs more space')
        y=148
        for q,h in zip(questions,heights):
            rank=q['rank']
            code=q['code']
            rh=h+gap
            self.line(y)
            self.rect(44,y+1,4,rh-2,TONE[rank])
            self.rect(49,y+1,99,rh-2,TINT[rank])
            self.block(54,y+(rh-28)/2,str(rank)+'  '+(STEPS[rank] if rank!=7 else 'Inquiry'),
                       92,'B',9.3,TONE[rank],role='H2',limit=1)
            self.block(54,y+(rh-28)/2+15,code+'   ·   '+q['ref'] if code!='own' else 'Your question',
                       92,'B',9.7,INK,limit=1)
            if q.get('url'):
                self.link(q['url'],49,y+1,99,rh-2)
            count=len(lines(q['text'],405,'D',fs))
            self.block(158,y+(rh-step*count)/2-.3,q['text'],405,'D',fs,INK,leading=step)
            self.link(self.invite(code) if code!='own' else self.home,154,y+1,413,rh-2)
            y+=rh
        self.line(y)
        self.footer(invite=False)

    def closing(self):
        f=self.item
        pi=self.b=='p'
        title='What changes when you speak?' if pi else 'Which side of the window are you on?'
        self.mark('making',title)
        self.strip(self.book+'    /    '+self.edition+'    /    Before you read')
        self.block(44,60,title,524,'H',24,role='H1',limit=1)
        self.block(44,104,f['make'],524,'S',12.1,INK,limit=3)
        for j,label in enumerate(('On the radio','Speaking to the sun') if pi else ('From the street','Inside the shop')):
            x=44+j*270
            self.panel(x,170,253,139)
            self.rect(x+.75,170.75,251.5,23,self.pale)
            self.block(x+10,175,label,226,'B',10.6,self.ac,role='H2')
            if pi:
                for k in range(4):
                    self.line(222+k*23,x+12,229)
        for j,(key,label) in enumerate((('easier','Try this first'),('harder','Try a harder question'))):
            x=44+j*270
            self.rect(x,333,253,120,TINT[1 if j==0 else 6])
            self.rect(x,333,4,120,TONE[1 if j==0 else 6])
            self.block(x+13,341,label,229,'SB',12.7,TONE[1 if j==0 else 6],role='H2')
            self.block(x+13,367,f[key],228,'D',11.3,INK,limit=5)
        self.block(44,470,'Save for your essay',524,'SB',15,self.ac,role='H2')
        self.block(44,496,f['return'],524,'D',11.8,INK,limit=3)
        self.line(570)
        self.line(593)
        self.block(44,607,'Where will you go next?',524,'H',19,INK,role='H2')
        self.block(44,637,'Choose a link or scan its code to explore another module or begin the first seminar.',524,'D',11.1,SLATE,limit=1)
        for j,(label,url,sub) in enumerate((('Find more modules',MODULES,'seminarschools.com/modules/'),
                                          ('Start '+self.book,self.read,'First seminar   ·   '+self.course))):
            x=44+j*270
            self.panel(x,662,253,58,self.pale if j==0 else PAPER)
            self.qr(url,x+201,669,label)
            self.block(x+10,671,label,180,'SB',13.5,self.ac,role='H2',limit=1)
            self.block(x+10,697,sub,179,'D',9.8,INK,limit=1)
            self.link(url,x,662,253,58)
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
        for code in ['complete',*COURSES]:
            filename=output/(b+'-invite-'+code+'.pdf')
            check(not filename.is_symlink(),'Unexpected destination')
            Invitation(art,seal,output,b,info,code).run()
    print('Built two illustrated pre-reading invitations and eighteen course selections.')

if __name__=='__main__':
    if len(sys.argv)!=4:
        raise SystemExit('Expected the novels directory, invitation data and output directory.')
    build(*map(Path,sys.argv[1:]))
