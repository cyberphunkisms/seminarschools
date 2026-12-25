"""Combined private non-novel stage candidate: 315 quests and 317 teaching cards. Run after all existing publishers in a disposable public tree only.
Refuses any new target bytes, mixed state, duplicate application, wrong release family, or unsafe path.
Do not add this to production build without approved release integration and full gates.
"""
from pathlib import Path
from hashlib import sha256
from tempfile import NamedTemporaryFile
import json,html,os,sys
BASE=Path(__file__).resolve().parent
RULES=json.loads((BASE/'target-hashes.json').read_text())
CORE=json.loads((BASE/'core-cues.json').read_text())
CARDS=json.loads((BASE/'card-cues.json').read_text())
EXTRA=json.loads((BASE/'extra-cues.json').read_text())
STANDALONE=json.loads((BASE/'main-cues.json').read_text())
CUES={**CORE,**CARDS,**EXTRA}
QUIET_CARDS=('L-162','L-280')
GEO_CARDS=tuple(k for k in CARDS if k.startswith('L-CGC1W-'))
GUIDED_CARDS=('L-14', 'L-35', 'L-239', 'L-261', 'L-292', 'L-12', 'L-15', 'L-32', 'L-38', 'L-50', 'L-74', 'L-91', 'L-92', 'L-101', 'L-107', 'L-114', 'L-118', 'L-120', 'L-124', 'L-217', 'L-262', 'L-269', 'L-270', 'L-271', 'L-272', 'L-273', 'L-284', 'L-286')
MAIN_QUIET=('L-22','L-279')
MAIN_CARDS=('L-4', 'L-9', 'L-13', 'L-18', 'L-21', 'L-22', 'L-34', 'L-37', 'L-44', 'L-48', 'L-51', 'L-59', 'L-64', 'L-67', 'L-68', 'L-69', 'L-70', 'L-73', 'L-75', 'L-83', 'L-97', 'L-102', 'L-103', 'L-108', 'L-119', 'L-130', 'L-131', 'L-132', 'L-135', 'L-209', 'L-210', 'L-218', 'L-276', 'L-277', 'L-278', 'L-279', 'L-281', 'L-282', 'L-285', 'L-287', 'L-289', 'L-291', 'L-2', 'L-6', 'L-25', 'L-30', 'L-31', 'L-62', 'L-71', 'L-72', 'L-76', 'L-78', 'L-82', 'L-84', 'L-86', 'L-89', 'L-90', 'L-98', 'L-99', 'L-100', 'L-105', 'L-113', 'L-122', 'L-123', 'L-127', 'L-129', 'L-225', 'L-288', 'L-290')
RELEASE='seminar-schools-illustrated-notebooks-2026-12-22'
COMMIT='0001f581d3d5ef3849b78fe3322d044bf8f8f03e'
PDF='teacherresources/quests/Quest-Worksheets.pdf';CARDPDF='teacherresources/quests/Teaching-Cards.pdf';WEB='modules/multiverse/index.html';MIRROR='modules/school-multiverse/index.html'
MARKER='grade4_notebook_revision'
def hashbytes(data):return sha256(data).hexdigest()
def safe(root,key):
 p=root/key
 if p.resolve()!=p or not p.is_relative_to(root) or not p.is_file():raise ValueError('Missing or unsafe required path: '+key)
 return p

def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Expected exactly one insertion anchor')
 return s.replace(a,b,1)

