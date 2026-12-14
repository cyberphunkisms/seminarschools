"""Publish Saul's blog and collect the site's public writing during the normal build."""
from datetime import date, datetime
from hashlib import sha256
from html import escape as esc
from pathlib import Path
from string import Template
from zoneinfo import ZoneInfo
import json
import re
import subprocess
import sys

from bs4 import BeautifulSoup
from collect import collect

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUB = ROOT / 'public'
ORIGIN = "https://seminarschools.com"
BLOG = "/cyberphunkisms/"
ASSETS = BLOG + "assets/"
RELEASE = "seminar-schools-cyberphunkisms-index-2026-12-14"
paths = set()


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + "\n"


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def emit(name, data):
    if isinstance(data, str):
        data = data.encode()
    for base in (ROOT, PUB):
        target = base / name
        target.parent.mkdir(exist_ok=True, parents=True)
        if not target.exists() or target.read_bytes() != data:
            target.write_bytes(data)
    paths.add(name)


def transform(name, fn):
    for base in (ROOT, PUB):
        file = base / name
        if file.is_file():
            original = file.read_text(encoding='utf8')
            result = fn(original)
            if original != result:
                file.write_text(result, encoding='utf8')
    paths.add(name)


def insert_once(text, marker, addition):
    if addition in text:
        return text
    if text.count(marker) != 1:
        raise ValueError("Expected one insertion point at " + marker)
    return text.replace(marker, addition + marker)


def reading_links():
    # This legacy shortcut predates the personal blog.
    transform('_redirects', lambda s: re.sub(r'(?m)^/cyberphunkisms/?[ \t]+/saul/?[ \t]+301[ \t]*\n', '', s))
    transform('js/footer.js', lambda s: insert_once(
        s, "['Florilegium', '/florilegium/']", "['Cyberphunkisms', '/cyberphunkisms/'], "))
    transform('projects/books/public-reading/index.html', lambda s: insert_once(
        s, '<li><a href="/polymyth/devilsdiary/">Browse',
        '<li><a href="/cyberphunkisms/">Read Cyberphunkisms by Saul Nassau</a></li>'))
    transform('polymyth/sitemap/index.html', lambda s: insert_once(
        s, '<li>\n          <div class="node">\n            <a href="/florilegium/"',
        '<li><a href="/cyberphunkisms/">Cyberphunkisms</a><br><span class="desc">Saul Nassau’s personal blog.</span></li>\n        '))


def personal():
    records = json.loads((HERE / 'posts.json').read_bytes())
    today = datetime.now(ZoneInfo('America/Toronto')).date()
    posts = {}
    for entry in records:
        if entry.get('status', 'published') != 'published' or entry.get('draft') or date.fromisoformat(entry['date']) > today:
            continue
        slug = entry['slug']
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or slug in posts or slug == 'assets':
            raise ValueError('Invalid or duplicate post slug')
        posts[slug] = dict(entry, id='cyberphunkisms-' + slug, sectionId='cyberphunkisms',
                           sectionLabel='Cyberphunkisms', sectionUrl=BLOG, postUrl=BLOG + slug + '/',
                           excerpt=entry.get('excerpt', ''), tags=entry.get('tags', []))
    return sorted(posts.values(), key=lambda p: p['date'], reverse=True)


def arrow(cls='jump'):
    return f'<svg class="{cls}" aria-hidden="true" width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="4"><path d="M5 39 39 5M6 5h33v33"/></svg>'


