"""Add a shared practice route to the existing lessons and their alternate addresses."""
from pathlib import Path
from collections import Counter,defaultdict
from html import escape as esc
from hashlib import sha256
from urllib.parse import quote_plus
import datetime,json,re,sys
from bs4 import BeautifulSoup
import paper
from topics import paths,connections,COMEDY

HERE=Path(__file__).resolve().parent
REVISIONS={}
for corrections in sorted(HERE.glob('edits_*.json')):
    REVISIONS.update(json.loads(corrections.read_bytes()))
def read(f):return json.loads(f.read_bytes())
def dump(d):return json.dumps(d,ensure_ascii=False,indent=2)+'\n'
def digest(b):return sha256(b).hexdigest()
def html(s):return BeautifulSoup(s,'html.parser')
def write(p,s):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(s,encoding='utf-8')
def link(url,title,attr=''):
    return f'<a href="{esc(url)}" {attr}>{esc(title)}</a>'
def pdf(k):
    return link('/modules/assets/practice/'+k+'.pdf','Practice PDF',f'class="practice-pdf" aria-label="Practice PDF for lesson {k}"')
def topic(name,route='/modules/'):
    return route+'?topic='+quote_plus(name)+'#catalogue'
def label(k):
    return 'Lesson '+k if k.isdigit() else k
def audio(k,i):
    if k!='226' or i not in [2,6]:return ''
    lines={2:['A large debt','A subtle change','Comb your hair','Phone number','The plumber called'],
           6:['One crumb','Pay by debit','My hand feels numb','A photo album']}[i]
    return '<div class="sound-keys">'+''.join(f'<button type="button" data-say="{esc(line)}" hidden>Hear phrase {n}</button>' for n,line in enumerate(lines,1))+'</div>'
def exercise(k,data,row):
    n=len(data['tasks'])
    items=[]
    for j,(heading,prompt,check) in enumerate(data['tasks'],1):
        opened=' open' if j==1 else ''
        cue='Reader’s lines and check' if k=='226' and j in (2,6) else 'Check your work'
        items.append(f'''<details id="exercise-{j}" class="lesson-step"{opened}>
          <summary><span>{j:02d}</span>{esc(heading)}</summary>
          <label for="attempt-{j}">{esc(prompt)}</label>{audio(k,j)}
          <textarea id="attempt-{j}" rows="3" spellcheck="true" autocomplete="off"></textarea>
          <details class="practice-check"><summary>{cue}</summary><p>{esc(check)}</p></details>
          </details>''')
    timing='Allow 15 minutes for exercises 1, 3 and 6. Add the listening and partner work for a longer class.' if k=='226' else (
        'Allow 20 minutes. Read the source for five, compare evidence for ten and use the last five for your verdict.' if row['track']=='historyvs' else
        'Allow 15 minutes for the example, the first two exercises and the final challenge. Use the remaining exercises for a second round.' if row['subject']=='esl' else
        'Allow 20 minutes for the example, the first two exercises and the final challenge. Use the remaining exercises to develop your answer.')
    if k=='225':timing='Start with Rome in 1 and 2 or Zulu in 3 and 4. Use 5 and 6 for the comparison.'
    more=''
    if k=='226':
        more='<p>Listen to '+', '.join(link('https://dictionary.cambridge.org/pronunciation/english/'+w,w)for w in ['debt','doubt','subtle','obvious','number'])+' in the Cambridge Dictionary.</p>'
    if k=='278':more='<p>'+link('https://video.afe.easia.columbia.edu/teaching-guides/chinas-place-in-global-history-1350-1550-teaching-guide/','Columbia University · Dadu and the Mongol capital')+'</p>'
    if k=='107':more='<p>'+link('https://www.postmagazine.com/publications/2023/september-october-2023/reservation-dogs-editors-patrick-tuck-varun-viswanath-cut-hulus-third-season/','Post Magazine · The editors on sound in Reservation Dogs')+'</p>'
    outside=''
    for source,url,page,instruction in data['pdf']:
        att='target="_blank" rel="noopener noreferrer"'
        outside+='<p>'+link(url.split('#')[0]+'#page='+str(page),source+' · PDF, page '+str(page),att)+'</p><p>'+esc(instruction)+'</p>'
    if k=='225':more+=link('/modules/rome-zulu/worksheets','Printable comparison')
    return f'''<section class="practice-set" id="practice-set" aria-labelledby="practice-name">
    <p class="practice-label">{n} exercises · {esc(label(k))}</p>
    <h2 id="practice-name">{esc(data['topic'])}</h2><p>{esc(data['intro'])}</p>
    <p class="practice-plan">{esc(timing)}</p>
    <div class="practice-links">{pdf(k)}<a href="#practice-files">More worksheets</a>
    <a href="#exercise-{n}">Final challenge</a><a href="#related-practice">Related lessons</a></div>
    {more}
    {''.join(items)}
    <div class="practice-actions" hidden><button type="button" data-export-set>Download all answers</button>
    <button type="button" data-open-set>Open all exercises</button><button type="button" data-clear-set>Clear practice responses</button></div>
    <p class="practice-status" role="status">Answers save in this browser when storage is available.</p>
    <div class="practice-files" id="practice-files"><p class="practice-label">Additional worksheets</p>{outside}</div>
    </section>'''
