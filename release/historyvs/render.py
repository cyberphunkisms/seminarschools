"""Render History vs. in the existing Seminar Schools lesson shell."""
from bs4 import BeautifulSoup
from hashlib import sha256
from html import escape as e
import json,re

ROOT='https://seminarschools.com'
SERIES='History vs.'
def soup(s): return BeautifulSoup(s,'html.parser')
def path(n): return f'/modules/{n}/'
def slug(r):return '/modules/history/history-vs-'+re.sub('[^a-z0-9]+','-',r['name'].lower()).strip('-')+'/'
def link(u,label):return f'<a href="{e(u)}" rel="noopener noreferrer" target="_blank">{e(label)}</a>'
def row(r):
    n=r['n']
    alt={274:'Ramses Ramesses the Great Pharaoh Egypt',277:'Caesar Octavian',279:'Timur',282:'Catherine II',285:'Napoleon',288:'psychoanalysis'}.get(n,'')
    skills=['Argument and evidence','Comparing sources',r['skill']]
    name=SERIES+' '+r['name']
    text=' '.join([str(n),name,'History vs TED-Ed History',alt,r['focus'],r['title'],r['context'],r['sourceTitle'],*skills])
    return dict(kind='Lesson',title=name+' · '+r['title'],url=path(n),info=r['focus'],words=text,
        related=[],subject='history',track='historyvs',code=str(n),skills=skills,flagged=False)
def downloads(n):
    return '<div class="study-downloads">'+''.join(f'<a href="{path(n)}{label.lower()}.pdf" aria-label="{label} PDF for lesson {n}">{label} PDF</a>' for label in ['Worksheet','Lesson'])+'</div>'
def card(r):
    n=r['n'];data=row(r)
    return f"""<li id="module-{n}" data-code="{n}" data-kind="numbered" data-lesson-entry="{n}" data-study-entry="{n}" data-shelf="History vs." data-series="historyvs" data-track="historyvs" data-subject="history" data-skills="{e('|'.join(data['skills']))}" data-words="{e(data['words'])}">
<article class="study-card"><p class="study-meta"><span class="study-code">{n}</span> · History vs. {e(r['name'])}<span data-state-name=""></span></p>
<h3 class="study-card-title"><a href="{path(n)}">{e(r['title'])}</a></h3><p>{e(r['focus'])}</p>
<p class="study-meta">TED-Ed · {e(r['skill'])}</p><p class="study-matches" data-study-match="" hidden=""></p>{downloads(n)}</article></li>"""
def neighbour(a,target):
    prev=a.has_attr('data-prev')
    a.clear();a.attrs={'data-prev' if prev else 'data-next':'','data-target':'','data-alt':''}
    if not target:
        a['hidden']='';return
    n,title=target
    a['href']=path(n)
    a['data-alt']=a['data-target']=json.dumps([str(n),path(n),title,False],ensure_ascii=False)
    a.string=('Previous' if prev else 'Next')+' · '+str(n)+' · '+title

