"""Update the existing school PDFs from the public question bank and comparison texts."""
from pathlib import Path as P
import collections, json, re, sys
import pymupdf as fitz
from student_check import extract

workshop=P(sys.argv[1])
printdir=workshop/'print'
fol=workshop.parent/'type'
script=(workshop/'studio.js').read_text()
data=extract(script,'const PI=')
pool=extract(script,'const collection=')
cases=extract(script,'const piCases=')
refs=data['refs']
r=data['readings']
topics=data['topics']
qs={str(i):pool['main' if i<=27 else 'earlier'][key] for i,key in enumerate(data['keys'],1)}
colors=['#a22f35','#ca6327','#d5910c','#368265','#2c71a1','#624982']
ink='#162833';mid='#415467';rust='#8e370f';sea='#105a69';foam='#e3f2ee';paper='#faefda';white='#ffffff'
def col(v):return tuple(i/255 for i in bytes.fromhex(v.strip('#')))
def numbers(z):return list(map(int,re.findall(r'(\d+) 0 R',z)))
def objs(x):return '['+' '.join(str(i)+' 0 R' for i in x)+']'
fontfiles={k:str(fol/(v+'.ttf')) for k,v in [('D','DMSans_400Regular'),('B','DMSans_700Bold'),('H','Lora_700Bold'),('S','Lora_400Regular'),('F','Fraunces_400Regular'),('P','Caveat_700Bold')]}
fonts={k:fitz.Font(fontfile=f) for k,f in fontfiles.items()}
def linewrap(t,width,fs,f):
 t=str(t).replace('‑','-').replace(' ',' ').replace(' ',' ').strip()
 ft=fonts[f];rows=['']
 for w in t.split():
  v=(rows[-1]+' '+w).strip()
  if ft.text_length(v,fontsize=fs)>width+.04:rows.append(w)
  else:rows[-1]=v
 return rows
