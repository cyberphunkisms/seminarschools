"""Late native DM* navigation repairs. Public model only; no campaign data writes."""
from pathlib import Path
import hashlib,json,os,re,sys,tempfile
sha=lambda b:hashlib.sha256(b).hexdigest()
TRIAL={'label':'Prepare a trial','url':'/dominusmundi/#campaign-setup','note':'Choose group or solo setup before you start. Preparing a trial does not start or change a campaign.'}
CAMPAIGN='/games/scramble-for-africa/'
BASE={
 'games/index.html':'4af91f6139ad4cb4789bb3e36c1584846f779d0e2818fbd942d36a713dc3cac1',
 'games/catalog.json':'8db9c311a48c0c1c069116a1e435403dbfb94f77eccb34603783377d08f18409',
 'dominusmundi/mindmap/index.html':'fcc081920246a3226fb7cd6ad9cad8757ac11e23e011c67139c921013c0d7b91',
 'dominusmundi/mindmap/assets/atlas.js':'3fe93d3e90e184340a423d4e661530a4ed2eeb5c06e977141e788e5b49296d48'}
MODEL='dominusmundi/mindmap/graph/model.json'
SCHEMA='dominusmundi/mindmap/graph/model.schema.json'
MODEL_HASH='a42327047fdd6fc97ecf741e9c19a9217de455a27b9f82a54cfc9b544a735153'
SCHEMA_HASH='fd95ca64702f44cbf2a7e8fd8284639a24dfb54de30560a108452567782ba00d'
def replace(text,a,b):
 if text.count(a)!=1:raise ValueError('Unexpected source anchor '+a[:100])
 return text.replace(a,b,1)
def catalog_value(value):
 d=json.loads(json.dumps(value));g=next(g for g in d['games'] if g['id']=='dominus-mundi')
 c=next(c for c in g['campaigns'] if c['id']=='scramble-for-africa')
 links=g['links'];existing=[a for a in links if a['url']==TRIAL['url']]
 if existing:
  if existing!=[TRIAL]:raise ValueError('Unexpected trial link')
 else:links.insert(0,TRIAL.copy())
 dupe=[a for a in links if a['url']==CAMPAIGN]
 if dupe:
  if len(dupe)!=1 or 'directory_link' in c:raise ValueError('Unexpected campaign duplication')
  c['directory_link']=dupe[0];links.remove(dupe[0])
 elif c.get('directory_link',{}).get('url')!=CAMPAIGN:
  raise ValueError('Missing original scenario locator')
 return d
def directory(text):
 old='<a class="game-first-action" href="/dominusmundi/mindmap/">Explore the interactive mindmap</a>'
 new='<a class="game-first-action" href="/dominusmundi/#campaign-setup">Prepare a trial</a><p>Choose group or solo setup before you start. Preparing a trial does not start or change a campaign.</p><p><a href="/dominusmundi/mindmap/">Explore the interactive mindmap</a></p>'
 text=replace(text,old,new)
 src='<li><a href="/games/scramble-for-africa/">Prepare the Scramble for Africa campaign</a><small>A campaign within Dominium Mundi; choose its setup before play.</small></li>'
 text=replace(text,src,'')
 return replace(text,'<li><a href="/games/scramble-for-africa/">Scramble for Africa</a></li>',src)
def atlas_script(s):
 s=replace(s," $('#export').onclick=()=>{const a=document.createElement('a');a.href='graph/model.json';a.download='dominus-mundi-model-0.3.1.json';a.click();};\n",'')
 # Sync the visible result with history, imported data and restored view. Rebuild owns every state replacement.
 s=replace(s,"if(state.list)renderList();renderPath();route();","if(state.list)renderList();renderPath();if(cases)syncScenario();route();")
 s=replace(s,"function runScenario(id){","function syncScenario(){if($('#scenario-select').value!==state.scenarioCase||$('#scenario-result').dataset.case!==state.scenarioCase)runScenario(state.scenarioCase,false);}\n function runScenario(id,writeRoute=true){")
 s=replace(s,"state.scenarioCase=id;route();}catch(e){$('#scenario-result').textContent=e.message;}","state.scenarioCase=id;$('#scenario-result').dataset.case=id;if(writeRoute)route();}catch(e){delete $('#scenario-result').dataset.case;$('#scenario-result').textContent=e.message;}")
 s=replace(s,"resize(false);runScenario(state.scenarioCase);","resize(false);syncScenario();")
 s=replace(s,"box.append(heading,message);root.append(box);","""const links=document.createElement('p');const model=document.createElement('a');model.href='graph/model.json';model.download='dominus-mundi-model-0.3.1.json';model.textContent='Download the public model';const schema=document.createElement('a');schema.href='graph/model.schema.json';schema.download='dominus-mundi-model.schema.json';schema.textContent='Download the schema';links.append(model,' · ',schema);box.append(heading,message,links);root.append(box);""")
 return s
