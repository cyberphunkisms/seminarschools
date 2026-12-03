"""Publish each catalogue game as a standalone, printable worksheet."""
from argparse import ArgumentParser
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urljoin


GAME_CODE = re.compile(r'GL-G([0-9]+)\Z')
MARKUP = re.compile(r'(\*\*[^*]+\*\*|\*[^*]+\*|(?<!_)__(?!_)[^_]+?__(?!_))')
STYLE = '''.game-sample { margin: .48rem 0 .3rem; color: var(--navy); }
.game-sample summary { cursor: pointer; width: fit-content; text-decoration: underline; text-underline-offset: .18em; font-size: .92rem; }
.game-sample p { margin: .4rem 0; padding: .3rem .65rem; border-left: 2px solid var(--line); }
.game-issues { margin: 1rem 0 .6rem; color: var(--muted); }
.game-issues h2 { margin: 0 0 .32rem; font-size: 1rem; color: var(--navy); }
.game-issues ul { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: .23rem .9rem; }
.game-issues li { font-size: .9rem; }
.game-issues code { display: none; }
.domino { display: grid; grid-template-columns: 1fr auto 1fr; align-items: stretch; border: 1px solid var(--line); }
.domino .half { padding: .35rem .55rem; align-self: center; }
.domino .cut { border-left: 1px dashed #586976; line-height: 1; align-self: stretch; margin-left: .2rem; }
.domino .cut span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media print {
  .game-sample { display: none !important; }
  .game-issues { margin: 4pt 0 9pt; flex: none; }
  .game-issues h2 { display: inline; font-size: 8.7pt; }
  .game-issues ul { display: inline; }
  .game-issues li { display: inline; font-size: 8pt; }
  .game-issues li + li::before { content: ' · '; }
  .game-issues a { color: var(--muted); text-decoration: none; }
  .game-issues code { display: inline; font-size: 7pt; white-space: nowrap; }
  .domino .half { padding: 2.3pt 5pt; }
}
'''


def rich(text):
    """Escape source prose while preserving its emphasis markers."""
    result=[]
    for token in MARKUP.split(text):
        if token.startswith('**'):
            result.append('<strong>'+escape(token[2:-2])+'</strong>')
        elif token.startswith('*'):
            result.append('<em>'+escape(token[1:-1])+'</em>')
        elif token.startswith('__'):
            result.append('<u>'+escape(token[2:-2])+'</u>')
        else:
            result.append(escape(token))
    return ''.join(result)


def number(game):
    m=GAME_CODE.fullmatch(game['code'])
    if not m:
        raise ValueError('Game has an invalid public code: '+str(game['code']))
    return int(m[1])


def game_link(game,direction):
    label='Previous game' if direction=='prev' else 'Next game'
    code=game['code']
    return (f'<a class="step" rel="{direction}" href="{code}.html"><span>{label}</span>'
            f'<strong>{rich(game["title"])}</strong><small>{code}</small></a>')


def prompt_item(item,i,lines,cuttable):
    prompt=rich(item['prompt'])
    if cuttable and ' / ' in item['prompt']:
        left,right=item['prompt'].split(' / ',1)
        prompt=(f'<span class="domino"><span class="half">{rich(left)}</span>'
                '<span class="cut"><span> / </span></span>'
                f'<span class="half">{rich(right)}</span></span>')
    lines_html='<span aria-hidden="true" class="writing-line"></span>'*lines
    return (f'<li><div class="prompt" id="q-{i}">{prompt}</div>'
            f'<div class="response"><label class="sr-only" for="response-{i}">Your response to prompt {i}</label>'
            f'<textarea id="response-{i}" aria-describedby="q-{i}" rows="{lines}" spellcheck="true"></textarea>'
            f'<div class="paper-space" aria-hidden="true">{lines_html}</div><div class="printed-response"></div></div>'
            f'<details class="game-sample"><summary>Sample answer<span class="sr-only"> for prompt {i}</span></summary><p>{rich(item["sample_answer"])}</p></details></li>')


