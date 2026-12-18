"""Add student activities to the existing, already generated public site."""
from pathlib import Path
import re
import sys
import curriculum
import lessonhooks

NAV = '''<div class="ss-practice-links" role="navigation" aria-label="Worksheet library and character saves">
<a href="/modules/practice/">Worksheets by subject and grade</a>
<a href="/bb/opening/">How to play Bookworm Burrows</a>
<a href="/bb/play/account/">Sign in and continue</a>
</div>'''
STYLE = '''<style id="ss-practice-style">
.ss-practice-links{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-block:1rem;position:relative;z-index:1}
.ss-practice-links a[href]{display:inline-flex;align-items:center;justify-content:center;width:auto;min-height:44px;padding:.6em .95em;box-sizing:border-box;border:1px solid #326458;border-radius:.6rem;font:600 .96rem/1.4 system-ui,sans-serif;letter-spacing:normal;background:#fffbee;color:#123d36;text-transform:none;text-decoration:none;text-align:left}
.ss-practice-links a[href]:first-child{background:#154d42;color:#fffdf3}
.ss-practice-links a[href]:is(:hover,:focus-visible){text-decoration:underline;text-underline-offset:.2em;outline:2px solid #bc671c;outline-offset:2px}
@media print{.ss-practice-links{display:none}}
</style>'''
# URLs may be changed via history.replaceState while an artwork is open.
# The visible catalogue number, including for non-AP works, is authoritative.
ART = r'''(() => {
 const box=document.getElementById('bb-art');
 const label=document.getElementById('art-number');
 if(!box)return;
 const update=()=>{
   const shown=label?.textContent.match(/(?:AP|Gallery)\s*#\s*(\d+)\b/i);
   const n=Number(shown?.[1]||new URL(location.href).searchParams.get('work'));
   if(!Number.isInteger(n)||n<1||n>1050){if(box.dataset.assignmentId)box.dataset.assignmentId='';return}
   const id='art-'+String(n).padStart(4,'0');
   if(box.dataset.assignmentId!==id)box.dataset.assignmentId=id;
 };
 if(label)new MutationObserver(update).observe(label,{subtree:true,childList:true,characterData:true});
 addEventListener('pageshow',update);
 addEventListener('popstate',update);
 update();
})();
'''
def put(file, value):
    if file.is_symlink():
        raise ValueError('Not a regular site file '+str(file))
    if not file.exists() or file.read_text(encoding='utf8') != value:
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value, encoding='utf8')

def insert(s, expr, text, after=False):
    found=re.search(expr,s,re.S|re.I)
    if not found:
        return s
    pos=found.end() if after else found.start()
    return s[:pos]+text+s[pos:]

def navigation(s):
    if 'class="ss-practice-links"' in s:
        return s
    # Keep the original hero and title, including any source-specific markup.
    lines = insert(s,r'<h1\b[^>]*>.*?</h1\s*>',NAV,True)
    if lines==s:
        lines=insert(s,r'<main\b[^>]*>',NAV,True)
    if lines==s:
        lines=insert(s,r'<body\b[^>]*>',NAV,True)
    return insert(lines,r'</head\s*>',STYLE) if lines!=s else s

def bridge(s, art=False):
    if art and 'id="bb-art"' not in s:
        text='<div id="bb-art"></div>'
        original=s
        s=insert(s,r'<aside\b[^>]*\bid=["\x27]lesson-curriculum["\x27]',text)
        if s==original:
            s=insert(s,r'<section\b[^>]*\bid=["\x27]study-lesson["\x27][^>]*>',text,True)
        if s==original:
            return original
    markup=''
    if '/bb/bridge.css' not in s:
        markup+='<link rel="stylesheet" href="/bb/bridge.css">'
    if art and '/modules/assets/ss-bb-gallery.js' not in s:
        markup+='<script defer src="/modules/assets/ss-bb-gallery.js"></script>'
    if '/bb/bridge.js' not in s:
        markup+='<script defer src="/bb/bridge.js"></script>'
    return insert(s,r'</head\s*>',markup)

def edit(site,path,fn):
    f=site/path
    if not f.is_file() or f.is_symlink() or not f.resolve().is_relative_to(site):
        return False
    s=f.read_text(encoding='utf8')
    if re.search(r'<meta\b[^>]*http-equiv\s*=\s*["\x27]?refresh\b',s,re.I):
        return False
    revised=fn(s)
    if s!=revised:
        put(f,revised)
    return revised

def publish(site):
    site=Path(site).resolve()
    if not (site/'modules').is_dir():
        raise SystemExit('Run against the generated public site.')
    (site/'bb/play/account').mkdir(parents=True,exist_ok=True)
    # Install the public pages after the inherited website and QR verifiers.
    student=Path(__file__).resolve().parent/'student'
    if not (student/'modules/practice/index.html').is_file():
        raise RuntimeError('Missing student worksheet interface')
    for path in sorted(student.rglob('*')):
        if path.is_dir():continue
        rel=path.relative_to(student)
        if rel.parts[0] not in {'modules','bb'} or path.suffix not in {'.html','.js','.css','.txt','.svg'} or path.is_symlink():
            raise RuntimeError('Unexpected student file '+str(rel))
        target=site/rel
        if not target.resolve().is_relative_to(site):raise RuntimeError('Unsafe destination')
        target.parent.mkdir(parents=True,exist_ok=True)
        put(target,path.read_text(encoding='utf8'))
    curriculum.build(site)
    assignments=site/'bb/play/account/assignments.js'
    data=assignments.read_text(encoding='utf8')
    if data.endswith(';\\n'):
        put(assignments,data[:-2]+'\n')
    lessonhooks.hook(site)
    entries=['modules','bbinvite','bookwormcard','modules/bb-reading','modules/cgc1w']
    linked=0
    for entry in entries:
        result=edit(site,entry+'/index.html',navigation)
        if result and 'class="ss-practice-links"' in result:
            linked+=1
        else:
            print('Navigation unchanged at',entry)
    missions=0
    for n in range(1,24):
        result=edit(site,f'modules/bb-reading/r{n:02d}/index.html',bridge)
        if result and '/bb/bridge.js' in result:
            missions+=1
    gallery=edit(site,'modules/aparthistory/gallery/index.html',lambda s:bridge(s,True))
    art=bool(gallery and '/modules/assets/ss-bb-gallery.js' in gallery)
    if art:
        put(site/'modules/assets/ss-bb-gallery.js',ART)
    # Keep the source fragment (#bb, #mission, etc.) by omitting a fragment
    # on the Location target. Existing media and lessons remain canonical.
    redirects=site/'_redirects'
    content=redirects.read_text(encoding='utf8') if redirects.is_file() else ''
    rules=[('/bb/play/modules','/modules/'),('/bb/play/modules/*','/modules/:splat'),
           ('/bb/play/Tablet.pdf','/bookwormcard/tablet/Bookworm_Burrows_Pedagogical_Rubric.pdf')]
    header=''.join(src+'  '+dest+'  302\n' for src,dest in rules
                   if not re.search('^'+re.escape(src)+r'\s+',content,re.M))
    if header:
        put(redirects,header+content)
    print('Field Book links:',linked,'navigation pages,', missions,'reading missions, gallery:',art)

if __name__=='__main__':
    publish(sys.argv[1])

    # Preserve the generated catalogue, original activity URLs and existing protected build.
    import subprocess
    subprocess.run([sys.executable, '-B', str(Path(__file__).resolve().parents[1]/'multiverse'/'publish.py'), sys.argv[1]], check=True)
