#!/usr/bin/env python3
# Layout continuity: deterministic exact predecessor/successor, no new teaching text.
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,urlunsplit
import hashlib,json,os,re,posixpath,zipfile,sys
H=Path(__file__).resolve().parent
ROOT=H.parents[2]
M=json.loads((H/'manifest.json').read_text())
assets=M['styles'];renamed=M['renamed']
sha=lambda b:hashlib.sha256(b).hexdigest()
URL=re.compile(r'(?<![\w/])(?:https?://|seminarschools\.com/)[^\s<>"\']+')
BLANK=re.compile(r'_{8,}')
def wrap_tokens(html,urls=True,blanks=True):
 pieces=re.split(r'(<[^>]*>)',html);skip=0; existing=0
 for i,t in enumerate(pieces):
  if t.startswith('<'):
   if re.match(r'<(?:script|style|svg)\b',t,re.I):skip+=1
   if re.match(r'</(?:script|style|svg)\b',t,re.I):skip=max(0,skip-1)
   if re.match(r'<span\b[^>]*(?:source-url|writing-blank)',t):existing+=1
   if t=='</span>' and existing:existing-=1
   continue
  if skip or existing:continue
  if urls:t=URL.sub(lambda m:'<span class="source-url">'+m.group(0)+'</span>',t)
  if blanks:t=BLANK.sub(lambda m:'<span class="writing-blank" data-allow-word-break="true">'+m.group(0)+'</span>',t)
  pieces[i]=t
 return ''.join(pieces)
def inside(s,start,end,fn):
 if start not in s:return s
 a=s.index(start);b=s.index(end,a)+len(end);return s[:a]+fn(s[a:b])+s[b:]
class Text(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.skip=0;self.data=[];self.links=[]
 def handle_starttag(self,t,a):
  if t in ('style','script'):self.skip+=1
  if t=='a':self.links.append(dict(a).get('href'))
 def handle_endtag(self,t):
  if t in ('style','script'):self.skip-=1
 def handle_data(self,s):
  if not self.skip:self.data.append(s)
def proof(s):
 p=Text();p.feed(s);return (''.join(p.data),p.links)
def url_transform(path,s):
 def f(m):
  value=m.group(2); u=urlsplit(value)
  if u.scheme or u.netloc or not u.path:return m.group(0)
  css=posixpath.normpath(u.path.lstrip('/') if u.path.startswith('/') else posixpath.join(posixpath.dirname(path),u.path))
  if css not in assets:return m.group(0)
  if css in renamed:
   n=u.path.replace(posixpath.basename(css),posixpath.basename(renamed[css]))
   return m.group(1)+urlunsplit(('', '',n,u.query,u.fragment))+m.group(3)
  qs=[x for x in u.query.split('&') if x and not x.startswith('layout=')]; qs.append('layout='+assets[css][:12])
  return m.group(1)+urlunsplit(('', '',u.path,'&'.join(qs),u.fragment))+m.group(3)
 return re.sub(r'(\bhref\s*=\s*["\'])([^"\']+)(["\'])',f,s)

def atomic(p,b):
 p.parent.mkdir(parents=True,exist_ok=True)
 t=p.with_name(p.name+'.layout-'+str(os.getpid()))
 try:
  with t.open('xb') as f:f.write(b)
  os.replace(t,p)
 finally:
  if t.exists():t.unlink()
def safe(root,rel):
 p=root/rel
 assert not rel.startswith('/') and not any(x in ('','..','.') for x in rel.split('/')),rel
 assert p.resolve().is_relative_to(root.resolve()),rel
 return p
def run(public,check=False,source_root=ROOT):
 plan=[]
 mpath=public/'site-release.json'; oldm=mpath.read_bytes(); m=json.loads(oldm)
 with zipfile.ZipFile(H/'payload.zip') as z:
  for rel,row in M['rows'].items():
   p=safe(public,rel); old=p.read_bytes() if p.exists() else None
   h=sha(old) if old is not None else None
   assert h in (row['before'],row['after']),('Unknown layout predecessor',rel,h)
   if h!=row['after']:
    rule=row['rule']
    if rule=='payload':n=z.read(rel)
    elif rule=='grammar-reader':
     s=old.decode();t=inside(s,'<article class="reflow"','</article>',wrap_tokens);assert proof(s)==proof(t);n=t.encode()
    elif rule in ('grammar-activity','grammar-game'):
     s=old.decode();t=inside(s,'<footer class="sheet-footer"','</footer>',lambda a:wrap_tokens(a,blanks=False));assert proof(s)==proof(t);n=t.encode()
    elif rule=='style-links':n=old
    else:raise AssertionError(rule)
    if rel.endswith('.html'):n=url_transform(rel,n.decode()).encode()
    assert sha(n)==row['after'],('Layout successor mismatch',rel,sha(n),row['after'])
    plan.append((p,old,n))
   assert m['asset_digests'].get(rel) in (None,row['before'],row['after']),('Marker drift',rel)
   m['asset_digests'][rel]=row['after']
  for rel,row in M['source'].items():
   p=safe(source_root,rel);old=p.read_bytes() if p.exists() else None;h=sha(old) if old is not None else None
   assert h in (row['before'],row['after']),('Unknown source predecessor',rel,h)
   if h!=row['after']:
    n=z.read('source/'+rel);assert sha(n)==row['after'];plan.append((p,old,n))
 m['layout_continuity']={'edition':1,'changed_public_files':len(M['rows']),'style_successors':renamed,'grammar_text_link_continuity':sum(row['rule'].startswith('grammar-') for row in M['rows'].values()),'manifest_sha256':sha((H/'manifest.json').read_bytes())}
 n=(json.dumps(m,indent=2,ensure_ascii=False)+"\n").encode()
 if n!=oldm:plan.append((mpath,oldm,n))
 if check:
  assert not plan,('Layout publisher not applied',len(plan))
  print('Layout continuity verified:',len(M['rows']),'public and',len(M['source']),'source file hashes');return
 done=[]
 try:
  for p,old,new in plan:
   assert (p.read_bytes() if p.exists() else None)==old,p
   atomic(p,new);done.append((p,old))
 except BaseException:
  for p,old in reversed(done):
   if old is None:p.unlink()
   else:atomic(p,old)
  raise
 print('Layout continuity applied:',len(plan),'changes')
if __name__=='__main__':
 root=Path(sys.argv[1]).resolve() if len(sys.argv)>1 and not sys.argv[1].startswith('--') else ROOT/'public'
 run(root,'--check' in sys.argv)
