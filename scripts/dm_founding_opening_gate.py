"""Exact current founding-episode binding; bounded tests do not certify a campaign."""
from pathlib import Path
import argparse,copy,hashlib,json,sys
from lxml import html
from dm_choice_relations import validate as relations
from dm_founding_episode import parse,assess,preview,resolve_staffed_input,confirm_dawn,revise_dawn
ROOT=Path(__file__).resolve().parents[1]
SRC='UPDATE_SOURCES/DM_OPENING_VOICE_2026-11-23'
INPUTS={'rules':'data/dominusmundi/dm-star.json','checkpoint':'EDITABLE_MASTERS/DOMINIUM_MUNDI/campaigns/solo-camp/DM_Solo_Camp_Current.json','presentation':'data/dominusmundi/origin-presentation.json','ledger':'data/dominusmundi/option-grounding.json','episode':'data/dominusmundi/founding-episode.json','relations':'data/dominusmundi/question-relations.json','resolver':'scripts/dm_founding_episode.py','provision_resolver':'scripts/dm_founding_provisions.py','sprite_plus':'data/dominusmundi/sprite-plus.json','scene':SRC+'/current-game-fragment.html','checks':SRC+'/checks/acceptance.json','lessons':SRC+'/lesson-application.json'}
CHECKS={'current_rules','phase_and_state','period_voice','audience_separation','player_and_governance','citations_and_support','distinct_choices','open_responses','decision_information','causal_resolution','color_rationale','font_delivery','keyboard_relations','rule_continuity','sprite_plus','player_oikonomia','witnessed_belief','landscape_knowledge','dusk_sequence','whole_plan','story_first'}
def sha(b):return hashlib.sha256(b).hexdigest()
def require(x,msg):
 if not x:raise ValueError(msg)
def validate_world(c):
 w=c['world'];require(w['episode_hour']==0 and w['daylight_hours']>0,'Opening time already elapsed')
 require(w['workers']<=w['people'] and w['workers']>0,'Impossible available people')
 for t in c['tasks']:require(t['person_hours']==t['crew']*t['duration_hours'],'Inconsistent work units')
 for v in c['dawn']['alternatives'].values():require(v['with_travellers']+v['remaining']==w['people'],'Dawn plan duplicates people')
 require(w['knowledge']['spring']['current_condition']=='unknown','Secret spring conditions leaked')
 require(w['knowledge']['spring']['age_days']>0 and w['travellers']['depart_at_episode_hour']>w['daylight_hours'],'Missing report age or independent departure')
 require(w['numerical_status'] and w['historical_anchor'] and w['supporting_work'],'Missing authored assumptions')
 return True
