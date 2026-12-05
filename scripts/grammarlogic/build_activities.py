"""Render the registered Grammar Logic activities as individual static worksheets."""
from argparse import ArgumentParser
from html import escape
from math import ceil
from pathlib import Path
import json
import re

HERE = Path(__file__).resolve().parent
DEFAULT_CATALOGUE = HERE.parents[1] / 'public/grammarlogic/catalog.json'
TOKEN = re.compile(r'(\*\*[^*]+?\*\*|\*[^*]+?\*|(?<!_)__(?!_)[^_]+?__(?!_)|_{3,})')
BRACKET_CUE = re.compile(r'^(.*?)(?:\s+)\[([^\[\]]+)\]$', re.S)
NOTE = re.compile(r'^([\w][\w ’-]{1,43}\b(?:notes?|log|roster|scene|record|card|facts|timeline|schedule|scores?|brief|storyboard|key)):\s+', re.I)
ID = re.compile(r'[A-Za-z0-9.-]+\Z')
METHODS = {'recognition':0,'controlled practice':1,'error repair':2,'independent writing':4}
ACTIONS = {'identify':0,'match':0,'supply':1,'complete':1,'build':1,'repair':2,'revise':2,
           'transform':3,'connect':3,'explain':3,'write independently':4,'edit in context':5,
           'edit a passage':5,'revisit':6}
SENTENCE_ACTION = re.compile(r'\b(rewrit\w*|writ\w*|combin\w*|explain\w*|describ\w*|restat\w*|repor\w*|sentences?|paragraphs?|chang\w*|correc\w*|revis\w*|punctuat\w*|transform\w*|repa\w*)\b',re.I)
CHOICE_ACTION = re.compile(r'^(?:circle|choose|select|match|label|underline|identify|fill|complete)\b',re.I)


def inline(value):
    parts=[]
    for token in TOKEN.split(value or ''):
        if not token: continue
        if token.startswith('**'):
            parts.append('<strong>'+inline(token[2:-2])+'</strong>')
        elif token.startswith('*'):
            parts.append('<em>'+inline(token[1:-1])+'</em>')
        elif token.startswith('___'):
            # Never use a run of underscores as the accessible name of a blank.
            parts.append('<span class="blank"><span class="sr-only">blank</span></span>')
        elif token.startswith('__'):
            parts.append('<u>'+inline(token[2:-2])+'</u>')
        else:
            parts.append(escape(token,quote=False))
    return ''.join(parts)


def item_text(value):
    cue=''
    match=BRACKET_CUE.match(value)
    if match and '/' not in match[2]:
        value=match[1]
        cue='<span class="cue">'+inline(match[2])+'</span>'
    label=NOTE.match(value)
    if label:
        prompt='<strong class="fact-lead">'+inline(label[1])+':</strong> '+inline(value[label.end():])
    else:
        prompt=inline(value)
    return prompt+cue


def method(activity, section):
    action=activity['action'].casefold()
    if action in ACTIONS: return ACTIONS[action]
    if action!='book exercise':
        return max((v for k,v in ACTIONS.items() if k in action),default=3)
    if section and section.get('kind') in METHODS: return METHODS[section['kind']]
    instruction=activity['directions'].strip().lower()
    if re.match(r'^(circle|choose|underline|identify|mark|match)',instruction): return 0
    if re.match(r'^(fill|complete|supply|insert)',instruction): return 1
    if re.match(r'^(correct|repair|edit|punctuate)',instruction): return 2
    if re.match(r'^(change|make|transform|combine|turn|rewrite)',instruction): return 3
    if re.match(r'^(write|describe|give|compose|create|tell)',instruction): return 4
    return {'A':0,'B':1,'C':2,'D':4,'E':4}.get(activity['id'].rsplit('-',1)[-1],3)


def concept_order(title, linked_lessons, case=False):
    title=title.lower()
    if re.search(r'(starting diagnostic|initial check)',title): return -1
    if case: return 5
    if re.search(r'\b(reviews?|final|mixed|editing across)\b',title): return 5
    if re.search(r'\b(inversion|restrictive|clefts?|nested|postponed|complex subjects|relative reference|only one|reported|embedded|question tags|indirect|regret|counterfactual)\b',title): return 3
    if re.search(r'\b(relative|quantities|amounts?|measurement|agreement in a long|hidden|delayed|interruption|perfect continuous)\b',title): return 2
    kinds=[l.get('strand') for l in linked_lessons]
    if kinds and all(k in ('Building Sentences','Polish') for k in kinds): return 2
    return 1


def lesson_level(lessons):
    ranks={'foundational':0,'foundational to advanced':1,'intermediate':1,'intermediate to advanced':2}
    return min((ranks.get(row.get('level'),1) for row in lessons),default=1)


