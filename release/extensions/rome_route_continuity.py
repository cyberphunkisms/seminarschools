"""Preserve accepted logical extensionless Rome/Zulu links before notebook publishers."""
from pathlib import Path
import hashlib,json,re,sys
KEY='modules/rome-zulu/'
ROWS={
 KEY+'rome.html':('0cbf52f2583702518cb2e3583982ba6ea9be898cf2afe4945bf8596417bbe68f','78beaad28d2bc65ac2583fb431a082c06dd468ecfbac44aa39aa0a75adf80a58',4),
 KEY+'zulu.html':('6ad289cf5af8944cc459fa8751c2c167f2744f2f7a3c759682d347f64ebee20f','0083e2000eb9975db25d63ea0bd554cb5db9751806b86a68a4b60798d084cf13',5),
 KEY+'compare.html':('5d8d5a6ce2aa7ae1f21c7f36f7b0904c7de61269c4dc36864cd1b3e57671b5ad','029382ee625cdcb7ef658ac6601ba9d6776b56b064c93237c94f6b1bd972c13b',9),
 'teacherresources/quests/l-225/index.html':('6d4953c70165d54dad9e09988ccba90c074bed05b26d50f0df0115619acbd05d','48fe3cc8af006420d78018a858459397d39cc750e115b632124f19db30ecff45',1),
}
FINAL={'modules/rome-zulu/rome.html': 'f661cbb0fb7ae408711f7e5515f2e579928215400790b32b85ce1539338a7392', 'modules/rome-zulu/zulu.html': 'bdcb8b45b07b26e340c47179ce943c05f131013ddd30af476a77997d06a18d34', 'modules/rome-zulu/compare.html': '07318d8435bc93dc966a27297979a5c9876808d346510aff01773671eca7845a', 'teacherresources/quests/l-225/index.html': '13245a0cc9134748bef91c33b58638afce352a92bde30761bc4e62525dad0d3b'}
sha=lambda b:hashlib.sha256(b).hexdigest()
GUIDE='teacherresources/quests/l-225/index.html'
def run(root):
 root=Path(root).resolve(strict=True);marker=root/'site-release.json';meta=json.loads(marker.read_text());plans={}
 for key,(old,new,count) in ROWS.items():
  p=root/key
  if not p.is_file() or p.resolve()!=p:raise ValueError('Missing/linked path '+key)
  b=p.read_bytes();h=sha(b);record=meta['asset_digests'].get(key)
  if h==FINAL[key]:
   if record!=h:raise ValueError('Unbound final successor '+key)
   continue
  if h not in (old,new) or record not in (None,old,new):raise ValueError('Unknown source '+key)
  if h==old:
   s=b.decode('utf-8')
   if key==GUIDE:
    before='<a href="https://seminarschools.com/modules/rome-zulu/rome.html" rel="noreferrer noopener">Rome and Zulu · 225 ↗</a>'
    after="<a href='https://seminarschools.com/modules/rome-zulu/rome' rel='noreferrer noopener'>Rome and Zulu · 225 ↗</a>"
    if s.count(before)!=count:raise ValueError('Missing guide link')
    s=s.replace(before,after)
   else:
    s,n=re.subn(r'href="(rome|zulu|compare|worksheets|zulu-caption-lab)\.html(#[^"<>]*)?"',lambda m:"href='/modules/rome-zulu/"+m[1]+(m[2] or '')+"'",s)
    if n!=count:raise ValueError('Route count differs '+key)
   if sha(s.encode())!=new:raise ValueError('Expected exact accepted source '+key)
   plans[p]=s.encode()
  meta['asset_digests'][key]=new
 # Preserve metadata only if the recorded source bytes match.
 for p,b in plans.items():p.write_bytes(b)
 if plans or any(json.loads(marker.read_text())['asset_digests'].get(k)!=meta['asset_digests'][k] for k in ROWS):marker.write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
 print('Logical Rome/Zulu URI continuity:',len(plans),'content paths restored, 19 links')
 return len(plans)
if __name__=='__main__':run(sys.argv[1])
