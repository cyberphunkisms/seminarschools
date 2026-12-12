"""Build student practice and refresh the three reviewed public project areas."""
from pathlib import Path
from hashlib import sha256
import re
import json
from printables import update_printables

here = Path(__file__).resolve().parent
root = here.parents[1]
public = root / 'public'
practice = here / 'practice'
outputs = {}

def load(file):
    return json.loads(file.read_bytes())

def add(path, data):
    assert path not in outputs and not path.startswith('/') and '..' not in path
    assert (public / path).resolve().is_relative_to(public)
    outputs[path] = data.encode('utf-8') if isinstance(data,str) else data

def assets():
    for name,pattern in [
        ('modules/assets','studio.*'),
        ('modules/aparthistory/gallery','*'),
        ('polymythpersonalitytest/pilot','*'),
        ('dominusmundi/mindmap','index.html'),
        ('dominusmundi/mindmap/assets','*.js'),
        ('dominusmundi/mindmap/graph','model-meta.json'),
    ]:
        for file in (here/name).glob(pattern):
            assert file.is_file() and file.suffix in {'.js','.css','.html','.json'}
            add(file.relative_to(here).as_posix(),file.read_bytes())
    for filename in ('model.json','plan.json'):
        path='dominusmundi/mindmap/graph/'+filename
        model=load(public/path)
        for section,changes in load(here/path).items():
            records=model[section]
            for change in changes:
                index=change['index']
                entry=change['record']
                if index == len(records):
                    records.append(entry)
                else:
                    assert records[index].get('id') == entry.get('id')
                    records[index]=entry
        add(path,json.dumps(model,ensure_ascii=False,indent=2)+'\n')

def build_lessons():
    activities={}
    for source in practice.glob('*.json'):
        for code,content in load(source).items():
            assert code not in activities
            activities[code]=dict(content,code=code,topic=source.stem)
    assert len(activities)==303
    catalog=load(root/'data/student-library.json')
    def studio(ext):
        path='modules/assets/studio.'+ext
        return '/'+path+'?v='+sha256(outputs[path]).hexdigest()[:12]
    tags='<link rel="stylesheet" href="'+studio('css')+'">\n<script src="'+studio('js')+'" defer></script>\n'
    for lesson in catalog['numbered']+catalog['geography']:
        geo='canonical' in lesson
        code='CGC1W-%03d'%lesson['n'] if geo else str(lesson['n'])
        content=activities.pop(code)
        template=(practice/('canada.html' if geo else 'lesson.html')).read_text(encoding='utf-8')
        for url in (lesson['url'],lesson.get('canonical') or '/modules/'+lesson['alias']+'/'):
            path=url.lstrip('/')+'index.html'
            page=(public/path).read_text(encoding='utf-8')
            assert page.count('</head>')==1 and 'id="workshop"' not in page,path
            if code=='209':
                for old,new in (
                    ('Explain what the prisoners infer from silence','Explain how the first prisoner can send a clue'),
                    ('When can silence communicate information?','How can a spoken colour give the next person a clue?'),
                    ('Silent evidence.','The first signal.'),
                ):
                    page=page.replace(old,new)
            def link(match):
                dest=match[1]
                if 'id="'+dest+'"' in page:
                    return match[0]
                target=next(key for key in ['watch','step-1','ss-question','geo-revision'] if 'id="'+key+'"' in page)
                return '<a href="#'+target+'">Go to the main lesson</a>'
            fields=dict(content)
            for slot in ('links','back'):
                value=re.sub(r'<a href="#([^"]+)">[^<]+</a>',link,content[slot])
                anchors=re.findall(r'<a href="([^"]+)"[^>]*>.*?</a>',value)
                if len(anchors)==2 and anchors[0]==anchors[1]:
                    value=value[value.rfind('<a '):]
                fields[slot]=value
            block=re.sub(r'\{\{([a-z]+)\}\}',lambda m:fields.get(m[1],''),template)
            assert block.count('data-draft=')==4 and 'data-code="'+code+'"' in block
            assert not re.search(r'<(?:script|style|iframe|form)\b|javascript:|bb-reading/',block,re.I)
            if geo:
                pos=page.rfind('<figure class="study-epigraph"')
                if pos==-1:pos=page.index('</main>')
            else:
                pos=page.index('<details class="ss-extra" id="more-practice">')
            add(path,(page[:pos]+block+page[pos:]).replace('</head>',tags+'</head>'))
    assert not activities

def publish():
    assets()
    build_lessons()
    assert len(outputs)==625
    for name,hashes in load(here/'review.json').items():
        path=public/name
        assert (sha256(path.read_bytes()).hexdigest() if path.exists() else None)==hashes['before'],name
        assert sha256(outputs[name]).hexdigest()==hashes['after'],name
    update_printables()
    for path,data in outputs.items():
        (public/path).write_bytes(data)
    for path,data in outputs.items():
        assert (public/path).read_bytes()==data
    print('Verified 303 lessons on both routes, two printables, gallery, pilot and civilization atlas.')

if __name__=='__main__':
    publish()
