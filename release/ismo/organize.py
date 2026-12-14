"""Build the subject, source and search views from a single lesson inventory."""
from pathlib import Path
import html, json, re
from collections import defaultdict
from bs4 import BeautifulSoup
HERE=Path(__file__).parent
def parse(t):return BeautifulSoup(t,'html.parser')
def esc(t):return html.escape(t,quote=True)
def code(r):return 'CGC1W-%03d'%r['n'] if r.get('geo') else str(r['n'])
def series(r):
    if 'strong' in r:return 'ismo'
    if r['subject']!='esl':return ''
    return {'TED-Ed':'ted','Canadian animated shorts':'canadian'}.get(r['series'],'schoolhouse')
def rowkey(e):
    return 'CGC1W-%03d'%int(e['data-study-entry']) if e['data-kind']=='geography' else e['data-study-entry']
def option(v,text):return '<option value="'+esc(v)+'">'+esc(text)+'</option>'
SKILLS={
 'Pronunciation':[213,*range(226,234),257],
 'Spelling':[213,226,227,228,229,256,257],
 'Homophones':[227,228,229],
 'Prepositions':[154,245,246,247],
 'Adjectives':[151,248,249],
 'Adverbs':[152,249,251,266],
 'Pronouns':[153,252,254],
 'Phrasal verbs':[253,260],
 'Contractions':[250],
 'Articles':[247,269],
 'Polite requests':[235,236,238,240,241,242],
 'Conversation':[202,*range(234,245)],
 'Idioms':[261,262,*range(263,269),270,271],
 'Slang':[236,239,243,*range(269,274)],
 'Tone and register':[150,205,235,236,239,240,243,244,262,266,268,*range(269,274)],
 'Maps and data':['CGC1W-%03d'%n for n in (1,2,4,5,6,7,12,14,15,21,28,29,30,32,33,35,46,47,48,61,62,69,70,72)]
}
STRANDS={}
EXAMPLES={'media':'1 or Ran','english':'3 or Children of Heaven','art':'43 or Millet','economics':'31 or The Big Short','history':'6 or Vikings','law':'9 or The Castle','philosophy':'25 or Official Secrets','sociology':'29 or Superstore','politics':'73 or Prime Minister','science':'45 or Challenger','geography':'104 or CGC1W-012','esl':'226, prepositions or TED-Ed','video-lessons':'226, prepositions or TED-Ed'}
def prepare(records,lib):
    for k,r in records.items():
        if r.get('geo'):STRANDS[r['strand']]=r['series']
        r['newSkills']=[t for t,keys in SKILLS.items() if (r['n'] in keys and not r.get('geo')) or k in keys]
        r['terms']=' '.join([lib['subjects'][r['subject']],r['subject'],r.get('series',''),r.get('source',''),*r['newSkills']])
def source_list(h,records):
    shelf=h.select_one('.ss-shelf')
    assert shelf
    seen=set()
    for a in shelf.select('a'):
        assert a['href'] not in seen
        seen.add(a['href'])
    for name,slug,pick in [('ISMO','ismo',lambda r:'strong' in r),('Explore Canada','explore-canada',lambda r:r.get('geo'))]:
        groups=defaultdict(list)
        for key,r in records.items():
            if pick(r):
                assert r['url'] not in seen
                seen.add(r['url'])
                tip=' · Strong language' if r.get('strong') else ''
                tag=' data-sensitive=""' if r.get('strong') else ''
                label=r['series'].removeprefix('ISMO · ')
                groups[label].append(f'<li{tag}><a href="{r["url"]}">{key} · {esc(r["title"])}{tip}</a></li>')
        blocks=''.join('<section><h3>'+esc(title)+'</h3><ul>'+''.join(ls)+'</ul></section>'for title,ls in groups.items())
        count=sum(len(v)for v in groups.values())
        shelf.append(parse(f'<details class="ss-folder" id="{slug}"><summary>{name} <span>{count}</span></summary>{blocks}</details>'))
    assert seen=={r['url'] for r in records.values()}
    if not shelf.get('id'):shelf['id']='sources'
    h.head.append(parse('<script src="/modules/assets/source-view.js" defer=""></script>'))
