"""Late generated-page extension: exact release-selected pages only. No network."""
from pathlib import Path
import hashlib,json,sys,html
from reportlab.graphics.barcode.qr import QrCodeWidget
BASE='https://seminarschools.com/modules/rome-zulu/'
KEY='modules/rome-zulu/'
ORIGINAL={
 'rome':'78beaad28d2bc65ac2583fb431a082c06dd468ecfbac44aa39aa0a75adf80a58',
 'zulu':'0083e2000eb9975db25d63ea0bd554cb5db9751806b86a68a4b60798d084cf13',
 'compare':'029382ee625cdcb7ef658ac6601ba9d6776b56b064c93237c94f6b1bd972c13b',
 'worksheets':'601bb77028edef99575887cb6ee4952441ed640ce3f4502850aed4225841abef'}
MARKER_PREDECESSOR={'compare': '5d8d5a6ce2aa7ae1f21c7f36f7b0904c7de61269c4dc36864cd1b3e57671b5ad', 'rome': '0cbf52f2583702518cb2e3583982ba6ea9be898cf2afe4945bf8596417bbe68f', 'worksheets': '601bb77028edef99575887cb6ee4952441ed640ce3f4502850aed4225841abef', 'zulu': '6ad289cf5af8944cc459fa8751c2c167f2744f2f7a3c759682d347f64ebee20f'}
CUES={
 'rome':'Keep a dated Senate page in your own notebook. Write what the senator can see or hear on one side and what you suspect on the other. After Pompey’s private explanation, keep your first prediction and write beside it the clue that changed or confirmed it. Give the historical passage its own source note.',
 'zulu':'Give your dated notebook page two columns, Officers and Patients. Write your competing headlines, underline who acts in each, and keep both versions when you revise one after reading Chard’s report or the newspaper. Mark the evidence that supports your revision and the motive you still cannot establish.',
 'compare':'Open your Rome and Zulu notebook pages together. Copy your first rule in a dated entry, then identify which source and scene detail from each case could change it. Write the revised rule beneath the original and explain why the concert challenge before noon differs from the one after noon.'}
STYLE='''<style id="rome-annotation-style">.rome-notebook{margin:.7rem 0;padding:.55rem .75rem;border-inline-start:3px solid currentColor;border-radius:.45rem;line-height:1.45}.rome-notebook p{margin:.15rem 0}.rome-notebook a{overflow-wrap:anywhere;color:inherit;text-decoration:underline}.rome-sheet-note{display:grid;grid-template-columns:minmax(0,1fr) 64px;gap:.5rem;align-items:center}.rome-sheet-note svg{display:block;width:64px;height:64px;max-width:100%;background:#fff}.rome-sheet-note a{font-size:.89em}@media print{.rome-notebook{margin:.08in 0;padding:.04in .09in;font-size:9.5pt;line-height:1.24;break-inside:avoid;color:#111}.rome-sheet-note{grid-template-columns:minmax(0,1fr) .58in;gap:.08in}.rome-sheet-note svg{width:.58in;height:.58in}.rome-sheet-note a{font-size:8.5pt;white-space:nowrap;overflow-wrap:normal}.worksheets #bb-passport,.worksheets #bb-track,.worksheets .study-top,.worksheets #ss-work-credit,.worksheets footer,.worksheets .study-bottom{display:none!important}.worksheets,.worksheets .shell,.worksheets .worksheet,.worksheets textarea{background:#fff!important}.worksheets .worksheet{break-before:page}.worksheets .worksheet:first-of-type{break-before:auto}}</style>'''
def sha(b):return hashlib.sha256(b).hexdigest()
def once(s,old,new):
 if s.count(old)!=1:raise ValueError('missing or ambiguous insertion: '+old[:90])
 return s.replace(old,new,1)
def qr(url):
 q=QrCodeWidget(url);q.qr.make();m=q.qr.modules;n=len(m)+8
 path=''.join(f'M{x+4} {y+4}h1v1h-1z' for y,row in enumerate(m) for x,b in enumerate(row) if b)
 return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" aria-hidden="true" shape-rendering="crispEdges"><rect width="{n}" height="{n}" fill="#fff"/><path d="{path}" fill="#000"/></svg>'
def box(n,sheet=False):
 target=BASE+n+'.html'
 link=(f'<p><a href="{target}">{target.removeprefix("https://")}</a></p>' if sheet else '<p><a href="/modules/rome-zulu/worksheets.html">Use the printable sheets if you prefer.</a> Your paper notes remain valid without an account.</p>')
 cls='rome-notebook'+(' rome-sheet-note' if sheet else '')
 inner=f'<div><p><strong>Your notebook.</strong> {html.escape(CUES[n])}</p>{link}</div>'
 return f'<aside class="{cls}" data-annotation="{n}" aria-label="Notebook guidance for {n}">{inner}{qr(target) if sheet else ""}</aside>'
def transform(n,raw):
 text=raw.decode('utf-8');text=once(text,'</head>',STYLE+'</head>')
 if n in ('rome','zulu'):
  old='<label for="ss-draft">Your response</label>';text=once(text,old,box(n)+old)
 elif n=='compare':
  old='<section><h2>Build a defensible comparison</h2>';text=once(text,old,box(n)+old)
 else:
  for section,cue in [('rome','rome'),('zulu','zulu'),('pair','compare')]:
   anchor=f'<section class="worksheet" id="{section}">';start=text.index(anchor);i=text.index('</h2>',start)+5
   text=text[:i]+box(cue,True)+text[i:]
 return text.encode('utf-8')
def apply(root):
 root=Path(root).resolve();marker=root/'site-release.json';m=json.loads(marker.read_text());changes={}
 # Plan everything before writes; the generated media pages are expected exactly as in the verified base.
 for n,digest in ORIGINAL.items():
  k=KEY+n+'.html';p=root/k;b=p.read_bytes();h=sha(b)
  if h==digest:
   if m['asset_digests'].get(k) not in (h,MARKER_PREDECESSOR[n]):raise ValueError('unbound predecessor '+k)
   nb=transform(n,b);changes[p]=nb
  else:
   # Existing generated-page extension must bind to the exact known output, not a loose marker.
   if h!=FINAL[n] or m['asset_digests'].get(k)!=h:raise ValueError('unexpected input '+k)
 for p,b in changes.items():m['asset_digests'][str(p.relative_to(root))]=sha(b)
 for p,b in changes.items():p.write_bytes(b)
 if changes:marker.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
 return len(changes)
FINAL={'rome': 'f661cbb0fb7ae408711f7e5515f2e579928215400790b32b85ce1539338a7392', 'zulu': 'bdcb8b45b07b26e340c47179ce943c05f131013ddd30af476a77997d06a18d34', 'compare': '07318d8435bc93dc966a27297979a5c9876808d346510aff01773671eca7845a', 'worksheets': 'c20abae188b5373ca46ba1c0bb8408a326540eec399555d05f134fba4a8ba409'}
if __name__=='__main__':print('Rome/Zulu notebook pages changed:',apply(sys.argv[1]))
