"""Attach the v191 activity companions to the generated Netlify public tree.

Run after the shared assets and student material have been installed. Preserve
the production lessons and their existing passports, controls, and saved IDs.
"""
from pathlib import Path
from collections import Counter
import hashlib
import json
import os
import re
import sys
import tempfile

HERE = Path(__file__).resolve().parent
TABLE_HASH = 'b602ddb472e201dbb7442d858bfef76a3777c4a01b290a7c3bd79978b1a08ba8'
PROGRESS = '/modules/progress.js'
QR = '/modules/shared/qrcode.js'
SAVE = '/bb/play/account/rainbow.js'
CROSSING = '/modules/shared/crossing.js'
PATH = '/modules/shared/path.js'
ASSETS = (PROGRESS, QR, SAVE, CROSSING, PATH)
MARK = b'<!--rainbow-2026.12.21-->'
SCRIPT = re.compile(rb'''<script\b[^>]*?\ssrc\s*=\s*["']([^"'?#]+)(?:[?#][^"']*)?["'][^>]*>''', re.I)
PASSPORT = re.compile(rb'''<div\b[^>]*\bid=["']bb-passport["'][^>]*>.*?</div>''', re.I|re.S)
TITLE = re.compile(rb'<title[^>]*>([^<]+)</title>', re.I)
LESSON = re.compile(rb'\bL-(CGC1W-)?(\d{1,3})\b',re.I)
NATIVE = ('modules/index.html','modules/novels/index.html','modules/print/index.html',
          'bb/play/account/index.html','bb/books/shelley/workbook/index.html','bb/books/klara/workbook/index.html')
# The downloadable standalone workbooks are exact archive copies. Never rewrite them.
GATES = ('index.html','bb/index.html','bb/portal/index.html','bookwormcard/index.html',
         'bb/library/index.html','bb/books/index.html','bb/study/index.html','bb/books/shelley/index.html',
         'bb/books/klara/index.html','bb/books/shelley/workbook/index.html','bb/books/klara/workbook/index.html',
         'modules/english/index.html','modules/catalogue.html')
CREDIT = b'https://buymeacoffee.com/cyberphunk'
STYLESHEET = b'/modules/assets/bb-crossings/support.css'
SUPPORT = b'<!--ss-support:start--><div id="ss-work-credit" lang="en" dir="ltr"><a href="'+CREDIT+b'" target="_blank" rel="noopener noreferrer">Support the work</a></div><!--ss-support:end-->'
SUPPORT_CSS = b'<!--ss-support:start--><link rel="stylesheet" href="'+STYLESHEET+b'"><!--ss-support:end-->'

def check(ok, reason):
    if not ok:
        raise ValueError(reason)

def location(root, name):
    check(re.fullmatch(r'[A-Za-z0-9_./-]+',name) and '..' not in name and not name.startswith('/'),name)
    p=root/name
    check(p.resolve()==p,'Unexpected linked input '+name)
    return p

def safe_write(p, blob):
    # Generated files may be hard linked to immutable source bytes.
    if p.exists() and p.read_bytes()==blob:
        return False
    with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as temp:
        temp.write(blob)
    os.chmod(temp.name,0o644)
    os.replace(temp.name,p)
    check(p.read_bytes()==blob,'Failed to verify '+str(p))
    return True

def plan():
    data=(HERE/'wire.json').read_bytes()
    check(hashlib.sha256(data).hexdigest()==TABLE_HASH,'The page map has changed. Rebuild and verify its bindings.')
    info=json.loads(data)
    pages=info['pages']
    check(info['records']==len(pages)+len(info['coalesced'])==2561,'Route count mismatch')
    check(not set(pages).intersection(NATIVE),'Native wiring collision')
    ids=set()
    for rel,(mode,value) in pages.items():
        if mode=='alias':
            check(pages[value][0]=='question','Unknown canonical route '+value)
            pages[rel]=[mode,pages[value][1]]
        elif isinstance(value,list):
            check(value and len(set(value))==len(value) and not ids.intersection(value),rel)
            ids.update(value)
        else:
            check(re.fullmatch(r'[a-zA-Z0-9-]+',value),rel)
    check(len(ids)==info['assignments']==3543 and all(re.fullmatch(r'[a-z0-9-]+',i) for i in ids),'Assignment count mismatch')
    return info,ids

def ensure_assets(root,ids):
    for src in (*ASSETS,'/modules/shared/crossing.css','/modules/shared/practice-ids.json','/modules/shared/readings.json'):
        f=location(root,src.lstrip('/'))
        check(f.is_file() and f.stat().st_size,'Missing student asset '+src)
    found=set()
    for f in (root/'modules/shared').glob('group-*.json'):
        check(f.resolve()==f,'Unexpected companion link')
        group=json.loads(f.read_bytes())
        check(not found.intersection(group),'A question occurs in multiple banks')
        found.update(group)
    check(ids<=found,'Missing question companions '+str(sorted(ids-found)[:12]))

def insert(blob, token, new, name, last=False):
    low=blob.lower()
    pos=low.rfind(token) if last else low.find(token)
    check(pos>=0,'Missing '+str(token)+' in '+name)
    patched=blob[:pos]+new+blob[pos:]
    check(patched[:pos]+patched[pos+len(new):]==blob,'Source bytes changed in '+name)
    return patched

def scripts(blob):
    found={}
    for m in SCRIPT.finditer(blob):
        src=m[1].decode('utf8')
        if src not in ASSETS:
            continue
        check(src not in found,'Repeated activity script '+src)
        found[src]=m[0]
    return found