def family_orders(catalogue):
    lessons={l['code']:l for l in catalogue['lessons']}
    stages={c:(n+1,order,s) for n,s in enumerate(catalogue['progression']) for order,c in enumerate(s['issues'])}
    by_unit={}; sections={}; families={}
    for n,u in enumerate(catalogue['units']):
        family='unit/'+u['id']
        linked=[lessons[c] for c in u.get('lessons',[])]
        families[family]=(concept_order(u['title'],linked),lesson_level(linked),n)
        for pos,aid in enumerate(u['activities']):
            by_unit[aid]=(family,pos)
        if u.get('review'): by_unit[u['review']]=(family,len(u['activities']))
    for n,l in enumerate(catalogue['lessons']):
        family='book/'+l['code']
        # A book lesson is a family. Keep its controlled work beside its own writing task.
        families[family]=(concept_order(l['title'],[l]),lesson_level([l]),len(catalogue['units'])+n)
        for pos,s in enumerate(l['sections']):
            if aid:=s.get('activity'):
                sections[aid]=(s,family,pos)
    order={}
    for n,a in enumerate(catalogue['activities']):
        aid=a['id']; s,family,pos=sections.get(aid,(None,None,0))
        if aid in by_unit:
            family,pos=by_unit[aid]
        if family is None:
            family='activity/'+aid
            families[family]=(5 if a['series']!='Mixed editing' else 6,1,n+len(families))
        concept,level,group_index=families[family]
        issue=a['issues'][0]; stage,issue_no,_=stages[issue]
        action=method(a,s)
        # A spaced revisit follows the various forms of initial practice in this issue.
        order[aid]=(stage,issue_no,action==6,concept,level,group_index,action,pos,n)
    return sorted(catalogue['activities'],key=lambda a:order[a['id']]),stages,lessons