def validate(blobs,review):
 require(set(review['input_sha256'])==set(INPUTS),'Incomplete input binding')
 for k in INPUTS:require(sha(blobs[k])==review['input_sha256'][k],'Stale '+k)
 r,s,p,g,c=(json.loads(blobs[k]) for k in ['rules','checkpoint','presentation','ledger','episode'])
 require(r['version']==s['rules']['edition']==p['edition']==g['edition']==c['edition']==review['rules_version']=='0.3.40','Edition mismatch')
 require(s['rules']['sha256']==sha(blobs['rules']),'Checkpoint owner mismatch')
 require(s['pregame']['stage']=='founding_episode' and s['pregame']['answers']==[] and s['pregame']['established_history']=={},'Setup already answered')
 require(s['clock']['day']==0 and s['clock']['elapsed_minutes']==0 and not s['world_advanced'] and not s['campaign_adopted'] and s['human_turns_completed']==0,'Accepted campaign advanced')
 require(s['conversation_mode']=='god_mode' and s['mode']=='solo' and s['restart_count']==21,'Wrong current trial')
 require(s['preview']['episode_hour']==0 and not s['preview']['pending_work'] and not s['preview']['pending_provisions'] and not s['preview']['pending_dawn'],'Preview already answered')
 require(s['national_color']['selection_history']==[] and s['national_color']['aggregate'] is None,'Reset palette not empty')
 require(s['current_player_scene_translations']==p['current_player_scene_translations'] and s['current_player_scene']==p['current_player_scene'],'Checkpoint scene differs')
 require(s['pregame']['current_question']==p['current_question'],'Question scopes differ')
 require(s['pregame']['next_interaction_contract']==p['input_contract']==INPUTS['episode'],'Wrong resume route')
 validate_world(c);relations(p)
 require('numbers' in p['current_player_scene']['keyboard_cue'] and 'letter' in p['current_player_scene']['dawn_cue'],'Response cue lost its relation handles')
 root=html.fromstring(blobs['scene'].decode());labels=root.xpath('.//*[@aria-label]/@aria-label');rows=root.findall('article')
 require(root.get('id')=='dm-opening-voice-040' and not root.findall('.//script'),'Unexpected delivery root or execution')
 require(root.get('aria-label')=='By the fire','Accessible entry must use the scene register')
 require(len(blobs['scene'])<1000000,'Opening exceeds response surface limit')
 ids=set(root.xpath('.//defs/path/@id'));uses=root.xpath('.//use/@href');require(uses and all(x[1:] in ids for x in uses),'Undelivered glyph')
 require(set(p['current_player_scene_translations'])=={'en'} and s['language_policy']['order']==['en'] and p['language_policy']==s['language_policy'],'Active language correction lost')
 require(not root.xpath('.//*[@lang and @lang!="en"]'),'Inactive language delivered')
 sc=p['current_player_scene'];choices=sc['choices']+sc['provision_choices']+sc['commitment_choices'];lookup={x['id']:x for x in g['options']}
 require([x.get('data-choice') for x in rows]==[x['id'] for x in choices],'Extra, absent or reordered option')
 require([(x['label'],x['id']) for x in c['tasks']]==[(x['label'],x['id']) for x in sc['choices']],'Action identity differs')
 require(set(c['dawn']['alternatives'])=={x['label'] for x in sc['commitment_choices']},'Journey identity differs')
 for task,choice in zip(c['tasks'],sc['choices']):
  require(task['crew']==2 and choice['cost'].startswith('With two') and ('half' in choice['cost'])==(task['duration_hours']==3),'Visible crew/time differs from resolver')
 for row,choice in zip(rows,choices):
  require(row.get('data-response')==choice['label'],'Handle differs')
  e=p['current_scene_evidence'][choice['id']];require(e==lookup[choice['id']],'Ledger differs')
  require(e['text']=='**'+choice['title']+'** '+choice['cost']+'. '+choice['body'] and sha(e['text'].encode())==e['text_sha256'],'Stale evidence text')
  links={x.get('href') for x in row.findall('.//a')}
  require(e['source_ids'] and all(p['sources'][sid]['url'] in links for sid in e['source_ids']),'Missing per-option source')
 for scene in p['current_player_scene_translations'].values():
  for k in ['scene','prompt','budget','keyboard_cue','work_cue','provisions_cue','route_cue','dawn_cue']:require(scene[k] in labels,'Absent scene wording')
  require(len(scene['bearings'])==2 and all(voice in labels for voice in scene['bearings']),'Known landscape testimony absent')
  order=scene['read_order']
  require(order and order[0]=='scene' and set(order)=={'scene','prompt','speakers.0','speakers.1','bearings.0','bearings.1','budget'} and len(order)==7,'Story must come first and include each spoken passage')
  first_copy=root.xpath('./div[@class="dm-intro"]/*/@aria-label')
  paragraphs=[scene[k.split('.')[0]][int(k.split('.')[1])] if '.' in k else scene[k] for k in order]
  require(first_copy==paragraphs and labels[0]==scene['scene'],'Scene must precede cues, memos and later dialogue in reading order')
  for choice in scene['choices']+scene['provision_choices']+scene['commitment_choices']:require(choice['title'] in labels and choice['cost'] in labels and choice['body'] in labels,'Changed visible wording')
 pc=p['presentation_notes']['current_contract'];require({x['choice_id'] for x in pc['choices']}=={x['id'] for x in choices},'Missing color meaning')
 for x in pc['choices']:require(x['rationale'] and x['limits'] and x['abstract_meaning'],'Missing color rationale')
 require({x['role'] for x in pc['font_roles']}=={'reading','title','key'},'Missing font roles')
 for role in ['en-reading','en-title','en-key']:require(any('dm40-'+role in i for i in ids),'Font role not actually delivered')

 sprite=json.loads(blobs['sprite_plus'])
 require(sprite['edition']==r['version'] and len({x['id'] for x in sprite['lenses']})==14 and all(x['current_application'] for x in sprite['lenses']),'SPRITE+ application incomplete')
 require(c['world']['transmitted_traditions'][0]['truth']=='unknown' and len(c['world']['social_conditions']['positions'])==2,'Story truth or views collapsed')
 require(list(c['provisions']['offers'])==[x['label'] for x in sc['provision_choices']],'Provision action binding lost')
 for row,choice in zip(rows,choices):
  require(row.get('data-relation')==('exclusive' if choice['label'].isalpha() else 'compatible'),'Visible choice relation changed')
 staff=resolve_staffed_input(parse('Three to the marsh.'),[{'task':'2','workers':[1,2,3],'start_hour':0}],'C','Known capable group with a carrier.')
 require(preview(c,staff)['accounting']['produced']>preview(c,parse('2C'))['accounting']['produced'],'Staffing changes have no consequence')
 ground=c['world']['landscape']['known_to_camp']
 require(ground['spring']['present_flow']==ground['spring']['permission_to_stay']=='unknown','Private destination facts became common knowledge')
 require(ground['camp_bank']['water_outlook_through_episode_hour']>=c['dawn']['alternatives']['B']['return_at_episode_hour'],'Home forecast omits the scouts’ waiting period')
 family,scouts=c['dawn']['alternatives']['A'],c['dawn']['alternatives']['B']
 require(family['arrival_at_episode_hour']>scouts['outward_arrival_at_episode_hour'] and family['meal_needs'][0]['hour']==family['arrival_at_episode_hour'],'Party forecast mistimed')
 bare=preview(c,parse('4'),until_dusk=True)
 require(bare['status']=='preview_resolved' and bare['player_report']['knowledge']['nearby_refuge'] and bare['player_report']['dawn_plan_status']['status']=='pending','Scouting still requires a dawn letter')
 unpacked=confirm_dawn(c,bare,'A')
 require(unpacked['dawn_review']['status']=='dusk_review' and any(x['id']=='loads_unpacked' for x in unpacked['player_report']['dawn_plan_status']['blockers']),'Changed family plan bypasses preparation')
 arrived=preview(c,parse('469C'),until_dusk=True)
 require(arrived['road_offer_status']['status']=='pending' and not arrived['accounting'].get('given') and arrived['player_report']['knowledge']['nearby_refuge'],'Road gift spent before the report')
 blocked=confirm_dawn(c,arrived,'B',road_offer='confirm')
 require(blocked['dawn_review']['status']=='dusk_review' and not blocked['accounting'].get('given'),'Road gift undercuts joint provisioning')
 ready=confirm_dawn(c,arrived,'B',road_offer='decline')
 require(ready['dawn_review']['status']=='dawn_confirmed' and not ready['after']['dawn_executed'],'Dusk review failed or executed departure')
 accepted=confirm_dawn(c,arrived,'C',road_offer='confirm')
 revised=revise_dawn(accepted,'B')
 require(revised['accounting']['given']==2 and revised['player_report']['dawn_food_status']['shortfall']==2,'Revised plan refunded spent food or hid a shortage')
 strong=confirm_dawn(c,preview(c,parse('189B'),until_dusk=True),'B',road_offer='confirm')
 require(strong['accounting']['given']==4 and len(strong['after']['travellers']['hospitality_memory'])==2 and 'witnessed_practice' in strong['after']['travellers']['hospitality_memory'][0],'No causal record of the welcomed meal')
 require(p['current_question']['open_response'],'Open answers removed')
 require(assess(c,parse('1234567C'))['status']=='overallocated_or_unavailable','Select-all creates work')
 a=preview(c,parse('135C'),until_dusk=True);b=preview(c,parse('345C'),until_dusk=True)
 require(a['player_report']['knowledge']['nearby_refuge'] is None and b['player_report']['knowledge']['nearby_refuge'] is not None,'Scouting makes no knowledge difference')
 require(a['player_report']['food']!=b['player_report']['food'],'Competing work has no material difference')
 require(not a['campaign_effects_committed'] and not b['campaign_effects_committed'],'Preview committed effects')
 checks=review['checks'];require(len(checks)==len(CHECKS) and {x['id'] for x in checks}==CHECKS,'Incomplete semantic review')
 for x in checks:
  require(x['status']=='pass' and x['reason'] and x['evidence'],'Unresolved applicable rule')
  require(all(e in labels for e in x['evidence']),'Review evidence absent from delivery')
 acceptance=json.loads(blobs['checks']);require(acceptance['status']=='passed' and not acceptance['campaign_balance_certified'],'Wrong verification scope')
 return {'status':'passed','rules_version':r['version'],'semantic_review_checks':len(checks),'opening_sha256':sha(blobs['scene']),'scope':'Exact current opening, finite allocation and contrasting prepared previews; no full campaign or browser runtime certification.'}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--verify',action='store_true');ap.add_argument('--preview',action='store_true');ap.add_argument('--self-test',action='store_true');args=ap.parse_args()
 try:
  blobs={k:(ROOT/v).read_bytes() for k,v in INPUTS.items()};review=json.loads((ROOT/SRC/'application-record.json').read_text());result=validate(blobs,review)
  if args.self_test:
   rejected=0
   for k in INPUTS:
    bad=copy.deepcopy(blobs);bad[k]+=b' '
    try:validate(bad,review)
    except ValueError:rejected+=1
    else:raise ValueError('Stale '+k+' accepted')
   # Rebind malformed data to exercise structure beyond checksum rejection.
   for target,mut in [('presentation',lambda p:p['current_player_scene'].update(commitment_choices=[])),('presentation',lambda p:p['current_player_scene'].update(choices=[])),('presentation',lambda p:p['presentation_notes']['current_contract']['choices'][0].update(rationale='')),('episode',lambda p:p['dawn']['alternatives']['B'].update(remaining=24)),('checkpoint',lambda p:p.update(world_advanced=True)),('presentation',lambda p:p['current_player_scene_translations']['en']['read_order'].reverse()),('sprite_plus',lambda p:p['lenses'].pop()),('episode',lambda p:p['world']['landscape']['known_to_camp']['spring'].update(present_flow='flowing')),('episode',lambda p:p['dawn']['alternatives']['A'].update(arrival_at_episode_hour=24)),('episode',lambda p:p['world']['transmitted_traditions'][0].update(truth='confirmed')),('presentation',lambda p:p['language_policy'].update(order=['en','zh-Hant'])),('presentation',lambda p:p['current_player_scene']['choices'][0].update(cost='One pair · half the daylight'))]:
    bad=copy.deepcopy(blobs);data=json.loads(bad[target]);mut(data);bad[target]=json.dumps(data).encode();rr=copy.deepcopy(review);rr['input_sha256'][target]=sha(bad[target])
    try:validate(bad,rr)
    except (ValueError,KeyError):rejected+=1
    else:raise ValueError('Malformed '+target+' accepted')
   rr=copy.deepcopy(review);rr['checks'].pop()
   try:validate(blobs,rr)
   except ValueError:rejected+=1
   else:raise ValueError('Missing review accepted')
   result['negative_cases_rejected']=rejected
  if args.verify or args.self_test:print(json.dumps(result))
  elif args.preview:sys.stdout.write(blobs['scene'].decode())
  else:raise ValueError('Use --preview for this GOD MODE episode.')
  return 0
 except (ValueError,KeyError,OSError) as e:
  print('Scene withheld: '+str(e),file=sys.stderr);return 1
if __name__=='__main__':sys.exit(main())