def worksheet(game,previous,following,issues,route):
    code=game['code'];title=rich(game['title'])
    if not game['instructions'].strip() or not game['duration'].strip() or not game['players'].strip():
        raise ValueError('Missing directions, duration or players for '+code)
    if not game['prompts'] or any(not p['prompt'].strip() or not p['sample_answer'].strip() for p in game['prompts']):
        raise ValueError('Missing prompt or sample answer for '+code)
    cuttable='vertical break' in game['instructions'].casefold()
    lines=3 if len(game['prompts'])>=5 else 4
    prompts=''.join(prompt_item(p,i,lines,cuttable) for i,p in enumerate(game['prompts'],1))
    if not game['targets'] or len(set(game['targets']))!=len(game['targets']):
        raise ValueError('Missing or duplicated issue reference for '+code)
    refs=[]
    for issue in game['targets']:
        title_text=issues[issue]['title']
        refs.append(f'<li><a href="../#{escape(issue)}">{rich(title_text)}</a> <code>({escape(issue)})</code></li>')
    nav=(game_link(previous,'prev') if previous else '')+(game_link(following,'next') if following else '')
    house=escape(route,quote=True)
    canonical=escape(urljoin(route,'games/'+code+'.html'),quote=True)
    visible_url=escape(route.split('://',1)[-1].rstrip('/'))
    return (f'<!doctype html>\n<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
      f'<title>{escape(game["title"])} · {code} · The Grammar Logic</title><link rel="canonical" href="{canonical}">'
      '<link rel="stylesheet" href="../activity.css"><link rel="stylesheet" href="../game.css"><script src="../activity.js" defer></script></head><body>'
      '<a class="skip" href="#worksheet">Skip to game</a><div class="screen-bar"><div><nav class="crumbs" aria-label="Breadcrumb">'
      '<a href="../">Grammar Logic</a><a href="../#games">Games</a></nav><button class="print-button" type="button" hidden>Print game</button></div></div>'
      '<main id="worksheet"><article class="sheet game-sheet" aria-labelledby="game-title"><header class="sheet-head"><p class="series-name">The Grammar Logic</p>'
      f'<div class="activity-meta"><span>{rich(game["players"])} · {rich(game["duration"])}</span><code>{code}</code></div><h1 id="game-title">{title}</h1></header>'
      f'<p class="directions">{rich(game["instructions"])}</p><ol class="questions" aria-label="Game prompts">{prompts}</ol>'
      '<section class="game-issues" aria-labelledby="game-topics"><h2 id="game-topics">Related practice</h2> <ul>'+''.join(refs)+'</ul></section>'
      f'<footer class="sheet-footer"><a class="footer-brand" href="{house}"><img src="../grammarlogic-qr.png" width="57" height="57" alt="Scan to open Grammar Logic">'
      f'<span><strong>The Grammar Logic</strong><small>{visible_url}</small></span></a><code>{code}</code></footer></article>'
      f'<div class="after-sheet"><nav class="steps" aria-label="Game sequence">{nav}</nav></div></main></body></html>\n')


def build(public_dir):
    root=Path(public_dir)
    if not (root/'catalog.json').is_file() and (root/'grammarlogic/catalog.json').is_file():
        root=root/'grammarlogic'
    cat=json.loads((root/'catalog.json').read_text(encoding='utf-8'))
    games=sorted((r for r in cat['resources'] if r.get('type')=='game'),key=number)
    if not games or len({r['code'] for r in games})!=len(games):
        raise ValueError('The catalogue must contain games with unique public codes.')
    for dep in ('activity.css','activity.js','grammarlogic-qr.png'):
        if not (root/dep).is_file():
            raise FileNotFoundError(root/dep)
    issue_by_code={issue['code']:issue for issue in cat['issues']}
    route=cat['public_route'].rstrip('/')+'/'
    sheets={}
    for i,g in enumerate(games):
        sheets[g['code']]=worksheet(g,games[i-1] if i else None,games[i+1] if i+1<len(games) else None,issue_by_code,route)
    destination=root/'games'
    destination.mkdir(parents=True,exist_ok=True)
    (root/'game.css').write_text(STYLE,encoding='utf-8',newline='\n')
    for code,sheet in sheets.items():
        (destination/(code+'.html')).write_text(sheet,encoding='utf-8',newline='\n')
    print(f'{len(sheets)} games and {sum(len(g["prompts"]) for g in games)} prompt/answer pairs in {destination}')
    return destination


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('public_directory',type=Path,help='The Grammar Logic public directory or its public parent.')
    build(parser.parse_args().public_directory)