def crosslinks(k,paths,edges,rows,data):
    neighbours=[]
    for target,reason in edges[k].items():
        r=rows[target]
        attr=' data-strong-neighbour=""' if r['flagged'] else ''
        title=label(target)+' · '+data[target]['topic']
        if r['flagged']:title+=' · Strong language'
        item=link(r['url']+'#practice-set',title)
        if reason:item+='<span>'+esc(reason)+'</span>'
        neighbours.append('<li'+attr+'>'+item+'</li>')
    group=paths[k]
    others=link(topic(group),group)
    if k.isdigit() and int(k) in COMEDY:others+=' '+link(topic('Comedy'),'All comedy')
    return f'''<aside class="practice-trail" id="related-practice" aria-label="Related lessons">
    <p class="practice-label">Related lessons</p><nav class="topic-links">{others}</nav><ul>{''.join(neighbours)}</ul></aside>'''

def catalogue(h,route,rows,data,paths):
    form=h.select_one('form[data-study-filter]');region=h.select_one('[data-study-results]')
    select=form.select_one('select[name=topic]')
    cards=region.select('li[data-study-entry]')
    byid={li['data-code']:li for li in cards}
    assert len(cards)==len(byid) and set(byid)<=set(rows),route
    groups=defaultdict(list)
    for k,p in paths.items():
        if k in byid:groups[p].append(k)
    options=list(groups)
    hascomedy=any(k.isdigit() and int(k) in COMEDY for k in byid)
    if hascomedy:options.insert(0,'Comedy')
    prior={o.get('value')for o in select.select('option')}
    for opt in reversed(options):
        if opt not in prior:select.insert(1,html(f'<option value="{esc(opt)}">{esc(opt)}</option>'))
    for k,li in byid.items():
        entry=data[k]
        li['data-skills']='|'.join(dict.fromkeys(li.get('data-skills','').split('|')+rows[k]['skills']))
        li['data-words']+=' '+' '.join([entry['topic'],entry['intro'],paths[k]]+(['Comedy'] if k.isdigit() and int(k) in COMEDY else []))
        if rows[k]['flagged']:li['data-strong']=''
        title=li.select_one('h3')
        if k=='1':
            title.a.string=rows[k]['title'].removeprefix('Ran · ')
            intro=title.find_next_sibling('p')
            if intro:intro.string='Hidetora breaks one arrow. Saburo breaks the bundle. Which part of the father’s argument survives?'
        title.insert_after(html('<p class="practice-topic">'+esc(entry['topic'])+'</p>'))
        downloads=li.select_one('.study-downloads,.study-links')
        if not downloads:
            downloads=h.new_tag('div',attrs={'class':'study-downloads'})
            (li.article or li).append(downloads)
        downloads.insert(0,html(pdf(k)))
    if any(k.isdigit() for k in byid):
        old=region.select('[data-study-group]')
        ids={g.get('id'):g.select_one('[data-study-entry]')['data-code'] for g in old if g.get('id') and g.select_one('[data-study-entry]')}
        for card in cards:card.extract()
        for g in old:g.decompose()
        for i,(name,keys) in enumerate(groups.items()):
            section=html(f'<section class="study-group" data-study-group="" id="path-{i+1}"><h3>{esc(name)} <span class="study-count" data-study-count="">{len(keys)} lesson{"s" if len(keys)>1 else ""}</span></h3><ul class="study-grid"></ul></section>').section
            for key in keys:
                li=byid[key]
                for alias,first in ids.items():
                    if first==key:li.insert(0,html(f'<span id="{esc(alias)}"></span>'))
                section.ul.append(li)
            region.append(section)
    if len(byid)==365:
        lead=h.select_one('.study-lead')
        if route=='/modules/' and lead:lead.string='365 lessons across 12 subjects. Browse 287 numbered lessons and 78 geography workbooks.'
    if len(byid)==136:assert sum(rows[k]['subject']=='esl' for k in byid)==136
    pins=[]
    for name in options:
        attr='data-topic-name="'+esc(name)+'"'
        if name=='Comedy':attr+=' class="practice-pdf"'
        if name=='Slang and register':attr+=' data-sensitive=""'
        pins.append(link(topic(name,route),name,attr))
    if len(byid)==365:
        first=['Comedy','Sounds and spelling','Historical evidence and reputation','Image, sound and editing','Water, energy and waste']
        pins=[pins[options.index(name)] for name in first]+[pin for name,pin in zip(options,pins) if name not in first]
    count=5 if len(pins)>6 else len(pins)
    head=''.join(pins[:count])
    more='<details><summary>More topics</summary><div class="topic-links">'+''.join(pins[count:])+'</div></details>' if count<len(pins) else ''
    if len(pins)>1:
        form.insert_before(html(f'<nav class="topic-list" aria-label="Browse by topic"><div class="topic-links">{head}</div>{more}</nav>'))
    assert len(region.select('[data-study-entry]'))==len(byid)
    return len(byid)

