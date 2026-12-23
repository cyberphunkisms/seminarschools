"""Publish the student and teaching additions after Field Book generation."""
from pathlib import Path
import sys, json, tempfile, hashlib, zipfile, re
import install, support, related, lesson_copy, notebook_gallery
HERE = Path(__file__).resolve().parent
BUNDLES = {
    'books.zip': (3,r'bb/opening/(index\.html|journey-[0-9a-f]{14}\.json)|modules/multiverse/index\.html'),
    'guides.zip': (1097,r'teacherresources/quests/(?:[a-z0-9-]+/)?index\.html'),
    'artwork.zip': (None,r'modules/assets/(bb-crossings/rainbowship\.png|multiverse/[0-9a-f]{24}\.png)'),
    'scenes.zip': (None,r'modules/(46/portrait\.jpg|assets/multiverse/[0-9a-f]{24}\.(?:png|webp|jpg))')
}
def require(ok,detail):
    if not ok: raise ValueError(detail)
def publish(root):
    root=root.resolve()
    for key in ['modules/index.html','index.html','teacherresources/index.html','bb/play/account/assignments.js']:
        require((root/key).is_file(),key)
    checks=json.loads((HERE/'manifest.json').read_text())
    for name,h in checks.items():
        p=HERE/name
        require(p.resolve().is_relative_to(HERE) and not p.is_symlink() and hashlib.sha256(p.read_bytes()).hexdigest()==h,name)
    writes=set()
    def save(key,data):
        dest=root/key
        require(not dest.is_symlink() and dest.resolve().is_relative_to(root) and key not in writes,key)
        require(len(data)<10_000_000,key)
        writes.add(key)
        install.save(dest,data)
    for name,(n,rule) in BUNDLES.items():
        with zipfile.ZipFile(HERE/name) as z:
            if n is not None:require(len(z.namelist())==n,name)
            for path in z.namelist():
                require(re.fullmatch(rule,path),path)
                save(path,z.read(path))
    # The standalone Field Book scenes own the notebook cues.
    notebook_gallery.join(root)
    for name in ('Teaching-Cards.pdf','Quest-Worksheets.pdf'):
        save('teacherresources/quests/'+name,(HERE/name).read_bytes())
    for key in checks:
        if key.startswith('student/'):
            name=key.removeprefix('student/')
            require(re.fullmatch(r'bb/(play/Apps/hero\.js|study/book\.js|play/account/[a-z0-9-]+\.(?:js|html|css|txt))',name),name)
            save(name,(HERE/key).read_bytes())
    with tempfile.TemporaryDirectory() as d:
        temp=Path(d)
        (temp/'Module-Multiverse.html').write_bytes((root/'modules/multiverse/index.html').read_bytes())
        (temp/'rainbowship.png').write_bytes((root/'modules/assets/bb-crossings/rainbowship.png').read_bytes())
        lesson_copy.run(root,temp,temp/'lessons.json')
        related.run(root,temp,temp/'search.json')
        install.run(root,temp,temp/'navigation.json')
        events=json.loads((temp/'navigation.json').read_text())
        totals=support.run(root)
        require(totals['pages']+totals['verification']==len(events['pages']),'Coverage counts differ')
        for rel,row in events['pages'].items():
            p=root/rel
            data=p.read_bytes()
            if row['status']=='non-page':
                require(support.VERIFICATION.fullmatch(data),rel)
                continue
            require(data.count(b'id="ss-work-credit"')==1 and data.count(b'>Support the work</a>')>=1,rel)
            require(hashlib.sha256(support.OWN.sub(b'',data)).hexdigest()==row['sha256'],rel)
        print('Bookworm Burrows and Module Multiverse',len(writes),'files. Site support',totals)
if __name__=='__main__':
    publish(Path(sys.argv[1]))

