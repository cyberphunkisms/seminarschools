"""Publish the course handouts, double-sided selections, and nine-page introductions.

The teacher and student downloads and the interactive notebook share one source.
Paths below are permanent. Never overwrite the original invitation or essay packets.
"""
from handouts import (Invitation, Path, ImageReader, TTFont, registerFont, rl_config, fitz,
                      lines, stringWidth, A, D, N, TONE, TINT, INK, HAIRLINE, SLATE, MODULES)
from verify_handouts import check_layout, qr
import hashlib
import io
import json
import os
import sys

here = Path(__file__).resolve().parent
root = Path(sys.argv[1]).resolve(strict=True)
base = root / 'modules/novels'
art = base / 'workshop'
source = json.loads((here / 'invitations.json').read_text())
sun = json.loads((here / 'sun.json').read_text())
master = json.loads((here / 'notebook-pages.json').read_text())
codes = master['codes']
assert len(codes) == len(set(codes)) == 9
assert set(codes) == {q['code'] for q in source['p']['questions'] if q['code']!='own'}
assert hashlib.sha256((art / 'susaki.jpg').read_bytes()).hexdigest() == master['susaki']['sha256']
os.environ['SOURCE_DATE_EPOCH']='1797897600'
rl_config.useA85=0
for alias,name in [('D','DMSans_400Regular'),('B','DMSans_700Bold'),('S','Lora_400Regular'),('SB','Lora_700Bold'),('H','PlayfairDisplay_700Bold')]:
 registerFont(TTFont(alias,str(base/'type'/(name+'.ttf'))))
with fitz.open(art/'school.png') as pic:
 scale=320/max(pic[0].rect.width,pic[0].rect.height)
 seal=ImageReader(io.BytesIO(pic[0].get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=True).tobytes('png')))
class Sheet(Invitation):
 def invite(self,c):return self.base+('sun/' if self.b=='k' else '')+c.lower()+'/'

plates={}
for name,(image,caption,by,alt,url) in master['art'].items():
 plates[name]=(dict(image=image,alt=alt,url=url),dict(chart=159,coast=202,print=151,surya=148)[name],caption,by)
woodcut=plates['coast'][0]
litho=plates['print'][0]

