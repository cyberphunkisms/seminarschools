from pathlib import Path
import json,html,re
r=Path(__file__).resolve().parents[1];(r/'games').mkdir(exist_ok=True)
def link(label,url,note=''):return {'label':label,'url':url,'note':note}
registry=json.loads((r/'games/catalog.json').read_text())
games=registry['games'];pending=registry['in_development']
preparation=r/'games/preparation.txt'
if not preparation.is_file():raise FileNotFoundError('Missing shared game preparation rule')
dm=next(game for game in games if game['id']=='dominus-mundi')
css='''body{color-scheme:dark;margin:0;background:#10171b;color:#eeeade;font-family:Georgia,serif;line-height:1.75}*{box-sizing:border-box}a{color:#a5d6cc;text-underline-offset:.2em}a:focus-visible{outline:2px solid #f4e1ac;outline-offset:5px}main{max-width:1080px;margin:auto;padding:40px 28px 70px}.trail,.eyebrow,.status,.branch-label{font:12px/1.6 ui-monospace,monospace}.trail{display:flex;gap:18px;flex-wrap:wrap}header{margin:45px 0}h1{font-size:clamp(42px,6vw,76px);font-weight:400;line-height:1.05;margin:12px 0 25px}header p{max-width:750px;font-size:20px;color:#b8c9ce}.game-tree{list-style:none;padding:0;margin:35px 0}.game-tree>li{position:relative;margin:0;padding:0 0 45px 36px;border-left:1px solid #677d81}.game-tree>li:before{content:'';position:absolute;left:-6px;top:12px;width:10px;height:10px;border:1px solid #d4b876;border-radius:50%;background:#10171b}.game-tree>li:after{content:'';position:absolute;left:6px;top:17px;width:21px;border-top:1px solid #677d81}.game-tree h2{font-size:30px;font-weight:400;margin:0}.status{color:#cabb92;display:block;margin:3px 0 12px}.game-tree p{max-width:760px;color:#bec9cd;margin:10px 0 20px}summary{cursor:pointer;color:#a5d6cc;margin:8px 0}summary:focus-visible{outline:2px solid #f4e1ac;outline-offset:5px}.branches{list-style:none;padding:0 0 0 20px;border-left:1px solid #3d555d;max-width:790px}.branches>li{position:relative;padding:8px 0 8px 20px}.branches>li:before{content:'';position:absolute;left:-20px;top:23px;width:27px;border-top:1px solid #3d555d}.branches a{font-size:17px}.branches small{display:block;color:#a9b8bf;max-width:680px;font:13px/1.65 system-ui,sans-serif}.pending{border-top:1px solid #4a5c64;padding-top:28px}.pending ul{columns:2;padding-left:20px}.pending li{break-inside:avoid;margin:10px 0}.source-links{margin-top:30px}.source-links a{margin-right:20px}@media(max-width:620px){main{padding:24px 18px}.game-tree>li{padding-left:25px}.game-tree>li:after{width:12px}.branches{padding-left:14px}.branches>li:before{left:-14px;width:22px}.pending ul{columns:1}}@media print{body{background:white;color:black}a{color:black}.game-tree>li:before{background:white}.status,.game-tree p,.branches small,header p{color:#333}}'''
css += '''
.game-first-action{display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:.48rem .85rem;background:#a5d6cc;color:#10171b;font-weight:700;text-decoration:none}
.game-first-action:hover{text-decoration:underline}
.game-tree>li>.game-first-action{margin-bottom:.7rem}
.game-intro-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem 1.3rem}
.dm-setup>p,.dm-mode{max-width:72ch}
.dm-mode{padding:1rem 0;border-block-start:1px solid #4a5c64}
.dm-mode h3{margin:0 0 .4rem}
.dm-mode p{margin:.4rem 0}
.dm-setup .trail{margin:0 0 1.2rem}
@media print{.game-first-action{min-height:0;background:none;color:#000;border:1px solid #000}}
'''
css += '\n'+(r/'data/page-templates/games/directory-categories.css').read_text()
(r/'games/games.css').write_text(css+'\n', newline="")
def page(title,description,url,body,route_type='resource-catalog'):
 ld={'@context':'https://schema.org','@type':'CollectionPage' if url=='/games/' else 'WebPage','name':title,'description':description,'url':'https://seminarschools.com'+url}
 return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="{html.escape(description,quote=True)}"><title>{html.escape(title)} | Seminar Schools</title><link rel="canonical" href="https://seminarschools.com{url}"><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/games/games.css"><link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=20260814-reader-word-integrity" data-site-wide-type-zoom="20260814-reader-word-integrity"><link rel="stylesheet" href="/css/audit43-approved.css?v=20260725-audit43"><script type="application/ld+json">{json.dumps(ld,ensure_ascii=False)}</script></head><body data-route-type="{route_type}"><a class="skip-link" href="#main-content">Skip to main content</a><main id="main-content" tabindex="-1"><nav class="trail" aria-label="Breadcrumb"><a href="/">Seminar Schools</a><a href="/games/">Games</a><a href="/teacherresources/">Teacher resources</a></nav>{body}</main><script src="/js/footer.js" defer></script></body></html>'''
first_actions = {
    'bookworm-burrows': '/bbinvite/',
    'archipelagos': '/Archipelagos/#print',
    'dominus-mundi': '/dominusmundi/mindmap/',
}

def branches(game):
    materials = game['links']
    primary_url = first_actions.get(game['id'])
    if primary_url is None:
        return ('<details><summary>Game materials</summary>' + children(materials) + '</details>') if len(materials) > 1 else children(materials)
    primary = next(link for link in materials if link['url'] == primary_url)
    materials = [link for link in materials if link is not primary]
    action = f'<a class="game-first-action" href="{html.escape(primary_url, quote=True)}">{html.escape(primary["label"])}</a>'
    if primary['note']:
        action += f'<p>{html.escape(primary["note"])}</p>'
    return action + '<details><summary>Game materials</summary>' + children(materials) + '</details>'
def children(items):return '<ul class="branches">'+''.join('<li><a href="'+html.escape(x['url'],quote=True)+'">'+html.escape(x['label'])+'</a>'+('<small>'+html.escape(x['note'])+'</small>'if x['note'] else '')+'</li>'for x in items)+'</ul>'
def pending_entry(game):
    title = html.escape(game['title'])
    status_url = '/projects/games/' + html.escape(game['id'], quote=True) + '/'
    atlas_url = '/dominusmundi/mindmap/#view=sources&amp;node=' + html.escape(game['source_id'], quote=True)
    return (
        f'<li><a href="{status_url}">{title}</a> <span aria-hidden="true">·</span> '
        f'<a href="{atlas_url}" aria-label="Atlas source for {title}">Atlas source</a></li>'
    )
entries = {g['id']: g for g in games}
entries.update({v['id']: v for g in games for v in g.get('variants', [])})
entries.update({g['id']: g for g in registry['developing_projects']})
unrecovered = {g['id']: g for g in pending}
groups = registry['categories']
group_ids = [key for group in groups for key in group['entries']]
if len(group_ids) != len(set(group_ids)) or set(group_ids) != entries.keys() | unrecovered.keys():
    raise ValueError('Every directory entry must appear in one category')

def listing(g):
    title = html.escape(g['title'])
    url = html.escape(g['url'], quote=True)
    status = 'Coming soon' if g in registry['developing_projects'] else html.escape(g['status'])
    description = html.escape(g['description'])
    extra = ''
    if 'parent_game' in g:
        parent = entries[g['parent_game']]
        extra += '<p>Play format in <a href="'+parent['url']+'">'+html.escape(parent['title'])+'</a>.</p>'
    for source, label in [('scenarios', 'Scenarios'), ('campaigns', 'Scenarios'), ('campaign_links', 'Campaigns')]:
        if source in g:
            items = [link(row.get('label', row.get('title')), row['url']) for row in g[source]]
            extra += '<details><summary>'+label+'</summary>'+children(items)+'</details>'
    return '<li id="'+g['id']+'"><h3><a href="'+url+'">'+title+'</a></h3><span class="status">'+status+'</span><p>'+description+'</p>'+branches(g)+extra+'</li>'

def unknown_listing(g):
    title = html.escape(g['title'])
    key = html.escape(g['id'], quote=True)
    description = html.escape(g.get('description', 'The original rules are being recovered.'))
    return '<li id="'+key+'"><h3>'+title+'</h3><p class="status">Coming soon</p><p>'+description+'</p><ul class="branches">'+pending_entry(g)+'</ul></li>'

body='<header><p class="eyebrow">SEMINAR SCHOOLS</p><h1>Games</h1><p>Find a game, read how it works and open the materials you need to play or teach it.</p></header>'
body+='<nav aria-label="Game categories" class="game-categories">'+''.join('<a href="#'+g['id']+'">'+html.escape(g['title'])+'</a>' for g in groups)+'</nav>'
for group in groups:
    body+='<section class="game-group" aria-labelledby="'+group['id']+'"><h2 id="'+group['id']+'">'+html.escape(group['title'])+'</h2><ol class="game-tree">'
    body+=''.join(listing(entries[key]) if key in entries else unknown_listing(unrecovered[key]) for key in group['entries'])
    body+='</ol></section>'
body+='<p><a href="/games/preparation.txt">Prepare a game and check obvious solutions</a></p><p class="source-links"><a href="/projects/games/">Classroom games and simulations</a><a href="/aitr/">AI Teacher Resources</a><a href="/teacherresources/">Teacher Resources</a></p>'
(r/'games/index.html').write_text(page('Games','Explore the Seminar Schools games and follow links to guides, characters, modules, campaign records and game designs.','/games/',body), newline="")
# The civilization build owns its landing page before this directory build.
# Do not replace its authored entry points with an older directory stub.
dm_landing=r/'dominusmundi/index.html'
if not dm_landing.is_file():
 raise RuntimeError('Run scripts/build-dominus-mundi.js before the games directory build.')
# Scramble has no separate builder. Its accepted authored page is the source
# template, and later shared normalization keeps it in the current site shell.
scramble_template=r/'data/page-templates/games/scramble-for-africa.html.in'
if not scramble_template.is_file():
 raise FileNotFoundError('Missing authored Scramble for Africa landing template')
(r/'games/scramble-for-africa').mkdir(exist_ok=True)
(r/'games/scramble-for-africa/index.html').write_bytes(scramble_template.read_bytes())
print('Created linked directory for',len(games),'games and',len(pending),'named games with unrecovered rules.')
# Contextual return links preserve each game's existing entry point.
for route,identity in [('bb/index.html','bookworm-burrows'),('Archipelagos/index.html','archipelagos'),('aitr/index.html',None),('polymyth/bookwormburrows/index.html','bookworm-burrows'),('polymyth/modulecanon/index.html','bookworm-burrows'),('polymyth/campaigncodex/index.html','bookworm-burrows'),('campaigns/index.html','bookworm-burrows'),('dominusmundi/mindmap/index.html','dominus-mundi')]:
 p=r/route;t=p.read_text();fragment='<nav id="games-directory-return" aria-label="Games directory"><a href="/games/">All games</a>'+(' <span aria-hidden="true">·</span> <a href="/games/#'+identity+'">'+('Bookworm Burrows materials'if identity=='bookworm-burrows'else 'Game materials')+'</a>'if identity else '')+'</nav>'
 pattern=r'<nav id="games-directory-return"[\s\S]*?</nav>'
 t=re.sub(pattern+r'\s*','',t)
 if route=='dominusmundi/mindmap/index.html':
  # Keep the return links inside the workspace, leaving the three grid items intact.
  t,inserted=re.subn(r'(<main class="workspace">)\s*',lambda m:m.group(1)+'\n   '+fragment+'\n   ',t,count=1)
  if inserted!=1:raise RuntimeError('Missing Dominium Mundi atlas workspace')
 elif re.search(r'<main\b[^>]*>',t):t=re.sub(r'(<main\b[^>]*>)',lambda m:fragment+'\n'+m.group(1),t,count=1)
 else:t=t.replace('</body>',fragment+'\n</body>')
 p.write_text(t, newline="")
# The teacher hub is regenerated upstream, so this writer supplies its game entry last.
p=r/'teacherresources/index.html';t=p.read_text();fragment='<section id="seminar-schools-games" aria-labelledby="games-section-title"><h2 id="games-section-title">Games for the classroom</h2><p>Find the game guides, character tools, reusable modules, campaign records and current designs in the <a href="/games/">games directory</a>.</p></section>'
if re.search(r'<section id="seminar-schools-games"[\s\S]*?</section>',t):t=re.sub(r'<section id="seminar-schools-games"[\s\S]*?</section>',fragment,t)
else:t=t.replace('</main>',fragment+'\n</main>')
p.write_text(t, newline="")

for route in ['Archipelagos/index.html','dominusmundi/mindmap/index.html']:
 p=r/route;t=p.read_text()
 if '/css/audit43-approved.css'not in t:t=t.replace('</head>','<link rel="stylesheet" href="/css/audit43-approved.css?v=20260725-audit43">\n</head>')
 p.write_text(t, newline="")
