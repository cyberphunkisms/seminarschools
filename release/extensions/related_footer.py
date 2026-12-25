"""Final lesson footer reconciliation for the already assembled public tree.
No content, fields, source, age flags, credits or existing other links are changed.
Run after the last public publisher. Refuse unknown or incomplete route inventory.
"""
from pathlib import Path
from html.parser import HTMLParser
from html import escape,unescape
from urllib.parse import urlsplit
import re,json,hashlib,sys,collections

PAIR={
 '2':('38',"Lesson 38 · Why does Don tell two stories about a chocolate bar?","Compare a production claim with a sales story about a memory. What would a customer need to verify?"),
 '38':('2',"Lesson 2 · What does ‘It’s Toasted’ let you assume about other cigarettes?","Compare the personal story with a product slogan. Which claims are stated and which are left for the audience to infer?")
}
# Track explicit structural tags, not optional closing tags such as li/p.
TRACK={'head','main','aside','section','article','details','nav','ul','title','a','svg'}
class Structure(HTMLParser):
 def __init__(self,source):
  super().__init__(convert_charrefs=False)
  self.source=source; self.offsets=[0]
  for line in source.splitlines(keepends=True):self.offsets.append(self.offsets[-1]+len(line))
  self.open=[];self.closed=[];self.feed(source);self.close()
 def position(self):
  a,b=self.getpos();return self.offsets[a-1]+b
 def handle_starttag(self,tag,attrs):
  if tag not in TRACK:return
  start=self.position();self.open.append({'tag':tag,'attrs':dict(attrs),'start':start,'inside':start+len(self.get_starttag_text()),'parent':self.open[-1]['start'] if self.open else None})
 def handle_endtag(self,tag):
  if tag not in TRACK:return
  if not self.open or self.open[-1]['tag']!=tag:return
  node=self.open.pop();node['close']=self.position();node['end']=self.source.index('>',node['close'])+1;self.closed.append(node)
 def find(self,tag,attribute=None,value=None):
  return [n for n in self.closed if n['tag']==tag and (attribute is None or n['attrs'].get(attribute)==value)]
 def one(self,tag,attribute=None,value=None):
  nodes=self.find(tag,attribute,value)
  if len(nodes)!=1:raise ValueError(f'expected one {tag} {attribute}={value}; found {len(nodes)}')
  return nodes[0]
def contains(a,b):return a['inside']<=b['start'] and b['end']<=a['close']

