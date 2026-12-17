from pathlib import Path
import collections,json,random

folder=Path(__file__).resolve().parent
def read(name):return json.loads((folder/name).read_text(encoding='utf8'))
def dump(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def build(site):
 out=site/'modules/practice'
 (out/'sheets').mkdir(exist_ok=True,parents=True)
 acc={'skills':read('skills.json'),'tasks':{}}
 for name in ['lessons','gallery0','gallery1','fieldbook']:acc['tasks'].update(read(name+'.json'))
 assert len(acc['tasks'])==2053
 server={}
 targets=dict(zip('ART MAT GEO HIS ENG PHI LAN SCI BUS CMP XCU CAR HPE RES'.split(),'E4 M4 M4 J2 M3 J4 E1 J2 J3 M2 M5 R1 D5 Q4'.split()))
 names=dict(ART='Arts and music',BUS='Business and economics',CAR='Careers and study skills',CMP='Computing',ENG='English and literacy',GEO='Geography and mapping',HIS='History and social studies',HPE='Health and physical education',LAN='World languages',MAT='Mathematics',PHI='Philosophy and ethics',SCI='Science',XCU='Cross-curricular',RES='Research studio')
 items={};data={};nf=0
 def add(row,v,code,track,apply,refs):
  id=row['id'];lo=int(row['grade_min']);hi=int(row['grade_max']); 
  assert id not in items and 1<=lo<=hi<=12
  for k in ['family','scene','teach','ask','quiz','why','next','proof','turn']:
   assert type(v[k])==str and v[k].strip(), (id,k,v)
  a=v['choices'];assert len(set(str(x).casefold().strip() for x in a))==len(a)==3,(id,a)
  a=list(map(str,a));good=a[0];random.Random(id).shuffle(a)
  v.update(choices=a,answer=a.index(good),apply=apply,refs=refs)
  title=row['title'];family=v['family']
  items[id]=[code,lo,hi,title,row['strand'],family,row['source'],row['language'],row['type'],track]
  data[id]=dict(v,licence=row['licence'],paid=row['paid_class_use'],basis=row['grade_basis'].replace('my estimate','estimated').replace('my grade','estimated grade'),status=row['link_status'])
  key='ss-lab-'+id.lower();route='/modules/practice/#'+id
  assert key not in server
  common=dict(task=v['ask']+' '+v['next'],targets=targets[code],proof=v['proof']+' Include your decision and a fresh application to “'+title+'”.',flagged=False)
  server[key]=dict(common,low=lo,high=hi)
  acc['tasks'][key]=dict(common,title=title,subject=names[code],code=id,kind='Worksheet',route=route,page=route[1:],tags=[family,row['strand'],f'Grades {lo}–{hi}',id],low=lo,high=hi,check=v['proof'])
 for start in [1,151,301]:
  for id,(a,v) in read('research'+str(start)+'.json').items():
   pre,lo,hi,title,strand,family,source,lang,kind,track=a
   r=dict(id=id,grade_min=lo,grade_max=hi,title=title,strand=strand,source=source,language=lang,type=kind,licence=v['licence'],paid_class_use=v['paid'],grade_basis=v['basis'],link_status=v['status'])
   original=v['choices'].copy();good=original[v['answer']]
   v['choices']=[good]+[x for x in original if x!=good]
   add(r,v,pre,track,v['apply'],v['refs'])
   data[id]['choices']=original;data[id]['answer']=original.index(good)
 assert len(data)==len(items)==450 and len(acc['tasks'])==2503
 packs=collections.defaultdict(dict)
 for k,v in data.items():packs[k.split('-')[0].lower()][k]=v
 for k,v in packs.items():(out/'sheets'/(k+'.json')).write_text(dump(v),encoding='utf8')
 (out/'catalogue.json').write_text(dump(dict(names=names,items=items)),encoding='utf8')
 (site/'bb/play/account/assignments.js').write_text('window.BB_DATA='+dump(acc)+';\n',encoding='utf8')
 print('Built',len(data),'worksheets and',len(acc['tasks']),'assignment routes.')