# Keep the reading route grounded in what is shown. Hypotheticals belong in the application.
READINGS={
    '95':(None,'Pepa recalls Bruno saying it looked like rain before her wedding. Félix describes the storm that followed. At the end, several relatives sing over one another. Does the number of voices tell you who caused the rain?'),
    '105':(None,'Ewan votes to keep Logan. Datu asks to wait. Logan insists on proceeding and Datu votes to keep him. What can the order of these events tell you about Datu’s reasons?'),
    '107':('At a boarding school, a young girl asks a question in Kiowa about the food. A nun approaches. The sound puts us close to the girl’s experience. Listen to the nun’s tone and the clarity of her words.', 'The nun shouts. The girl keeps her head down. The script specifies a demand to speak English. Compare what a reader of the script can know with what the girl could understand from the sound and movement.'),
    '115':('Zuko apologizes repeatedly to his uncle Iroh. He says he is ashamed and starts to say he does not know how to make amends. What might Iroh want to hear before answering?', 'Iroh draws Zuko into a hug before he can finish. Zuko had expected anger. Iroh describes sadness and fear that Zuko had lost his way. How does that change your reading of the hug?'),
    '129':(None,'Colm tells Pádraic he no longer likes him. Pádraic tries to make sense of the change. What does the pause before his reply leave unsettled?'),
    '135':(None,'Marji challenges the teacher’s account of political imprisonment by telling the class what happened to her uncle. She then compares figures for two periods. Which claim could a single case overturn, and which would need evidence about the whole country?')
}
CASES={
    '12':('A museum has a ship’s register listing people by number and a survivor’s account of separation during the voyage. Draft two sentences for the display. Name a question the register alone cannot answer.','The register records a count. The account describes separation as one person experienced it. A total alone cannot tell us which relatives were separated.'),
    '15':('An archive labels a signed form “Family chose to send child away.” A witness describes threats made before the signing. Rewrite the label so readers can tell what each record establishes.','A parent signed the form. A witness reports threats before the signing. The form records a signature and leaves the circumstances of consent unresolved.'),
    '59':('A reporter learns that one family can buy food when a neighbour accompanies them. The headline reads “Families free to shop again.” What question should the editor ask before publishing it?','Can a family leave to buy food if no neighbour agrees to go? The report describes a way around a restriction for one household.'),
    '105':('A supervisor who assigns shifts asks for a show of hands on a new rota. A worker requests more time. How could the chair protect that worker’s chance to raise an objection?','Give everyone time to submit concerns privately before collecting anonymous ballots. A changed result would still leave individual motives unknown.'),
    '118':('A caregiver worries that moving a child would separate him from a trusted adult. A report paraphrases this as a denial of possible harm. Correct the report and identify the question that remains open.','The caregiver described a risk of moving the child. That concern leaves the allegation unresolved. What would protect the child while the report is investigated?'),
    '124':('An official defends detention without a hearing by asking whether the reporter wants public order. Write a follow-up that accepts the stated aim and asks for evidence about this particular measure.','Which alternatives did you examine, and what evidence convinced you that a hearing would prevent you from maintaining order?')
}
def rename(raw):
    return raw.replace('Does a deeper well mean water is closer?', 'How should Jacob choose a site for a well?')

