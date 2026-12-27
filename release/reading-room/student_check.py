"""Check published learner data, including alternate reading paths, before publishing."""
import json
import re
from pathlib import Path
import pymupdf as pdf


def need(condition, context):
    if not condition:
        raise ValueError("Novel workbook check failed: " + str(context))


def extract(script, marker):
    need(script.count(marker) == 1, marker)
    return json.JSONDecoder().raw_decode(script, script.index(marker)+len(marker))[0]


def check(room, root):
    workshop=room/'workshop'
    js=(workshop/'studio.js').read_text()
    for path in [workshop/'seminars.js', room/'seminars.js']:
        shelves=extract(path.read_text(),'window.seminars=')
        cards={k:v for k,v in shelves['units'].items() if k[0] in 'kp'}
        need(len(cards)==73, path)
        for key, card in cards.items():
            need(set(card) <= {'title','duration','anchor','opening','art','word','gloss','panels','compare'}, key)
    for s in ['Teacher-Seminars.html','Full seminar','id="classic"','/Private/', 'Private-Seminar-Library']:
        need(s.lower() not in js.lower(),s)
    pi=extract(js,'const PI=')
    need(len(pi['readings'])==39 and not any('steps' in x for x in pi['readings'].values()),'Pi readings')
    need(len(extract(js,'const piCases='))==4 and len(pi['topics'])==16,'Pi essay links')
    k=extract(js,'const klReadings=')
    need(len(k['topics'])==9 and len(k['notes'])==30,'Klara essay links')
    courses=extract((workshop/'readings.js').read_text(),'window.novelData=')
    standards=courses['standards']
    pool=extract(js,'const collection=')
    need(len(pool['main'])==73 and len(pool['earlier'])==24,'reading counts')
    ids=set()
    for group, items in pool.items():
        for name, choices in items.items():
            key='seminar-'+name if group=='main' else 'novel-'+name[0]+'-'+name[1:]
            need(set(q['code'] for q in choices)==set(courses['courses'])|{'own'},key)
            for q in choices:
                need(q['uid'] not in ids and q['text'].strip(),q['uid'])
                ids.add(q['uid'])
                if q['code']=='own':
                    continue
                link=standards[key][q['code']]
                need(link['url']==q['url'] and link['codes']==q['ref'],q['uid'])
                if q['code'] in ('ENG3U','ENG4U'):
                    base=47 if q['code']=='ENG3U' else 97
                    index={'1.4':0,'1.5':1,'1.6':1,'1.7':1,'1.8':1,'2.1':1,'2.2':2,'2.3':2}
                    need(q['url'].endswith('#page='+str(base+index[q['ref']])),q['uid'])
    need(len(ids)==970,'choice count')
    for b in 'kp':
        for code in courses['courses']:
            name=b+'-'+code+'.pdf'
            need((room/'pdf'/name).read_bytes()==(workshop/'print'/name).read_bytes(),name)
        for code in ('ENG3U','ENG4U'):
            with pdf.open(workshop/(b+'-'+code+'.pdf')) as d:
                need(len(d)==(48 if b=='k' else 107),d.name)
                need(sum(len(list(page.widgets())) for page in d)==(187 if b=='k' else 125),d.name)
                for page in d:
                    content=page.get_text()
                    need(not re.search(r'(Full seminar|Teacher notes|Teacher-Seminars[.]html)',content,re.I),d.name)
    for folder in ('klara','lifeofpi'):
        need((root/folder/'index.html').is_file() and (root/folder/'essay/index.html').is_file(),folder)
    print('Checked both student books, 970 question IDs, course links, print copies and 624 fields.')