def response_rows(a,section):
    n=len(a['items']); action=method(a,section)
    long=re.search(r'\b(paragraph|passage|story|four sentences|five sentences|six sentences|account)\b',a['directions']+' '+' '.join(a['items']),re.I)
    given=a.get('lines',0)
    if n==1:
        desired=max(3,given)
        if action>=2 or SENTENCE_ACTION.search(a['directions']+' '+a['items'][0]): desired=max(desired,6)
        if long: desired=max(desired,9)
    elif n==2:
        desired=4 if action>=2 else 2
        if long: desired=max(desired,5)
    elif n<=4:
        desired=3 if action>=2 or SENTENCE_ACTION.search(a['directions']) else 2
    elif n<=6:
        desired=2
    else:
        desired=1 if CHOICE_ACTION.match(a['directions']) or action<2 else 2
    effective_rows=ceil(len(a['title'])/40)+sum(ceil(len(q)/79) for q in a['items'])
    if a['rule']:effective_rows+=ceil(len(a['rule'])/83)+1
    if a['model']:effective_rows+=ceil(len(a['model'])/83)+1
    if a['directions']:effective_rows+=ceil(len(a['directions'])/83)
    budget=max(n,int((625-effective_rows*15-n*6)/17.5))
    total=min(max(n,desired*n,given),budget)
    return [total//n+(i<total%n) for i in range(n)]


def link(url,text,attrs=''):
    return '<a href="'+escape(url,quote=True)+'"'+attrs+'>'+escape(text)+'</a>'


def lesson_refs(a,issue,lessons):
    codes=list(a['lessons'])
    if not codes:
        # Unassigned source links are issue-level suggestions, never attributed to the activity.
        nearby=[lessons[c] for c in issue['resources'] if c in lessons and lessons[c].get('type')=='lesson' and lessons[c].get('reader_url')]
        for book in ('GL1','GL2'):
            if l:=next((l for l in nearby if l['bookId']==book),None): codes.append(l['code'])
    if not codes: return ''
    rows=[]
    for code in codes:
        l=lessons[code]
        if not l.get('reader_url'): continue
        rows.append('<li>'+link('../'+l['reader_url'],l['code']+' · '+l['title'])+'</li>')
    return '<nav class="book-links" aria-label="Book lessons"><h2>'+('Book lessons' if a['lessons'] else 'Related book lessons')+'</h2><ul>'+''.join(rows)+'</ul></nav>' if rows else ''


def next_link(a,relation):
    word='Previous' if relation=='prev' else 'Next'
    return '<a class="step" rel="'+relation+'" href="'+a['id']+'.html"><span>'+word+' activity</span><strong>'+inline(a['title'])+'</strong><small>'+escape(a['id'])+'</small></a>'


def render(a,previous,following,issues,stages,lessons,section):
    aid=a['id']; issue=issues[a['issues'][0]]; stage_no,_,stage=stages[issue['code']]
    stage_text='Stage '+str(stage_no)+' · '+stage['title']
    title=a['title']
    title_text=re.sub(r'\*|(?<!_)__(?!_)','',title)
    crumb='<nav class="crumbs" aria-label="Breadcrumb">'+link('../','Grammar Logic')+link('../#'+stage['id'],stage_text)+link('../#'+issue['code'],issue['title'])+'</nav>'
    meta='<div class="activity-meta"><span>'+inline(a['action'])+'</span><code>'+escape(aid)+'</code></div>'
    notes=[]
    for kind,txt in [('Rule',a['rule']),('Example',a['model'])]:
        if txt:notes.append('<div><dt>'+kind+'</dt><dd>'+inline(txt)+'</dd></div>')
    rule='<dl class="guidance">'+''.join(notes)+'</dl>' if notes else ''
    directions='<p class="directions">'+inline(a['directions'])+'</p>' if a['directions'] else ''
    rows=response_rows(a,section)
    parts=[]
    for i,(s,lines) in enumerate(zip(a['items'],rows),1):
        lines_html='<span aria-hidden="true" class="writing-line"></span>'*lines
        parts.append(f'<li><div class="prompt" id="q-{i}">{item_text(s)}</div><div class="response">'+
                     f'<label class="sr-only" for="a-{i}">Your response to item {i}</label>'+
                     f'<textarea id="a-{i}" aria-describedby="q-{i}" spellcheck="true" rows="{lines}"></textarea>'+
                     f'<div class="paper-space" aria-hidden="true">{lines_html}</div><div class="printed-response"></div></div></li>')
    references=lesson_refs(a,issue,lessons)
    steps='<nav class="steps" aria-label="Activity sequence">'+(next_link(previous,'prev') if previous else '')+(next_link(following,'next') if following else '')+'</nav>'
    footer='<footer class="sheet-footer"><a class="footer-brand" href="https://seminarschools.com/grammarlogic/"><img src="../grammarlogic-qr.png" width="57" height="57" alt="Scan to open Grammar Logic"><span><strong>The Grammar Logic</strong><small>seminarschools.com/grammarlogic</small></span></a><code>'+escape(aid)+'</code></footer>'
    return ('<!doctype html>\n<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+
      escape(title_text+' · '+aid+' · The Grammar Logic')+'</title><meta name="description" content="'+escape(title_text+' — '+a['action']+'. A printable Seminar Schools grammar activity.',quote=True)+'">'+
      '<link rel="canonical" href="https://seminarschools.com/grammarlogic/practice/'+aid+'.html"><link rel="stylesheet" href="../activity.css"><script src="../activity.js" defer></script><link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=20260814-reader-word-integrity" data-site-wide-type-zoom="20260814-reader-word-integrity"></head><body data-front-facing="general-audience">'+
      '<a class="skip" href="#worksheet">Skip to activity</a><div class="screen-bar"><div>'+crumb+'<button class="print-button" type="button" hidden>Print activity</button></div></div>'+
      '<main id="worksheet"><article class="sheet'+(' dense' if len(parts)>=7 else '')+'" aria-labelledby="activity-title"><header class="sheet-head">'+
      '<p class="series-name">The Grammar Logic</p>'+meta+'<h1 id="activity-title">'+inline(title)+'</h1></header>'+rule+directions+
      '<ol class="questions" aria-label="Activity items">'+''.join(parts)+'</ol>'+footer+'</article><div class="after-sheet">'+references+steps+'</div></main></body></html>\n')


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--catalogue',type=Path,default=DEFAULT_CATALOGUE)
    parser.add_argument('--output',type=Path,default=HERE)
    args=parser.parse_args()
    c=json.loads(args.catalogue.read_text(encoding='utf-8'))
    ordered,stages,lessons=family_orders(c)
    issues={r['code']:r for r in c['issues']}
    sects={s['activity']:s for l in c['lessons'] for s in l['sections'] if s.get('activity')}
    destination=args.output/'practice';destination.mkdir(parents=True,exist_ok=True)
    ids=[a['id'] for a in ordered]
    assert len(ids)==len(set(ids))==len(c['activities'])
    for i,a in enumerate(ordered):
        aid=a['id']
        if not ID.fullmatch(aid) or a['reader_url']!='practice/'+aid+'.html': raise ValueError(aid)
        if not a['items']: raise ValueError('No items: '+aid)
        html=render(a,ordered[i-1] if i else None,ordered[i+1] if i+1<len(ids) else None,issues,stages,lessons,sects.get(aid))
        (destination/(aid+'.html')).write_text(html,encoding='utf-8',newline='\n')
    if {f.stem for f in destination.glob('*.html')}!=set(ids): raise ValueError('Unexpected files in practice output')
    print(f'{len(ids)} linked worksheets, {sum(len(a["items"]) for a in ordered)} prompts, {len(issues)} catalogue issues.')

if __name__=='__main__': main()