def media(p):
    video = p['video']
    key, start = video['id'], video.get('start', 0)
    if not re.fullmatch('[a-zA-Z0-9_-]{11}', key) or not isinstance(start, int) or start < 0:
        raise ValueError('Invalid video cue')
    url = f'https://youtu.be/{key}?t={start}'
    embed = f'https://www.youtube-nocookie.com/embed/{key}?start={start}&amp;autoplay=1&amp;playsinline=1&amp;rel=0'
    cue = '%02d:%02d' % divmod(start, 60)
    name = esc(video['title'] + ' · ' + video['source'])
    picture = ''
    if p.get('cover'):
        picture = f'<img src="{ASSETS}{esc(p["cover"])}" alt="" fetchpriority="high" width="1536" height="1024">'
    return f'''<figure class="medium">
      <div class="stage">
        <a class="cue" href="{url}" data-embed="{embed}" data-title="{name}" aria-label="Play at {cue}. {name}">
          {picture}
          <span class="play" aria-hidden="true"><svg viewBox="0 0 32 36"><path d="M1 1 31 18 1 35Z"/></svg></span>
        </a>
      </div>
      <figcaption class="strip">
        <span class="timing">{cue}</span><span class="scale" aria-hidden="true"></span>
        <button type="button" class="back" hidden>← Back to print</button>
        <a class="direct" href="{url}" target="_blank" rel="noopener" title="{name}">Watch on YouTube {arrow("offsite")}</a>
      </figcaption>
    </figure>'''


def layout(p):
    if p.get('layout') == 'perspective':
        a, b, c, remainder = map(esc, p['title'].split(' ', 3))
        return f'''<div class="spread">
          <h1 class="thesis"><span>{a}</span> <span class="force">{b}</span> <span class="human">{c}</span> <span class="tail">{remainder}</span></h1>
          {media(p)}
        </div>'''
    # Other entries can be a sentence, a full essay, a photo, a link or an embedded work.
    parts = [f'<h1>{esc(p["title"])}</h1>']
    if 'video' in p:
        parts.append(media(p))
    elif 'cover' in p:
        parts.append(f'<img src="{ASSETS}{esc(p["cover"])}" alt="{esc(p["alt"])}">')
    parts.extend('<p>' + esc(text) + '</p>' for text in p.get('text','').split('\n\n') if text)
    if 'body' in p:
        if not re.fullmatch('[a-z0-9-]+[.]html', p['body']):
            raise ValueError("Invalid local post filename")
        parts.append((HERE / p['body']).read_text(encoding='utf8'))
    return '<div class="prose">' + '\n'.join(parts) + '</div>'


def shell(title, description, content, structured):
    listing = structured['@type'] == 'Blog'
    structured.update({'@context':'https://schema.org',
                       'author':{'@type':'Person', 'name':'Saul Nassau', 'url':ORIGIN+'/saul/'}})
    player = '' if listing else f'<script src="{ASSETS}projection.js?v={digest(HERE/"assets/projection.js")[:12]}" defer></script>'
    return Template((HERE / 'print.html').read_text(encoding='utf8')).substitute(
        pageTitle=esc(title), address=structured['url'], description=esc(description), image=structured['image'],
        type='website' if listing else 'article', structured=dump(structured).replace('<',r'\u003c'),
        skip='Skip to all posts' if listing else 'Skip to the post',
        returnLink='' if listing else f'<a href="{BLOG}">All posts</a>',
        content=content, projection=player, styleVersion=digest(HERE/'assets/print.css')[:12],
        footerVersion=digest(PUB/'js/footer.js')[:12])


def display_date(post):
    return date.fromisoformat(post['date']).strftime('%d %B %Y')


def contents(posts):
    # The collection lists every published post once, including the newest.
    rows, items = [], []
    for number, post in zip(range(len(posts), 0, -1), posts):
        items.append({'@type':'BlogPosting', 'headline':post['title'], 'datePublished':post['date'],
                      'url':ORIGIN+post['postUrl']})
        thumb = ''
        if post.get('cover'):
            thumb = f'<img src="{ASSETS}{esc(post["cover"])}" alt="" loading="lazy" width="1536" height="1024">'
        title = esc(post['title'])
        if post.get('layout') == 'perspective':
            a, b, c, rest = title.split(' ', 3)
            title = f'{a} <strong>{b}</strong> <em>{c}</em> {rest}'
        rows.append(f'''<li>
          <a class="entry-link" href="{post['postUrl']}">
            {thumb}
            <div class="entry-copy">
              <div class="entry-meta"><span>Nº {number:02d}</span><time datetime="{post['date']}">{display_date(post)}</time></div>
              <h2>{title}</h2>
              <span class="open-post">Open post {arrow("entry-arrow")}</span>
            </div>
          </a>
        </li>''')
    body = f'''<header class="folio contents-head">
        <h1>All posts</h1><a rel="author" href="/saul/">Saul Nassau</a>
      </header>
      <ol class="contents" role="list">{''.join(rows)}</ol>'''
    return shell('Cyberphunkisms · Saul Nassau', 'All posts by Saul Nassau on Cyberphunkisms.', body,
                 {'@type':'Blog', 'name':'Cyberphunkisms', 'url':ORIGIN+BLOG,
                  'image':ORIGIN+'/og-image.png', 'blogPost':items})


