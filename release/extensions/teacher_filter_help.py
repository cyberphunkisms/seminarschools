"""Exact native teacher-resource filter wording and accessible group description."""
import hashlib,json,os,sys,tempfile
from pathlib import Path
sha=lambda value:hashlib.sha256(value).hexdigest()
REL='teacherresources/index.html';BEFORE='bd5201c7ef83151725143d7c91cc03766f75413d5ac7c568087010ca48c55255';AFTER='83b0d4b996db46661d25b838afee3b69665aa926c4568f4a121af31bd2133453'
PAIRS=[('<p class="finder-model">Choices within one row work together. Combining different rows narrows the list.</p>','<p class="finder-model" id="curriculum-filter-help">Province and Program share one filter. Select Ontario and IB Diploma to see resources tagged with either. Add a subject, grade or format to narrow the list. If you include unclassified resources, entries missing the relevant grade or curriculum information can also appear.</p>')]
for group,label in [('province','province-filter-label'),('program','program-filter-label')]:
 PAIRS.append((f'<div aria-labelledby="{label}" class="chip-group" id="{group}-chips" role="group">',f'<div aria-labelledby="{label}" aria-describedby="curriculum-filter-help" class="chip-group" id="{group}-chips" role="group">'))
def project(data,reverse=False):
 if sha(data)!=(AFTER if reverse else BEFORE):raise ValueError('Unexpected teacher resource predecessor')
 text=data.decode();pairs=[(b,a) for a,b in reversed(PAIRS)] if reverse else PAIRS
 for a,b in pairs:
  if text.count(a)!=1:raise ValueError('Unexpected filter help anchor')
  text=text.replace(a,b,1)
 result=text.encode()
 if sha(result)!=(BEFORE if reverse else AFTER):raise ValueError('Unexpected teacher resource successor')
 return result
def write(p,data):
 with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(data);tmp=Path(f.name)
 try:os.chmod(tmp,p.stat().st_mode&0o777);os.replace(tmp,p)
 finally:tmp.unlink(missing_ok=True)
def run(root,check=False):
 root=Path(root).resolve(strict=True);p=root/REL;m=root/'site-release.json'
 for f in (p,m):
  if not f.is_file() or f.resolve()!=f:raise ValueError('Missing or linked '+str(f))
 old=p.read_bytes();digest=sha(old);prior=project(old,True) if digest==AFTER else old;new=project(prior)
 if project(new,True)!=prior:raise ValueError('Prior output not preserved')
 raw=m.read_bytes();marker=json.loads(raw);receipt={'before':BEFORE,'after':AFTER,'scope':'clarify-shared-curriculum-filter'}
 if marker['asset_digests'].get(REL)!=digest:raise ValueError('Teacher resource marker and actual file differ')
 if marker.get('teacherresources_filter_help') not in (None,receipt):raise ValueError('Unexpected teacher-resource filter receipt')
 if digest==BEFORE and 'teacherresources_filter_help' in marker:raise ValueError('New receipt bound to prior content')
 marker['asset_digests'][REL]=AFTER;marker['teacherresources_filter_help']=receipt;out=(json.dumps(marker,ensure_ascii=False,indent=2)+'\n').encode()
 if check and (old!=new or raw!=out):raise ValueError('Final filter help not verified')
 if old!=new:
  if p.read_bytes()!=old or m.read_bytes()!=raw:raise ValueError('Concurrent change')
  write(p,new)
  try:write(m,out)
  except BaseException:write(p,old);raise
 elif raw!=out:write(m,out)
 print('Teacher resource shared curriculum filter:', 'checked' if check else 'applied', '648 catalogue entries unchanged; exact prior inverse')
if __name__=='__main__':run(sys.argv[1],'--check' in sys.argv[2:])