def clean(raw,k):
    for src,revision in REVISIONS.get(k,[]):
        raw=raw.replace(src,revision)
    raw=re.sub(r'\s*·\s*\d+ response boxes','',raw).replace(' (LD)','')
    raw=re.sub(r'Module '+k+r' · ([^<]+?) · Student lesson',r'Lesson '+k+r' · \1',raw)
    for a,b in [('recognise','recognize'),('organiser','organizer'),('realise','realize'),('judgement','judgment'),('pupil','student'),('towards','toward')]:
        raw=re.sub(r'(?<![\w/\-])'+a+r'(?=s?\b|d\b)(?![-/])',b,raw)
    if k=='1':
        raw=raw.replace('Can a father prove that his sons will be stronger together by trying to snap a bundle of arrows?', 'Hidetora breaks one arrow. When his son Saburo breaks the bundle, what happens to the argument for unity?')
        raw=raw.replace('the son in blue','Saburo, the son in blue',1).replace('the blue prince','Saburo').replace('the scene upload','the scene').replace('Ran scene upload','Ran')
    if k=='167':
        raw=raw.replace('Watch the end of the video. Pause on the final image and listen to the last words. Who do you think the video is speaking to?', 'Watch the last complete moment in this upload. Describe the last image and words you can identify. If the clip ends abruptly, label your own ending as a proposal. Who could act on it?')
    if k=='115':
        raw=raw.replace('explaining why he hurt Iroh','trying to make amends')
    return raw

def lesson(raw,k,data,rows,groups,edges):
    h=html(rename(clean(raw,k)))
    info=data[k];w=h.select_one('#workshop')
    assert w['data-code']==k
    for old in h.select('figure.study-epigraph,.parallel-lessons'):old.decompose()
    if k in READINGS:
        for sel,replacement in zip(['.ss-cues>p','#scene-later p'],READINGS[k]):
            if not replacement or not h.select_one(sel):continue
            old=h.select_one(sel).get_text(strip=True)
            for node in h.find_all(string=old):node.replace_with(replacement)
    if k in CASES:
        for sel,txt in zip(['.focus-task','.solution p'],CASES[k]):
            w.select_one('#practice-3 '+sel).string=txt
    if k=='217':
        h.select_one('.ss-intro').insert_before(html('<p class="lesson-caution"><strong>Before viewing</strong> · Neighbours depicts violence against adults and children. You can use the written practice set without playing the film.</p>'))
    if k=='124':
        for node in h.find_all(string=re.compile('use of force against people in Algeria')):
            node.replace_with(node.replace('use of force against people in Algeria','use of torture in Algeria'))
    if k=='105':
        h.select_one('#quick-response p').string='Datu asks for time before voting. As chair, how would you handle that request? Explain which pressure a delay could reduce and which a secret ballot could reduce.'
    if k.isdigit() and 68<=int(k)<=135 and k not in ('71','73'):
        if h.select_one('#q1'):
            h.select_one('label[for=q1]').insert_before(html('<p>Exercises 1 to 3 share your answers with the practice set above.</p>'))
        for i,(title,prompt,check) in enumerate(info['tasks'][:3],1):
            lab=h.select_one(f'label[for=q{i}]')
            if not lab:continue
            lab.string=f'{i}. {prompt}'
            h.select_one(f'#q{i}')['data-shared-attempt']=str(i)
            note=h.select_one(f'[data-note-for=q{i}]')
            if note:note.find_previous_sibling('dt').string=title
    if k=='225':
        h.select_one('.lesson-steps').append(html(link('/modules/rome-zulu/worksheets','Printable comparison')))
    steps=h.select_one('.lesson-steps')
    steps.select_one('[href="#workshop"]').insert_before(html('<a href="#practice-set">Practice set</a>'+pdf(k)))
    steps.select_one('[href="#workshop"]').string='Guided review'
    if w.select_one('#ws-heading'):w.select_one('#ws-heading').string='Guided review'
    w.insert_before(html(exercise(k,info,rows[k])))
    w.insert_after(html(crosslinks(k,groups,edges,rows,data)))
    assert len(h.select('#practice-set .lesson-step'))==len(info['tasks'])
    assert h.select_one('[data-written]') and h.select_one('[data-mark-lesson]')
    return str(h)