def source_transform(key,raw):
 if key==CARDPDF:
  return raw+(BASE/'Teaching-Cards-grade4.tail').read_bytes()
 if key==PDF:
  return raw+(BASE/'Quest-Worksheets-grade4.tail').read_bytes()
 s=raw.decode()
 code=(BASE/'web-insertion.js').read_text()
 if key in (WEB,MIRROR):
  anchor=" if(S.move||S.limit)parts+="
  card_map=json.dumps({k:v for k,v in CARDS.items() if k not in QUIET_CARDS and k not in GEO_CARDS and k not in MAIN_CARDS and k not in GUIDED_CARDS},ensure_ascii=False,separators=(',',':'))
  quiet_map=json.dumps({k:CARDS[k] for k in QUIET_CARDS+GEO_CARDS+MAIN_CARDS+GUIDED_CARDS},ensure_ascii=False,separators=(',',':'))
  quiet_helper="function quietNotebook(x){const cue=("+quiet_map+")[x.id];const guided=("+json.dumps(GUIDED_CARDS)+").includes(x.id);if(guided&&!(x.checkFirst&&(x.teen||x.flagged||x.id==='L-284'&&x.readQuietly)&&allow(x)))return '';return x.kind==='lesson'&&x.track!=='studio'&&(x.readQuietly||x.grade===9&&x.id.startsWith('L-CGC1W-')||(!x.readQuietly&&!x.flagged&&!x.teen&&("+json.dumps([k for k in MAIN_CARDS if k not in MAIN_QUIET])+").includes(x.id))||guided)&&cue?'<aside class=\"box\" aria-label=\"Your notebook\" data-quiet-notebook=\"'+e(x.id)+'\"><p>'+e(cue)+'</p></aside>':''}\n"
  standalone_map=json.dumps(STANDALONE,ensure_ascii=False,separators=(',',':'))
  standalone_helper="function standaloneNotebook(x){const cue=("+standalone_map+")[x.id];return x.kind==='lesson'&&x.track!=='studio'&&!x.readQuietly&&!x.checkFirst&&!x.flagged&&!x.teen&&cue?'<aside class=\"box\" aria-label=\"Your notebook\" data-standalone-notebook=\"'+e(x.id)+'\"><strong>Your paper notebook</strong><p>'+e(cue)+'</p></aside>':''}\n"
  s=once(s,'function goLinks(x){',quiet_helper+standalone_helper+'function goLinks(x){')
  if 'L-HUGHES' in STANDALONE: s=once(s,"+interpret5.anchor(x)+field(x.id,'prediction','Save your first reading in your own words. A partner can write down what you said.')",'+interpret5.anchor(x)+"<aside class=\\"box\\" aria-label=\\"Your notebook\\" data-first-notebook=\\"L-HUGHES\\"><strong>Your paper notebook</strong><p>Start with two columns in your notebook, what Roger does and what you think it might mean. Keep a possible supporting detail and a detail that makes you doubt your first idea.</p></aside>"+field(x.id,\'prediction\',\'Save your first reading in your own words. A partner can write down what you said.\')')
  anchor_quiet="+'</p></section>'+sourcePractice(x)+field(x.id,'response',label)"
  s=once(s,anchor_quiet,"+'</p></section>'+quietNotebook(x)+standaloneNotebook(x)+sourcePractice(x)+field(x.id,'response',label)")
  insert=" const cardNotebookCue=("+card_map+")[x.id];\n if(cardNotebookCue)parts+='<p class=\"planInvitation grade4-card-notebook\" data-card-notebook=\"'+e(x.id)+'\"><strong>Your notebook.</strong> '+e(cardNotebookCue)+'</p>';\n"
  s=once(s,anchor,insert+anchor)
 if key==WEB:
  anchor=" if(now&&I[now].track!=='studio'&&window.BBNotebook){"
  return once(s,anchor,code+anchor).encode()
 if key==MIRROR:
  anchor=" const firstBox=$('entry')?.querySelector('textarea[data-field]:not(details textarea)')"
  code=once(code,"note.className='bb-notebook grade4-notebook-prompt'","note.className='grade4-notebook-prompt'")
  style='.grade4-notebook-prompt{border:1px solid #bcaa7e;background:#fff6dc;color:#122d43;border-radius:10px;margin:.8em 0;padding:.52em .84em;overflow-wrap:anywhere;break-inside:avoid}.grade4-notebook-prompt p{margin:.35em 0;line-height:1.45}'
  # Single first CSS closing tag, without adding styles elsewhere or changing player controls.
  if '</style>' not in s:raise ValueError('Expected mirror native style')
  s=s.replace('</style>',style+'</style>',1)
  return once(s,anchor,code+anchor).encode()
 if key.startswith('teacherresources/quests/'):
  code=key.split('/')[-2].upper();old='<h2>How to teach it</h2>'
  if code in CORE:cue,teacher=CORE[code]
  elif code in EXTRA:cue=EXTRA[code];teacher='Have the learner save the dated first drawing, note or explanation alongside the later attempt. Use the exact first-attempt and changed-case criteria below to ask what the learner observed, what changed, and what remains uncertain.'
  elif code in GUIDED_CARDS:cue=CARDS[code];teacher='Keep the original reading notice. Respect any reading alternative or stop point the lesson offers. Invite the learner to date the page and discuss the evidence with a trusted guide. The learner does not need to enter the optional game.'
  elif code in MAIN_CARDS:cue=CARDS[code];teacher='Invite the learner to date the page. Use the original task and check below to review the actual evidence, then leave space for the learner to add a later thought or correction.'
  else:cue=CARDS[code];teacher='Ask the learner to keep a dated first response and a separate response to the new case. Use the first-attempt and changed-case criteria below to check the exact clue supporting the learner’s chosen move, then allow a later revision.'
  if f'#{code}' not in s or 'grade4-notebook-guide' in s:raise ValueError('Guide identity or duplicate')
  add=old+'<aside class="case grade4-notebook-guide" aria-label="Notebook guidance"><h3>Keep the learner’s own notebook</h3><p>'+html.escape(cue)+'</p><p>'+html.escape(teacher)+' The learner can bring the dated page to a teacher; a photograph is optional and does not award credit.</p></aside>'
  if code in STANDALONE: add=once(add,'</aside>','<h4>Without the optional game</h4><p>'+html.escape(STANDALONE[code])+'</p></aside>')
  return once(s,old,add).encode()
 raise ValueError('Not an allowed target: '+key)