def companion(blob,name,rule):
    mode,value=rule
    bindings=isinstance(value,list)
    required={PROGRESS:''}
    if bindings:
        required.update({QR:'',SAVE:'',CROSSING:' data-route="'+mode+'" data-ids="'+','.join(value)+'"'})
    else:
        required[PATH]=' data-planet="'+value+'" data-role="'+mode+'"'
    if mode=='alias' or (bindings and name.startswith('modules/') and value[0].startswith('ss-')):
        title=TITLE.search(blob[:16000])
        match=LESSON.search(title[1]) if title else None
        if match:
            prefix='ss-'+('cgc1w-' if match[1] else '')+match[2].decode().zfill(3)+'-'
            check(all(i.startswith(prefix) for i in value),'Lesson has changed identity at '+name)
    current=scripts(blob)
    check(blob.count(MARK)<=1 and not (set(current)-set(required))&{PATH,CROSSING},'Conflicting route '+name)
    missing=[]
    for src,attrs in required.items():
        if src in current:
            check(not attrs or attrs.encode() in current[src],'Different existing binding at '+name)
        else:
            missing.append(('<script defer src="'+src+'"'+attrs+'></script>').encode())
    if missing:
        check(MARK not in blob,'Incomplete existing companion '+name)
        blob=insert(blob,b'</head>',MARK+b''.join(missing),name)
    check(set(required)<=scripts(blob).keys(),'Unwired route '+name)
    return blob

def gateway(blob,name):
    # Only extend the existing navigation container. Accounts and app shells with
    # their own native navigation keep their own layout and return handling.
    bar=PASSPORT.search(blob)
    if not bar:
        return blob
    entries=[(b'/modules/?mode=galaxy',b'Galaxy')]
    if name in ('bb/books/klara/index.html','bb/books/shelley/index.html'):
        klara=name.startswith('bb/books/klara/')
        book=b'klara' if klara else b'shelley'
        slug=b'klara-and-the-sun' if klara else b'frankenstein'
        label=b'Klara and the Sun' if klara else b'Frankenstein'
        # The Shelley project already links to the workbook in its main article.
        # Reuse that link, and keep all anchors on the original forty-page guide.
        entries.extend([(b'/bb/books/'+book+b'/workbook/',b'Open the interactive workbook'),
                        (b'/modules/novels/'+slug+b'/',label+b' study by course')])
    else:
        entries.append((b'/modules/novels/',b'Novel studies'))
    if name=='bb/index.html':
        entries.append((b'/modules/polymyth-pet/',b'Polymyth Pet'))
    links=[]
    for target,label in entries:
        if b'href="'+target+b'"' not in blob and b"href='"+target+b"'" not in blob:
            links.append(b'<a href="'+target+b'">'+label+b'</a>')
    if not links:
        return blob
    pos=bar.end()-6
    return blob[:pos]+b'<!--rainbow-navigation-->'+b''.join(links)+blob[pos:]

def support(blob,name):
    check(blob.count(b'id="ss-work-credit"')<=1,'Multiple support controls '+name)
    if b'id="ss-work-credit"' in blob or (b'href="'+CREDIT in blob and b'>Support the work' in blob):
        return blob
    if STYLESHEET not in blob:
        blob=insert(blob,b'</head>',SUPPORT_CSS,name)
    return insert(blob,b'</body>',SUPPORT,name,last=True)

def run(root):
    root=Path(root).resolve()
    info,ids=plan()
    pages=info['pages']
    ensure_assets(root,ids)
    canonical={tuple(value):name for name,(mode,value) in pages.items() if mode=='question'}
    stats=Counter(records=info['records'],targets=len(pages),assignments=len(ids),coalesced=len(info['coalesced']))
    missing=[]
    redirects={}
    # A retired alias can still route to the same lesson without copying its HTML.
    for name,(mode,value) in pages.items():
        if location(root,name).is_file():
            continue
        if mode=='alias':
            redirects['/'+name.removesuffix('index.html')]='/'+canonical[tuple(value)].removesuffix('index.html')
        else:
            missing.append(name)
    check(not missing,'Missing '+str(len(missing))+' required public pages '+str(missing[:15]))
    for name in sorted(set(pages)|set(NATIVE)|set(GATES)):
        p=location(root,name)
        if not p.is_file():
            continue
        before=p.read_bytes()
        data=before
        if name in pages:
            data=companion(data,name,pages[name])
            stats['pages']+=1
        if name in GATES:
            result=gateway(data,name)
            stats['navigationAdded']+=int(result!=data)
            data=result
        result=support(data,name)
        stats['supportAdded']+=int(result!=data)
        data=result
        check(data.count(b'id="bb-passport"')==before.count(b'id="bb-passport"')<=1,'Passport conflict '+name)
        check(data.count(b'id="bb-track"')==before.count(b'id="bb-track"')<=1,'Navigation conflict '+name)
        if data!=before:
            stats['changed']+=int(safe_write(p,data))
    if redirects:
        path=location(root,'_redirects')
        text=path.read_bytes() if path.exists() else b''
        lines=[]
        existing={row.split()[0].rstrip('/'):row.split()[1] for row in text.decode().splitlines()
                  if len(row.split())>=2 and not row.strip().startswith('#')}
        for src,target in sorted(redirects.items()):
            rule=existing.get(src.rstrip('/'))
            check(not rule or rule.rstrip('/')==target.rstrip('/'),'Conflicting legacy alias '+src)
            if not rule:
                lines.append(f'{src}  {target}  302\n')
        if lines:
            safe_write(path,''.join(lines).encode()+text)
    stats['redirectedAliases']=len(redirects)
    check(stats['pages']+len(redirects)==len(pages),'Incomplete production routing')
    return dict(stats)

if __name__=='__main__':
    print('Activity companions',json.dumps(run(sys.argv[1]),sort_keys=True))
