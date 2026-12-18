"""Add one small, local support footer to each HTML document in a generated public tree."""
from pathlib import Path
import re

HREF = '/modules/assets/bb-crossings/support.css'
CSS = Path(__file__).with_name('support.css').read_text(encoding='utf-8')
LINK = f'<link rel="stylesheet" href="{HREF}">'
HTML = ('<div id="ss-work-credit" lang="en" dir="ltr">'
        '<a href="https://buymeacoffee.com/cyberphunk" target="_blank" rel="noopener noreferrer">'
        'Support the work</a></div>')
START = b'<!--ss-support:start-->'
END = b'<!--ss-support:end-->'
OWN = re.compile(re.escape(START) + b'.*?' + re.escape(END), re.S)
VERIFICATION = re.compile(rb'\s*google-site-verification:\s*google[a-f0-9]+\.html\s*', re.I)
FLOW = re.compile(rb'<(?:body|main|article|header|nav|section|div|p|h1|a)\b',re.I)
SCROLL = {'campaigns/thank-you-mam/dm-board/index.html', 'bookwormcard/workshop/index.html',
          'polymyth/sitemap/graph/index.html'}

def render(data, rel):
    # Operate on bytes to leave each document's original encoding and line endings intact.
    clean = OWN.sub(b'',data) if START in data else data
    if START in clean or END in clean or b'id="ss-work-credit"' in clean:
        raise ValueError('Unexpected duplicate or incomplete support markup in '+rel)
    low = clean.lower()
    top = low.find(b'</head>')
    if top < 0:
        top = low.find(b'<!--bb-crossings:style-->')
    if top < 0:
        first = FLOW.search(clean)
        top = first.start() if first else len(clean)
    # The methodology library includes a complete HTML example inside a page.
    bottom = low.rfind(b'</body>')
    if bottom < 0:
        bottom = low.rfind(b'</html>')
    if bottom < 0:
        bottom = len(clean)
    if top > bottom:
        raise ValueError('Unrecognised document structure in '+rel)
    surface = ''
    if rel in SCROLL:
        surface = 'scroll'
    elif rel.endswith('/cloud/index.html') and rel.startswith(('aa/','leizu/')):
        surface = 'cloud'
    html = HTML.replace(' dir="ltr">', ' dir="ltr" data-ss-surface="'+surface+'">') if surface else HTML
    return (clean[:top] + START + LINK.encode() + END + clean[top:bottom]
            + START + html.encode() + END + clean[bottom:])

def run(public):
    public = Path(public).resolve()
    if not (public/'index.html').is_file():
        raise ValueError('Missing generated public root')
    dest = public / HREF.lstrip('/')
    if public not in dest.resolve().parents:
        raise ValueError('Unexpected stylesheet destination')
    dest.parent.mkdir(parents=True,exist_ok=True)
    if not dest.exists() or dest.read_bytes()!=CSS.encode():
        dest.write_bytes(CSS.encode())
    counts = dict(pages=0,changed=0,verification=0)
    for p in public.rglob('*'):
        if p.suffix.lower() not in ('.html','.htm') or not p.is_file():
            continue
        rel = p.relative_to(public).as_posix()
        if p.is_symlink():
            raise ValueError('Refusing to rewrite symlink '+rel)
        raw = p.read_bytes()
        if len(raw)<512 and VERIFICATION.fullmatch(raw):
            counts['verification']+=1
            continue
        new = render(raw,rel)
        if new.count(b'id="ss-work-credit"')!=1 or new.count(LINK.encode())!=1:
            raise ValueError('Support link count in '+rel)
        if new!=raw:
            p.write_bytes(new)
            counts['changed']+=1
        counts['pages']+=1
    return counts

if __name__=='__main__':
    import sys
    print(run(Path(sys.argv[1])))

