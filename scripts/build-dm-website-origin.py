#!/usr/bin/env python3
from pathlib import Path
import json,re,subprocess,sys,tempfile,shutil,html
R=Path(__file__).resolve().parents[1]
contract=json.loads((R/'data/dominusmundi/presentation.json').read_text())
with tempfile.TemporaryDirectory(prefix='dm-web-') as td:
 p=Path(td)/'fragment.html'
 subprocess.run([sys.executable,str(R/'scripts/render-dm-opening.py'),str(p)],check=True,capture_output=True)
 fragment=p.read_text()
records=[]
for f in contract['font_roles']:
 src=R/f['path'];dst=R/'dominusmundi/fonts'/src.name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst)
 records.append({'name':'DM'+f['role'].title(),'url':'/dominusmundi/fonts/'+src.name,'sha256':f['sha256'],'style':f['style'],'weight':str(f['weight'])})
for src in (R/'data/dominusmundi/fonts').glob('*OFL.txt'):shutil.copyfile(src,R/'dominusmundi/fonts'/src.name)
fragment=re.sub(r'const records=.*?;\n','const records='+json.dumps(records)+';\n',fragment,count=1)
fragment=fragment.replace("const buffer=Uint8Array.from(atob(r.data),c=>c.charCodeAt(0)).buffer;","const response=await fetch(r.url);if(!response.ok)throw Error('Font unavailable');const buffer=await response.arrayBuffer();if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',buffer);const hex=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');if(hex!==r.sha256)throw Error('Font identity mismatch');}")
for c in contract['choices']:
 token='data-response="'+c['label']+'"'
 start=fragment.index(token);end=fragment.index('</article>',start)
 explanation='<details class="dm-colour-explanation"><summary>Why this colour?</summary><p>'+html.escape(c['rationale'])+'</p><p>'+html.escape(c['limits'])+'</p></details>'
 fragment=fragment[:end]+explanation+fragment[end:]
form='<section aria-labelledby="dm-reply-heading"><h3 id="dm-reply-heading">Your reply</h3><form id="dm-origin-reply"><label for="dm-origin-codes">Choices by number or letter</label><input id="dm-origin-codes" type="text" placeholder="2 + 3 + A" autocomplete="off"><label for="dm-origin-account">Your account, changes or what remains unknown</label><textarea id="dm-origin-account" rows="4"></textarea><button type="submit">Prepare my reply</button><button type="reset">Clear</button><p id="dm-origin-status" role="status"></p><label for="dm-origin-output">Reply to share with your referee</label><textarea id="dm-origin-output" rows="4" readonly></textarea></form><p>Your referee reviews the reply before it becomes accepted history. Preparing it does not advance the campaign.</p></section><script src="/dominusmundi/origin-reply.js" defer></script>'
section='<section id="origin-story" aria-labelledby="origin-story-title"><h2 id="origin-story-title">A beginning for a community</h2><p>Explore the current origin question. Combine numbered possibilities and choose one lettered account of the present, or write your own response.</p>'+fragment+form+'</section>'
p=R/'dominusmundi/index.html';s=p.read_text();s=re.sub(r'<!--DM_WEBSITE_ORIGIN_START-->[\s\S]*?<!--DM_WEBSITE_ORIGIN_END-->','',s)
s=s.replace('</main>','<!--DM_WEBSITE_ORIGIN_START-->'+section+'<!--DM_WEBSITE_ORIGIN_END--></main>')
s=re.sub(r'<link[^>]+href=[\"\']/dominusmundi/origin\.css[^>]*>', '', s)
origin_link='<link rel="stylesheet" href="/dominusmundi/origin.css">'
calm=re.search(r'<link[^>]+href=[\"\'][^\"\']*calm-ux\.css[^>]*>',s)
s=s[:calm.start()]+origin_link+s[calm.start():] if calm else s.replace('</head>',origin_link+'</head>')
p.write_text(s)
print('Current source-bound DM origin is connected to the website. HTML bytes',len(s.encode()))
