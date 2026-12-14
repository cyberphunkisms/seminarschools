"""Install the photographs and the optional homepage project circle."""
from hashlib import sha256
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
GALLERY = ('meadow', 'venice', 'winter')
ASSETS = ['photographs.css', 'viewer.js'] + [
    name + size + '.webp' for name in ('cave', *GALLERY) for size in ('', '-760')
]

def once(text, anchor, addition):
    if text.count(anchor) != 1:
        raise ValueError(f"Expected exactly one placement for {anchor!r}")
    if anchor + addition in text:
        return text
    if addition in text:
        raise ValueError('Photo placement already exists at a different position')
    return text.replace(anchor, anchor + addition)

def publish():
    assets = {name: (HERE / name).read_bytes() for name in ASSETS}
    digest = sha256(b''.join(assets.values())).hexdigest()[:12]
    url = f'/img/places/{digest}/'
    stylesheet = f'\n<link rel="stylesheet" href="{url}photographs.css" media="screen">'
    # Only the two homepage copies receive the optional second project view.
    # Keep the existing portfolio and photograph fingerprints independent.
    branches = {f'project-circle.{ext}': (HERE / f'project-circle.{ext}').read_bytes()
                for ext in ('css', 'js')}
    version = sha256(b''.join(branches.values())).hexdigest()[:12]
    project_url = f'/project-circle/{version}/'
    project_head = (f'\n<link rel="stylesheet" href="{project_url}project-circle.css">'
                    f'\n<script defer src="{project_url}project-circle.js"></script>')
    gallery = (HERE / 'gallery.html').read_text(encoding='utf-8').replace('@images/', url)
    if gallery.count('loading="lazy"') != len(GALLERY):
        raise ValueError('Incomplete travel photographs')
    background = (f'\n  <img class="shore" src="{url}cave.webp" alt="" '
                  f'srcset="{url}cave-760.webp 760w, {url}cave.webp 1536w" '
                  'sizes="(max-width: 550px) 90vw, (max-width: 1450px) 91vw, 1392px" '
                  'width="1536" height="1024" loading="lazy" decoding="async">')
    key = '<figure class="page-epigraph" lang="en" data-page-epigraph="examination">'
    anchored = key.replace('<figure ', '<figure id="examination" ')
    boundary = '</aside>\n</div>\n</div>\n</section><section aria-labelledby="archiveTitle"'
    paths = {}
    for folder in [ROOT, ROOT / 'public']:
        for page in ['index.html', 'saul/index.html']:
            path = folder / page
            old = path.read_text(encoding='utf-8')
            if '/img/places/' in old and url not in old:
                raise ValueError(f'Existing photo edition on {path}. Use clean build inputs.')
            if page == 'index.html':
                # The public export alone contains the closing quotation.
                new = old
                if folder != ROOT or key in old or anchored in old:
                    if key in old and 'id="examination"' in old:
                        raise ValueError('Duplicate homepage quotation anchor')
                    new = once(old.replace(key, anchored), anchored, background)
            else:
                if old.count('id="places"') != 1:
                    raise ValueError('Missing portfolio map')
                if gallery in old:
                    new = old
                else:
                    if old.count(boundary) != 1 or 'id="travel-photos"' in old:
                        raise ValueError('Portfolio map or gallery has changed')
                    new = old.replace(boundary, boundary.replace('</aside>\n</div>\n', '</aside>\n</div>\n' + gallery))
            new = once(new, '<link rel="stylesheet" href="/css/page-epigraph.css" data-page-epigraph-style>', stylesheet) if 'data-page-epigraph-style' in new else once(new, '<head>', stylesheet)
            if new.count(url+'photographs.css') != 1 or 'data-geometry="indra-web"' not in new:
                raise ValueError(f'Invalid photo layout on {page}')
            if page == 'index.html':
                if 'id="branch-explorer"' not in new or 'id="home-web-data"' not in new:
                    raise ValueError('Expected the existing project tree')
                if new.count('</head>') != 1:
                    raise ValueError('Expected one homepage head')
                if project_head not in new:
                    new = new.replace('</head>', project_head.lstrip() + '\n</head>')
                if new.count('project-circle.js') != 1 or new.count('project-circle.css') != 1:
                    raise ValueError('Unexpected project circle edition')
                for name, data in branches.items():
                    paths[folder / project_url.strip('/') / name] = data
            paths[path] = new.encode()
        for name, data in assets.items():
            path = folder / url.strip('/') / name
            if path.exists() and path.read_bytes() != data:
                raise ValueError(f'Existing asset has different content at {path}')
            paths[path] = data
    for path, data in paths.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or path.read_bytes() != data:
            path.write_bytes(data)
        if path.read_bytes() != data:
            raise OSError(path)
    print(f'Installed homepage photograph and {len(GALLERY)} travel photographs at {url}')

if __name__ == '__main__':
    publish()
