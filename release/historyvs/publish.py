"""Apply the History vs. release after the 351-lesson build in a fresh publish directory."""
from pathlib import Path
from collections import Counter
from hashlib import sha256
import sys,json,re,datetime
import qrcode
from render import path,slug,soup,ROOT,row,card,e,neighbour,render
from print_history import make_pdfs

HERE=Path(__file__).resolve().parent
REMOVED={16:'sociology/pride-who-is-on-your-side',23:'politics/pride-when-the-donors-walk-in',
 87:'english/do-the-right-thing-who-has-a-claim-on-the-images-in-a-shared-place',
 159:'english/schoolhouse-rock-sufferin-till-suffrage'}
RETIRED={path(n) for n in REMOVED}
RESOURCE='teacherresources/hist/hist-us-primary/background-on-woman-suffrage-7d15fe66/index.html'
def digest(b):return sha256(b).hexdigest()
def read(f):return json.loads(f.read_bytes())
def dump(obj):return json.dumps(obj,ensure_ascii=False,indent=2)+'\n'
def write(f,s):
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(s,encoding='utf-8')
def page(site,url):return site/url.lstrip('/')/'index.html'

def patch_assets(site):
    assets=site/'modules/assets'
    def change(name,changes):
        f=assets/name;s=f.read_text()
        for old,new in changes:
            assert s.count(old)==1,(name,old)
            s=s.replace(old,new)
        write(f,s)
    change('lesson-search.js',[
        ("const series = {","const series = {'history vs':'historyvs','historyvs':'historyvs','history versus':'historyvs',"),
        ("if(track)return d=>d.track===track;","if(track)return d=>d.track===track || (track==='ted' && d.track==='historyvs');"),
        ("if(w==='ismo'||w==='teded'||w==='schoolhouse')", "if(w==='teded')return ['ted','historyvs'].includes(d.track);\n        if(w==='ismo'||w==='schoolhouse')")])
    # Series can also live outside ESL. The History page has no ISMO level control.
    change('study-catalogue.js',[
      ("if(!series)return;","if(!series || !level)return;\n    const category=series.value==='historyvs'?'history':'esl';"),
      ("changed===subject && subject.value!=='esl'", "changed===subject && subject.value!==category"),
      ("subject.value!=='esl' && subject.value)subject.value='esl';","subject.value!==category && subject.value)subject.value=category;"),
      ("'ss.lesson.route'","'ss.lesson.route.history1'")])
    change('study-steps.js',[("getItem('ss.lesson.route')","getItem('ss.lesson.route.history1')"),
       ("setItem('ss.lesson.route',","setItem('ss.lesson.route.history1',"),("removeItem('ss.lesson.route')","removeItem('ss.lesson.route.history1')")])

def rewrite_sources(h,records,global_list):
    shelf=h.select_one('.ss-shelf')
    if not shelf:return
    for a in shelf.select('a'):
        if a['href'] in RETIRED:a.find_parent('li').decompose()
    for folder in shelf.select('details.ss-folder'):
        folder.select_one('summary span').string=str(len(folder.select('li a')))
    if global_list or shelf.select_one('#explainers'):
        links=''.join(f'<li><a href="{path(r["n"])}">{r["n"]} · {e(r["name"])} · {e(r["title"])}</a></li>' for r in records)
        shelf.select_one('#explainers').insert_after(soup(f'<details class="ss-folder" id="history-vs"><summary>TED-Ed · History vs. <span>{len(records)}</span></summary><ul>{links}</ul></details>'))
    if global_list:
        a=shelf.select('a')
        assert len(a)==len(set(x['href'] for x in a))==365

