"""Join gallery notebook cues to the canonical standalone scene pages."""
from pathlib import Path
import html
import json
import re

ARRAY=re.compile(r'(<script type="application/json" id="bb-scenes">)(.*?)(</script>)',re.S)
TILE=re.compile(r'(<div class="piece plate(?: graphic)?" data-cover="[^"]+" data-id="(\d+)">.*?<details class="bbNote">.*?)(</details></div>)', re.S)
TASK_ANCHOR="a.innerHTML='<h4>Try this with your hero</h4><p>'+esc(item.task)+'</p><p>'+esc(item.proof)+'</p>'+"
TASK_NEW=TASK_ANCHOR+"""
  '<aside data-annotation-notebook="'+esc(item.id)+'" aria-label="Your paper notebook"><h4>A note from the Rainbow Spirit</h4><p>'+esc(item.notebookCue)+'</p><p>Date your entry and write <strong>seminarschools.com'+esc(item.path)+'</strong> so you can return to this scene. Show your guide the page when you are ready to discuss the work.</p></aside>'+"""
# Stable source routes are actual existing scene routes; the gallery must not silently
# render a cue under a different activity or preserve a stale copy.
def require(ok, message):
    if not ok: raise ValueError(message)

def build(opening, scene_text):
    matches=list(ARRAY.finditer(opening))
    require(len(matches)==1, 'Expected exactly one gallery activity array')
    match=matches[0]
    rows=json.loads(match.group(2))
    require(isinstance(rows,list) and len(rows)==28, 'Expected 28 scene tasks')
    for n,row in enumerate(rows,1):
        key=f'bb-scene-{n:02d}'
        route=f'/bb/scenes/{n:02d}/'
        require(row['id']==key and row['path']==route and row['account'].endswith('='+key), 'Unexpected gallery scene '+key)
        doc=scene_text(route)
        source=re.findall(r'<aside class="scene-context" data-annotation-notebook="'+key+r'" aria-label="Your paper notebook"><h3>A note from the Rainbow Spirit</h3><p>(.*?)</p><p>.*?</p></aside>',doc,re.S)
        require(len(source)==1, 'Missing or duplicate notebook cue '+key)
        require(doc.count(f'data-annotation-notebook="{key}"')==1, 'Duplicate notebook identity '+key)
        require(row['task'] in html.unescape(doc) and row['proof'] in html.unescape(doc), 'Changed task or proof '+key)
        cue=html.unescape(source[0])
        require(bool(cue.strip()) and not re.search(r'<[^>]*>',cue), 'Invalid cue '+key)
        require('notebookCue' not in row, 'Unexpected pre-existing embedded cue '+key)
        row['notebookCue']=cue
    require(len({r['notebookCue'] for r in rows})==28,'Repeated notebook cue')
    # Ensure no raw closing script tokens can ever be introduced by content.
    payload=json.dumps(rows,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('>','\\u003e').replace('&','\\u0026')
    revised=opening[:match.start(2)]+payload+opening[match.end(2):]
    require(revised.count(TASK_ANCHOR)==1,'Unexpected gallery renderer')
    revised=revised.replace(TASK_ANCHOR,TASK_NEW,1)
    seen=[]
    def fallback(m):
        n=int(m.group(2)); require(n==len(seen) and n<28, 'Unexpected gallery tile')
        seen.append(n)
        route=rows[n]['path']
        return m.group(1)+f'<noscript><p><a href="{route}">Open the activity and your paper notebook prompt</a></p></noscript>'+m.group(3)
    revised=TILE.sub(fallback,revised)
    # Existing esc matches double quotes but omits their mapping.
    old_esc = 'const esc=v=>String(v??\'\').replace(/[&<>"\']/g,a=>({\'&\':\'&amp;\',\'<\':\'&lt;\',\'>\':\'&gt;\',"\'":\'&#39;\'}[a]));'
    new_esc = 'const esc=v=>String(v??\'\').replace(/[&<>"\']/g,a=>({\'&\':\'&amp;\',\'"\':\'&quot;\',\'<\':\'&lt;\',\'>\':\'&gt;\',"\'":\'&#39;\'}[a]));'
    require(revised.count(old_esc)==1,'Unexpected opening text escaper')
    revised=revised.replace(old_esc,new_esc,1)
    require(seen==list(range(28)), 'Unexpected gallery tile count')
    return revised

def join(root):
    root=Path(root).resolve()
    dest=root/'bb/opening/index.html'
    require(dest.is_file() and not dest.is_symlink() and dest.resolve().is_relative_to(root), 'Invalid opening')
    def scene(route):
        file=root/route.strip('/')/'index.html'
        require(file.is_file() and not file.is_symlink() and file.resolve().is_relative_to(root), 'Invalid scene '+route)
        return file.read_text(encoding='utf8')
    original=dest.read_text(encoding='utf8')
    revised=build(original,scene)
    dest.write_text(revised,encoding='utf8')
