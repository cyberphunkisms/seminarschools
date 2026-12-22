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
front={'k':('Can love be programmed?', 'As Klara watches a girl pause outside the shop window, which of them is choosing the other? Try describing the meeting from the pavement, where all you can see of Klara is what the girl sees. How much of Klara’s account would you have guessed?', 'The window book'),'p':('Who gets to choose the better story?', 'By the time Pi Patel begins to tell us about his life, somebody else has already made a promise about his story. As you read the Author’s Note, consider what you might expect of Pi if you had met him before you heard that promise.', 'A witness log'),'f':('Who can answer a letter?', 'An explorer writes home from the ice. Inside his letters, other voices begin to speak. Follow a claim from one mouth to the next. As the story travels, who acquires the power to speak for someone else?', 'Letters from the ice')}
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
 def header(self,r,i,section,first=True):
  if first:self.bookmark(r['title'],r['id'])
  self.ink(30)
  self.block(44,42,f'{self.title.upper()}    /    {self.course}    /    {section.upper()}',424,'B',9,ac,tag='Artifact')
  self.block(568,42,f'{i:02d}   /   {len(self.rows):02d}',88,'B',9,ac,align='right',tag='Artifact')
  h=self.block(44,61,r['title'],524,'H',25,ink,tag='H1',maxrows=1)
  h=self.block(44,100,r['anchor'],524,'B',10,mid,tag='P',maxrows=2)
  return max(130,h+10)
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
 def cover(self):
  b=self.b;q,para,sub=front[b];self.bookmark(self.title,'cover');self.ink(35)
  self.tag('Figure','Seminar Schools');self.c.drawImage(logo,512,684,56,56,mask='auto');self.end()
  self.block(44,52,'SEMINAR SCHOOLS     /     '+self.course+'     /     '+sub.upper(),500,'B',10,ac)
  self.block(44,83,self.title,524,'H',48,ink,tag='H1',maxrows=1)
  self.block(45,160,self.author+'   ·   '+self.date,500,'S',15,ac)
  self.rect(44,202,524,254,light)
  self.tag('Artifact'); c=self.c;c.setLineWidth(.65);c.setStrokeColor(HexColor(ac));c.saveState()
  clip=c.beginPath();clip.rect(44,336,524,254);c.clipPath(clip,stroke=0,fill=0)
  if b=='k':
   for x in [70,542]:
    c.circle(x,463,14,stroke=1,fill=0)
    for ri in range(48):
     a=ri*math.pi/24;c.line(x+math.cos(a)*18,463+math.sin(a)*18,x+math.cos(a)*157,463+math.sin(a)*157)
  elif b=='p':
   for j in range(11):
    for off in range(-1,16):
     startx=44+off*42;sy=355+j*21+math.sin(off*.9)*2
     c.bezier(startx,sy,startx+14,sy+10,startx+28,sy-10,startx+42,sy)
  else:
   for x in [30,580]:
    for r in range(4,126,8):
     c.line(x,463+r,x+r*1.6,463);c.line(x,463-r,x+r*1.6,463)
     c.line(x,463+r,x-r*1.6,463);c.line(x,463-r,x-r*1.6,463)
  c.restoreState();self.end()
  self.image(self.hero,44,202,524,254)
  self.credit(self.hero,44,463,524)
  self.block(44,519,q,524,'SB',21,ac,tag='H2',maxrows=1)
  self.block(44,558,para,521,'S',13,ink,maxrows=5)
  self.block(44,638,{'k':'If the girl looked up, which one of you would be on display?', 'p':'What would you ask Pi before he began his story?', 'f':'This letter has reached you. Whom will you let answer?'}[b],524,'Pen',15,ac,maxrows=1)
  self.block(44,675,'Name',50,'B',10,ac);self.hline(687,83,218);self.block(317,675,'Edition',65,'B',10,ac);self.hline(687,368,200)
  self.footer()
 def index(self):
  parts=[groups[self.b][:4],groups[self.b][4:]] if self.b=='k' else [groups[self.b]]
  npg=len(parts);start=2+npg
  for part in range(npg):
   self.bookmark('Contents'+(' continued' if part else ''),'index'+str(part));self.ink(34)
   self.block(44,50,self.title.upper()+'     /     '+self.course,420,'B',9,ac)
   self.block(44,73,'Reading ledger' if not part else 'Reading ledger, continued',520,'H',28,ink,tag='H1')
   self.block(44,120,'If you’re reading for the first time, stop at the scene your group has reached so the later titles won’t give away what happens.' if part==0 else 'Compare your first entry with one you wrote near the end. Identify the detail that changed your reading or made it stronger.',524,'D',11,mid,maxrows=2)
   seps={ids[0]:title for title,ids in parts[part]}
   ids=[k for t,a in parts[part] for k in a]; y=159
   subset=[r for r in self.rows if r['id'] in ids]
   lh=min(35,(528-len(seps)*20.5)/len(subset))
   for i,r in enumerate(subset):
    j=self.rows.index(r);page=start+j*2
    if r['id'] in seps:
     self.rect(44,y,524,19,light); self.block(50,y+2,seps[r['id']].upper(),495,'B',9.3,ac,tag='H2')
     y+=20.5
    self.hline(y-1,weight=.38);self.block(44,y+1.5,f'{j+1:02d}',28,'B',10,ac)
    self.block(81,y+1.5,r['title'],410,'S',10.7,ink,maxrows=1)
    self.block(568,y+1.5,str(page),40,'B',10,ac,align='right')
    self.c.linkAbsolute(r['title'],r['id'],(41,792-y-lh,571,792-y));y+=lh
   self.hline(y-1)
   self.block(44,694,'Each reading takes two pages. Bring your book and a notebook for longer answers.',524,'D',9.5,mid)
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
 def reading(self,r,i):
  h=self.header(r,i,'First reading'); art=r['art']; d=study(r,self.typ)
  if r['id']=='p02':
   art=dict(file='workshop/37815.jpg',alt='Krishna and Radha face one another. A figure stands between them.',ask='Which gesture draws your eye to the figure between Krishna and Radha? Who takes on a similar role when the three teachers meet Pi’s family?',url='https://www.metmuseum.org/art/collection/search/37815',title='Krishna and Radha, page from a dispersed Rasikapriya',credit='The Met, 1990.23',rights='Public domain')
  h=self.block(44,h,r['opening'],524,'SB',16,ink,maxrows=3)
  self.writearea(h,265)
  self.hline(289,c=ac,weight=1);self.image(art,44,307,227,181)
  self.block(292,306,'LOOK AGAIN',274,'B',9.5,ac,tag='H2')
  a=self.block(292,327,art['alt'],275,'D',10,mid,maxrows=5)
  a=self.block(292,a+10,art['ask'],275,'SB',12,ink,maxrows=6)
  assert a<499,(r['id'],a,art)
  h=self.credit(art,44,497,524)
  left,right,activity=d['left'],d['right'],d['practice']
  h=self.block(44,h+8,activity,524,'D',11,ink,maxrows=3)
  self.writearea(h+8,639,True)
  for x,lab in ((44,left),(315,right)):
   self.rect(x+.5,h+8.5,252,17,light)
   self.block(x+6,h+10,lab,239,'B',9,ac,maxrows=1)
  self.block(44,648,d['reply'],524,'D',10,mid,maxrows=2)
  self.bottom(r,d['exit'])
 def response(self,r,i):
  h=self.header(r,i,'The seminar',False);d=study(r,self.typ)
  h=self.block(44,h,prompt(r,self.course,self.typ),524,'SB',15,ink,maxrows=4)
  self.writearea(h+3,350,self.course=='ENG2P')
  h=self.block(44,365,r['word']+'    /    '+r['gloss'],524,'I',11,ac,maxrows=3)
  h=self.label(h+10,d['title'])
  h=self.block(44,h+8,d['scene'],524,'S',11.3,ink,maxrows=5)
  h=self.block(44,h+4,d['after'],524,'D',10,mid,maxrows=2)
  h=self.block(44,h+8,'Choose a connection',524,'B',10,ac,tag='H2')
  for suffix in ('','2'):
   h=self.block(44,h+6,d['subject'+suffix]+'    /    '+d['planet'+suffix],524,'D',10.3,ink,maxrows=2)
  if r['id']=='k46':
   choices='    '.join(name for name,_ in r['seminar'][2:11])
   h=self.block(44,h+9,choices,524,'B',9.6,ac,maxrows=5)
  else:h=self.block(44,h+10,r['challenge'],524,'SB',10.5,ink,maxrows=3)
  assert h<679,(r['id'],h)
  if h<640:self.writearea(h+2,673)
  if self.course in ('ENG3U','ENG4U'):
   page=47 if self.course=='ENG3U' else 97
   self.ex={'label':'Reading and Literature Studies '+d['skill'],'url':'https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page='+str(page)}
  self.c.linkURL(self.ex['url'],(42,70,450,94))
  self.bottom(r,f"Ontario · {self.course}   /   {self.ex['label']}   /   Cite your edition and page.",curriculum_link=True)
 def older(self,r,i):
  h=self.header(r,i,'Companion reading')
  h=self.block(44,h,r['opening'],524,'I',12,ac,maxrows=2)
  h=self.block(44,h+7,prompt(r,self.course,self.typ),524,'SB',14,ink,maxrows=4)
  a=r['art']; h=max(h+15,232)
  self.image(a,44,h,193,159);self.block(256,h,'READ THE IMAGE',312,'B',9,ac,tag='H2')
  j=self.block(256,h+19,a['alt'],312,'D',10,mid,maxrows=5)
  j=self.block(256,j+7,a['ask'],312,'SB',11,ink,maxrows=5)
  h=self.credit(a,44,max(j+5,h+166),524)
  h=self.block(44,h+9,study(r,self.typ)['practice'],524,'D',10.7,ink,maxrows=3)
  self.writearea(h+7,645,self.course=='ENG2P')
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