def render(template,r,previous,following,epigraph):
    n=r['n'];url=path(n);h=soup(template);video=r['video']
    film='https://www.youtube.com/watch?v='+video
    name='History vs. '+r['name']
    h.title.string=r['title']+' | '+name+' | Seminar Schools'
    h.select_one('link[rel=canonical]')['href']=ROOT+url
    h.select_one('meta[name=description]')['content']=r['focus']
    for el in h.select('script[src*="pilot-"],script[src*="self-review"],meta[name="seminar-self-review"],script[src*="classroom.js"]'):el.decompose()
    for el in h.select('link[href^="../"],script[src^="../"]'):
        key='src' if el.name=='script' else 'href'
        el[key]='/modules/'+el[key][3:]
    h.body['data-module-id']=str(n)
    h.body['data-module-title']=r['title']
    h.body['data-geometry-key']=url
    h.body['data-geometry-seed']=sha256(url.encode()).hexdigest()[:16]
    h.select_one('.ss-label').string=f'Lesson {n}  /  {name}'
    h.h1.string=r['title']
    h.select_one('.seminar-question').string=r['focus']
    brief=h.select_one('.ss-brief')
    brief.p.string=r['context']
    brief.p.insert_after(soup('<p>'+e(r['watch'])+'</p>'))
    go=brief.select_one('a.ss-go')
    go['href']=film;go.string='Watch on YouTube'
    go.insert_after(soup(' '+link(r['ted'],'Open TED-Ed lesson')))
    pic=h.select_one('.lesson-visual')
    pic.a['href']=film;pic.img['src']='https://i.ytimg.com/vi/'+video+'/hqdefault.jpg'
    pic.img['alt']='Watch TED-Ed’s '+name
    pic.figcaption.clear()
    pic.figcaption.append(soup(e(name)+' · '+link(r['ted'],'TED-Ed')))
    quick=h.select_one('.ss-response');quick['data-exercise']=str(n)
    quick.p.string=r['task'];quick.details.p.string=r['check']
    work=h.select_one('#workshop')
    work['data-code']=str(n);work.select_one('.eyeline small').string=f'Lesson {n}  /  {r["skill"]}'
    work.select_one('.orientation').string=r['focus']
    work.select_one('.intro .route').replace_with(soup('<div class="route"><a href="#lesson-start">Review the video</a><a href="#practice-2">Read the second source</a></div>'))
    evidence=link(r['source'],r['sourceTitle'])+' · '+e(r['publisher'])
    for j,(q,hint) in enumerate(r['questions']):
        stage=work.select_one('#practice-'+str(j+1))
        stage.summary.string=str(j+1)+'   '+['Weigh the argument','Check another source','Test your reasoning'][j]
        stage.select_one('.focus-task').string=q
        if j==1:
            stage.summary.insert_after(soup(f'<p data-include="">{evidence}</p><p data-include="">{e(r["guide"])}</p>'))
        for x in stage.select('details:not(.solution)'):x.decompose()
        stage.select_one('.focus-task').insert_after(soup(f'<details data-hint=""><summary>Hint</summary><p data-include="">{e(hint)}</p></details>'))
    last=work.select_one('#practice-3')
    last.select_one('[data-go]').string='Write your verdict'
    last.select_one('[data-second-note] b').string='My reasoning  '
    final=last.select_one('.solution')
    del final['data-hint']
    final.summary.string='Your verdict'
    final.p.string=r['final']
    form=last.select_one('[data-draft=reflection]').parent.extract()
    form.span.string='My verdict on '+r['name']
    form.textarea['rows']='6'
    final.append(form)
    final.append(soup('<details data-hint=""><summary>Check your verdict</summary><p data-include="">'+e(r['criteria'])+'</p></details>'))
    last.select_one('.route').replace_with(soup('<div class="route"><a href="#more-practice">Sources and worksheets</a></div>'))
    h.select_one('#more-practice').replace_with(soup(f"""<details class="ss-extra" id="more-practice"><summary>Notes and worksheets</summary>
<p>{e(r['skill'])} · {e(name)}</p>{downloads(n)}
<h2>Sources</h2><ul><li>{link(r['ted'],name)} · TED-Ed · {link(film,'YouTube')}</li><li>{evidence}</li></ul>
<p><a href="/modules/history/?series=historyvs">All 18 History vs. lessons</a></p></details>"""))
    neighbour(h.select_one('[data-prev]'),previous);neighbour(h.select_one('[data-next]'),following)
    h.select_one('figure.study-epigraph').replace_with(soup(epigraph))
    qr=h.select_one('footer img');qr.parent['href']=ROOT+url;qr['alt']=f'Open lesson {n}';qr['src']=f'/modules/assets/qr/module-{n}.png'
    out=str(h)
    assert 'Vikings' not in out and 'Ragnar' not in out and 'ZXHTcAJstuo' not in out
    return out