def build(b,cs,fname):
 k=b=='k'
 pages=master['books'][b]['pages']
 info=source[b]
 assert (root/fname).resolve().is_relative_to(root) and not (root/fname).is_symlink()
 (root/fname).parent.mkdir(parents=True,exist_ok=True)
 a=Sheet(base,seal,root,b,info,cs[0])
 a.out=root/fname
 a.c._filename=str(a.out)
 a.c.setTitle(a.book+' · Before you read · '+('All nine courses' if len(cs)==9 else ' + '.join(cs)))
 a.total=len(cs)
 for i,c in enumerate(cs):
  data=pages[c];inv=a.invite(c);v=next(q for q in info['questions'] if q['code']==c);rank=v['rank']
  a.edition=c
  a.mark(c,c+' · '+a.book)
  a.strip('Seminar Schools    /    '+('Sun traditions' if k else 'Before you read')+'    /    '+c,456)
  a.tag('Figure','Seminar Schools');a.c.drawImage(seal,515,708,53,53,mask='auto');a.end()
  a.block(44,53,a.book,313,'H',26,role='H1')
  a.block(499,68,a.author+'   ·   '+a.year,190,'S',11.4,a.ac,align='right')
  a.band(94)
  a.block(44,101,'Introduction',310,'SB',14.4,a.ac,role='H2')
  a.rect(385,102,183,18,TINT[rank])
  a.rect(385,102,3,18,TONE[rank])
  a.block(476,104,c+'    /    Ontario Reading '+v['ref'],172,'B',10.15,TONE[rank],align='centre')
  a.link(v['url'],385,102,183,18)
  def cue(x,y,width,words,font,sz,lh,n=3,col=INK):
   while len(lines(words,width,font,sz))>n and sz>10.45:sz-=.1
   assert sz>=10.4,(c,words)
   return a.block(x,y,words,width,font,sz,col,leading=lh,limit=n)
  end=cue(44,124,524,data['intro'],'S',11.45,14.45)
  if (k and c in ['ESLDO','ENG4E']) or (not k and c!='ENG4U'):a.link(sun['sources'][3]['url'] if k else info['recordUrl'],44,124,524,end-124)
  top=end+7
  end=cue(55,top,513,data['guide'],'D',11.2,13.7)
  a.rect(44,top+1,3,end-top,a.ac)
  start=end+12
  outer=616
  mid=(outer+start)/2

  for idx,(name,title,lead,qa,qb,helptext) in enumerate(data['panels']):
   pic,pw,caption,by=plates[name]
   y,bt=(start,mid-10) if idx==0 else (mid+10,outer)
   if idx==1:a.line(mid,col=INK,weight=1)
   x,w=(44+pw+18 if idx==0 else 44),506-pw
   px=44 if idx==0 else 568-pw
   def picture():
    ph=bt-y-31
    a.picture(px,y,pw,ph,pic)
    a.block(px,y+ph+7,caption,pw,'SB',9.8,a.ac,limit=1)
    a.block(px,y+ph+20,by,pw,'D',9.3,SLATE,limit=1)
    a.link(pic['url'],px,y+ph+5,pw,26)
   if idx==0:picture()
   a.block(x,y-2,title,w,'H',min(16.6,16.6*w/stringWidth(title,'H',16.6)-.01),role='H2',limit=1)
   t=y+23
   for size in [12.1,12,11.9,11.8,11.7,11.6,11.5,11.4,11.3,11.2,11.1,11,10.9,10.8,10.7,10.6,10.5,10.4,10.3,10.2,10.1,10]:
    lh=size*1.24
    qlead=(size+.25)*1.24
    bcount=len(lines(qa,w-44,'SB',size+.25))
    bh=14+bcount*qlead
    count=(len(lines(lead,w,'D',size)),len(lines(qb,w-29,'B',size+.1)),len(lines(helptext,w,'D',size)))
    gap=(bt-t-bh-6.5-count[0]*lh-count[1]*qlead-count[2]*lh)/3
    if gap>=5.25:break

   assert gap>=3,(name,gap)
   gap=min(12,gap)
   t2=a.block(x,t,lead,w,'D',size,leading=lh)
   if k and c=='ENG3E' and idx==1:a.link(woodcut['url'],x,t,w,t2-t)
   if not k and c=='ENG4U' and idx==0:a.link(info['recordUrl'],x,t,w,t2-t)
   if k and c in ['ENG2P','ENG2D','ENG3U'] and idx==1:a.link(sun['sources'][{'ENG2P':3,'ENG2D':2,'ENG3U':1}[c]]['url'],x,t,w,t2-t)
   if not k and c in ['ENG3U','ENG4U','ENG2P'] and idx==1:a.link(litho['url'],x,t,w,t2-t)
   t=t2+gap
   a.balloon(x,t,w,bh)
   a.block(x+9,t+6,'0'+str(idx*2+1),22,'B',11.4,a.ac)
   a.block(x+33,t+6,qa,w-44,'SB',size+.25,leading=qlead)
   t+=bh+gap+6.5
   a.rect(x,t+1,23,16,TINT[rank])
   a.block(x+4,t+1.3,'0'+str(idx*2+2),20,'B',10.4,TONE[rank])
   t2=a.block(x+29,t,qb,w-29,'B',size+.1,INK,leading=qlead)
   if c=='ENG3U' and idx==1:a.link(sun['sources'][1]['url'] if k else v['opening']['quote']['url'],x+29,t,w-29,t2-t)
   t=a.block(x,t2+gap,helptext,w,'D',size,leading=lh)
   assert t<bt+.1,(t,bt)
   if idx==1:picture()
  a.line(626,weight=.9,col=INK)
  a.block(44,632,'Back to your notebook',300,'SB',13.6,a.ac,role='H2')
  t=cue(44,652,524,data['return'],'D',11.15,13.7)
  if k and c=='ENG3E':a.link(sun['sources'][3]['url'],44,652,524,t-652)
  assert t<=694
  a.line(700,weight=.6,col=HAIRLINE)
  a.qr(inv,50,713,c+' · '+a.book)
  a.link(inv,44,707,48,48)
  a.block(102,705,inv[8:-1],352,'B',11.45,a.ac,limit=1)
  a.link(inv,102,704,211,16)
  a.block(568,705,'Find more modules    /    seminarschools.com/modules',279,'B',9.85,a.ac,align='right',limit=1)
  a.link(MODULES,318,704,250,16)
  nav='Scan the code and open “Table of contents” near the bottom of the page to choose your own homework as you read. You can skip any module and work without signing in.'
  cue(102,722,429,nav,'D',10.45,12.7,2)
  a.block(568,733,str(i+1)+' / '+str(len(cs)),37,'B',9.5,SLATE,align='right',role='Artifact')
  a.parents.extend([i,A(a.marked)]);a.marked=[]
  a.c.showPage()
  p=a.c._doc.Pages.pages[-1]
  p.__NoDefault__=p.__NoDefault__+['StructParents','Tabs']
  p.StructParents=i;p.Tabs=N('S');a.page+=1
 a.root['ParentTree']=a.c._doc.Reference(D({'Nums':A(a.parents)}))
 a.root['ParentTreeNextKey']=len(cs);a.document['K']=A(a.children)
 a.c.save()

 with fitz.open(a.out) as doc:
  assert len(doc)==len(cs)==len(doc.get_toc())
  for i,c in enumerate(cs):
   pg=doc[i]
   text=' '.join(pg.get_text().split())
   assert text.count('?')==4 and all(q in text for panel in pages[c]['panels'] for q in panel[3:5])
   assert all(s in text for s in [c, 'paper notebook', 'skip any module', 'your teacher', a.invite(c)[8:-1]])
   assert all(code not in text for code in codes if code!=c)
   assert len(pg.get_images())==3 and doc.get_toc()[i][1].startswith(c)
   check_layout(pg,fname)
   qr(pg,50,713,a.invite(c),fname)

seen=set()
for b,meta in master['books'].items():
 cs=meta['pair']
 assert len(cs)==2 and len(set(cs))==2 and len(meta['pages'])==9
 assert len({d['intro'] for d in meta['pages'].values()})==9
 for c in codes:
  row=meta['pages'][c]
  assert len(row['panels'])==2 and row['panels'][0][0]!=row['panels'][1][0]
  for panel in row['panels']:
   for q in panel[3:5]:
    assert q not in seen
    seen.add(q)
  build(b,[c],meta['base']+'/'+c.lower()+'/introduction.pdf')
 build(b,cs,meta['paired'])
 if b=='p':build(b,['ESLDO','ENG3E'],'lifeofpi/esldo-eng3e.pdf')
 build(b,codes,meta['base']+'/introduction.pdf')
assert len(seen)==72
print('Verified 18 course pages, three paired handouts, and two nine-page selections.')