def catalogue(site,route,records,counts):
    f=page(site,route);h=soup(f.read_text())
    hub=route=='/modules/'
    history=route=='/modules/history/'
    rewrite_sources(h,records,hub or route=='/teaching/')
    if route=='/teaching/':
        write(f,str(h));return
    region=h.select_one('[data-study-results]')
    for li in region.select('li[data-study-entry]'):
        if li['data-code'] in {str(n)for n in REMOVED}:li.decompose()
    if route in ['/modules/esl/','/modules/video-lessons/']:
        h.select_one('.study-lead').string=f"{counts['esl']} lessons for listening, speaking and writing."
    if history or hub:
        cards=''.join(card(r)for r in records)
        form=h.select_one('form[data-study-filter]')
        option='<option value="historyvs">TED-Ed · History vs.</option>'
        if history:
            h.select_one('.study-lead').string='Compare the case made in each video with a historical source. Which claims survive?'
            first=region.select_one('[data-study-group]')
            first.h3.contents[0].replace_with('Film and historical evidence ')
            first.insert_before(soup(f'<section class="study-group" id="history-vs" data-study-group=""><h3>TED-Ed · History vs. <span class="study-count" data-study-count=""></span></h3><ul class="study-grid">{cards}</ul></section>'))
            form.select_one('[name=q]')['placeholder']='Try Napoleon, Cleopatra or 285'
            form.select_one('details summary').string='Series and progress'
            form.select_one('.study-choices').insert(0,soup('<label>Series<select name="series"><option value="">All history lessons</option>'+option+'<option value="historical">Film and historical evidence</option></select></label>'))
            for item in first.select('li[data-study-entry]'):item['data-track']='historical'
            h.select_one('.study-lead').insert_after(soup('<nav class="lesson-jumps" aria-label="History collections"><a href="?series=historyvs">History vs. · 18</a><a href="?series=historical">Film and historical evidence · 18</a><a href="/modules/history/">All 36 lessons</a></nav>'))
            form.select_one('[name=topic]').append(soup(''.join('<option value="'+e(k)+'">'+e(k)+'</option>' for k in sorted({r['skill'] for r in records}) if not form.select_one('[name=topic]').find('option',value=k))))
        else:
            region.select_one('[data-code="6"]').find_parent('ul').append(soup(cards))
            form.select_one('[name=series] option[value=ted]').string='TED-Ed · English as a Second Language'
            form.select_one('[name=series]').append(soup(option))
            h.select_one('.study-lead').string=f'{sum(counts.values())} lessons across {len(counts)} subjects.'
            for subject,total in counts.items():
                item=h.select_one(f'#subjects h3 a[href="/modules/{subject}/"]').find_parent('li')
                item.select_one('.study-meta').string=f'{total} lessons'
                if subject=='history':
                    item.p.clear()
                    item.p.append(soup('Put a historical claim to the test in <a style="position:relative;z-index:1;display:inline-block" href="/modules/history/?series=historyvs">TED-Ed’s History vs.</a> or compare a film with the record.'))
    if route=='/modules/politics/':
        used={skill for node in region.select('[data-skills]') for skill in node['data-skills'].split('|')}
        for opt in h.select('[name=topic] option[value]'):
            if opt['value'] and opt['value'] not in used:opt.decompose()
    for g in region.select('[data-study-group]'):
        count=len(g.select('li[data-study-entry]'))
        assert count>0
        g.select_one('[data-study-count]').string=f'{count} lesson'+('s' if count!=1 else '')
    write(f,str(h))

def retire(site):
    for n,alias in REMOVED.items():
        folder=site/'modules'/str(n);other=site/'modules'/alias
        assert f'data-code="{n}"' in (other/'index.html').read_text()
        assert {x.name for x in folder.iterdir()}=={'index.html','worksheet.pdf','lesson.pdf'}
        assert {x.name for x in other.iterdir()}=={'index.html'}
        for f in [folder/'index.html',folder/'worksheet.pdf',folder/'lesson.pdf',other/'index.html',site/f'modules/assets/qr/module-{n}.png']:f.unlink()
        folder.rmdir();other.rmdir()
    f=site/RESOURCE
    if f.exists():
        h=soup(f.read_text())
        for a in h.select('.ss-linked a[href="/modules/159/"]'):
            sec=a.find_parent(class_='ss-linked');a.find_parent('li').decompose()
            if not sec.select('a'):sec.decompose()
        assert '/modules/159/' not in str(h)
        write(f,str(h))
    # Use the surviving title on both the numbered and readable addresses.
    changes={29:('prev',None),73:('prev',None),86:('next',90),90:('prev',86),158:('next',160),160:('prev',158)}
    hits=Counter()
    for f in (site/'modules').rglob('index.html'):
        t=f.read_text()
        m=re.search('<section [^>]*data-code="(29|73|86|90|158|160)"[^>]*id="workshop"',t)
        if not m:continue
        n=int(m[1]);side,to=changes[n]
        h=soup(t);a=h.select_one('[data-'+side+']')
        assert a.get('href') in RETIRED
        neighbour(a,(to,soup(page(site,path(to)).read_text()).h1.get_text()) if to else None)
        hits[n]+=1
        write(f,str(h))
    assert hits==Counter({n:2 for n in changes}),hits

