"""Build the two shared reading notebooks and their course sections.
Run python -B collective.py --help for options. All output is local.
"""
from pathlib import Path
import argparse, collections, gc, hashlib, importlib.util, json, math, re, sys, unicodedata
from itertools import combinations
BASE=Path(__file__).resolve().parent.parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--source',type=Path,default=BASE/'public/modules/novels')
parser.add_argument('--builder',type=Path,default=BASE/'release/studies.py')
parser.add_argument('--order',type=Path,default=BASE/'order.json')
parser.add_argument('--inquiry',type=Path,default=BASE/'inquiry.json')
parser.add_argument('--out',type=Path,default=BASE/'print')
parser.add_argument('--book',choices=['k','p'],nargs='+',default=['p','k'])
parser.add_argument('--editions',nargs='+')
parser.add_argument('--assemble',action='store_true',help='Recheck all exported volumes and write the inventory')
args=parser.parse_args()
# The preceding course builder accepts its own assets directory in argv[1].
spec=importlib.util.spec_from_file_location('study',args.builder)
s=importlib.util.module_from_spec(spec)
saved=sys.argv
try:
 sys.argv=[str(args.builder),str(args.source)]
 spec.loader.exec_module(s)
finally:sys.argv=saved
pdf=s.pdf
args.out.mkdir(parents=True,exist_ok=True)
order=json.loads(args.order.read_text())
inquiry=json.loads(args.inquiry.read_text())
openings=json.loads((args.inquiry.parent/'invitations.json' if (args.inquiry.parent/'invitations.json').is_file() else BASE.parent/'invitations.json').read_text())
def entry(b,c):
 d=openings[b]
 if c=='complete':
  return dict(title=d['title'],lead=d['lead'],task=d['task'],support=d['easier'],evidence='Date your first entry in your paper notebook. The pre-reading handout lets you choose an opening from every course and bring a question to your teacher.')
 return next(x['opening'] for x in d['questions'] if x['code']==c)
def suffix(edition):
 return '' if edition=='complete' else '/'+edition.lower()
codes=list(s.reading['courses'])
ranks=['','Observation','Comprehension','Interpretation','Analysis','Argument','Synthesis','Independent inquiry']
tone=['','#9b332c','#8a410e','#715807','#2d6b41','#135b77','#4a4894','#773d74']
tint=['','#fff1e9','#fff4df','#fff8d8','#ebf6e8','#e8f6fc','#eeefff','#f9edf6']
assert len(codes)==9
for mode in ('main','earlier'):
 bank=s.seminars['units' if mode=='main' else 'legacy']
 assert set(order[mode])==set(inquiry[mode])=={k for k in bank if k[0] in 'pk'}
 for k,pairs in order[mode].items():
  assert sorted(code for code,_ in pairs)==sorted(codes),k
  levels=[r for _,r in pairs]
  assert all(type(r)==int and 1<=r<=7 for r in levels) and levels==sorted(levels),k
  assert isinstance(inquiry[mode][k],str) and inquiry[mode][k].strip()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def normalized(t):return ''.join(ch for ch in unicodedata.normalize('NFKC',s.clean(t).lower()) if ch.isalnum())
def expected(r,mode,code):
 key='seminar-'+r['id'] if mode=='main' else 'novel-'+r['id'][0]+'-'+r['id'][1:]
 ex=s.reading['standards'][key][code].copy()
 if code in ('ENG3U','ENG4U'):
  skill=s.studies[mode][r['id']]['skill']
  ex.update(codes=skill,label='Reading and Literature Studies '+skill,url='https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page='+('47' if code=='ENG3U' else '97'))
 return ex
def order_data(b):
 return s.data(b,False)[0],s.data(b,True)[0]
def course_url(b,mode,k,code):
 home='https://seminarschools.com/modules/novels/'+s.slug[b]+'/'
 parts=[] if not k else ['lesson='+k if mode=='main' else 's='+str(int(k[1:]))]
 parts.append('c='+('ENG4U' if code=='complete' else code))
 if code=='complete' and k:parts.append('all=1')
 return home+'?'+'&'.join(parts)
def simple(b):
 return 'seminarschools.com/'+{'p':'lifeofpi','k':'klara'}[b]
def workshop_url(b,edition,view):
 assert view in ('invite','essay')
 return 'https://'+simple(b)+'/'+('essay/' if view=='essay' else '')+('' if edition=='complete' else edition.lower()+'/')
def handout_url(b,edition):
 return f'https://seminarschools.com/modules/novels/workshop/print/{b}-invite-{edition}.pdf'
module_url='https://seminarschools.com/modules/'
essay_questions={
 'p':('When does Martel ask you to trust a speaker whose account you cannot check?',
      'How does Pi’s way of giving thanks change between Pondicherry and the Pacific?'),
 'k':('Whose judgment of Klara’s life do you trust most, and what can that person see from where they stand?',
      'How does the view from the Yard change what you see in the shop window?')}
essay_entries={
 'p':'Return to your first notebook entry about the sun and mark a detail someone else could check. Where does Pi ask a listener to take a similar step from evidence to belief?',
 'k':'As you reread the page in your notebook about the shop, which word would the girl in the doorway question, and where does Klara take a similar risk in describing someone?'}
essay_steps=('Choose a question','Draft and revise')
def topics():
 return [title for title,_ in s.seminars['units']['k46']['seminar'][2:11]]
def tocpart(b,i):
 return 'front2' if b=='k' and i>=25 else 'front1'
