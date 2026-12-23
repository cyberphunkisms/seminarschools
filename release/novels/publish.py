"""Build the student-facing libraries on top of the existing, verified site."""
from pathlib import Path, PurePosixPath
from datetime import datetime,timezone
from tempfile import TemporaryDirectory,NamedTemporaryFile
from hashlib import sha256
import io,json,os,re,sys,tarfile
import install,wire,geo_reflection

HERE=Path(__file__).resolve().parent
SLUGS=('frankenstein','klara-and-the-sun','life-of-pi')
RELEASE='seminar-schools-rainbow-novels-2026-12-21'
def must(test,reason):
    if not test: raise ValueError(reason)
def safe(root,rel):
    file=root/rel
    must(not PurePosixPath(rel).is_absolute() and '..' not in PurePosixPath(rel).parts and file.resolve()==file and file.is_relative_to(root),'Unsafe path '+rel)
    return file
def save(path,data):
    if isinstance(data,str):data=data.encode()
    if path.is_file() and path.read_bytes()==data:return
    path.parent.mkdir(exist_ok=True,parents=True)
    with NamedTemporaryFile(dir=path.parent,delete=False) as f:f.write(data)
    os.chmod(f.name,0o644)
    os.replace(f.name,path)
def digest(f):
    h=sha256()
    with f.open('rb') as stream:
        for b in iter(lambda:stream.read(1048576),b''):h.update(b)
    return h.hexdigest()
def unpack(tag,root):
    record=json.loads((HERE/(tag+'.json')).read_bytes())
    parts=record['parts']
    must(parts==[tag+'.xz.%03d'%i for i in range(len(parts))],tag+' part order')
    stream=io.BytesIO()
    for file in parts:stream.write((HERE/file).read_bytes())
    must(sha256(stream.getbuffer()).hexdigest()==record['sha'],tag+' damaged')
    stream.seek(0)
    expected=record['files']
    names=set()
    with tarfile.open(fileobj=stream,mode='r|xz') as bundle:
        for item in bundle:
            name=item.name
            must(name not in names and name in expected and item.isfile() and 0<item.size<64*1024*1024,'Bad member '+name)
            target=safe(root,name)
            b=bundle.extractfile(item).read()
            must(sha256(b).hexdigest()==expected[name],'Invalid payload '+name)
            save(target,b)
            del b
            names.add(name)
    must(names==set(expected),tag+' content incomplete')
    return names
def publish(root):
    root=Path(root).resolve(strict=True)
    rec=safe(root,'site-release.json')
    obj=json.loads(rec.read_bytes())
    def keep(ori,where,check):
        old=safe(root,ori);new=safe(root,where)
        if not new.exists():
            before=old.read_bytes()
            must(check in before,'Expected prior page at '+ori)
            save(new,before)
    keep('modules/index.html','modules/catalogue.html',b'Lessons')
    keep('bb/books/shelley/workbook/index.html','bb/books/shelley/workbook/earlier.html',b'Frankenstein')
    with TemporaryDirectory() as working:
        temp=Path(working).resolve()
        unpack('login',temp)
        account=install.install(root,temp)
        unpack('printing',temp)
        sys.path.insert(0,str(temp))
        import printpatch
        files=set()
        for name in ['books','readers','front','companion']:
            batch=unpack(name,root)
            must(not (files&batch),'Duplicated assets in '+name)
            files.update(batch)
        counts=wire.run(root)
        for slug in SLUGS:
            key='modules/novels/'+slug+'/index.html'
            page=safe(root,key)
            save(page,wire.support(page.read_bytes(),key))
        printed=printpatch.apply(root)
        print('Public activity coverage',counts,account,printed['paths'],flush=True)
    reflection=geo_reflection.apply(root,HERE.parent)
    print('Late geography reflection',reflection,flush=True)
    book=root/'modules/novels'
    data=json.loads((book/'readings.js').read_text().split('=',1)[1].strip().rstrip(';'))
    must(len(data['courses'])==9 and len(data['levels'])==6 and len(data['books'])==3,'Course coverage')
    for code,scenes in data['scenes'].items():
        must(len(scenes)==12 and all(set(i['questions'])==set(data['courses']) for i in scenes),'Incomplete readings')
        for item in scenes:
            image=item['image']
            must(digest(book/('media/'+image+'.jpg'))==data['images'][image]['sha256'],'Archive image changed')
        for course in data['courses']:
            with (book/'pdf'/(code+'-'+course+'.pdf')).open('rb') as pdf:must(pdf.read(5)==b'%PDF-','Broken reading PDF')
    urls=['modules/','modules/novels/','modules/polymyth-pet/','bb/books/klara/workbook/','bb/books/shelley/workbook/']+['modules/novels/'+slug+'/' for slug in SLUGS]
    for u in urls:must(safe(root,u+'index.html').is_file(),'Missing '+u)
    sitemap=root/'sitemap.xml'
    if sitemap.is_file() and '</urlset>' in sitemap.read_text():
        text=sitemap.read_text()
        for url in urls:
            link='<loc>https://seminarschools.com/'+url+'</loc>'
            if link not in text and 'workbook/' not in url:text=text.replace('</urlset>','<url>'+link+'</url>\n</urlset>')
        save(sitemap,text)
    if obj.get('release_id')!=RELEASE:obj['predecessor_release_id']=obj.get('release_id')
    obj.update(release_id=RELEASE,generated_at=datetime.now(timezone.utc).isoformat(timespec='seconds'),note='Interactive novel studies, course booklets, subject galaxy and BB notebook links.')
    commit=os.environ.get('COMMIT_REF','')
    if re.fullmatch('[a-f0-9]{40}',commit):obj['commit']=commit
    assets=obj.setdefault('asset_digests',{})
    for name in set(assets)|set(reflection['paths'])|set(k+'index.html' for k in urls)|{'modules/directory.json','modules/universe.js','modules/novels/studio.js','modules/novels/readings.js','modules/novels/studio.css','modules/catalogue.html','bb/play/account/rainbow.js','modules/shared/crossing.js'}:
        p=safe(root,name)
        if p.is_file():assets[name]=digest(p)
    obj['geography_reflection']={k:reflection[k] for k in ('lesson_paths','catalogue_rows','search_records')}
    obj['novel_studies']={'routes':['/'+k for k in urls[-3:]],'courses':list(data['courses']),'readings':36,'activity_coverage':counts,'printed_material':printed['paths']}
    save(rec,json.dumps(obj,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
    print('Installed',len(files),'student assets',RELEASE)
if __name__=='__main__':publish(sys.argv[1])
