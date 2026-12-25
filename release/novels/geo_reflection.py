"""Reconcile CGC1W public display titles after the final reader archive is installed.
The final reader owns the current title and lead. The earlier multiverse reader and
lesson edition are accepted predecessors only, never the final catalogue.
No exercise, answer key, score, href, prompt ID or route is changed.
"""
from pathlib import Path
import json,html,re,hashlib,zipfile
from html.parser import HTMLParser
from urllib.parse import urlsplit
from tempfile import NamedTemporaryFile
import os
S='https://seminarschools.com'
class Canonical(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.values=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='link' and 'canonical' in (a.get('rel') or '').lower().split():self.values.append(a.get('href',''))
def canonical(raw):
 p=Canonical();p.feed(raw)
 if len(p.values)!=1:raise ValueError('Expected one canonical route')
 return p.values[0]

def digest(b):return hashlib.sha256(b).hexdigest()
def plain(s):return ' '.join(html.unescape(s).split())
def book(raw):
 m=re.search(rb'<script\b[^>]*id=["\']book["\'][^>]*>(.*?)</script>',raw,re.S)
 if not m:raise ValueError('Missing final reader database')
 d=json.loads(m[1]);return {x['id']:x for x in d['cards']}
def recs(root,release):
 final=book((root/'modules/multiverse/index.html').read_bytes())
 school=book((root/'modules/school-multiverse/index.html').read_bytes())
 with zipfile.ZipFile(release/'multiverse/books.zip') as z:old=book(z.read('modules/multiverse/index.html'))
 inter={}
 for p in sorted((release/'lessons').glob('lessons-*.json')):inter.update(json.loads(p.read_text()))
 result={}
 for i in range(1,79):
  code='CGC1W-%03d'%i;k='L-'+code
  x,y,z=final[k],old[k],inter[code]
  if x!=school[k] or x['link']!=S+'/modules/cgc1w/%03d/'%i:raise ValueError('Reader identity mismatch '+k)
  result[code]={'title':x['title'],'lead':x['lead'],'titles':{x['title'],y['title'],z['title'],x.get('previousReadingTitle',''),x.get('previousTitle','')},'leads':{x['lead'],y['lead'],z['lead']},'url':x['link'].removeprefix(S)}
 return result
def subval(s,rx,allowed,new,where,required=True):
 def replace(m):
  if plain(m[2]) not in {plain(x) for x in allowed}:raise ValueError('Unexpected display field '+where+' '+m[2][:90])
  return m[1]+html.escape(new,quote=False)+m[3]
 n=len(re.findall(rx,s,re.I|re.S))
 if n!=1:
  if not required and n==0:return s
  raise ValueError('Expected one display field '+where+' '+str(n))
 return re.sub(rx,replace,s,count=1,flags=re.I|re.S)
def patch_lesson(s,r,code):
 # A true alias redirects to the same canonical lesson; retain the alias bytes.
 if re.search(r'<meta\b[^>]*http-equiv=["\']refresh',s,re.I):
  destination=canonical(s)
  if not destination.startswith(S+'/modules/cgc1w/') or not code.lower() in s.lower():raise ValueError('Unknown alias '+code)
  return s
 if code.lower() not in s.lower():raise ValueError('Wrong lesson '+code)
 s=subval(s,r'(<h1(?:\s[^>]*)?>)([^<]+)(</h1>)',r['titles'],r['title'],code+' H1')
 s=subval(s,r'(<p\s+class="seminar-question">)([^<]+)(</p>)',r['leads'],r['lead'],code+' lead')
 # Preserve site title suffix and exact route identity.
 m=re.search(r'(<title>)([^<]+)(</title>)',s,re.I)
 if not m:raise ValueError('Missing tab title '+code)
 old=plain(m[2]);prefix=[x for x in r['titles'] if x and (old==x or old.startswith(x+' | '))]
 if len(prefix)!=1:raise ValueError('Unknown tab title '+code)
 t=prefix[0];s=s[:m.start(2)]+html.escape(r['title']+old[len(t):],quote=False)+s[m.end(2):]
 # Description rendered attribute, preserve quote/order and other attributes.
 meta=re.search(r'<meta\b[^>]*\bname=["\']description["\'][^>]*>',s,re.I)
 if not meta:raise ValueError('Missing metadata '+code)
 old=meta[0];subval(old,r'(\bcontent=")([^"]*)(")',r['leads'],r['lead'],code+' meta')
 # subval escapes text, but a double-quoted attribute needs quotes escaped as well.
 a=re.search(r'\bcontent="([^"]*)"',old);assert a
 new=old[:a.start(1)]+html.escape(r['lead'],quote=True)+old[a.end(1):]
 s=s[:meta.start()]+new+s[meta.end():]
 return s
def patch_index(s,rs):
 byurl={v['url']:(k,v) for k,v in rs.items()}
 row=re.compile(r'<li\b(?=[^>]*\bdata-kind="geography")(?=[^>]*\bdata-code="(CGC1W-\d{3})")[^>]*>.*?</li>',re.I|re.S)
 count=0
 def edit(m):
  nonlocal count
  code=m[1];r=rs[code];body=m[0];count+=1
  ar=r'(<h3>\s*<a\b[^>]*href="'+re.escape(r['url'])+r'"[^>]*>)([^<]+)(</a>\s*</h3>)'
  body=subval(body,ar,r['titles'],r['title'],code+' directory title')
  body=subval(body,r'(<p>)([^<]+)(</p>)',r['leads'],r['lead'],code+' directory lead')
  w=re.search(r'\bdata-words="([^"]*)"',body)
  if not w:raise ValueError('Missing search words '+code)
  text=html.unescape(w[1]);add=' '.join(k for k in (r['title'],r['lead']) if k not in text)
  if add:body=body[:w.start(1)]+html.escape(text+' '+add,quote=True)+body[w.end(1):]
  return body
 s=row.sub(edit,s)
 # Update only link labels already explicitly tied to a known exact lesson title.
 link=re.compile(r'(<a\b[^>]*href="(/modules/cgc1w/\d{3}/)"[^>]*>)([^<]+)(</a>)',re.I)
 def label(m):
  code,r=byurl[m[2]];t=plain(m[3]);new=None
  if t in r['titles']:new=r['title']
  elif t.startswith(code+' · ') and t[len(code)+3:] in r['titles']:new=code+' · '+r['title']
  return m[1]+html.escape(new,quote=False)+m[4] if new else m[0]
 return link.sub(label,s),count
def plan(root,release):
 rs=recs(root,release);changed={};checked=[]
 def put(path,data):
  if data!=path.read_bytes():changed[path]=data
 for code,r in rs.items():
  number=root/(r['url'].strip('/')+'/index.html');raw=number.read_text()
  can=canonical(raw)
  if not re.fullmatch(r'https://seminarschools\.com/modules/cgc1w/(?:lessons|sustainability-lens|sources)/[a-z0-9-]+/',can):raise ValueError('Canonical changed '+code+': '+can)
  alias=root/(urlsplit(can).path.strip('/')+'/index.html')
  for p in (number,alias):
   if p.is_symlink() or not p.resolve().is_relative_to(root):raise ValueError('Unsafe '+str(p))
   text=p.read_text();new=patch_lesson(text,r,code);put(p,new.encode());checked.append(p.relative_to(root).as_posix())
 counts={}
 for rel,expect in [('modules/catalogue.html',78),('modules/cgc1w/index.html',78),('modules/cgc1w/lessons/index.html',28),('modules/cgc1w/sustainability-lens/index.html',27)]:
  p=root/rel;s,count=patch_index(p.read_text(),rs)
  if count!=expect:raise ValueError('Unexpected geography count '+rel+': '+str(count))
  counts[rel]=count;put(p,s.encode())
 p=root/'js/teaching-index.json';rows=json.loads(p.read_bytes());seen=set()
 for row in rows:
  code=row.get('code')
  if code not in rs:continue
  r=rs[code]
  if row.get('kind')!='Lesson' or row.get('url')!=r['url'] or code in seen or row.get('title') not in r['titles'] or row.get('info') not in r['leads']:raise ValueError('Search record drift '+code)
  seen.add(code);old=row['words'];add=' '.join(x for x in (r['title'],r['lead']) if x not in old)
  row['title']=r['title'];row['info']=r['lead'];row['words']=old+(' '+add if add else '')
 if seen!=set(rs):raise ValueError('Missing geography search cards')
 q=(json.dumps(rows,ensure_ascii=False,indent=2)+'\n').encode();put(p,q)
 search=root/'search/index.html';text=search.read_text();token=digest(q)[:12]
 n=re.subn(r'(/js/teaching-index\.json\?v=)[0-9a-f]+',lambda m:m[1]+token,text)
 if n[1]!=1:raise ValueError('Unexpected search version')
 put(search,n[0].encode())
 return changed,{'lesson_paths':len(checked),'catalogue_rows':counts,'search_records':len(seen),'paths':sorted(p.relative_to(root).as_posix() for p in changed)}
def apply(root,release):
 root=Path(root).resolve(strict=True);release=Path(release).resolve(strict=True)
 changed,receipt=plan(root,release)
 originals={p:p.read_bytes() for p in changed};done=[]
 def write(p,b):
  with NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(b);tmp=Path(f.name)
  try:os.chmod(tmp,p.stat().st_mode&0o777);os.replace(tmp,p)
  finally:tmp.unlink(missing_ok=True)
 try:
  for p,b in changed.items():
   if p.read_bytes()!=originals[p]:raise ValueError('Source changed mid-apply')
   write(p,b);done.append(p)
  if plan(root,release)[0]:raise ValueError('Reflection pass is not idempotent')
 except BaseException:
  for p in reversed(done):write(p,originals[p])
  raise
 return receipt
