"""Build and check the printable public student editions."""
import gc,json,sys,re,os,hashlib,math,time,functools
from pathlib import Path as P
from reportlab import rl_config
rl_config.useA85=0
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfdoc as doc
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.lib.colors import HexColor
from reportlab.graphics.barcode import qrencoder
import pymupdf as pdf
from PIL import Image
import zxingcpp
pub=P(sys.argv[1]).resolve()
def verify(page,expected,rect):
 pix=page.get_pixmap(matrix=pdf.Matrix(3,3),colorspace=pdf.csGRAY,clip=rect,alpha=False)
 image=Image.frombytes('L',(pix.width,pix.height),pix.samples)
 read=zxingcpp.read_barcode(image)
 assert read and read.text==expected[0],(page.number,expected,read and read.text)
os.environ['SOURCE_DATE_EPOCH']='1797897600'
reading=json.loads((pub/'workshop/readings.js').read_text().split('=',1)[1].strip().rstrip(';'))
fontroot=pub/'type'
for alias,file in [('D','DMSans_400Regular'),('B','DMSans_700Bold'),('S','Lora_400Regular'),('SB','Lora_700Bold'),('I','Lora_400Regular_Italic'),('H','PlayfairDisplay_700Bold'),('Pen','Caveat_700Bold')]:
 registerFont(TTFont(alias,str(fontroot/(file+'.ttf'))))
D=doc.PDFDictionary; A=doc.PDFArray; PN=doc.PDFName; PS=doc.PDFString
ink='#162833'; mid='#415467'; rule='#899ca3'
prism=['#a22f35','#ca6327','#d5910c','#368265','#2c71a1','#624982']
pal={'k':('#914019','#f9e9c3','#db9313'),'p':('#105a69','#e3f2ee','#137680'),'f':('#503862','#efe8f0','#735887')}
frames=json.loads((pub/'workshop/frames.json').read_text())
safe=frames['safe']
# A bookmark should be as safe for a first-time reader as the printed ledger.
companion_titles={'k04':'At the Falls','k07':'In the studio','k10':'By the window','k11':'Passing time','k12':'A conversation','p05':'On board','p07':'A boundary','p09':'In the branches','p10':'At the shore','p11':'Questions for Pi','p12':'A page from the file'}
sections={'k':['At the window','An invitation','Messages and drawings','In the studio','At the house','The sixth part','Reading across books','The essay'],'p':['Pondicherry','The Pacific','Questions for Pi','A scene on stage']}
slug={'k':'klara-and-the-sun','p':'life-of-pi','f':'frankenstein'}
orders={'k':list(range(1,7))+list(range(8,23))+[7]+list(range(23,47)), 'p':[12,11,3,13,14,2,1,4,15,5,6,16,7,8,17,9,10,18], 'f':list(range(1,13))}
@functools.lru_cache(None)
def qrdata(url):
 q=qrencoder.QRCode(None,qrencoder.QRErrorCorrectLevel.M)
 q.addData(url);q.make()
 n=q.getModuleCount();arr=[int(b) for row in q.modules for b in row]
 pieces=[]
 for j in range(n):
  row=[x&1 for x in arr[j*n:(j+1)*n]]
  for m in re.finditer('1+',''.join('1' if c else '0' for c in row)):
   pieces.append(f'{m.start()} {n-j-1} {m.end()-m.start()} 1 re')
 return n,' '.join(pieces)+' f'
def clean(t):
 return str(t).replace('**','').replace('→',' to ').replace('‑','-').replace('…','...').replace('–','–').strip()
@functools.lru_cache(30000)
def lines(t,w,f,s):
 rows=[]
 for pp in t.split('\n'):
  row=''
  for word in pp.split():
   candidate=(row+' '+word).strip()
   if stringWidth(candidate,f,s)>w:
    if row:rows.append(row)
    row=word
   else:row=candidate
   if stringWidth(row,f,s)>w: raise ValueError((row,w,f,s))
  if row:rows.append(row)
 return rows