def publish(site):
    data={}
    for file in ['films','scenes','songs','ted','comedy','geography']:
        part=read(HERE/(file+'.json'))
        assert not set(data)&set(part)
        data.update(part)
    idx=site/'js/teaching-index.json';index=read(idx)
    index=json.loads(rename(dump(index)))
    rows={r['code']:r for r in index if r['kind']=='Lesson'}
    assert len(rows)==365 and set(rows)==set(data),set(rows)^set(data)
    assert sum(r['subject']=='esl' for r in rows.values())==136
    assert rows['262']['flagged']
    resources=site/'modules/assets'
    # The longer scene notes and the practice set share one response to each question.
    steps=resources/'study-steps.js'
    write(steps,steps.read_text().replace("if (el.id==='copy-text'", "if (el.hasAttribute('data-shared-attempt')) continue;\n      if (el.id==='copy-text'"))

    assets=[]
    for name in ['practice.css','practice.js']:
        path=resources/name
        write(path,(HERE/name).read_text())
        assets.append(str(path.relative_to(site)))
    css,js=['/'+key+'?v='+digest((site/key).read_bytes())[:12] for key in assets]
    tags=f'<link href="{css}" rel="stylesheet"/><script src="{js}" defer=""></script>'
    catalogues={};routes=defaultdict(list)
    for f in list((site/'modules').rglob('index.html'))+[site/'teaching/index.html']:
        raw=f.read_text()
        if 'id="workshop"' in raw:
            m=re.search('<section [^>]*data-code="([^"]+)"[^>]*id="workshop"',raw)
            assert m,f
            routes[m[1]].append(f)
        if 'data-study-filter=' in raw:catalogues[f]=raw
    assert set(rows)==set(routes) and all(len(v)==2 for v in routes.values())
    hub=html(catalogues[site/'modules/index.html'])
    for li in hub.select('[data-study-entry]'):
        k=li['data-code']
        rows[k]['series']=li.get('data-shelf') or 'Canadian geography'
    groups=paths(rows)
    edges=connections(data,read(HERE.parent/'ismo/connections.json'))
    paper.setup(site)
    pdfs={};manifest={};counts={}
    for k,r in rows.items():
        study=data[k];tasks=study['tasks']
        assert len(tasks)>=5 and all(len(t)==3 and all(x.strip()for x in t)for t in tasks),k
        assert len({t[1] for t in tasks})==len(tasks) and study['pdf'],k
        for title,url,page,instruction in study['pdf']:
            assert title and url.startswith('https://') and int(page)>0 and instruction,(k,url)
        primary=site/r['url'].lstrip('/')/'index.html'
        assert primary in routes[k]
        title=html(primary.read_text()).h1.get_text(' ',strip=True)
        if k=='1':r['title']='Ran · '+title
        r['practice']=study['topic']
        r['skills']=list(dict.fromkeys([groups[k]]+r['skills']+(['Comedy'] if k.isdigit() and int(k) in COMEDY else [])))
        r['words']+=' '+' '.join([title,study['topic'],study['intro'],*r['skills']])
        r['practice_pdf']=f'/modules/assets/practice/{k}.pdf'
        r['related_lessons']=[rows[target]['url'] for target in edges[k]]
        pdfs[k]=paper.make(site,k,{**r,'title':title},study)
    print('Practice worksheets and QR destinations verified',len(pdfs),flush=True)
    for k,files in routes.items():
        pages={}
        for f in files:
            raw=f.read_text()
            if raw not in pages:
                pages[raw]=lesson(raw,k,data,rows,groups,edges).replace('</head>',tags+'</head>',1)
            final=pages[raw]
            assert 'response boxes' not in final and ' (LD)' not in final and 'someone who missed the joke' not in final,k
            write(f,final)
            manifest['/'+f.parent.relative_to(site).as_posix()+'/']=digest(f.read_bytes())
    for f,raw in catalogues.items():
        route='/'+f.parent.relative_to(site).as_posix()+'/'
        h=html(rename(raw));counts[route]=catalogue(h,route,rows,data,groups)
        write(f,str(h).replace('</head>',tags+'</head>',1))
        assets.append(str(f.relative_to(site)))
    teaching=site/'teaching/index.html'
    h=html(rename(teaching.read_text()))
    if h.select_one('.ss-shelf'):
        h.select_one('.ss-shelf').insert_before(html('<nav class="topic-list" aria-label="Practice collections"><div class="topic-links">'+link('/modules/','Browse lesson topics')+link(topic('Comedy'),'All comedy')+link('/modules/esl/','English practice')+'</div></nav>'))
        write(teaching,str(h).replace('</head>',f'<link href="{css}" rel="stylesheet"/></head>',1))
    for slug,step in [('rome',1),('zulu',3),('compare',5),('worksheets',1)]:
        f=site/'modules/rome-zulu'/(slug+'.html')
        h=html(f.read_text())
        for old in h.select('figure.study-epigraph'):old.decompose()
        for p in h.select('p,label'):
            txt=p.get_text(' ',strip=True)
            if txt.startswith('Read page 3 of the 25 February 1879'):
                p.string='Read page 3 of the Public Ledger dated 25 February 1879. Trace how the report reached the paper. Whose losses at Isandlwana receive attention? What evidence would you need to make a claim about how readers reacted?'
            if txt.startswith('Check the ruling for one precise cue'):
                p.string='A venue can move a concert until noon. The lift breaks down in the morning. Check that your ruling explains whose objection could still change the venue and whose could still change the public notice. Use one cue from each film and identify the historical sources.'
            if txt.startswith('A school board may vote to move the only late bus'):
                p.string='Compare a wheelchair user’s objection at 11 a.m. with the same message at 1 p.m. At each time, who can still take action? Draft the notice the venue should publish if it cannot move the concert.'
            if txt.startswith('Revise your rule and apply it to the school-board vote'):
                p.string='The lift breaks down. The manager can move a concert until noon. Apply your rule to a request for access at 11 a.m. and at 1 p.m. What can still change at each time?'
        element=h.select_one('#quick-response') or h.h1
        element.insert_after(html('<nav class="practice-links" aria-label="Paired study">'+link('/modules/225/#exercise-'+str(step),'Practise this scene' if step<5 else 'Compare the decisions')+pdf('225')+'</nav>'))
        write(f,str(h).replace('</head>',f'<link href="{css}" rel="stylesheet"/></head>',1))
        assets.append(str(f.relative_to(site)))
    write(idx,dump(index))
    search=site/'search/index.html'
    text,n=re.subn('/js/teaching-index.json[?]v=[a-f0-9]+','/js/teaching-index.json?v='+digest(idx.read_bytes())[:12],search.read_text())
    assert n==1
    write(search,text)
    meta=read(site/'site-release.json')
    meta.update(predecessor_release_id=meta['release_id'],release_id='seminar-schools-module-practice-2026-12-14',
         generated_at=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
         note='365 lesson practice sets with printable exercises, linked worksheets and topic navigation.')
    meta['learning_modules'].update(lesson_pages_sha256=digest(dump(dict(sorted(manifest.items()))).encode()),
        practice_pdf_count=len(pdfs),practice_pdfs_sha256=digest(dump(dict(sorted(pdfs.items()))).encode()),
        practice_exercises=sum(len(v['tasks']) for v in data.values()),
        esl_practice_exercises=sum(len(data[k]['tasks']) for k,v in rows.items() if v['subject']=='esl'),
        comedy_lessons=len(COMEDY),external_worksheets=len({p[1] for d in data.values()for p in d['pdf']}),
        lessons_with_external_worksheets=sum(bool(d['pdf']) for d in data.values()))
    for key in list(meta['asset_digests'])+assets:
        f=site/key
        if f.is_file():meta['asset_digests'][key]=digest(f.read_bytes())
    write(site/'site-release.json',dump(meta))
    print('Verified',len(manifest),'addresses.',counts,meta['learning_modules'])

if __name__=='__main__':publish(Path(sys.argv[1]).resolve())