def outcome(root):
 root=Path(root).resolve(strict=True);marker=safe(root,'site-release.json');marker_raw=marker.read_bytes();j=json.loads(marker_raw)
 if j.get('release_id')!=RELEASE:raise ValueError('Release family changed; reconcile before applying this candidate')
 if j.get('commit')!=COMMIT:
  # A later candidate commit must really descend from the reviewed source; exact
  # target hashes below are still mandatory. Unavailable history is a blocker.
  import re,subprocess
  checkout=BASE.parents[1];candidate=j.get('commit','')
  if not re.fullmatch('[0-9a-f]{40}',candidate):raise ValueError('Candidate release commit missing')
  head=subprocess.run(['git','-C',str(checkout),'rev-parse','HEAD'],capture_output=True,text=True,check=True).stdout.strip()
  ancestry=subprocess.run(['git','-C',str(checkout),'merge-base','--is-ancestor',COMMIT,candidate],capture_output=True)
  if head!=candidate or ancestry.returncode!=0:raise ValueError('Reviewed parent not verified in current candidate ancestry')
 tags=j.get('asset_digests');
 if not isinstance(tags,dict):raise ValueError('Missing asset manifest')
 paths={k:safe(root,k) for k in RULES};states={};originals={}
 for k,p in paths.items():
  data=p.read_bytes();h=hashbytes(data);record=RULES[k]
  if h==record['before']:states[k]='before'
  elif h==record['after']:states[k]='after'
  else:raise ValueError('Target changed: '+k)
  if k in tags and tags[k]!=h:raise ValueError('Marker hash disagrees: '+k)
  originals[k]=data
 if len(set(states.values()))!=1:raise ValueError('Mixed source/revised state; refuse partial update')
 if 'after' in states.values():
  if j.get(MARKER)!={'scope':'All Grades 1–12 learner-facing activities (849 distinct; 482 worksheets and 367 teaching cards; 247 guide-only cases separate)','source_release':RELEASE,'targets':len(RULES)} or any(tags.get(k)!=r['after'] for k,r in RULES.items()):raise ValueError('Previously modified files lack complete release receipt')
  return 'already current',{},{}
 if MARKER in j:raise ValueError('Unreconciled prior scope receipt')
 staged={}
 for k,original in originals.items():
  altered=source_transform(k,original)
  if hashbytes(altered)!=RULES[k]['after']:raise ValueError('Unexpected transformed hash: '+k)
  staged[k]=altered
 for k,record in RULES.items():tags[k]=record['after']
 j[MARKER]={'scope':'All Grades 1–12 learner-facing activities (849 distinct; 482 worksheets and 367 teaching cards; 247 guide-only cases separate)','source_release':RELEASE,'targets':len(RULES)}
 staged['site-release.json']=(json.dumps(j,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode();originals['site-release.json']=marker_raw
 return 'prepared',staged,originals

def run(root,apply=False):
 root=Path(root).resolve(strict=True);status,staged,originals=outcome(root)
 if not apply or not staged:return status,len(staged)
 # Make every replacement before touching any original, then recheck each original. Marker last.
 pending={};done=[]
 def replace(k,data):
  dest=safe(root,k)
  with NamedTemporaryFile(dir=dest.parent,delete=False) as f:f.write(data);temp=Path(f.name)
  try:os.chmod(temp,dest.stat().st_mode & 0o777);os.replace(temp,dest)
  finally:temp.unlink(missing_ok=True)
 try:
  for k,data in staged.items():
   p=safe(root,k)
   with NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(data);pending[k]=Path(f.name)
   os.chmod(pending[k],p.stat().st_mode & 0o777)
  if any(safe(root,k).read_bytes()!=data for k,data in originals.items()):raise RuntimeError('Source changed during preflight')
  for k,temp in pending.items():
   os.replace(temp,safe(root,k));done.append(k)
  final,_,_=outcome(root)
  if final!='already current':raise RuntimeError('Final verification failed')
 except BaseException:
  for k in reversed(done):replace(k,originals[k])
  raise
 finally:
  for temp in pending.values():temp.unlink(missing_ok=True)
 return 'private stage applied',len(staged)
if __name__=='__main__':
 import argparse;arg=argparse.ArgumentParser();arg.add_argument('root',type=Path);arg.add_argument('--apply',action='store_true');a=arg.parse_args();print(run(a.root,a.apply))