def sha(data):return hashlib.sha256(data).hexdigest()
def dump(obj):return (json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
def path_only(href):
 u=urlsplit(unescape(href))
 if u.netloc and u.netloc!='seminarschools.com':return None
 return u.path.rstrip('/')+'/'
def panel_links(tree,panel):
 return [n for n in tree.find('a') if contains(panel,n)]
def transform(raw,code,rows):
 s=raw.decode('utf-8');t=Structure(s)
 mains=t.find('main');assert len(mains)==1,code
 m=mains[0];assert m['attrs'].get('id') in ('lesson','main'),code
 w=t.one('section','id','workshop');assert w['attrs'].get('data-code')==code and contains(m,w),code
 a=t.one('aside','id','related-practice')
 assert a['parent']==m['start'] and contains(m,a),code
 if code!='292':
  finish=[n for n in t.find('nav') if 'lesson-finish' in (n['attrs'].get('class') or '').split() and n['parent']==m['start']]
  assert len(finish)==1,code
 before=s[a['start']:a['end']];after=before;added=False
 if code in PAIR:
  target,label,reason=PAIR[code];r=rows[target]
  assert r['flagged'] is False and rows[code]['flagged'] is False,code
  route=r['url'];matches=[n for n in panel_links(t,a) if path_only(n['attrs'].get('href',''))==route]
  assert len(matches)<=1,code
  if not matches:
   lists=[n for n in t.find('ul') if contains(a,n) and n['parent']==a['start']]
   assert len(lists)==1,code
   i=lists[0]['close']-a['start']
   # Open at the lesson entrance instead of skipping the media/story.
   after=before[:i]+f'<li data-ss-related-audit="{code}-{target}"><a href="{escape(route)}">{escape(label)}</a><br><span>{escape(reason)}</span></li>'+before[i:];added=True
  else:
   # An explicitly authored existing related item remains authoritative.
   # A conflicting older footer draft is a rebase issue rather than a guessed rewrite.
   assert matches[0]['attrs'].get('href') in (route,'https://seminarschools.com'+route),code
 # The custom short-story reader already puts its comparisons after every
 # student activity, with only a citations section following them.
 tail=s[a['end']:m['close']]
 if code=='292':
  sources=t.one('section','id','sources')
  assert sources['parent']==m['start'] and sources['start']>=a['end'] and not s[a['end']:sources['start']].strip() and not s[sources['end']:m['close']].strip(),code
  out=s[:a['start']]+after+s[a['end']:]
 elif not tail.strip():
  out=s[:a['start']]+after+s[a['end']:]
 else:
  out=s[:a['start']]+tail+after+s[m['close']:]
 nt=Structure(out);na=nt.one('aside','id','related-practice')
 assert s[:a['start']]+s[a['end']:]==out[:na['start']]+out[na['end']:],code
 if code!='292':assert not out[na['end']:nt.one('main')['close']].strip(),code
 return out.encode(),('moved-linked' if added else 'moved') if out!=s else 'already-bottom'

def run(root,strict=True):
 root=Path(root).resolve(strict=True)
 idx=root/'js/teaching-index.json'; rows_all=json.loads(idx.read_bytes())
 rows={r['code']:r for r in rows_all if r['kind']=='Lesson'}
 marker=root/'site-release.json';meta=json.loads(marker.read_bytes())
 expected=meta['learning_modules']['practice_lessons'];routes=meta['learning_modules']['practice_routes']
 assert len(rows)==expected and routes==2*expected and all(k in rows for k in PAIR)
 candidates=[];counts=collections.Counter()
 # Only registered lessons with explicit workshop code and related panel;
 # do not modify directory listings, reader books or generic teacher pages.
 for f in (root/'modules').rglob('index.html'):
  raw=f.read_bytes()
  if b'id="workshop"' not in raw or b'id="related-practice"' not in raw:continue
  assert not f.is_symlink() and f.resolve().is_relative_to(root),str(f)
  t=Structure(raw.decode('utf-8'));w=t.one('section','id','workshop');code=w['attrs']['data-code']
  assert code in rows,code
  new,result=transform(raw,code,rows);counts[code]+=1
  candidates.append((f,raw,new,result,code))
 assert set(counts)==set(rows) and all(x==(2 if strict else 1) for x in counts.values()),dict(counts)
 # Reciprocally update only the declared pair in the existing index.
 changed_index=False
 for k,(target,_,_) in PAIR.items():
  related=rows[k]['related_lessons'];route=rows[target]['url']
  if route not in related:related.append(route);changed_index=True
 index_old=idx.read_bytes();index_new=dump(rows_all) if changed_index else index_old
 search=root/'search/index.html';search_old=search.read_bytes();search_new,n=re.subn(rb'/js/teaching-index.json\?v=[a-f0-9]+',b'/js/teaching-index.json?v='+sha(index_new)[:12].encode(),search_old)
 assert n==1
 # Validate every existing related link against the current index and source flag
 # before touching the build output.
 byurl={r['url']:r for r in rows.values()}
 for f,old,new,result,code in candidates:
  t=Structure(new.decode());a=t.one('aside','id','related-practice')
  actual={p for n in panel_links(t,a) if (p:=path_only(n['attrs'].get('href',''))) in byurl}
  assert actual==set(rows[code]['related_lessons']),str(f)
 manifest={'/'+f.parent.relative_to(root).as_posix()+'/':sha(new) for f,_,new,_,_ in candidates}
 meta['learning_modules']['lesson_pages_sha256']=sha(dump(dict(sorted(manifest.items()))))
 for key,data in [('js/teaching-index.json',index_new),('search/index.html',search_new)]:
  assert key in meta['asset_digests'],key
  meta['asset_digests'][key]=sha(data)
 for f,old,new,result,code in candidates:
  key=f.relative_to(root).as_posix()
  if key in meta['asset_digests']:meta['asset_digests'][key]=sha(new)
 meta['related_lesson_footer']={'lessons':len(rows),'routes':len(candidates),'paired_root_links':2,'citation_tail_exception':'292'}
 changes=[]
 for f,old,new,result,code in candidates:
  if new!=old:f.write_bytes(new);changes.append(str(f.relative_to(root)))
 if index_new!=index_old:idx.write_bytes(index_new)
 if search_new!=search_old:search.write_bytes(search_new)
 new_marker=dump(meta)
 if new_marker!=marker.read_bytes():marker.write_bytes(new_marker)
 print('Related lesson footer',len(rows),'lessons',len(candidates),'routes',len(changes),'page changes')
 return candidates
def check_final(root):
 # Final acceptance runs after late per-lesson owners. Read only; a structural
 # failure or moved footer is a release error, never a silent second rewrite.
 root=Path(root).resolve(strict=True)
 rows={r['code']:r for r in json.loads((root/'js/teaching-index.json').read_bytes()) if r['kind']=='Lesson'}
 meta=json.loads((root/'site-release.json').read_bytes());byurl={r['url']:r for r in rows.values()}
 counts=collections.Counter();manifest={}
 for f in (root/'modules').rglob('index.html'):
  raw=f.read_bytes()
  if b'id="workshop"' not in raw or b'id="related-practice"' not in raw:continue
  assert not f.is_symlink() and f.resolve().is_relative_to(root),str(f)
  t=Structure(raw.decode('utf-8'));code=t.one('section','id','workshop')['attrs']['data-code'];assert code in rows,str(f)
  expected,state=transform(raw,code,rows);assert expected==raw and state=='already-bottom',str(f)
  a=t.one('aside','id','related-practice');actual={p for n in panel_links(t,a) if (p:=path_only(n['attrs'].get('href',''))) in byurl}
  assert actual==set(rows[code]['related_lessons']),str(f)
  counts[code]+=1;manifest['/'+f.parent.relative_to(root).as_posix()+'/']=sha(raw)
 assert len(rows)==meta['learning_modules']['practice_lessons'] and set(counts)==set(rows) and all(v==2 for v in counts.values())
 assert len(manifest)==meta['learning_modules']['practice_routes']
 assert sha(dump(dict(sorted(manifest.items()))))==meta['learning_modules']['lesson_pages_sha256'],'Final lesson aggregate differs'
 print('Final related lesson footer:',len(rows),'lessons',len(manifest),'routes, balanced, bottom and exact links')
if __name__=='__main__':
 if '--check-final' in sys.argv:check_final(sys.argv[1])
 else:run(sys.argv[1])