def render(p, number, all_posts, by_url):
    url = ORIGIN + p['postUrl']
    title = p['title'] + ' | Cyberphunkisms'
    description = p['excerpt'] or p.get('video',{}).get('title') or p['title']
    cover = p.get('cover')
    if cover and (not re.fullmatch(r'[a-z0-9._-]+', cover) or not (HERE / 'assets' / cover).is_file()):
        raise ValueError('Missing cover')
    image = ORIGIN + (ASSETS + cover if cover else '/og-image.png')
    related = archive = ''
    if ref := p.get('related'):
        other = by_url[ref['url']]
        rays = ''.join(f'<path transform="rotate({i*15} 22 22)" d="M22 1v42"/>' for i in range(12))
        related = f'''<a class="related" href="{esc(ref['url'])}">
          <span class="ref"><svg class="star" viewBox="0 0 44 44" stroke="currentColor" stroke-width="2.8" aria-hidden="true">{rays}</svg>
          <span>{esc(ref['collection'])} <small>Entry {esc(ref['number'])}</small></span></span>
          <span class="essay">{esc(other['title'])}</span>{arrow()}</a>'''
    if len(all_posts) > 1:
        links=''.join(f'<li><a href="{row["postUrl"]}"><time>{row["date"]}</time>{esc(row["title"])}</a></li>'
                      for row in all_posts if row['slug'] != p['slug'])
        archive = f'<nav class="archive" aria-label="More posts"><h2>More Cyberphunkisms</h2><ol>{links}</ol></nav>'
    structured = {'@type':'BlogPosting', 'name':title, 'url':url, 'image':image,
                  'headline':p['title'], 'datePublished':p['date'], 'isPartOf':{'@type':'Blog', 'url':ORIGIN+BLOG}}
    body = f'''<article>
    <header class="folio">
      <div><a href="{p['postUrl']}" title="Permanent link to this post">Nº {number:02d}</a><span class="pip" aria-hidden="true"></span><a rel="author" href="/saul/">Saul Nassau</a></div>
      <time datetime="{p['date']}">{display_date(p)}</time>
    </header>
    {layout(p)}
    {related}
  </article>
  {archive}'''
    return shell(title, description, body, structured)


def pages(posts, feed):
    by_url = {p['postUrl']: p for p in feed}
    for asset in sorted((HERE / 'assets').iterdir()):
        if asset.is_file() and not asset.name.startswith('.'):
            emit('cyberphunkisms/assets/' + asset.name, asset.read_bytes())
    html = {'cyberphunkisms/index.html': contents(posts)}
    for number, entry in enumerate(reversed(posts), 1):
        html[entry['postUrl'][1:] + 'index.html'] = render(entry, number, posts, by_url)
    script = """const {applyGeometryToHtml} = require('./scripts/apply-visible-geometry');
    const pages = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
    for (const [path, html] of Object.entries(pages)) pages[path] = applyGeometryToHtml(html,path);
    process.stdout.write(JSON.stringify(pages));"""
    result = subprocess.run(['node','-e',script], cwd=ROOT, input=dump(html).encode(), stdout=subprocess.PIPE, check=True)
    for filename, markup in json.loads(result.stdout).items():
        emit(filename, markup)