def make(code):
 worksheet=code.startswith('w');code=code.lstrip('w');full=code=='complete';sel='All courses' if full else code;inc=3 if full else 2
 src=(workshop if worksheet else printdir)/('p-'+code+'.pdf')
 out=src.with_suffix('.updated.pdf')
 d=fitz.open(src);start=len(d)-83;toc=d.get_toc();oldlinks=sum(len(p.get_links()) for p in d)
 if not worksheet:
  root=numbers(d.xref_get_key(d.pdf_catalog(),'StructTreeRoot')[1])[0];doc=numbers(d.xref_get_key(root,'K')[1])[0];tree=numbers(d.xref_get_key(root,'ParentTree')[1])[0]
  tags={int(i):numbers(g) for i,g in re.findall(r'(\d+)\s*\[([^\]]*)\]',d.xref_get_key(tree,'Nums')[1])}
  assert list(tags)==list(range(len(d))) and sum(tags.values(),[])==numbers(d.xref_get_key(doc,'K')[1])
 route=start;essais=route+1;first=route+2;second=first+27;work=second+30;threads=work+16;guide=threads+2;debate=guide+1;compare=guide+6;total=compare+4

 def page(n):
  if n<=18:return 2+n-1 if worksheet else 3+(n-1)*inc
  if n<=27:return first+(n-19)*3
  return note(n) if worksheet else 3+18*inc+(n-28)*(inc-1)
 def note(n):return second+n-1 if n<=18 else page(n)+2 if n<=27 else second+18+n-28
 for _ in range(len(d),total):d.new_page(width=612,height=792)
 def mark(style='Artifact',alt=''):
  k=pg.get_contents()[-1];a=d.xref_stream(k)
  if not worksheet and style!='Artifact':
   idx=len(tags[pg.number]);obj=d.get_new_xref();more=(' /Alt '+fitz.get_pdf_str(alt)) if alt else ''
   d.update_object(obj,f'<</Type/StructElem/S/{style}/P {doc} 0 R/Pg {pg.xref} 0 R/K {idx}{more}>>')
   tags[pg.number].append(obj);tag=f'/{style} <</MCID {idx}>> BDC\n'.encode()
  else:tag=b'/Artifact BMC\n'
  if not worksheet:d.update_stream(k,tag+a+b'\nEMC\n')
 def box(x,y,w,h,c):
  pg.draw_rect((x,y,x+w,y+h),color=None,fill=col(c));mark()
 def txt(x,y,t,f='D',sz=11,c=ink,w=523,lh=None,style='P',limit=0):
  lines=linewrap(t,w,sz,f)
  while limit and len(lines)>limit and sz>8.4:
   sz-=.15;lines=linewrap(t,w,sz,f)
  assert not limit or len(lines)<=limit,(pg.number,t,lines)
  assert all(fonts[f].text_length(x,fontsize=sz)<=w+.15 for x in lines),(t,w)
  assert all(fonts[f].has_glyph(ord(z)) for z in ''.join(lines)),(t,[z for z in ''.join(lines) if not fonts[f].has_glyph(ord(z))])
  dy=lh or sz*1.30
  pg.insert_text((x,y+sz),lines,fontsize=sz,fontname='LP'+f,fontfile=fontfiles[f],lineheight=dy/sz,color=col(c))
  mark(style);return y+dy*len(lines)
 def link(x,y,w,h,to):
  if type(to)==int:assert 0<=to<total,to
  pg.insert_link(dict({'from':fitz.Rect(x,y,x+w,y+h)},**(dict(kind=fitz.LINK_GOTO,page=to,to=fitz.Point(0,0)) if isinstance(to,int) else dict(kind=fitz.LINK_URI,uri=to))))
 def tag(y,t):return txt(44,y,t,'B',9.8,rust,523,13,'H2')
 def title(t):return txt(44,56,t,'H',23,ink,524,29,'H1',1)+7
 def header(p,t,name):
  nonlocal pg
  pg=d[p]
  toc.append([1,name,p+1])
  if not worksheet:
   tags[p]=[];d.xref_set_key(pg.xref,'StructParents',str(p));d.xref_set_key(pg.xref,'Tabs','/S')
  box(44,28,524,20,ink);txt(51,32,'LIFE OF PI    /    '+sel.upper()+'    /    '+t.upper(),'B',9.0,white,449,style='Artifact',limit=1)
  for i,c in enumerate(colors):box(508+i*10,28,10,20,c)
 def chip(x,y,w,t,target,bg=foam):
  box(x,y,w,20,bg);txt(x+6,y+3,t,'B',9.6,sea if bg==foam else rust,w-10,limit=1);link(x,y,w,20,target)
 def footer(back=None,nextp=None):
  box(44,715,524,.65,'#719398')
  for j,(t,dest) in enumerate([('Reading map',route),('Essay questions',essais),back or ('12 connections',threads),nextp or ('Revise a draft',guide)]):chip(44+118*j,726,112,t,dest,foam if j%2==0 else paper)
  txt(536,728,str(pg.number+1),'H',11.5,ink,33,style='Artifact')
 def ruling(y,upto):
  while y+19<upto:
   y+=19;box(44,y,523,.5,'#98abae')
 def prompt(x,n):return next(i for i in qs[str(n)] if i['code']==x)
 def response(name,y,rows=2):
  if worksheet:
   a=fitz.Widget();a.field_name=name;a.field_type=fitz.PDF_WIDGET_TYPE_TEXT;a.field_flags=fitz.PDF_TX_FIELD_IS_MULTILINE
   a.rect=fitz.Rect(45,y+1,566,y+rows*19+2);a.field_label='Notebook · '+name;a.text_fontsize=10;a.text_color=col(ink);a.border_width=0;pg.add_widget(a)
  ruling(y,y+rows*19+3)
 # Change only the named student prompts in their existing text streams, preserving structure and anchors.
 def encode(t,face):
  assert all(fonts[face].has_glyph(ord(c)) for c in t)
  return ''.join('%04x'%fonts[face].has_glyph(ord(c)) for c in t).encode()
 def patch(pgno,lead,wording,allow=524):
  pg=d[pgno];found=0
  for k in pg.get_contents():
   stream=d.xref_stream(k)
   info=re.search(rb'/LP([BDS]) ([.0-9]+) Tf',stream)
   if not info:continue
   face=info[1].decode();size=float(info[2])
   if encode(lead,face) not in stream:continue
   found+=1
   items=re.findall(rb'\[<([0-9a-f]+)>\]TJ',stream)
   assert items
   while len(linewrap(wording,allow,size,face))>len(items):size-=.1
   assert size>8.2,(pgno,lead,size)
   nextLines=linewrap(wording,allow,size,face)
   stream=stream.replace(info[0],('/LP'+face+' %.2f Tf'%size).encode())
   bits=iter([encode(t,face) for t in nextLines]+[b'']*(len(items)-len(nextLines)))
   stream=re.sub(rb'\[<[0-9a-f]+>\]TJ',lambda _:b'[<'+next(bits)+b'>]TJ',stream)
   d.update_stream(k,stream)
  assert found==1,(pgno,lead,found)
 patch(note(6),'Would agreeing',r['6']['ask'])
 patch(note(17),'Seat four',r['17']['more'])
 patch(note(25),'Trace your first',r['25']['more'])
 patch(debate+3,'Set the apparent',refs['198']['test'])
 for c,lead in [('ENG2D','Why might Pi like'),('ENG3C','What would a transcript')]:
  if full or c==code:patch(page(27)+1,lead,prompt(c,27)['text'],435 if full else 522)
 if not worksheet:
  for n in range(1,40):
   if 19<=n<=27:pos=page(n)+1
   else:pos=page(n)+(1 if n<=18 or full else 0)
   for l in d[pos].get_links():
    uri=l.get('uri','')
    if 'english1112currb.pdf#page=' not in uri:continue
    c={'47':'ENG3U','97':'ENG4U'}.get(uri.split('=')[-1])
    if c:d.xref_set_key(l['xref'],'A/URI',fitz.get_pdf_str(prompt(c,n)['url']))
 else:
  for n in range(19,28):
   for l in d[page(n)+1].get_links():
    if 'english1112currb.pdf#page=' in l.get('uri',''):d.xref_set_key(l['xref'],'A/URI',fitz.get_pdf_str(prompt(code,n)['url']))
  pg=d[0];bounds=pg.search_for('18')[0];assert bounds.x0>490
  pg.add_redact_annot(bounds,fill=False,cross_out=False)
  pg.apply_redactions(images=0,graphics=0,text=0)
  txt(511-fonts['F'].text_length('27',fontsize=25)/2,89,'27','F',25,sea,55)
 for z in cases:
  for page_index in [note(n) for n in z['readings']]+[work+i-1 for i in z['essays']]:
   pg=d[page_index]
   dest=compare+z['no']-1
   txt(390,17,'After Chapter 100    /    Compare on p. '+str(dest+1),'B',8.4,sea,176,10,limit=1)
   link(389,15,179,12,dest)
 for g,z in enumerate(cases):
  header(compare+g,'After Chapter 100    /    Comparison '+str(g+1)+' of 4',z['title'])
  y=title(z['title'])
  y=txt(44,y,z['hook'],'S',11.7,ink,524,15.6)+13
  y=tag(y,'WHICH DETAIL WOULD EACH READER NOTICE?')+9
  for s0 in z['items']:
   marky=y
   y=txt(55,y,s0['credit'],'B',10.1,sea,508,13.1,'H3')+2
   y=txt(55,y,s0['claim'],'D',10.85,ink,508,14.25)+3
   top=y
   y=txt(55,y,s0['title'],'D',9.65,mid,508,12.4)
   box(44,marky+1,2.8,y-marky-1,'#398a81');link(44,marky,524,y-marky+2,s0['url'])
   y+=12
  y=txt(44,y,z['objection'],'B',11.4,rust,524,14.8)+8
  y=txt(44,y,z['task'],'S',11.5,ink,524,15.25)+7
  assert y<600,(g,y)
  response('Comparison '+str(g+1)+' · My revision',y,max(1,int((627-y)//19)))
  txt(44,632,'Give the chapter and page. If you used a summary, credit the person who wrote it. Select a title to find the source or its catalogue record.','D',9.65,mid,524,12.3)
  for h1,num in enumerate(z['readings']):
   chip(44+176*h1,661,171,('Reading '+str(num) if num<28 else 'Close reading '+str(num-27))+'    /    p. '+str(note(num)+1),note(num))
  for h1,num in enumerate(z['essays']):
   chip(44+264*h1,686,259,'Essay '+str(num)+'    /    '+topics[num-1]['title'],work+num-1,paper)
  footer(('Source guide',guide),('Compare again',compare+(g+1)%4))
 if not worksheet:
  d.xref_set_key(doc,'K',objs(sum([tags[i] for i in range(total)],[])))
  d.xref_set_key(tree,'Nums','['+' '.join(str(i)+' '+objs(tags[i]) for i in range(total))+']')
  d.xref_set_key(root,'ParentTreeNextKey',str(total))
 d.set_toc(sorted(toc,key=lambda e:e[2]),collapse=0)
 d.save(out,garbage=2,deflate=True);d.close()
 d=fitz.open(out);assert len(d)==total
 d.close()
 out.replace(src)

se=json.loads((workshop/'seminars.js').read_text().split('=',1)[1].strip().rstrip(';'))
order=sum([s[1] for s in se['books']['k']],[])
assert len(order)==46
# PDF page anchors are one-based. Ministry of Education, Ontario English Grades 11–12 (2007).
url='https://www.edu.gov.on.ca/eng/curriculum/secondary/english1112currb.pdf#page='
offset={'1.4':0,'1.5':1,'1.6':1,'1.7':1,'1.8':1,'2.1':1,'2.2':2,'2.3':2}
first={'ENG3U':47,'ENG4U':97}
def klara(f):
 name='k-'+f+'.pdf';raw=(printdir/name).read_bytes()

 b=bytearray(raw);d=fitz.open(stream=raw,filetype='pdf')
 assert len(d)==(177 if f=='complete' else 119)
 an={};entries=0;cnt=collections.Counter()
 for page in d:
  links=page.get_links()
  ls=[x for x in links if x.get('uri') in (url+'47',url+'97')]
  if not ls: continue
  assert len(ls)==2
  entries+=1
  txt=page.get_text()
  num,lim=map(int,txt.splitlines()[1].split(' / '))
  assert lim in (46,12)
  code=order[num-1] if lim==46 else 'k%02d'%num
  items=pool['main' if lim==46 else 'earlier'][code]
  for x in ls:
   key='ENG3U' if x['uri'].endswith('47') else 'ENG4U'
   assert key==f or f=='complete'
   skill=next(a['ref'] for a in items if a['code']==key)
   label=key+' · '+skill if f=='complete' else 'Reading and Literature Studies '+skill
   assert label in txt,(name,page.number+1,code,label)
   target=url+str(first[key]+offset[skill])
   cnt[target.split('=')[-1]]+=1
   if x['uri']==target:continue
   ref=x['xref'];assert ref not in an
   pos=raw.index(('\n%d 0 obj\n'%ref).encode())
   end=raw.index(b'endobj',pos)
   uri=('('+x['uri']+')').encode()
   assert raw.count(uri,pos,end)==1
   dest=raw.index(uri,pos,end)+len(uri)-2
   assert raw[dest]==ord('7') and target[:-1]==x['uri'][:-1]
   b[dest]=ord(target[-1])
   an[ref]=target
 assert entries==58 and len(an)==100
 d.close()
 dest=printdir/name
 dest.write_bytes(b)

def patch(key):
 b,c=key.split('-');name=key+'.pdf';count=46 if b=='k' else 18
 source=workshop/name
 course=printdir/name
 original=source.read_bytes()
 d=fitz.open(stream=original,filetype='pdf');ref=fitz.open(course)
 for n in range(2,2+count):
  p=d[n];text=p.get_text();match=re.search(r'Course book pp\. (\d+)–(\d+)',text)
  i,j=map(int,match.groups());assert j==i+1
  lesson=next(l['uri'] for l in p.get_links()if '?lesson='in l.get('uri',''))
  for v in [i,j]:
   assert text.splitlines()[1] in ref[v].get_text() or (b=='p' and n==18 and v==36 and 'Who Gets to Call It the Better Story?' in ref[v].get_text()),(key,n,v)
   assert any(l.get('uri')==lesson for l in ref[v].get_links()),(key,n,v)
  old=f'{i}–{j}';new=f'{i+1}–{j+1}'
  font=next(t[0]for t in p.get_fonts()if t[4]=='F2+0')
  widths=list(map(float,d.xref_get_key(font,'Widths')[1].strip('[]').split()))
  assert d.xref_get_key(font,'FirstChar')[1]=='0'
  delta=sum((1 if s==old else -1)*sum(widths[ord(t)]for t in s if t.isdigit()) for s in [old,new])*9.4/1000
  times=0
  for x in p.get_contents():
   raw=d.xref_stream(x);h=b'Course book pp. 'not in raw
   def render(t):
    encoded=b'Course book pp. '+t.replace('–','\x02').encode()
    return encoded.hex().encode() if h else encoded.replace(b'\x02',b'\\002')
   part=render(old)
   pos=raw.lower().find(part.lower())
   if pos==-1:continue
   start=raw.rfind(b'BT ',0,pos);assert start!=-1
   seg=raw[start:pos];mm=re.search(rb'1 0 0 1 ([.\d]+) [0-9.]+ Tm',seg);assert mm,(n,seg)
   x0=float(mm[1]);adj=f'{x0+delta:.4f}'.encode()
   stream=raw[:start+mm.start(1)]+adj+raw[start+mm.end(1):pos]+render(new)+raw[pos+len(part):]
   d.update_stream(x,stream,compress=1);times+=1
  assert times==1,(key,n,times)
 data=d.tobytes(garbage=0,deflate=True,no_new_id=True)

 d.close()
 ref.close()
 source.write_bytes(data)

for c in ['complete','wENG3U','wENG4U']+[x['code'] for x in qs['19'] if x['code']!='own']:
 make(c)
for c in ['ENG3U','ENG4U','complete']:
 klara(c)
for b in 'kp':
 for c in ('ENG3U','ENG4U'):
  patch(b+'-'+c)
print('Verified page references in four fillable worksheets and revised course volumes.')
