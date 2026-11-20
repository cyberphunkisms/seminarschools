"""Bind the actual current opening, rules, inputs and reviewed checkpoint."""
from pathlib import Path
import argparse,copy,hashlib,json,sys
from lxml import html
from dm_choice_relations import validate as relations
ROOT=Path(__file__).resolve().parents[1]
SRC='UPDATE_SOURCES/DM_STRATEGY_OPENING_2026-11-18'
INPUTS={'rules':'data/dominusmundi/dm-star.json','checkpoint':'EDITABLE_MASTERS/DOMINIUM_MUNDI/campaigns/solo-camp/DM_Solo_Camp_Current.json','presentation':'data/dominusmundi/origin-presentation.json','ledger':'data/dominusmundi/option-grounding.json','origin_input':'data/dominusmundi/origin-interaction.json','food_input':'data/dominusmundi/setup-interaction.json','relations':'data/dominusmundi/question-relations.json','scene':SRC+'/current-game-fragment.html','checks':SRC+'/checks/acceptance.json'}
CHECKS={'current_rules','phase_and_state','period_voice','audience_separation','player_and_governance','citations_and_support','distinct_choices','open_responses','decision_information','causal_resolution','color_rationale','font_delivery','keyboard_relations','rule_continuity'}
def sha(b):return hashlib.sha256(b).hexdigest()
def require(x,msg):
 if not x:raise ValueError(msg)
def validate(blobs,review):
 require(set(review['input_sha256'])==set(INPUTS),'Incomplete exact input binding')
 for k in INPUTS:require(sha(blobs[k])==review['input_sha256'][k],'Stale '+k)
 r,s,p,g=(json.loads(blobs[k]) for k in ['rules','checkpoint','presentation','ledger'])
 require(r['version']==s['rules']['edition']==p['edition']==g['edition']==review['rules_version']=='0.3.33','Edition mismatch')
 require(s['rules']['sha256']==sha(blobs['rules']),'Checkpoint owner mismatch')
 require(s['pregame']['stage']=='origin_legend' and s['pregame']['answers']==[] and s['pregame']['residential_pattern']=={} and s['pregame']['established_history']=={},'Setup already answered')
 require(s['clock']['day']==0 and not s['world_advanced'] and not s['campaign_adopted'] and s['human_turns_completed']==0,'World or campaign advanced')
 require(s['conversation_mode']=='god_mode' and s['restart_count']==14,'Wrong trial')
 require(s['national_color']['selection_history']==[] and s['national_color']['aggregate'] is None,'Reset palette is not empty')
 require(s['current_player_scene_translations']==p['current_player_scene_translations'],'Scene and checkpoint differ')
 relations(p)
 root=html.fromstring(blobs['scene'].decode('utf-8'));labels=root.xpath('.//*[@aria-label]/@aria-label');rows=root.findall('article')
 sc=p['current_player_scene'];choices=sc['choices']+sc['residence_choices'];lookup={x['id']:x for x in g['options']}
 require([x.get('data-choice') for x in rows]==[x['id'] for x in choices],'Extra, missing or reordered option')
 for row,c in zip(rows,choices):
  require(row.get('data-response')==c['label'],'Handle differs')
  e=p['current_scene_evidence'][c['grounding_id']];require(e==lookup[c['grounding_id']],'Ledger differs')
  require(sha(e['text'].encode())==e['text_sha256'],'Stale evidence text')
  links={x.get('href') for x in row.findall('.//a')}
  require(all(p['sources'][sid]['url'] in links for sid in e['source_ids']),'Missing per-option source')
 for loc,scene in p['current_player_scene_translations'].items():
  for k in ['scene','prompt','keyboard_cue','residence_cue']:require(scene[k] in labels,'Absent scene wording')
  for c in scene['choices']+scene['residence_choices']:
   require(c['title'] in labels and c['body'] in labels,'Changed visible wording')
 checks=review['checks'];require(len(checks)==len(CHECKS) and {x['id'] for x in checks}==CHECKS,'Incomplete private review')
 for c in checks:
  require(c['status'] in ['pass','not_applicable'] and bool(c['reason']),'Unresolved applicable rule')
  if c['status']=='not_applicable':require(c['id']=='causal_resolution','Applicable rule skipped')
  else:require(c['evidence'] and all(x in labels for x in c['evidence']),'Review evidence absent from actual delivery')
 a=json.loads(blobs['checks']);require(a['status']=='passed' and not a['campaign_balance_certified'],'Incorrect validation scope')
 require(p['current_question']['open_response'],'Open answer removed')
 return {'status':'passed','rules_version':r['version'],'review_checks':len(checks),'opening_sha256':sha(blobs['scene']),'scope':'Exact current pregame binding and recorded semantic review, not automatic truth or full campaign certification.'}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--verify',action='store_true');ap.add_argument('--preview',action='store_true');ap.add_argument('--self-test',action='store_true');args=ap.parse_args()
 try:
  blobs={k:(ROOT/v).read_bytes() for k,v in INPUTS.items()};review=json.loads((ROOT/SRC/'application-record.json').read_text());result=validate(blobs,review)
  if args.self_test:
   rejected=0
   for key in INPUTS:
    bad=copy.deepcopy(blobs);bad[key]+=b' '
    try:validate(bad,review)
    except ValueError:rejected+=1
    else:raise ValueError('Stale input accepted: '+key)
   bad=copy.deepcopy(review);bad['checks'].pop()
   try:validate(blobs,bad)
   except ValueError:rejected+=1
   else:raise ValueError('Missing rule review accepted')
   result['negative_cases_rejected']=rejected
  if args.verify or args.self_test:print(json.dumps(result))
  elif args.preview:sys.stdout.write(blobs['scene'].decode())
  else:raise ValueError('GOD MODE: use --preview for this design trial.')
  return 0
 except (ValueError,KeyError,OSError) as e:
  print('Scene withheld: '+str(e),file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())