def florilegium(feed):
    manifest = json.loads((PUB/'florilegium/posts.json').read_bytes())
    manual = manifest.get('manualPosts', []) if manifest.get('_generated') else manifest.get('posts', [])
    schema = manifest.get('_schema', {})
    schema['comment'] = 'Public articles by publication date. Each entry links to its original collection.'
    emit('florilegium/posts.json', dump(dict(_schema=schema, _generated=True, manualPosts=manual, posts=feed)))
    for name in ('flower.css','flower.js','reading.css'):
        emit('florilegium/'+name, (HERE/name).read_bytes())
    entries = []
    for row in feed:
        label = esc(row['sectionLabel'])
        when = date.fromisoformat(row['date']).strftime('%d %B %Y').lstrip('0')
        excerpt = '<p class="post-excerpt">' + esc(row['excerpt']) + '</p>' if row['excerpt'] else ''
        entries.append(f'''<li class="post-entry" data-section="{esc(row['sectionId'])}">
          <div class="post-meta"><time class="post-date" datetime="{row['date']}">{when}</time>
          <a class="post-section" href="{esc(row['sectionUrl'])}">{label}</a></div>
          <h2 class="post-title"><a href="{esc(row['postUrl'])}">{esc(row['title'])}</a></h2>{excerpt}</li>''')
    original = (PUB/'florilegium/index.html').read_text(encoding='utf8')
    follow = re.search(r'<p class="micro"[^>]*>Follow new articles.*?</p>', original).group()
    intro = f'''<div class="garden-intro">
    <div><h1>The <em>Florilegium.</em></h1>
    <p class="lede">Every post from every Seminar Schools blog, newest first.</p></div>
    <div id="collection-flower"></div></div>
    <section class="feed" id="feed" aria-label="All posts">
      <ol class="post-list" id="florilegium-posts">{''.join(entries)}</ol>
    </section>
    <p class="more-replies"><a href="/polymyth/devilsdiary/replies/">Read the ongoing exchanges in The Devil’s Diary ↗</a></p>
    {follow}\n\n'''
    start = original.index('</nav>', original.index('<main>')) + len('</nav>')
    end = original.index('<div class="colophon">', start)
    html = original[:start] + '\n' + intro + original[end:]
    html = re.sub(r'<div class="route-note archive-route-note".*?</div>', '', html)
    html = re.sub(r'<!-- reading:start -->.*?<!-- reading:end -->\n?', '', html, flags=re.S)
    refs = '<!-- reading:start -->\n'
    for asset in ('reading.css','flower.css','flower.js'):
        url = '/florilegium/' + asset + '?v=' + digest(HERE/asset)[:12]
        refs += (f'<script defer src="{url}"></script>' if asset.endswith('.js')
                 else f'<link rel="stylesheet" href="{url}">') + '\n'
    html = html.replace('</head>',refs + '<!-- reading:end -->\n</head>')
    html = html.replace('/about/#community','/projects/')
    html = re.sub(r'(?:Articles from across (?:Seminar Schools|the practice)|A reading collection from across the practice)[^".]*[.]',
                  'Every post from every Seminar Schools blog, newest first.', html)
    html = re.sub(r'(/js/footer[.]js[?]v=)[a-zA-Z0-9-]+', r'\g<1>'+digest(PUB/'js/footer.js')[:12], html)
    html = insert_once(html, '<a href="/marginalia/">Marginalia</a>', '<a href="/cyberphunkisms/">Cyberphunkisms</a>')
    emit('florilegium/index.html', html)


def update_search(posts):
    index = json.loads((PUB/'js/teaching-index.json').read_bytes())
    index = [row for row in index if not row['url'].startswith(BLOG)]
    index.append(dict(kind='Project', title='Cyberphunkisms', url=BLOG, info='Saul Nassau’s personal blog.',
                      words='books writing essays Saul Nassau blog',related=[]))
    for row in posts:
        index.append(dict(kind='Project', title=row['title'], url=row['postUrl'],
                          info='Cyberphunkisms · Saul Nassau', words=' '.join(row['tags']),related=[]))
    assert len({row['url'] for row in index}) == len(index)
    emit('js/teaching-index.json', dump(index))
    token = digest(PUB/'js/teaching-index.json')[:12]
    transform('search/index.html',lambda s:re.sub(r'(/js/teaching-index.json\?v=)[a-f0-9]+',r'\g<1>'+token,s))
    xml = (PUB/'sitemap.xml').read_text(encoding='utf8')
    for url in [BLOG, *[p['postUrl'] for p in posts]]:
        if '<loc>'+ORIGIN+url+'</loc>' not in xml:
            xml = xml.replace('</urlset>', f'  <url><loc>{ORIGIN}{url}</loc></url>\n</urlset>')
    emit('sitemap.xml',xml)