def organize(h,url,records,geo_template):
    hub=url=='/modules/'
    geo=url=='/modules/geography/'
    esl=url in ['/modules/esl/','/modules/video-lessons/']
    kind=url.strip('/').split('/')[-1]
    region=h.select_one('[data-study-results]')
    form=h.select_one('form[data-study-filter]')
    search=form.select_one('input[name=q]')
    if hub:
        source_list(h,records)
        # Put code lookup within reach on small screens. Keep the subject links when no query is active.
        subjects=h.select_one('#subjects')
        subjects.insert_before(h.select_one('#find').extract())
        h.select_one('.study-lead').string='351 lessons across 12 subjects.'
        h.select_one('.study-lead').insert_after(parse('<nav class="lesson-jumps" aria-label="Browse lessons"><a href="#subjects">Subjects</a><a href="#sources">Sources</a><a href="#teaching-paths">Comparisons</a></nav>'))
        h.select_one('#find h2').decompose()
        search.parent.contents[0].replace_with('Search by number, title or skill')
        search['placeholder']='Try 226, CGC1W-012 or ESL'
        skip=h.select_one('a.study-skip');skip['href']='#find';skip.string='Skip to lesson search'
        h.select_one('#find')['tabindex']='-1'
        shelf=h.select_one('.ss-shelf')
        h.select_one('#teaching-paths').insert_before(shelf.extract())
    if geo:
        h.select_one('#lessons h2').string='Search all 79 geography lessons'
        group=region.select_one('[data-study-group]')
        group.h3.contents[0].replace_with('Geography on screen ')
        group.select_one('[data-study-count]').string='1 lesson'
        for section in geo_template.select('[data-study-group]'):
            region.append(parse(str(section)))
        assert len(region.select('li[data-study-entry]'))==79
        topic=form.select_one('[name=topic]')
        topic.parent.contents[0].replace_with('Skill or strand')
        topic.option.string='All skills and strands'
        for key,label in sorted(STRANDS.items()):topic.append(parse(option(key,label)))
    if kind in EXAMPLES:search['placeholder']='Try '+EXAMPLES[kind]
    if kind in ['english','media']:
        shelf=h.select_one('.ss-shelf')
        shelf.h2.string='Related sources across subjects'
        h.select_one('#lessons').insert_after(shelf.extract())
    if esl:
        h.select_one('.study-lead').string='137 lessons for listening, speaking and writing.'
        h.select_one('#lessons h2').decompose()
        pick=h.select_one('.ismo-pick')
        pick.select_one('button').string='All series'
        pick['role']='group'
        for btn in pick.select('button'):btn['aria-pressed']='true' if not btn['data-pick-series'] else 'false'
        section=form.select_one('[name=series]')
        # Existing ISMO topic option values stay valid; add the original Schoolhouse Rock units.
        for g in region.select('[data-study-group]'):
            li=g.select_one('li[data-series=schoolhouse]')
            if li:
                label=records[rowkey(li)]['series']
                section.append(parse(option('schoolhouse-'+label.split()[0].lower(),label)))
    skills=set()
    for li in region.select('li[data-study-entry]'):
        k=rowkey(li);r=records[k]
        li['data-words']=li.get('data-words','')+' '+r['terms']
        li['data-code']=k
        li['data-track']=series(r)
        li['data-shelf']=r['series']
        if series(r)=='schoolhouse':li['data-category']=r['series'].split()[0].lower()
        if r.get('geo'):li['data-topic']=r['strand']
        ls=list(dict.fromkeys([x for x in li.get('data-skills','').split('|') if x]+r['newSkills']))
        li['data-skills']='|'.join(ls)
        skills.update(ls)
        if not li.select_one('[data-state-name]'):
            (li.select_one('p.study-meta') or li.h3).append(parse('<span data-state-name=""></span>'))
    topic=form.select_one('select[name=topic]')
    if topic and kind!='cgc1w' and '/cgc1w/' not in url:
        prior={x.get('value')for x in topic.select('option')}
        for skill in sorted(skills-prior):topic.append(parse(option(skill,skill)))
    if hub:
        form.select_one('.study-more summary').string='More filters'
    if esl:
        # Keep the content choice visible without opening the other filters.
        flag=form.select_one('input[name=strong]').parent.extract()
        flag['class']=['clip-flag']
        form.select_one('details').insert_before(flag)
    inside=form.select_one('[data-reset-study]')
    if inside:
        inside.extract()
        form.select_one('output').insert_after(inside)
    form['data-location']=url
    h.head.append(parse('<script src="/modules/assets/lesson-search.js" defer=""></script>'))
    # Search helpers must be parsed before the catalogue starts.
    scr=h.select_one('script[src$="study-catalogue.js"]')
    scr.insert_before(h.select_one('script[src$="lesson-search.js"]').extract())
def site_search(site,data,rows):
    catalog={r['url']:r for r in rows.values()}
    for row in data:
        if row['kind']!='Lesson':continue
        r=catalog[row['url']]
        row['words']+=' '+r['terms']
        row.update(subject=r['subject'],track=series(r),code=code(r),skills=list(dict.fromkeys(r['skills']+r['newSkills'])),flagged=bool(r.get('strong')))
    teaching=site/'teaching/index.html'
    h=parse(teaching.read_text())
    source_list(h,rows)
    teaching.write_text(str(h))
    # Preserve existing non-lesson results and the teaching site's pagination.
    search=site/'search/index.html'
    h=parse(search.read_text())
    old=h.select_one('script[src*="teaching-paths.js"]')
    old.insert_before(parse('<script defer="" src="/modules/assets/lesson-search.js"></script>'))
    old['src']='/modules/assets/site-search.js'
    search.write_text(str(h))
    js=(site/'js/teaching-paths.js').read_text()
    i=js.index('      const id=/^');j=js.index('      const score=',i)
    js=js[:i]+"""      const match=window.lessonFilter(q.value);
      let hideStrong=false;
      try{hideStrong=localStorage.getItem('ss.hide-strong')==='1'}catch{}
      rows=index.filter(d=>{
        if(kind.value && d.kind!==kind.value)return false;
        if(d.kind==='Lesson')return !(hideStrong && d.flagged) && match(d);
        if(match.numeric)return false;
        return words.every(w=>d.text.includes(w));
      });
"""+js[j:]
    (site/'modules/assets/site-search.js').write_text(js)