seminars=json.loads((pub/'workshop/seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))
groups=seminars["books"]
studies=json.JSONDecoder().raw_decode((pub/'workshop/studio.js').read_text().split('const studies=',1)[1])[0]
assert len(studies['main'])==64
def study(r,kind):return studies['main' if kind=='student' else 'earlier'][r['id']]
bookOnly={
 'k43':{'ESLDO':'Who speaks about Josie in the Yard? What does Manager ask Klara to remember?','ENG2D':'Who gives the sound of humming its meaning in your two captions? Where does Manager try to do something similar?','ENG2P':'Draw three hands passing a recording along. At whose hand would you ask for permission? Find the equivalent moment in the Yard.','ENG3C':'Write a label for a family recording that leaves the singer unnamed. Which detail would Klara want to add?','ENG4E':'Who could give permission to play the recording in public? Use the Yard conversation to explain whose voice a listener might miss.'},
 'k45':{'ESLDO':'Name one object Klara sees. Where would you draw it in the view from the street?','ENG3E':'Write two captions for a child outside the window. Which one tells us too much about Klara?','ENG4C':'Which strip gives a stranger the best introduction to Klara? Choose the panel you would print on a book cover.'},
 'p18':{'ENG3E':'Write two directions for a paper tiger leaving the stage. Which direction asks the audience to read a human feeling into a movement?','ENG4E':'A playbill promises a final farewell. Which gesture could make that promise misleading? Write a replacement line.'}
}
def prompt(r,course,kind):
 if kind=='student' and course in bookOnly.get(r['id'],{}):return bookOnly[r['id']][course]
 return study(r,kind)['eng'+course[3]] if course in ('ENG3U','ENG4U') else r['courses'][course]
paper={k:x['panels'] for k,x in {**seminars['legacy'],**seminars['units']}.items() if 'panels' in x}
def data(b,legacy):
 bank=seminars['legacy' if legacy or b=='f' else 'units']
 media=seminars['media']
 keys=[f'{b}{n:02d}' for n in range(1,13)] if legacy else [key for name,seq in seminars['books'][b] for key in seq]
 rows=[]
 for key in keys:
  row=bank[key]
  assert set(row['courses'])==set(reading['courses'])
  rows.append({**row,'id':key,'art':media[row.get('art',key)]})
 return rows,media[b+'00']
from reportlab.lib.utils import ImageReader
import io
with pdf.open(pub/'workshop/school.png') as source:
 scale=480/max(source[0].rect.width,source[0].rect.height)
 logo=ImageReader(io.BytesIO(source[0].get_pixmap(matrix=pdf.Matrix(scale,scale),alpha=True).tobytes('png')))
class Book:
 def __init__(self,b,course,typ,out,rows,hero):
  global ac,light,accent
  self.b=b;self.course=course;self.typ=typ;self.rows=rows;self.hero=hero;self.out=P(out);self.out.parent.mkdir(parents=True,exist_ok=True)
  ac,light,accent=pal[b];self.title,self.author,self.date=reading['books'][b][:3];self.ex=reading['expectations'][course]['standard'];self.c=canvas.Canvas(str(out),pagesize=(612,792),invariant=1,pageCompression=1,pdfVersion=(1,7),lang='en-CA')
  self.c.setCreator('Seminar Schools');self.c.setTitle(self.title+' · '+course+' · '+{'student':'Reading notebook','legacy':'Companion readings'}[typ]);self.c.setAuthor('Seminar Schools'); self.c.setSubject('Literary seminar · '+self.title)
  self.root=D({'Type':PN('StructTreeRoot')});self.rref=self.c._doc.Reference(self.root);self.parents=[];self.kids=[];self.pg=1;self.mc=[];self.urls=[]
  self.c._doc.Catalog.StructTreeRoot=self.root;self.c._doc.Catalog.MarkInfo=D({'Marked':'true'})
  self.docel=D({'Type':PN('StructElem'),'S':PN('Document'),'P':self.rref});self.docref=self.c._doc.Reference(self.docel)
  self.root['K']=self.docref
 def tag(self,name='P',alt=None):
  c=self.c
  if name=='Artifact':c.addLiteral('/Artifact BMC');return
  n=len(self.mc);e=D({'Type':PN('StructElem'),'S':PN(name),'P':self.docref,'K':n,'Pg':c._doc.thisPageRef()})
  if alt:e['Alt']=PS(clean(alt))
  ref=c._doc.Reference(e);self.mc.append(ref);self.kids.append(ref)
  c.addLiteral(f'/{name} <</MCID {n}>> BDC')
 def end(self):self.c.addLiteral('EMC')
 def block(self,x,top,t,w=520,f='D',s=11,col=ink,lead=None,tag='P',align='left',maxrows=None):
  t=clean(t);rows=lines(t,w,f,s)
  if maxrows:
   while len(rows)>maxrows and s>8.5:s-=.25;rows=lines(t,w,f,s)
   assert len(rows)<=maxrows,(self.b,self.pg,t,rows,maxrows)
  if not rows:return top
  step=lead or s*1.33
  self.tag(tag);c=self.c;c.setFillColor(HexColor(col));c.setFont(f,s)
  for line in rows:
   if top+s>770:raise ValueError((self.b,self.pg,line,top))
   (c.drawString if align=='left' else c.drawRightString if align=='right' else c.drawCentredString)(x,792-top-s,line)
   top+=step
  self.end()
  return top
 def hline(self,y,x=44,w=524,c=rule,weight=.55):
  self.tag('Artifact');self.c.setStrokeColor(HexColor(c));self.c.setLineWidth(weight);self.c.line(x,792-y,x+w,792-y);self.end()
 def rect(self,x,y,w,h,col):
  self.tag('Artifact');self.c.setFillColor(HexColor(col));self.c.rect(x,792-y-h,w,h,fill=1,stroke=0);self.end()
 def ink(self,y,x=44,w=524):
  for n,col in enumerate(prism):self.rect(x+n*w/6,y,w/6+.1,2.25,col)
 def bookmark(self,name,key):self.c.bookmarkPage(key);self.c.addOutlineEntry(name,key)
 def panel(self,x,y,w,h,fill='#ffffff',edge='#162833',shift=2,rad=1,weight=1.25):
  self.tag('Artifact');c=self.c;c.saveState()
  if shift:
   c.setFillColor(HexColor(edge));c.roundRect(x+shift,792-y-h-shift,w,h,rad,fill=1,stroke=0)
  c.setLineWidth(weight);c.setStrokeColor(HexColor(edge));c.setFillColor(HexColor(fill));c.roundRect(x,792-y-h,w,h,rad,fill=1,stroke=1)
  c.restoreState();self.end()
 def balloon(self,x,y,w,h,mode='speech',fill='#ffffff'):
  self.panel(x,y,w,h,fill,shift=0,rad=min(14,h/3))
  if mode=='plain':return
  self.tag('Artifact');c=self.c;c.saveState()
  cy=792-y-h;c.setFillColor(HexColor(fill));c.setStrokeColor(HexColor(ink));c.setLineWidth(1.25)
  if mode=='thought':
   for j in range(2):c.circle(x+36-j*8,cy-5-j*5,3.1-j,fill=1,stroke=1)
  else:
   pen=c.beginPath();pen.moveTo(x+32,cy+.6);pen.lineTo(x+24,cy-11);pen.lineTo(x+48,cy+.6);c.drawPath(pen,fill=1,stroke=1)
  c.restoreState();self.end()
 def tagstrip(self,y,title,x=44,w=524):
  self.rect(x,y,w,18,ink)
  for j,col in enumerate(prism):self.rect(x+w-60+j*10,y,10,18,col)
  self.block(x+7,y+3,title.upper(),w-80,'B',9,'#ffffff',tag='H2',maxrows=1)
 def plate(self,pic,x,y,w,h):
  # Keep the entire image visible, including its edges and inscriptions.
  self.panel(x,y,w,h,light,shift=3)
  self.tag('Artifact');c=self.c;c.saveState();c.setFillColor(HexColor(ac))
  # Reuse one screen of halftone dots across all plates in this edition.
  if not c.hasForm('shade'):
   c.beginForm('shade',0,0,306,306)
   mask=c.beginPath()
   for i in range(1,51):
    for j in range(1,51):mask.circle(i*6+j%2*2,j*6,.38)
   c.drawPath(mask,stroke=0,fill=1);c.endForm()
  c.translate(x,792-y-h)
  clip=c.beginPath();clip.rect(0,0,w,h);c.clipPath(clip,stroke=0,fill=0);c.doForm('shade')
  c.restoreState();self.end()
  self.image(pic,x+4,y+4,w-8,h-8)
 def guide_title(self,r):
  return (companion_titles if self.typ=='legacy' else safe).get(r['id'],r['title'])
 def header(self,r,i,section,first=True):
  if first:self.bookmark(self.guide_title(r),r['id'])
  self.tagstrip(30,f'{self.title}    /    {self.course}    /    {section}')
  self.block(496,33,f'{i:02d}   /   {len(self.rows):02d}',55,'B',9,'#ffffff',align='right',tag='Artifact')
  hold=self.typ=='student' and r['id']=='p10' and first
  title='The last page of the report' if hold else r['title']
  anchor='Chapter 99 · Write your own report before you read Chapter 100.' if hold else r['anchor']
  self.block(44,55,title,524,'H',24,ink,tag='H1',maxrows=1)
  self.block(44,91,anchor,524,'B',10,ac,tag='P',maxrows=1)
  return 117
 def image(self,pic,x,y,w,h):
  self.tag('Figure',pic['alt']);self.c.drawImage(str(pub/pic['file']),x,792-y-h,w,h,preserveAspectRatio=True,anchor='c');self.end()
  self.c.linkURL(pic['url'],(x,792-y-h,x+w,792-y),relative=0)
 def url(self,id):
  return f'https://seminarschools.com/modules/novels/{slug[self.b]}/?'+('s='+str(int(id[1:])) if self.typ=='legacy' or self.b=='f' else 'lesson='+id)+f'&c={self.course}'
 def bottom(self,r,tip=None,*,curriculum_link=False):
  u=self.url(r['id']);self.hline(690);self.block(44,702,tip or 'Scan for the seminar. You can also work entirely on paper.',407,'B',10,ac,maxrows=2)
  self.block(44,732,u[8:] if self.typ=='legacy' else f"seminarschools.com/modules/novels/{slug[self.b]}/   ·   {r['id'].upper()}   ·   {self.course}",412,'D',9,mid,maxrows=1)
  # On pages with a curriculum reference, leave a two-point gap between the two links.
  self.c.linkURL(u,(42,42,448,68 if curriculum_link else 94))
  n,geom=qrdata(u);side=44;self.tag('Figure','Open this reading. '+u);self.c.saveState();self.c.translate(513.5,41.5);self.c.scale(side/n,side/n);self.c.setFillColor(HexColor('#000000'));self.c.addLiteral(geom);self.c.restoreState();self.end()
  self.c.linkURL(u,(493,25,576,103))
  self.block(477,728,str(self.pg),40,'SB',11,ink,align='right',tag='Artifact')
  self.closepage(u)
 def closepage(self,url):
  self.parents.extend([self.pg-1,A(self.mc)]);self.mc=[];self.urls.append(url);self.c.showPage()
  p=self.c._doc.Pages.pages[-1];p.__NoDefault__=p.__NoDefault__+['StructParents','Tabs'];p.StructParents=self.pg-1;p.Tabs=PN('S');self.pg+=1
 def footer(self):
  self.hline(727);self.block(44,739,'SEMINAR SCHOOLS    /    '+self.course,410,'B',9,ac,tag='Artifact');self.block(568,737,str(self.pg),45,'SB',11,align='right',tag='Artifact');self.closepage(None)
 def credit(self,pic,x,y,w):
  src=pic['url'].replace('https://','').replace('www.','')
  t=pic['credit'].rstrip('.')+' · '+pic['rights']
  if pic.get('title'):t=pic['title'].rstrip('.')+' · '+t
  self.c.linkURL(pic['url'],(x,792-y-38,x+w,792-y))
  h=self.block(x,y,t,w,'D',8.7,mid,maxrows=3)
  if stringWidth(src,'D',8.6)<w:return self.block(x,h,src,w,'D',8.6,ac)
  return h
 def opening_art(self):
  f=frames[self.b]
  return dict(file='workshop/'+f['image'],alt=f['alt'],url=f['url'])
 def cover(self):
  b=self.b;f=frames[b];self.bookmark(self.title,'cover')
  self.tagstrip(34,'Seminar Schools     /     '+self.course+'     /     Reading notebook',w=444)
  self.tag('Figure','Seminar Schools');self.c.drawImage(logo,500,690,68,68,mask='auto');self.end()
  self.block(44,59,self.title,443,'H',48,ink,tag='H1',maxrows=1)
  self.block(45,126,self.author+'    /    '+self.date,500,'S',15,ac)
  self.ink(161)
  # Begin outside the novel. Give the plate and first response physical space.
  width=257 if b=='p' else 287
  self.plate(self.opening_art(),44,184,width,300)
  x=44+width+21;w=568-x
  self.block(x,185,'PREWRITING',w,'B',10,ac)
  t=self.block(x,207,f['title'],w,'SB',19,ink,tag='H2',maxrows=2)
  t=self.block(x,t+9,f['lead'],w,'S',12,ink,maxrows=8)
  self.hline(t+10,x,w,ac,1)
  t=self.block(x,t+18,f['source'],w,'B',9,ac,maxrows=2)
  self.c.linkURL(f['url'],(x,792-t-3,x+w,792-t+22))
  a=self.block(x,t+3,f['credit'],w,'D',9,mid,maxrows=2)
  note='What tells you the man is praying? Would ash and bone give you that kind of evidence?' if b=='p' else 'Keep the crossed-out word legible so that you can come back to it later.'
  a=self.block(x,a+12,note,w,'I',11,mid,maxrows=3)
  if f.get('recordUrl'):
   y=max(a+8,450)
   a=self.block(x,y,'Wonderwerk Cave research record',w,'B',9,ac)
   self.hline(a,x,147,ac,.65)
   self.c.linkURL(f['recordUrl'],(x,792-a-2,x+w,792-y))
  assert a<490,(b,a)
  self.balloon(44,508,524,68,fill=light)
  self.block(60,518,f['task'],493,'SB',12,ink,maxrows=3)
  self.writearea(588,656)
  self.block(44,687,'Name',50,'B',10,ac);self.hline(699,83,218);self.block(317,687,'Edition',65,'B',10,ac);self.hline(699,368,200)
  self.footer()
 def index(self):
  parts=[groups[self.b][:4],groups[self.b][4:]] if self.b=='k' else [groups[self.b]]
  npg=len(parts);start=2+npg
  for part in range(npg):
   self.bookmark('Contents'+(' continued' if part else ''),'index'+str(part))
   self.tagstrip(31,self.title+'    /    '+self.course+'    /    Contents')
   self.block(44,60,'Reading ledger' if not part else 'Reading ledger, continued',520,'H',26,ink,tag='H1')
   if self.b=='p':
    self.plate(self.hero,44,105,114,83)
    self.block(176,112,self.hero['ask'],389,'SB',12,ink,maxrows=2)
    self.credit(self.hero,176,152,389)
    y=206
   else:
    self.block(44,106,'Before you turn the page, look back at the photograph. '+self.hero['ask'] if not part else 'When you finish Part Six, compare your first note on the photograph with a detail that only Klara could have given you.',524,'D',11,mid,maxrows=2)
    y=150
   seps={ids[0]:sections[self.b][part*4+i] for i,(_,ids) in enumerate(parts[part])}
   ids=[k for t,a in parts[part] for k in a]
   subset=[r for r in self.rows if r['id'] in ids]
   lh=min(35,(680-y-len(seps)*21)/len(subset))
   for i,r in enumerate(subset):
    j=self.rows.index(r);page=start+j*2
    if r['id'] in seps:
     self.rect(44,y,524,18,light);self.rect(44,y,3.5,18,ac)
     self.block(53,y+2,seps[r['id']].upper(),495,'B',9.3,ac,tag='H2')
     y+=21
    self.hline(y-1,weight=.38);self.block(44,y+1.5,f'{j+1:02d}',28,'B',10,ac)
    self.block(81,y+1.5,self.guide_title(r),410,'S',10.7,ink,maxrows=1)
    self.block(568,y+1.5,str(page),40,'B',10,ac,align='right')
    self.c.linkAbsolute(self.guide_title(r),r['id'],(41,792-y-lh,571,792-y));y+=lh
   self.hline(y-1)
   self.block(44,697,'Each reading takes two pages. Bring your book and a notebook for longer answers.',524,'D',9.5,mid)
   self.footer()
 def writearea(self,y,end,free=False):
  assert y<end-27,(self.pg,y,end)
  if free:
   for start in (44,315):
    self.hline(y,start,253);self.hline(end,start,253)
    self.tag('Artifact');self.c.setStrokeColor(HexColor(rule));self.c.setLineWidth(.55)
    for x in (start,start+253):self.c.line(x,792-y,x,792-end)
    self.end()
  else:
   count=math.floor((end-y)/22)
   for j in range(count):self.hline(end-(count-1-j)*22)
 def label(self,y,t):
  return self.block(44,y,t.upper(),524,'B',9.5,ac,tag='H2')
 def question(self,y,t,size=14):
  w=494; n=len(lines(clean(t),w,'SB',size));h=n*size*1.3+17
  self.balloon(44,y,524,h,fill=light)
  self.block(59,y+7,t,w,'SB',size,lead=size*1.3)
  return y+h+14
 def pair(self,r,d,y,end):
  ident=r['id'];legacy=self.typ=='legacy'
  # Let the gutter stand for time, and the tail for the identity of a speaker.
  modes={'k14':('thought','thought'),'k32':('speech','plain'),'p01':('speech','speech'),
         'p14':('speech','plain'),'p16':('speech','speech'),'k15':('speech','speech'),
         'k18':('plain','thought'),'k28':('speech','speech'),'k34':('speech','speech')}
  if legacy:modes={'k05':('thought','speech'),'p10':('plain','speech')}
  if not legacy and ident=='p02':
   self.balloon(44,y,524,32)
   self.block(55,y+9,d['left'],157,'B',9,ac)
   self.hline(y+22,175,375)
   y+=50
   for i,name in enumerate(('The priest','The pandit','The imam')):
    x=44+i*178
    self.balloon(x,y,166,end-y-12)
    self.block(x+12,y+5,name,140,'B',9,ac)
   return
  gap=52 if not legacy and ident in ('k04','p18') else 16
  w=(524-gap)/2
  for i,lab in enumerate((d['left'],d['right'])):
   x=44+i*(w+gap)
   if ident in modes:
    self.balloon(x,y,w,end-y-12,modes[ident][i])
    self.block(x+13,y+5,lab,w-26,'B',9,ac,maxrows=1)
    continue
   self.panel(x,y,w,end-y,shift=2,weight=1.15)
   self.rect(x+.7,y+.7,w-1.4,17,light if i==0 else '#f0ecfa')
   self.block(x+6,y+3,lab,w-12,'B',9,ink,maxrows=1)
   if not legacy and ident in ('k45','k31','p06'):
    self.tag('Artifact');c=self.c;c.saveState();c.setStrokeColor(HexColor(rule));c.setLineWidth(.7)
    for k in (1,2):
     a=x+w*k/3;c.line(a,792-y-18,a,792-end)
    c.restoreState();self.end()
   if not legacy and ident=='k37' and i==0:
    self.tag('Artifact');c=self.c;c.saveState();c.setStrokeColor(HexColor(ac));c.setLineWidth(.9)
    c.ellipse(x+13,792-end+4,x+w-13,792-y-21,fill=0,stroke=1)
    c.restoreState();self.end()
  if ident=='k37' and not legacy:self.hline((y+end+18)/2,44+w-13,gap+26,ac,1)
 def reading(self,r,i):
  h=self.header(r,i,'First reading'); art=r['art']; d=study(r,self.typ)
  if r['id']=='p02':
   art=dict(file='workshop/37815.jpg',alt='Krishna and Radha face one another. A figure stands between them.',ask='Which gesture draws your eye to the figure between Krishna and Radha? Who takes on a similar role when the three teachers meet Pi’s family?',url='https://www.metmuseum.org/art/collection/search/37815',title='Krishna and Radha, page from a dispersed Rasikapriya',credit='The Met, 1990.23',rights='Public domain')
  report=r['id']=='p10'
  h=self.question(h,'Who will have to rely on your report without ever meeting Pi?' if report else r['opening'])
  self.writearea(h,232)
  self.plate(art,44,249,228,172)
  self.block(292,247,'LOOK AGAIN',274,'B',9.5,ac,tag='H2')
  a=self.block(292,265,art['alt'],275,'D',9.8,mid,maxrows=3)
  a=self.block(292,a+5,art['ask'],275,'SB',11.7,ink,maxrows=4)
  assert a<375,(r['id'],a,art)
  self.rect(290,377,278,44,light)
  self.rect(290,377,3,44,ac)
  cue=frames['cues'][r['id']]
  self.block(301,380,cue,259,'B',9.6,ink,maxrows=3)
  h=self.credit(art,44,431,524)
  h=self.block(44,h+7,d['practice'],524,'D',11,ink,maxrows=3)
  assert h<548,(r['id'],h)
  self.pair(r,d,h+9,635)
  self.block(44,646,d['reply'],524,'D',10,mid,maxrows=2)
  self.bottom(r,d['exit'])
 def response(self,r,i):
  h=self.header(r,i,'The seminar',False);d=study(r,self.typ)
  if r['id']=='p10':h=self.block(44,h,r['opening'],524,'I',11.5,ac,maxrows=2)+8
  h=self.question(h,prompt(r,self.course,self.typ),14)
  if r['id'] in ('p10','k37'):
   self.writearea(h,260,self.course=='ENG2P')
   self.plate(self.opening_art(),44,274,73,61)
   self.block(136,274,'BACK TO THE COVER',419,'B',9.5,ac,tag='H2')
   self.c.linkAbsolute('Return to my first note','cover',(136,792-337,566,792-272))
   self.block(136,291,frames[self.b]['bridge'],428,'SB',11,ink,maxrows=3)
  else:self.writearea(h,334,self.course=='ENG2P')
  self.block(44,347,r['word']+'    /    '+r['gloss'],524,'I',11,ac,maxrows=2)
  self.panel(44,389,524,115,shift=3)
  self.tagstrip(389,d['title'])
  h=self.block(54,413,d['scene'],505,'S',10.6,ink,maxrows=4)
  h=self.block(54,h+3,d['after'],505,'D',10,mid,maxrows=2)
  assert h<504,(r['id'],h)
  self.block(44,516,'CHOOSE A CONNECTION',220,'B',9.5,ac,tag='H2')
  self.hline(524,178,390,ac,.8)
  for j,suffix in enumerate(('','2')):
   x=44+j*270
   self.panel(x,537,254,76,light if j==0 else '#f0ecfa',shift=2,weight=1)
   self.block(x+9,542,d['subject'+suffix],236,'B',10,ac,maxrows=1)
   self.block(x+9,556,d['planet'+suffix],236,'D',10,ink,maxrows=4)
  if r['id']=='k46':
   choices='    '.join(name for name,_ in r['seminar'][2:11])
   h=self.block(44,628,choices,524,'B',9.3,ac,maxrows=4)
  else:h=self.block(44,628,r['challenge'],524,'SB',10.5,ink,maxrows=3)
  assert h<681,(r['id'],h)
  if h<647:self.writearea(h+1,676)
  if self.course in ('ENG3U','ENG4U'):
   page=47 if self.course=='ENG3U' else 97
   self.ex={'label':'Reading and Literature Studies '+d['skill'],'url':'https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page='+str(page)}
  self.c.linkURL(self.ex['url'],(42,70,450,94))
  self.bottom(r,f"Ontario · {self.course}   /   {self.ex['label']}   /   Cite your edition and page.",curriculum_link=True)
 def older(self,r,i):
  h=self.header(r,i,'Companion reading')
  d=study(r,self.typ)
  if i==1:
   warm='Imagine explaining the warmth of sunrise to a friend who slept through it. Which part would your friend simply have to take on trust?' if self.b=='p' else 'Look out of a window at someone on the street. What would that person know about you if they looked up?'
   self.rect(44,h,524,35,light);self.block(52,h+3,warm,505,'B',10,ink,maxrows=2)
   h+=42
  h=self.block(44,h,r['opening'],524,'I',12,ac,maxrows=2)
  h=self.question(h+8,prompt(r,self.course,self.typ),13.5)
  a=r['art'];h=max(h+7,228)
  self.plate(a,44,h,217,167)
  self.block(280,h,'READ THE IMAGE',284,'B',9.5,ac,tag='H2')
  j=self.block(280,h+20,a['alt'],284,'D',10,mid,maxrows=4)
  j=self.block(280,j+9,a['ask'],284,'SB',11.5,ink,maxrows=5)
  assert j<h+168,(r['id'],h,j)
  h=self.credit(a,44,h+177,524)
  h=self.block(44,h+8,d['practice'],524,'D',11,ink,maxrows=3)
  if i==12:
   recall='Think back to the friend who slept through sunrise. Which line of this report would you ask that friend to take on trust?' if self.b=='p' else 'Imagine the passerby from your first page looking up at your window again. How much time would it take to know you?'
   self.pair(r,d,h+10,574)
   self.block(44,583,d['reply'],524,'D',10,mid,maxrows=2)
   self.rect(44,614,524,33,light);self.block(52,617,recall,505,'B',10,ink,maxrows=2)
  else:
   self.pair(r,d,h+10,612)
   self.block(44,624,d['reply'],524,'D',10,mid,maxrows=2)
  self.block(44,654,'Name  _________________________________    Edition and page  _________________________________',524,'D',10,mid,maxrows=1)
  self.c.linkURL(self.ex['url'],(42,70,450,94))
  self.bottom(r,'Companion '+str(i)+'   /   '+self.ex['label']+'   /   Bring this page to the discussion.',curriculum_link=True)
 def run(self):
  if self.typ=='student':self.cover();self.index()
  for i,r in enumerate(self.rows,1):
   key=('novel-'+self.b+'-'+r['id'][1:]) if self.b=='f' or self.typ=='legacy' else ('seminar-'+r['id'])
   self.ex=reading['standards'][key][self.course]
   if self.typ=='legacy':self.older(r,i)
   else:self.reading(r,i);self.response(r,i)
  self.root['ParentTree']=self.c._doc.Reference(D({'Nums':A(self.parents)}));self.root['ParentTreeNextKey']=self.pg-1;self.docel['K']=A(self.kids)
  self.c.save()
  with pdf.open(self.out) as p:
   assert len(p)==len(self.urls);assert p.xref_get_key(p.pdf_catalog(),'StructTreeRoot')[0]=='xref'
   from itertools import combinations
   for i,pg in enumerate(p):
    for a,b in combinations(pg.get_links(),2):
     if a.get('uri')!=b.get('uri') and a['from'].intersects(b['from']):
      raise ValueError(('Overlapping link targets',self.out,i+1,a['from'],b['from']))
    raw=pg.get_text()
    assert not re.search(r'(?<![A-Za-z])XP(?![A-Za-z])',raw) and 'chatgpt.com' not in raw and '\ufffd' not in raw, (self.out,i,raw)
    if self.urls[i]:
     assert self.urls[i] in [l.get('uri','') for l in pg.get_links()]
     verify(pg,[self.urls[i]],pdf.Rect(490,684,579,775))
    for x0,y0,x1,y1,*_ in pg.get_text('blocks'):
     assert x0>=32 and x1<=580 and y0>=23 and y1<=777,(self.out,i,x0,y0,x1,y1)
  pdf.TOOLS.store_shrink(100)
  result=dict(file=str(self.out),sha256=hashlib.sha256(self.out.read_bytes()).hexdigest(),pages=len(self.urls),qr=sum(bool(x) for x in self.urls),urls=self.urls)
  print(self.out.name,result['pages'],result['qr'],flush=True)
  return result['pages'],result['qr']
if __name__=='__main__':
 import subprocess
 if len(sys.argv)==2:
  for b in 'kp':
   subprocess.run([sys.executable,'-B',__file__,str(pub),b],check=True)
 else:
  b=sys.argv[2];assert b in 'kp'
  pages=checks=0
  for kind in ['student','legacy']:
   rows,hero=data(b,kind=='legacy')
   for code in (sys.argv[3:] or reading['courses']):
    path=pub/'pdf'/('legacy' if kind=='legacy' else '')/f'{b}-{code}.pdf'
    size,n=Book(b,code,kind,path,rows,hero).run()
    pages+=size;checks+=n
    gc.collect()
  if len(sys.argv)==3:
   assert (pages,checks)==dict(k=(963,936),p=(450,432),f=(342,324))[b],(b,pages,checks)