def get_choices(r,mode):
 return [(code,rank,s.prompt(r,code,'student' if mode=='main' else 'legacy')) for code,rank in order[mode][r['id']]]
def seq(b,edition):
 main,extra=order_data(b)
 yield 'cover',None,0,None
 for i in range(1,3 if b=='k' else 2):yield 'front'+str(i),None,0,None
 yield 'shortIndex',None,0,None
 for mode,rows in [('main',main),('earlier',extra)]:
  for i,r in enumerate(rows,1):
   yield 'start',mode,i,r
   if edition=='complete':yield 'choices',mode,i,r
   if mode=='main':yield 'response',mode,i,r
 for i in (1,2):yield 'essay',None,i,None
def page_numbers(b,code):
 return {(mode,r['id']):page for page,(stage,mode,i,r) in enumerate(seq(b,code),1) if stage=='start'}
def at(x,y,w,h):return (x,792-y-h,x+w,792-y)
class Shared(s.Book):
 def __init__(self,b,code,out):
  self.main,self.extra=order_data(b)
  self.edition=code;self.all=code=='complete';self.home=course_url(b,'main',None,code)
  super().__init__(b,'ENG4U' if self.all else code,'student',out,self.main,s.data(b,False)[1])
  self.course='ALL COURSES' if self.all else code
  self.c.setTitle(self.title+' · '+('Complete workbook' if self.all else self.course+' · Course workbook'))
  self.c.setSubject('Novel study, seminars and companion readings');self.pages=page_numbers(b,code)
  self.essay_start=len(list(seq(b,code)))-1
  self.mode='main';self.stage='cover'
 def bookmark(self,name,key):
  self.c.bookmarkPage(key);self.c.addOutlineEntry(s.clean(name),key)
 def target(self,mode,k):return mode+'.'+k
 def go(self,key,x,y,w,h,label):
  self.c.linkAbsolute(label,key,at(x,y,w,h))
 def chip(self,x,y,w,h,label,key):
  self.panel(x,y,w,h,s.light,shift=1.5,weight=1)
  self.block(x+w/2,y+5,label,w-7,'B',9.6,s.ink,align='center',maxrows=1)
  self.go(key,x,y,w,h,label)
 def handout(self,x,y,w):
  self.panel(x,y,w,22,s.light,shift=1.5,weight=1)
  self.block(x+w/2,y+4,'Pre-reading handout  /  PDF',w-7,'B',9.6,s.ac,align='center',maxrows=1)
  self.c.linkURL(handout_url(self.b,self.edition),at(x,y,w,22))
 def quick(self,u):
  n,geom=s.qrdata(u)
  self.tag('Figure','Open this reading. '+u);c=self.c;c.saveState()
  c.translate(513.5,41.5);c.scale(44/n,44/n);c.setFillColor(s.HexColor('#000000'));c.addLiteral(geom)
  c.restoreState();self.end();c.linkURL(u,(498,28,575,101))
  self.block(497,728,str(self.pg),30,'SB',11,s.ink,align='right',tag='Artifact')
  self.closepage(u)
 def cover(self):
  b=self.b;d=openings[b];o=entry(b,self.edition)
  self.bookmark(self.title,'cover')
  self.tagstrip(34,'Seminar Schools     /     '+self.course+'     /     Reading notebook',w=444)
  self.tag('Figure','Seminar Schools');self.c.drawImage(s.logo,500,690,68,68,mask='auto');self.end()
  self.block(44,59,self.title,443,'H',48,s.ink,tag='H1',maxrows=1)
  self.block(45,126,self.author+'    /    '+self.date,500,'S',15,s.ac)
  self.ink(161)
  width=222 if b=='p' else 247
  self.plate(self.opening_art(),44,182,width,293)
  x=44+width+21;w=568-x
  self.block(x,183,'BEFORE YOU READ',w,'B',10,s.ac)
  t=self.block(x,202,o['title'],w,'SB',17,s.ink,tag='H2',maxrows=2)
  t=self.block(x,t+7,o['lead'],w,'S',11.5,s.ink,maxrows=7)
  t=self.block(x,t+8,o['support'],w,'I',10.8,s.mid,maxrows=5)
  self.hline(t+7,x,w,s.ac,1)
  h=t+14
  t=self.block(x,h,d['source'],w,'B',9,s.ac,maxrows=2)
  self.c.linkURL(d['url'],at(x,h,w,t-h+1))
  t=self.block(x,t+3,d['credit'],w,'D',9,s.mid,maxrows=2)
  if d.get('recordUrl'):
   h=t+5;t=self.block(x,h,'Wonderwerk Cave research record',w,'B',9,s.ac)
   self.c.linkURL(d['recordUrl'],at(x,h,w,t-h))
  assert t<481,(self.course,b,t)
  self.balloon(44,491,524,70,fill=s.light)
  self.block(60,501,o['task'],493,'SB',11.8,s.ink,maxrows=3)
  self.block(45,583,'YOUR PAPER NOTEBOOK',510,'B',9.5,s.ac,tag='H2')
  self.block(45,602,o['evidence'],518,'D',11,s.ink,maxrows=3)
  self.block(44,687,'Name',50,'B',10,s.ac);self.hline(699,83,218);self.block(317,687,'Edition',65,'B',10,s.ac);self.hline(699,368,200)
  self.footer()
 def footer(self):
  if self.stage!='cover':
   self.hline(726)
   self.handout(44,733,163)
   self.chip(218,733,157,22,'Essay workshop  /  p. '+str(self.essay_start),'essay1')
   self.block(388,739,'SEMINAR SCHOOLS    /    '+self.course,151,'B',8.6,s.ac,tag='Artifact',maxrows=1)
   self.block(568,736,str(self.pg),27,'SB',11,align='right',tag='Artifact')
   self.closepage(None);return
  self.handout(44,662,177)
  self.chip(239,662,148,22,'Reading ledger','front1')
  self.chip(404,662,164,22,'Essay workshop  /  p. '+str(self.essay_start),'essay1')
  invite=workshop_url(self.b,self.edition,'invite')
  self.hline(718,w=440)
  self.block(44,729,simple(self.b)+suffix(self.edition),397,'B',9.3,s.ac,maxrows=1)
  self.c.linkURL(invite,at(42,724,396,23))
  self.block(44,748,'Online reading ledger',180,'B',9.1,s.ac)
  self.c.linkURL(self.home,at(42,748,150,17))
  self.go('front1',45,56,443,65,'Go to the contents')
  self.quick(invite)
 def contents(self,part):
  blocks=s.groups[self.b][4*(part-1):4*part] if self.b=='k' else s.groups[self.b]
  focus=[key for title,ids in blocks for key in ids]
  self.bookmark('Contents'+(' continued' if part==2 else ''),'front'+str(part))
  self.tagstrip(30,self.title+'    /    '+self.course+'    /    Contents')
  self.block(44,57,'Reading ledger' if part==1 else 'Reading ledger, continued',520,'H',25,tag='H1')
  if self.b=='p':
   self.plate(self.hero,44,100,114,83)
   self.block(177,108,self.hero['ask'],388,'SB',12,s.ink,maxrows=2);self.credit(self.hero,177,147,389);y=203
  else:
   self.block(44,99,'Before you turn the page, look back at the photograph. '+self.hero['ask'] if part==1 else 'When you finish Part Six, compare your first note on the photograph with a detail that only Klara could have given you.',524,'D',11,s.mid,maxrows=2)
   y=141
  lh=(644-y-len(blocks)*21)/len(focus)
  for label,ids in blocks:
   self.rect(44,y,524,18,s.light);self.rect(44,y,3.5,18,s.ac)
   self.block(53,y+2,label.upper(),495,'B',9.2,s.ac,tag='H2');y+=21
   for k in ids:
    r=next(r for r in self.main if r['id']==k)
    j=self.main.index(r)+1;name=self.guide_title(r)
    self.hline(y-1,weight=.32)
    self.block(44,y+1.3,f'{j:02d}',28,'B',10,s.ac)
    self.block(81,y+1.3,name,410,'S',10.7,s.ink,maxrows=1)
    self.block(568,y+1.3,str(self.pages[('main',k)]),36,'B',10,s.ac,align='right')
    self.go(self.target('main',k),42,y-1,528,lh-.12,name);y+=lh
  self.hline(y-1)
  tip='Each seminar takes three pages. Try the pictured activity before choosing a question. Keep a notebook nearby for longer answers.' if self.all else 'Each seminar takes two pages. You can try another question online without changing courses. Keep a notebook nearby for longer answers.'
  self.block(44,653,tip,524,'D',10.3,s.mid,maxrows=2)
  self.chip(44,690,233,24,'Companion readings and question guide','shortIndex')
  if self.b=='k':
   self.chip(291,690,151,24,'Continue the ledger' if part==1 else 'Start of the ledger','front2' if part==1 else 'front1')
  self.chip(453,690,113,24,'My first note','cover')
  self.footer()
 def compact_index(self):
  self.bookmark('Companion readings and question guide','shortIndex')
  self.tagstrip(30,self.title+'    /    '+self.course+'    /    Contents')
  self.block(44,56,'Companion readings',510,'H',25,tag='H1')
  self.block(44,99,'For a shorter visit to a passage, choose one of these readings. Check how far you have read before turning to the page.',511,'D',11,s.mid,maxrows=2)
  self.rect(44,141,524,18,s.light)
  self.block(51,144,'READING',147,'B',8.7,s.ac);self.block(306,144,'PLACE IN THE NOVEL',170,'B',8.7,s.ac)
  self.block(561,144,'PAGE',38,'B',8.7,s.ac,align='right')
  y=162
  for j,r in enumerate(self.extra,1):
   k=r['id'];name=s.frames['short'].get(k,r['title'])
   anchor=r['anchor'].split('•')[0].strip()
   self.hline(y+19,weight=.4)
   self.block(48,y+2,f'{j:02d}',28,'B',10,s.ac)
   self.block(78,y+2,name,216,'S',10.3,s.ink,maxrows=1)
   self.block(306,y+2,anchor,219,'D',9.9,s.mid,maxrows=1)
   self.block(561,y+2,str(self.pages[('earlier',k)]),33,'B',10,s.ac,align='right')
   self.go(self.target('earlier',k),41,y,530,22.8,name);y+=23
  self.block(44,454,'How far would you like to take a question?',524,'H',20,s.ink,tag='H2',maxrows=1)
  intro='Start anywhere on a question page. The suggestions move from spotting a detail to developing an inquiry of your own. Two questions may ask for equally demanding work in different forms.' if self.all else 'These pages show the questions selected for '+self.course+'. The number beside a question describes the work it asks of you. You can follow any other question online or in the complete workbook.'
  self.block(44,493,intro,520,'D',11,s.mid,maxrows=3)
  stops=['Find a detail you can point to.','Put the moment into your own words.','Try a meaning that fits the passage.','Show how a choice shapes the effect.','Defend a reading against an objection.','Bring two sources or ideas together.','Pose a question and test your answer.']
  for n,description in enumerate(stops,1):
   yy=553+(n-1)*18
   self.rect(44,yy,23,16,tone[n]);self.block(55.5,yy+1.5,str(n),22,'B',9.5,'#ffffff',align='center')
   self.block(77,yy+1,ranks[n],143,'B',10.1,tone[n])
   self.block(227,yy+1,description,335,'D',10.3,s.ink)
  self.chip(44,690,138,24,'Reading ledger','front1');self.chip(201,690,132,24,'My first note','cover')
  self.chip(351,690,215,24,'First seminar',self.target('main',self.main[0]['id']))
  self.footer()
 def guide_title(self,r):
  if self.mode=='earlier':return s.frames['short'].get(r['id'],r['title'])
  return s.safe.get(r['id'],r['title'])
 def header(self,r,i,section,first=True):
  if first:self.bookmark(self.guide_title(r),self.target(self.mode,r['id']))
  legacy=self.mode=='earlier'
  if self.stage=='choices':section='Question choices' if not legacy else 'Companion questions'
  elif self.stage=='response' and self.all:section='My response'
  show_rank=not self.all and (self.stage=='response' or legacy)
  if show_rank:
   rank=dict(order[self.mode][r['id']])[self.edition]
   section=('Companion' if legacy else 'Seminar')+f'    /    {rank}  '+ranks[rank]
  self.tagstrip(30,f'{self.title}    /    {self.course}    /    {section}')
  self.block(497,33,f'{i:02d}   /   {len(self.rows):02d}',51,'B',9,'#ffffff',align='right',tag='Artifact')
  hold=not legacy and r['id']=='p10' and self.stage=='start'
  title='The last page of the report' if hold else r['title']
  anchor='Chapter 99 · Write your own report before you read Chapter 100.' if hold else r['anchor']
  if r['id']=='k37' and not legacy:anchor='Finish the conversation with Manager at the end of Part Six before you begin.'
  if self.stage=='choices' and not legacy and r['id']=='p10':anchor='Read Chapter 100 after you finish your report. Then choose a question.'
  self.block(44,55,title,524,'H',24,s.ink,tag='H1',maxrows=1)
  self.block(44,91,anchor,524,'B',10,s.ac,tag='P',maxrows=1)
  return 117
 def url(self,k):
  return course_url(self.b,self.mode,k,self.edition)
 def bottom(self,r,tip=None,*,curriculum_link=False):
  u=self.url(r['id']);self.hline(690,w=444)
  self.block(44,700,tip or 'Scan for the reading or continue on paper.',437,'B',10,s.ac,maxrows=2)
  if curriculum_link:self.c.linkURL(self.ex['url'],at(44,697,439,29))
  self.block(44,731,simple(self.b)+("/reading/" if self.mode=="main" else "/close/")+str(self.idx)+suffix(self.edition),380,'D',8.9,s.mid,maxrows=1)
  self.c.linkURL(u,at(44,728,370,19))
  self.block(421,731,'Contents',49,'B',8.9,s.ac)
  self.go('shortIndex' if self.mode=='earlier' else tocpart(self.b,self.idx),418,728,49,19,'Contents')
  self.quick(u)
 def choices(self,r,i):
  legacy=self.mode=='earlier';k=r['id']
  self.header(r,i,'Question choices',False)
  intro='Choose a question for the next page. Follow a course code to its Ontario reference or the question to its seminar.' if not legacy else 'Choose a question for your notebook. Follow the course code to its Ontario reference or the question to its reading.'
  self.block(44,113,intro,524,'D',9.2,s.mid,maxrows=1)
  items=get_choices(r,self.mode)+[(None,7,inquiry[self.mode][k])]
  # Keep each question, its course and its comparison level in one row.
  fs=11.8
  while True:
   step=fs*1.28
   counts=[len(s.lines(s.clean(t),403,'D',fs)) for c,n,t in items]
   hs=[max(n*step,39.5) for n in counts]
   margin=(543-sum(hs))/len(hs)
   if margin>=5:break
   fs-=.1;assert fs>=10.39,(r['id'],counts)
  y=135
  for j,(code,rank,txt) in enumerate(items):
   height=hs[j]+margin
   if rank==7:
    self.panel(44,y+1,523,height-2,tint[rank],edge=tone[rank],shift=1,weight=1.0)
   else:self.hline(y,weight=.45)
   self.rect(44,y+1,4,height-2,tone[rank])
   self.rect(49,y+1,99,height-2,tint[rank])
   off=(height-39.5)/2
   self.block(53,y+off+1,f'{rank}  '+(ranks[rank] if rank<7 else 'Inquiry'),93,'B',9.25,tone[rank],maxrows=1)
   if code:
    ex=expected(r,self.mode,code)
    self.block(53,y+off+14,code+'   ·   '+ex['codes'],91,'B',9.4,s.ink,maxrows=1)
    strand=ex['label'].rsplit(' ',1)[0]
    short={'Reading and Literature Studies':'Literature','Reading for Meaning':'Reading','Understanding Form and Style':'Form and style','Media Studies':'Media studies'}.get(strand,strand)
    self.block(53,y+off+26,short,91,'D',8.85,s.mid,maxrows=1)
    self.c.linkURL(ex['url'],at(49,y+1,99,height-2))
   else:
    self.block(53,y+off+14,'Your own',91,'B',9.4,s.ink)
    self.block(53,y+off+26,'investigation',91,'D',8.9,s.mid)
   self.block(158,y+(height-step*counts[j])/2-.25,txt,403,'D',fs,s.ink,lead=step)
   link_url=course_url(self.b,self.mode,k,code or 'complete')
   self.c.linkURL(link_url,at(154,y+1,413,height-2))
   y+=height
  self.bottom(r,'Which two readings of the passage could you defend? Keep one phrase that makes it difficult to choose between them.' if legacy else 'Follow one line of thought as far as you can. Where does a detail in the passage give you a reason to reconsider?')
 def response(self,r,i):
  if not self.all:return super().response(r,i)
  h=self.header(r,i,'My response',False);d=s.study(r,self.typ)
  # The reader's words fill the speech balloon. This is where the question sheet becomes a reply.
  if r['id']=='p10':
   h=self.block(44,h,r['opening'],524,'I',11.5,s.ac,maxrows=2)+5
  self.block(44,h,'My question',78,'B',10.0,s.ac);self.hline(h+12,119,107)
  self.block(241,h,'Chapter or part and page',146,'B',10.0,s.ac);self.hline(h+12,380,188)
  self.balloon(44,h+23,524,50,fill=s.light)
  self.block(57,h+31,'A phrase I would bring to the discussion',482,'B',10,s.ink)
  self.hline(h+61,58,492,s.mid,.45)
  if r['id'] in ('p10','k37'):
   self.plate(self.opening_art(),44,264,73,60)
   self.block(136,264,'BACK TO THE COVER',419,'B',9.5,s.ac,tag='H2')
   self.go('cover',136,264,419,65,'Return to my first note')
   self.block(136,280,s.frames[self.b]['bridge'],428,'SB',11,s.ink,maxrows=3)
   self.writearea(h+84,256)
  else:self.writearea(h+84,328)
  self.block(44,347,r['word']+'    /    '+r['gloss'],524,'I',11,s.ac,maxrows=2)
  self.panel(44,389,524,115,shift=3)
  self.tagstrip(389,d['title'])
  h=self.block(54,413,d['scene'],505,'S',10.6,s.ink,maxrows=4)
  h=self.block(54,h+3,d['after'],505,'D',10,s.mid,maxrows=2)
  assert h<504,(r['id'],h)
  self.block(44,516,'CHOOSE A CONNECTION',220,'B',9.5,s.ac,tag='H2')
  self.hline(524,178,390,s.ac,.8)
  for j,suffix in enumerate(('','2')):
   x=44+j*270
   self.panel(x,537,254,76,s.light if j==0 else '#f0ecfa',shift=2,weight=1.15)
   self.block(x+9,542,d['subject'+suffix],236,'B',10,s.ac,maxrows=1)
   self.block(x+9,556,d['planet'+suffix],236,'D',10,s.ink,maxrows=4)
  if r['id']=='k46':
   h=self.block(44,628,'    '.join(name for name,_ in r['seminar'][2:11]),524,'B',9.3,s.ac,maxrows=4)
  else:h=self.block(44,628,r['challenge'],524,'SB',10.5,s.ink,maxrows=3)
  assert h<681,(r['id'],h)
  if h<647:self.writearea(h+1,676)
  self.bottom(r,'Keep the first version of your answer. If someone reads the passage differently, which word would you want to change?')
 def full_earlier(self,r,i):
  h=self.header(r,i,'Companion reading')
  d=s.study(r,self.typ)
  if i==1:
   warm='Imagine explaining the warmth of sunrise to a friend who slept through it. Which part would your friend simply have to take on trust?' if self.b=='p' else 'Look out of a window at someone on the street. What would that person know about you if they looked up?'
   self.rect(44,h,524,35,s.light);self.block(52,h+3,warm,505,'B',10,s.ac,maxrows=2)
   h+=42
  h=self.question(h,r['opening'],12.5)
  a=r['art'];h=max(h+6,222)
  self.plate(a,44,h,217,167)
  self.block(280,h,'READ THE IMAGE',284,'B',9.5,s.ac,tag='H2')
  j=self.block(280,h+20,a['alt'],284,'D',10,s.mid,maxrows=4)
  j=self.block(280,j+9,a['ask'],284,'SB',11.5,s.ink,maxrows=5)
  assert j<h+168,(r['id'],h,j)
  h=self.credit(a,44,h+177,524)
  h=self.block(44,h+8,d['practice'],524,'D',11,s.ink,maxrows=3)
  if i==12:
   recall='Think back to the friend who slept through sunrise. Which line of this report would you ask that friend to take on trust?' if self.b=='p' else 'Imagine the passerby from your first page looking up at your window again. How much time would it take to know you?'
   self.pair(r,d,h+10,574)
   self.block(44,583,d['reply'],524,'D',10,s.mid,maxrows=2)
   self.rect(44,614,524,33,s.light);self.block(52,617,recall,505,'B',10,s.ac,maxrows=2)
  else:
   self.pair(r,d,h+10,595)
   self.block(44,607,d['reply'],524,'D',10,s.mid,maxrows=2)
  self.block(44,654,'Name  _________________________________    Edition and page  _________________________________',524,'D',10,s.mid,maxrows=1)
  self.bottom(r,'Write down your first impression before you turn to the questions. Which detail would you want someone else to notice?')
 def essay_footer(self,i):
  u=workshop_url(self.b,self.edition,'essay')
  self.hline(689,w=444)
  self.chip(44,699,112,23,'Reading ledger','front1')
  self.chip(166,699,114,23,'My first note','cover')
  self.chip(290,699,187,23,essay_steps[2-i],'essay'+str(3-i))
  self.block(44,733,simple(self.b)+"/essay"+suffix(self.edition),433,'B',9.5,s.ac,maxrows=1)
  self.c.linkURL(u,at(42,729,443,22))
  self.quick(u)
 def essay(self,i):
  b=self.b
  self.bookmark('Essay workshop · '+essay_steps[i-1],'essay'+str(i))
  self.tagstrip(30,f'{self.title}    /    {self.course}    /    Essay workshop    /    {i} of 2')
  self.block(44,54,essay_steps[i-1],524,'H',25,s.ink,tag='H1',maxrows=1)
  if i==1:self.essay_plan()
  else:self.essay_draft()
  self.essay_footer(i)
 def essay_plan(self):
  b=self.b;is_pi=b=='p'
  self.plate(self.opening_art(),44,100,112,91)
  self.block(177,100,'MY FIRST NOTE    /    PAGE 1',384,'B',9.8,s.ac,tag='H2')
  self.block(177,120,essay_entries[b],390,'S',11.6,s.ink,maxrows=4)
  self.block(177,179,'Wellcome Collection   ·   '+s.frames[b]['source'],388,'D',9,s.mid,maxrows=1)
  self.go('cover',173,96,395,97,'My first note')
  self.balloon(44,209,524,89,fill=s.light)
  question=essay_questions[b][0].replace(' whose account','\nwhose account')
  self.block(58,218,question,493,'SB',13.1,s.ink,maxrows=2)
  self.hline(258,58,493,s.ac,.45)
  self.block(58,263,essay_questions[b][1],493,'I',12.1,s.ink,maxrows=2)
  if is_pi:
   self.label(321,'Three places to begin')
   passages=[
    ('p02','The seafront  ·  Chapter 23','When Mother asks how Pi feels, why might he find it easier to begin with someone else’s words?'),
    ('p05','The catch  ·  Chapter 61','Read aloud what Pi says after each fish dies. Whom does he thank, and what might he need that listener to understand?'),
    ('p10','The report  ·  Chapters 99 and 100','If all you had was the extract from the report, which of Pi’s words would you most want to hear for yourself?')]
   for j,(key,caption,ask) in enumerate(passages):
    y=344+j*43
    self.hline(y-3)
    self.block(44,y+2,caption,171,'B',10.35,s.ac,maxrows=2)
    self.block(44,y+19,'Seminar  /  p. '+str(self.pages['main',key]),171,'D',9.3,s.mid,maxrows=1)
    self.go(self.target('main',key),42,y-2,174,40,caption)
    self.block(224,y+1,ask,344,'D',10.7,s.ink,maxrows=2)
   self.hline(471)
  else:
   k46=s.seminars['units']['k46']
   ref='Or choose a question from Seminar 46  /  p. '+str(self.pages['main','k46'])
   self.label(321,ref)
   self.go(self.target('main','k46'),42,318,525,21,ref)
   for j,topic in enumerate(topics()):
    x=44+264*(j//5);y=345+17*(j%5)
    self.block(x,y,topic,257,'D',10.25,s.ink,maxrows=1)
    self.go(self.target('main','k46'),x,y,257,16,topic)
   self.hline(436)
   source=re.search(r'href="(https://[^"]+)"',k46['seminar'][8][1]).group(1)
   self.block(44,443,'For question 7, cite Kory-Westlund and Breazeal’s Dragonbot study (2019). Which decisions came from the operator, and what could the study tell us about the robot’s feelings?',524,'B',10.1,s.ac,maxrows=2)
   self.c.linkURL(source,at(44,440,524,33))
  self.block(44,487,'Choose one question or write your own. What answer would you be willing to defend to someone who knows the novel as well as you do?',524,'SB',11.6,s.ink,maxrows=2)
  self.writearea(522,574)
  prompts=(
   ('A place to start','Try “I believe Pi when he says … because …” and read it back as if you were the listener he hoped to convince.' if is_pi else 'Try “Klara sees … and takes it to mean …” before you decide how much you agree with her.'),
   ('A harder test','Would your claim hold if you heard the scene in Mr Okamoto’s voice? Give him the same words and see what changes.' if is_pi else 'Let the person Klara describes read the same passage. Which word might they cross out? Try to defend it.'))
  for j,(head,body) in enumerate(prompts):
   x=44+j*270
   self.panel(x,592,254,80,s.light if j==0 else tint[6],shift=2)
   self.block(x+10,599,head,233,'B',10.3,s.ac,tag='H2')
   self.block(x+10,616,body,233,'D',10.5,s.ink,maxrows=4)
 def essay_draft(self):
  is_pi=self.b=='p'
  self.block(44,98,'Find two passages from different moments in the novel. For each, name the scene and '+('chapter' if is_pi else 'part')+', give the page in your edition and copy a phrase that matters to your argument.',524,'S',11.7,s.ink,maxrows=3)
  for j,title in enumerate(('A passage that supports my answer','A passage that could change my mind')):
   x=44+270*j
   self.panel(x,150,254,146,s.light if j==0 else tint[6],shift=2)
   self.block(x+9,157,title,236,'B',10.5,s.ink,tag='H2',maxrows=1)
   self.block(x+9,178,'Scene and page',230,'D',9.6,s.mid)
   self.hline(207,x+9,235,s.mid)
   self.block(x+9,217,'A phrase from the novel',230,'D',9.6,s.mid)
   for line in (248,278):self.hline(line,x+9,235,s.mid)
  author='Martel' if is_pi else 'Ishiguro'
  self.block(44,314,'Who would read the second passage differently?',524,'SB',13.6,s.ink,tag='H2',maxrows=1)
  self.block(44,340,'Give that reader the strongest objection you can hear in the words you copied. Underline the word that makes it hardest to answer.',524,'D',11.2,s.ink,maxrows=2)
  self.writearea(369,420)
  self.label(436,'Draft your essay in a notebook or online')
  self.block(44,455,'Open with the question that led you here and your answer to it. As you bring the passages together, show how '+author+' uses a voice, an image or a pause to guide your reading. Once you’ve answered the objection, return to '+('your first notebook entry and explain what you see differently now.' if is_pi else 'the shop photograph and decide whose account you trust now.'),524,'S',11.5,s.ink,maxrows=4)
  self.label(527,'A note to your reader')
  self.block(44,545,'Keep your draft. Copy one sentence beside its revision and explain which detail led you to change the wording. If you stand by your answer, show why it survives the objection.',524,'D',11.1,s.ink,maxrows=3)
  self.writearea(587,635)
  self.panel(44,651,524,24,s.light,shift=1.5,weight=1)
  self.block(54,656,'Modules  /  '+module_url[8:],206,'B',9.5,s.ac,maxrows=1)
  self.block(271,656,'Whose story would you put to the test next?' if is_pi else 'Whose point of view would you try next?',285,'D',10.2,s.ink,maxrows=1)
  self.c.linkURL(module_url,at(44,651,524,24))
 def build(self):
  for stage,mode,i,r in seq(self.b,self.edition):
   self.stage=stage;self.mode=mode;self.idx=i
   if stage=='cover':self.cover();continue
   if stage=='essay':self.essay(i);continue
   if stage=='shortIndex':self.compact_index();continue
   if stage.startswith('front'):self.contents(i or int(stage[-1]));continue
   self.typ='student' if mode=='main' else 'legacy'
   self.rows=self.main if mode=='main' else self.extra
   if not self.all:self.ex=expected(r,mode,self.course)
   if stage=='start':
    if mode=='main':self.reading(r,i)
    elif self.all:self.full_earlier(r,i)
    else:self.older(r,i)
   elif stage=='choices':self.choices(r,i)
   else:self.response(r,i)
  self.root['ParentTree']=self.c._doc.Reference(s.D({'Nums':s.A(self.parents)}))
  self.root['ParentTreeNextKey']=self.pg-1;self.docel['K']=s.A(self.kids)
  self.c.save()
  # Keep the original photographic streams and compact the tagged pages and navigation.
  dest=self.out.with_suffix('.compact.pdf')
  with pdf.open(self.out) as f:
   f.save(dest,garbage=2,deflate=True,use_objstms=1,no_new_id=True)
  dest.replace(self.out)
def verify(b,code,src):
 complete=code=='complete'
 prompts=0;qr=0;internal=0;labels=0;pages=page_numbers(b,code)
 with pdf.open(src) as f:
  sequences=list(seq(b,code))
  assert len(f)==len(sequences)
  assert f.xref_get_key(f.pdf_catalog(),'StructTreeRoot')[0]=='xref'
  assert len(f.get_toc())==len(pages)+(6 if b=='k' else 5)
  assert [t[2] for t in f.get_toc()[-2:]]==[len(f)-1,len(f)]
  for title in f.get_toc():
   assert not re.search(r'better story|replacement|second account',title[1],re.I),title
  for ix,(stage,mode,i,r) in enumerate(sequences):
   page=f[ix];txt=page.get_text();norm=normalized(txt)
   assert not re.search(r"seminarschools[.]com/[^\s]*[?&=]",txt),(src,ix)
   uris=[x.get('uri') for x in page.get_links() if 'uri' in x]
   goto=[int(x['page'])-1 if isinstance(x['page'],str) else x.get('page') for x in page.get_links() if 'page' in x]
   internal+=len(goto)
   assert all(0<=index<len(f) for index in goto),(src,ix,goto)
   for a,c in combinations(page.get_links(),2):
    if (a.get('page'),a.get('uri'))!=(c.get('page'),c.get('uri')):
     ov=a['from'] & c['from']
     assert ov.width<.02 or ov.height<.02,(ix,a,c)
   assert not any(t in txt for t in ('/workspace','/mnt/data','chatgpt.com','Temporary width test','\ufffd'))
   assert not re.search(r'(?<![a-zA-Z])XP(?![a-zA-Z])',txt)
   if mode or stage in ('cover','essay'):
    u=course_url(b,mode,r['id'],code) if mode else workshop_url(b,code,'invite' if stage=='cover' else 'essay')
    assert u in uris,(u,uris)
    if mode:assert 'Contents' in txt and not re.search(r'Contents[0-9]',txt),ix
    target=1 if not mode else (3 if b=='k' else 2) if mode=='earlier' else 2 if tocpart(b,i)=='front2' else 1
    assert target in goto,(src,ix,target,goto)
    clip=pdf.Rect(490,684,579,775)
    s.verify(page,[u],clip)
    pix=page.get_pixmap(matrix=pdf.Matrix(2,2),colorspace=pdf.csGRAY,clip=clip,alpha=False)
    read=s.zxingcpp.read_barcode(s.Image.frombytes('L',(pix.width,pix.height),pix.samples))
    assert read and read.text==u,(src,ix)
    qr+=1
   if (stage=='start' and mode=='main') or not mode:
    if not mode or r['id']=='p10':assert 'betterstory' not in norm,(src,ix)
   if not mode:
    if stage!='essay':
     assert handout_url(b,code) in uris and 'Pre-reading handout' in txt and len(f)-2 in goto,(src,ix,uris,goto)
     assert not any(normalized(q) in norm for q in essay_questions[b]),(src,ix)
    if stage=='cover':
     assert course_url(b,'main',None,code) in uris and all(normalized(entry(b,code)[key]) in norm for key in ('title','lead','support','task','evidence'))
    if stage=='essay':
     assert 0 in goto and (len(f)-1 if i==1 else len(f)-2) in goto,(src,ix,goto)
     assert normalized(essay_steps[i-1]) in norm,(src,ix)
     if i==1:
      assert all(normalized(q) in norm for q in (*essay_questions[b],essay_entries[b])),(src,ix)
      assert s.frames[b]['url'] in uris and page.get_images()
      assert all(pages['main',k]-1 in goto for k in (('p02','p05','p10') if b=='p' else ('k46',)))
      if b=='k':
       assert len(topics())==9 and all(normalized(t) in norm for t in topics())
       assert any('10.3389/frobt.2019.00081' in link for link in uris)
     else:
      assert module_url in uris and all(normalized(t) in norm for t in ('A passage that supports my answer','A passage that could change my mind','A note to your reader','Keep your draft'))
    if stage=='shortIndex':
     assert all(p-1 in goto for (m,k),p in pages.items() if m=='earlier'),goto
    if stage.startswith('front'):
     assert all(p-1 in goto for j,((m,k),p) in enumerate(pages.items(),1) if m=='main' and tocpart(b,j)==stage),goto
   if stage=='start':
    k=r['id'];rec=s.studies[mode][k]
    for val in (rec['practice'],rec['reply']):
     assert normalized(val) in norm,(ix,k,val)
    assert page.get_images(),(src,ix)
    art=r['art']
    if mode=='main' and k=='p02':
     assert 'https://www.metmuseum.org/art/collection/search/37815' in uris and 'krishnaandradha' in norm,(src,ix)
    else:
     assert art['url'] in uris and normalized(art['ask']) in norm and normalized(art['alt']) in norm,(src,ix,k)
    if not (mode=='main' and k=='p10'):assert normalized(r['opening']) in norm,(src,ix,k)
    if mode=='main':assert normalized(rec['exit']) in norm,(src,ix,k)
    if mode=='main':assert normalized(s.frames['cues'][k]) in norm,(ix,k)
   if stage=='response':
    for field in ('scene','after','title','planet','planet2'):
     val=s.studies[mode][r['id']][field];assert normalized(val) in norm,(ix,r['id'],val)
   if (complete and stage=='choices') or (not complete and (stage=='response' or (mode=='earlier' and stage=='start'))):
    k=r['id'];chosen=0;last=-1
    for course,rank,question in get_choices(r,mode):
     scope=complete or course==code
     assert (normalized(question) in norm)==scope,(src,ix,k,course,question)
     if not scope:continue
     pos=norm.index(normalized(question));assert pos>last,(src,ix,k,course);last=pos
     assert normalized(str(rank)+ranks[rank]) in norm,(src,ix,k,course,rank)
     prompts+=1;chosen+=1
     ex=expected(r,mode,course)
     assert ex['url'] in uris,(src,ix,k,course,ex,uris)
     if complete:
      assert course_url(b,mode,k,course) in uris,(ix,k,course)
      assert normalized(course+' '+ex['codes']) in norm,(ix,k,course)
     labels+=1
    assert chosen==(9 if complete else 1)
    assert (normalized(inquiry[mode][k]) in norm)==complete,(ix,k,inquiry[mode][k])
   # Text bounding boxes include ascenders and descenders. Flag substantial intersections.
   lines=[pdf.Rect(line['bbox']) for block in page.get_text('dict',flags=pdf.TEXTFLAGS_DICT&~pdf.TEXT_PRESERVE_IMAGES)['blocks'] for line in block.get('lines',[])]
   for a,c in combinations(lines,2):
    area=a&c
    assert area.height<=min(a.height,c.height)*.25 or area.width<=1,(src,ix,a,c)
   for block in page.get_text('blocks'):
    x0,y0,x1,y1=block[:4]
    assert x0>=32 and x1<=580 and y0>=23 and y1<=777,(src,ix,block)
  assert qr==len(f)-(3 if b=='k' else 2)
  ans={'file':src.name,'sha256':digest(src),'bytes':src.stat().st_size,'pages':len(f),'readings':len(pages),'course_prompts':prompts,'new_inquiries':len(pages) if complete else 0,'qr':qr,'internal_links':internal,'curriculum_links':labels}
 print(json.dumps(ans),flush=True)
 return ans
if __name__=='__main__':
 inventory=[]
 for b in args.book:
  for code in (args.editions or ['complete']+codes):
   assert code in codes+['complete']
   f=args.out/f'{b}-{code}.pdf'
   if not args.assemble:
    Shared(b,code,f).build()
   inventory.append(verify(b,code,f))
   pdf.TOOLS.store_shrink(100);gc.collect()
 if args.assemble:
  assert len(inventory)==20
  (args.out/'inventory.json').write_text(json.dumps(dict(order_sha256=digest(args.order),inquiry_sha256=digest(args.inquiry),files=inventory),indent=2))