def record(posts, feed):
    marker = PUB / 'site-release.json'
    data = json.loads(marker.read_bytes())
    index = BeautifulSoup((PUB/'florilegium/index.html').read_bytes(), 'html.parser')
    links = [el['href'] for el in index.select('.post-entry .post-title a')]
    assert links == [p['postUrl'] for p in feed]
    assert json.loads((PUB/'florilegium/posts.json').read_bytes())['posts'] == feed
    for url in links:
        assert (PUB / url[1:] / 'index.html' if url.endswith('/') else PUB/url[1:]).is_file()
    assert all(p['postUrl'] in links for p in posts)
    assert index.select_one('#collection-flower')
    assert 'cyberphunkisms' in (PUB / 'index.html').read_text(encoding='utf8')
    assert not re.search(r'^/cyberphunkisms/?\s+/saul', (PUB/'_redirects').read_text(), re.M)
    listing = BeautifulSoup((PUB/'cyberphunkisms/index.html').read_text(encoding='utf8'), 'html.parser')
    assert listing.select_one('link[rel=canonical]')['href'] == ORIGIN + BLOG
    assert not listing.select_one('article, .cue, iframe, .related, .stage')
    routes = [p['postUrl'] for p in posts]
    assert [a['href'] for a in listing.select('.contents .entry-link')] == routes
    assert [h.get_text() for h in listing.select('.contents h2')] == [p['title'] for p in posts]
    assert [a['href'] for a in index.select('li[data-section="cyberphunkisms"] .post-title a')] == routes
    for p in posts:
        doc = BeautifulSoup((PUB/p['postUrl'][1:]/'index.html').read_text(encoding='utf8'), 'html.parser')
        assert doc.select_one('link[rel=canonical]')['href'] == ORIGIN + p['postUrl']
        assert doc.select_one('nav a[href="/cyberphunkisms/"]').get_text(strip=True) == 'All posts'
        assert doc.h1.get_text(' ',strip=True) == p['title']
        if (video := p.get('video')):
            assert doc.select_one('.cue')['href'] == f'https://youtu.be/{video["id"]}?t={video["start"]}'
        if p.get('related'):
            assert doc.select_one('.related')['href'] == p['related']['url']
    if data['release_id'] != RELEASE:
        data['predecessor_release_id'] = data['release_id']
    data['release_id'] = RELEASE
    data['note'] = 'A separate Cyberphunkisms index with permanent links to individual posts.'
    data['writing'] = dict(cyberphunkisms=len(posts), florilegium=len(feed))
    files = ['_redirects','index.html','projects/index.html','projects/books/index.html','projects/books/public-reading/index.html',
             'polymyth/sitemap/index.html','js/teaching-index.json','search/index.html','js/footer.js','sitemap.xml']
    for folder in ['cyberphunkisms','florilegium']:
        files.extend(p.relative_to(PUB).as_posix() for p in (PUB/folder).rglob('*') if p.is_file())
    for f in sorted(files):
        data['asset_digests'][f] = digest(PUB/f)
    marker.write_text(dump(data), encoding='utf8')
    print('Verified writing', data['writing'])


if __name__ == '__main__':
    mine = personal()
    all_posts = collect(ROOT, mine)
    if sys.argv[1:] == ['--record']:
        record(mine, all_posts)
    else:
        reading_links()
        pages(mine, all_posts)
        florilegium(all_posts)
        update_search(mine)
        print('Published',len(mine),'Cyberphunkisms posts and',len(all_posts),'Florilegium articles.')