def atlas_html(s,oldjs,newjs):
 s=replace(s,'<button id="export" class="text-button">Download the model ↗</button>','<a id="export" class="text-button" href="graph/model.json" download="dominus-mundi-model-0.3.1.json">Download the model ↗</a>')
 s=replace(s,'<noscript><p>This atlas needs JavaScript for exploration. <a href="graph/model.json">Download the complete public model</a> to read its definitions, sources and relationships.</p></noscript>','<noscript><p>This atlas needs JavaScript for exploration. <a href="graph/model.json" download="dominus-mundi-model-0.3.1.json">Download the complete public model</a> to read its definitions, sources and relationships, or <a href="graph/model.schema.json" download="dominus-mundi-model.schema.json">download the model schema</a>.</p></noscript>')
 return replace(s,'assets/atlas.js?v='+oldjs[:12], 'assets/atlas.js?v='+newjs[:12])
def plan(files):
 # Existing static references are preserved; only the duplicated menu and native fallback are rewritten.
 result={}
 result['games/index.html']=directory(files['games/index.html'].decode()).encode()
 result['games/catalog.json']=(json.dumps(catalog_value(json.loads(files['games/catalog.json'])),ensure_ascii=False,indent=2)+'\n').encode()
 key='dominusmundi/mindmap/assets/atlas.js'
 result[key]=atlas_script(files[key].decode()).encode()
 result['dominusmundi/mindmap/index.html']=atlas_html(files['dominusmundi/mindmap/index.html'].decode(),sha(files[key]),sha(result[key])).encode()
 return result
def citation_apply(data,row,reverse=False):
 expected_in=row['after' if reverse else 'before']
 expected_out=row['before' if reverse else 'after']
 if sha(data)!=expected_in:raise ValueError('Unexpected citation predecessor')
 pairs=row['pairs']
 if reverse:pairs=[(b,a) for a,b in reversed(pairs)]
 text=data.decode()
 for a,b in pairs:text=replace(text,a,b)
 result=text.encode()
 if sha(result)!=expected_out:raise ValueError('Unexpected citation successor')
 return result
def citation_negative_controls(prior,after,citation):
 count=0
 for rel,row in citation.items():
  negative=[(prior[rel]+b'\nunknown',row,False),(after[rel]+b'\nunknown',row,True),
            (prior[rel],{**row,'after':'0'*64},False),(after[rel],{**row,'before':'0'*64},True)]
  for data,bad,reverse in negative:
   try:citation_apply(data,bad,reverse)
   except ValueError:count+=1
   else:raise ValueError('Citation guard accepted malformed predecessor or successor '+rel)
 return count
def write(p,b):
 with tempfile.NamedTemporaryFile(dir=p.parent,delete=False) as f:f.write(b);t=Path(f.name)
 try:os.chmod(t,p.stat().st_mode&0o777);os.replace(t,p)
 finally:t.unlink(missing_ok=True)