def record(site,records,lessons):
    meta=read(site/'site-release.json')
    assert meta['learning_modules']['practice_lessons']==351
    manifest={}
    for f in (site/'modules').rglob('index.html'):
        raw=f.read_bytes()
        if b'id="workshop"' not in raw:continue
        assert b'data-mark-lesson=' in raw and b'data-written=' in raw
        manifest['/'+f.parent.relative_to(site).as_posix()+'/']=digest(raw)
    assert len(manifest)==730,len(manifest)
    assert all(r['url'] in manifest for r in lessons)
    meta.update(predecessor_release_id=meta['release_id'],release_id='seminar-schools-history-vs-2026-12-14',
        note='18 History vs. lessons and 36 print pages. The catalogue contains 365 lessons across 12 subjects.',
        generated_at=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))
    counts=Counter(x['subject']for x in lessons)
    meta['learning_modules'].update(numbered_student_lessons=len(lessons)-78,practice_lessons=len(lessons),
        practice_routes=len(manifest),esl_lessons=counts['esl'],history_lessons=counts['history'],
        history_vs_lessons=len(records),lesson_pages_sha256=digest(dump(dict(sorted(manifest.items()))).encode()))
    for key in list(meta['asset_digests'])+[RESOURCE]+[f'modules/{s}/index.html'for s in counts]:
        if (site/key).is_file():meta['asset_digests'][key]=digest((site/key).read_bytes())
    write(site/'site-release.json',dump(meta))
    print('Verified',len(manifest),'pages',len(lessons),'lessons',dict(counts))

def publish(site):
    records=[r for group in ['early','modern','recent'] for r in read(HERE/(group+'.json'))]
    assert [r['n'] for r in records]==list(range(274,292))
    assert len({r['video']for r in records})==len({r['ted'] for r in records})==18
    for r in records:
        assert re.fullmatch('[A-Za-z0-9_-]{11}',r['video']) and r['ted'].startswith('https://ed.ted.com/lessons/')
        assert r['source'].startswith('https://') and len(r['questions'])==3
        assert not any(page(site,x).exists() for x in [path(r['n']),slug(r)])
    idx=site/'js/teaching-index.json';data=read(idx)
    old=[r for r in data if r['kind']=='Lesson']
    assert len(old)==351 and {r['url']for r in old if r['url'] in RETIRED}==RETIRED
    updated=[r for r in data if not (r['kind']=='Lesson' and r['url'] in RETIRED)]
    for r in updated:
        if 'related' in r:r['related']=[a for a in r['related'] if a[0] not in RETIRED]
    updated.extend(row(r) for r in records)
    lessons=[r for r in updated if r['kind']=='Lesson']
    assert len(lessons)==len({r['url'] for r in lessons})==365
    counts=Counter(x['subject'] for x in lessons)
    assert counts['esl']==136 and counts['history']==36 and len(counts)==12
    template=page(site,path(6)).read_text()
    quotes=[str(soup(page(site,r['url']).read_text()).select_one('figure.study-epigraph')) for r in old if r['subject']=='history']
    quotes=[q for q in quotes if q.startswith('<figure')]
    retire(site)
    patch_assets(site)
    for route in ['modules','modules/history','modules/sociology','modules/politics','modules/english','modules/media','modules/esl','modules/video-lessons','teaching']:
        catalogue(site,'/'+route+'/',records,counts)
    write(idx,dump(updated))
    f=site/'search/index.html'
    s,k=re.subn('/js/teaching-index.json[?]v=[a-f0-9]+','/js/teaching-index.json?v='+digest(idx.read_bytes())[:12],f.read_text())
    assert k==1
    write(f,s)
    def target(i):
        if i<0 or i>=len(records):return None
        r=records[i];return r['n'],r['title']
    for i,r in enumerate(records):
        n=r['n'];out=render(template,r,target(i-1),target(i+1),quotes[i%len(quotes)])
        for url in [path(n),slug(r)]:write(page(site,url),out)
        qrcode.make(ROOT+path(n),box_size=6,border=4).save(site/f'modules/assets/qr/module-{n}.png')
    make_pdfs(site,records)
    sitemap=site/'sitemap.xml';s=sitemap.read_text()
    for url in RETIRED|{'/modules/'+a+'/' for a in REMOVED.values()}:
        s=re.sub(r'<url>\s*<loc>'+re.escape(ROOT+url)+r'</loc>[^<]*(?:<lastmod>[^<]+</lastmod>)?\s*</url>','',s)
        assert '<loc>'+ROOT+url+'</loc>' not in s
    insert=''.join('  <url><loc>'+ROOT+path(r['n'])+'</loc></url>\n'for r in records)
    write(sitemap,s.replace('</urlset>',insert+'</urlset>'))
    for route in ['/modules/','/teaching/']:
        links=soup(page(site,route).read_text()).select('.ss-shelf a')
        assert {a['href'] for a in links}=={r['url'] for r in lessons}
    record(site,records,lessons)

if __name__=='__main__':publish(Path(sys.argv[1]).resolve())
