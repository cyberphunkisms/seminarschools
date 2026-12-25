"""Extract exactly two unchanged PNGs from the hosted Module Multiverse output."""
from pathlib import Path
import argparse,base64,hashlib,json,re,os,tempfile
PAGE='modules/multiverse/index.html'
PREFIX='modules/assets/multiverse/hosted-css/'
KEY='multiverse_hosted_css_continuity'
BEFORE='536ad4edc722ca76bae2655133f34c0a54ab0befb2ae2dea2c4bef8d750e4b9d'
AFTER='2e1e54bed0499d17245734a2907d4353e857082e524b93fcadf1527daa03cf2d'
IMAGES={'f386bd87e4ad62435c10b44f0d57b04c92a288c21d178a85d27dcfa69ef0e0a2.png':3110771,
        'fddf8ba46151b7c56ab674e745abb99da41bbdfce51678de105443b3ad1335d5.png':3247121}
PATTERN=re.compile(rb"(\.splash:before\{[^}]*?url\('|\.planet\{[^}]*?url\(')(data:image/png;base64,([A-Za-z0-9+/=]+))('\))")
def sha(data):return hashlib.sha256(data).hexdigest()
def require(ok,message):
    if not ok:raise ValueError(message)
def safe(root,rel):
    p=root/rel
    require(p.resolve()==p and p.is_relative_to(root) and not p.is_symlink(),f'Unsafe path {rel}')
    return p
def atomic(p,data):
    p.parent.mkdir(parents=True,exist_ok=True)
    fd,tmp=tempfile.mkstemp(prefix='.multiverse-',dir=p.parent)
    try:
        with os.fdopen(fd,'wb') as f:f.write(data)
        os.chmod(tmp,0o644);os.replace(tmp,p)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)
def transform(data):
    require(sha(data)==BEFORE,'Unreviewed Multiverse predecessor')
    found=list(PATTERN.finditer(data))
    require(len(found)==2 and len({m[1].split(b'{',1)[0] for m in found})==2,'Ambiguous CSS image rules')
    assets={}
    def replace(m):
        binary=base64.b64decode(m[3],validate=True);name=sha(binary)+'.png'
        require(name in IMAGES and len(binary)==IMAGES[name] and binary.startswith(b'\x89PNG\r\n\x1a\n') and name not in assets,'Unreviewed asset')
        assets[name]=binary
        return m[1]+('/'+PREFIX+name).encode()+m[4]
    out=PATTERN.sub(replace,data)
    require(set(assets)==set(IMAGES) and sha(out)==AFTER,'Unreviewed hosted successor')
    require(reverse(out,assets)==data,'Inverse differs')
    return out,assets
def reverse(out,assets):
    require(sha(out)==AFTER and set(assets)==set(IMAGES),'Unreviewed hosted successor or assets')
    for name,data in assets.items():
        require(sha(data)+'.png'==name and len(data)==IMAGES[name],'Image digest differs')
        url=('/'+PREFIX+name).encode();require(out.count(url)==1,'Image URL not unique')
        out=out.replace(url,b'data:image/png;base64,'+base64.b64encode(data))
    require(sha(out)==BEFORE,'Inverse differs')
    return out
def publish(root,check=False):
    root=root.resolve();require(root.name=='public','Hosted public projection only')
    page=safe(root,PAGE);marker=safe(root,'site-release.json');data=page.read_bytes();m=json.loads(marker.read_bytes());digests=m['asset_digests']
    receipt={PAGE:{'before':BEFORE,'after':AFTER}}
    files={n:safe(root,PREFIX+n) for n in IMAGES}
    if KEY in m:
        require(m[KEY]==receipt and digests.get(PAGE)==AFTER,'Invalid marker receipt')
        assets={n:p.read_bytes() for n,p in files.items()}
        require(all(digests.get(PREFIX+n)==n[:-4] for n in IMAGES),'Image marker digest differs')
        reverse(data,assets)
        print('Multiverse hosted CSS: verified exact prior application')
        return
    require(not check,'Hosted CSS receipt missing')
    require(digests.get(PAGE)==BEFORE,'Marker predecessor differs')
    require(all(PREFIX+n not in digests for n in IMAGES),'Unexpected preexisting image marker')
    out,assets=transform(data)
    # Reject collision before any writes. Exact orphan image files are harmless,
    # allowing a clean rebuild to reuse them after a partial publisher failure.
    for n,p in files.items():
        require(not p.exists() or (p.is_file() and p.read_bytes()==assets[n]),'Image destination collision')
    for n,p in files.items():
        if not p.exists():atomic(p,assets[n])
    atomic(page,out)
    digests[PAGE]=AFTER
    for n in IMAGES:digests[PREFIX+n]=n[:-4]
    m[KEY]=receipt;atomic(marker,(json.dumps(m,indent=2,ensure_ascii=False)+'\n').encode())
    publish(root,check=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args();publish(args.root,args.check)