def run(root,check=False):
 root=Path(root).resolve(strict=True);here=Path(__file__).resolve().parent
 prior_spec=json.loads((here/'dm_directory_final_digests.json').read_text())
 contract=json.loads((here/'dm_atlas_citation_transparency.json').read_text())
 citation=contract['paths']
 if set(prior_spec)!=set(BASE) or set(citation)!={'dominusmundi/mindmap/assets/atlas.js','dominusmundi/mindmap/index.html'}:raise ValueError('Bad receipt scope')
 if any(prior_spec[k]!=v['before'] for k,v in citation.items()):raise ValueError('Unexpected reviewed DM predecessor')
 citation_spec={**prior_spec,**{k:v['after'] for k,v in citation.items()}}
 follow=json.loads((here/'dm_atlas_evidence_and_scope.json').read_text())['paths']
 if set(follow)!=set(citation) or any(citation_spec[k]!=v['before'] for k,v in follow.items()):raise ValueError('Unexpected reviewed citation output')
 spec={**citation_spec,**{k:v['after'] for k,v in follow.items()}}
 for rel,d in [(MODEL,MODEL_HASH),(SCHEMA,SCHEMA_HASH)]:
  p=root/rel
  if not p.is_file() or p.resolve()!=p or sha(p.read_bytes())!=d:raise ValueError('Unexpected public model or schema '+rel)
 files={}
 for rel,expected in spec.items():
  p=root/rel
  if not p.is_file() or p.resolve()!=p:raise ValueError('Missing/linked '+rel)
  files[rel]=p.read_bytes()
  if sha(files[rel]) not in (BASE[rel],prior_spec[rel],citation_spec[rel],expected):raise ValueError('Unknown predecessor '+rel)
 state={rel:sha(data) for rel,data in files.items()}
 if state==BASE:
  prior=plan(files)
 elif state==prior_spec:
  prior=files
 elif state in (citation_spec,spec):
  prev=files if state==citation_spec else {k:citation_apply(data,follow[k],True) if k in follow else data for k,data in files.items()}
  if any(sha(data)!=citation_spec[k] for k,data in prev.items()):raise ValueError('Citation predecessor mismatch after exact inverse')
  prior={k:citation_apply(data,citation[k],True) if k in citation else data for k,data in prev.items()}
 else:raise ValueError('Mixed predecessor state')
 if any(sha(data)!=prior_spec[rel] for rel,data in prior.items()):raise ValueError('Previous DM owner output hash mismatch')
 mid={k:citation_apply(data,citation[k]) if k in citation else data for k,data in prior.items()}
 if any(sha(data)!=citation_spec[rel] for rel,data in mid.items()):raise ValueError('Citation output hash mismatch')
 for rel,row in citation.items():
  if citation_apply(mid[rel],row,True)!=prior[rel]:raise ValueError('Citation inverse mismatch '+rel)
 after={k:citation_apply(data,follow[k]) if k in follow else data for k,data in mid.items()}
 if any(sha(data)!=spec[rel] for rel,data in after.items()):raise ValueError('Publish output hash mismatch')
 for rel,row in follow.items():
  if citation_apply(after[rel],row,True)!=mid[rel]:raise ValueError('Evidence-scope inverse mismatch '+rel)
 marker=root/'site-release.json'
 if marker.resolve()!=marker or not marker.is_file():raise ValueError('Missing marker')
 orig=marker.read_bytes();m=json.loads(orig)
 for rel,d in spec.items():
  if m['asset_digests'].get(rel) not in (None,BASE[rel],prior_spec[rel],citation_spec[rel],d):raise ValueError('Unknown marker for '+rel)
  m['asset_digests'][rel]=d
 m['dominus_mundi_navigation']={'trial':'/dominusmundi/#campaign-setup','scenario_count':1,'native_model_download':True,'failed_graph_download_fallback':True,'model_unchanged':MODEL_HASH,'schema_unchanged':SCHEMA_HASH}
 citation_receipt={k:{'before':v['before'],'after':v['after']} for k,v in citation.items()}
 if m.get('dominus_mundi_citation_visibility') not in (None,citation_receipt):raise ValueError('Unknown citation receipt')
 m['dominus_mundi_citation_visibility']=citation_receipt
 follow_receipt={k:{'before':v['before'],'after':v['after']} for k,v in follow.items()}
 if m.get('dominus_mundi_evidence_scope') not in (None,follow_receipt):raise ValueError('Unknown evidence-scope receipt')
 m['dominus_mundi_evidence_scope']=follow_receipt
 updated=(json.dumps(m,ensure_ascii=False,indent=2)+'\n').encode()
 if check and (state!=spec or updated!=orig):raise ValueError('Final DM navigation and citation transparency not verified')
 if check:print('DM citation transparency:',citation_negative_controls(prior,mid,citation),'negative controls;',len(citation),'exact prior-owner inverses');print('DM evidence and scope:',citation_negative_controls(mid,after,follow),'negative controls;',len(follow),'exact citation-owner inverses')
 changes=[(root/k,files[k],after[k]) for k in after if files[k]!=after[k]]
 if updated!=orig:changes.append((marker,orig,updated))
 done=[]
 try:
  for p,old,new in changes:
   if p.read_bytes()!=old:raise ValueError('Concurrent modification '+str(p))
   write(p,new);done.append((p,old))
 except BaseException:
  for p,old in reversed(done):write(p,old)
  raise
 print('DM directory and fallback:',len(changes),'changes;',len(spec),'final digests, public model and schema unchanged')
if __name__=='__main__':run(sys.argv[1],'--check' in sys.argv[2:])
