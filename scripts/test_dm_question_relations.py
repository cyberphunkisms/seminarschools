import copy,itertools,json
from pathlib import Path
from dm_origin_interaction import respond
from dm_scene_builder import build_food
from dm_choice_relations import validate
ROOT=Path(__file__).resolve().parents[1]
origin=json.loads((ROOT/'data/dominusmundi/templates/origin-presentation-0.3.34.json').read_text());food=json.loads((ROOT/'data/dominusmundi/food-work-presentation.json').read_text())
assert validate(origin)['numbers']==5 and validate(food)['numbers']==7
groups=1;branches=0
for n in range(1,6):
 for subset in itertools.combinations('12345',n):
  for letter in 'AB':
   a=respond(''.join(subset)+letter);b=respond(letter+''.join(subset))
   assert a['status']==b['status']=='setup_complete' and a['selected_ids']==b['selected_ids']
   screen=build_food(a);assert screen['accepted_origin_binding']['selected_ids']==a['selected_ids']
   for loc,sc in screen['current_player_scene_translations'].items():
    assert [x['id'] for x in sc['accepted_history']]==a['selected_ids']
    for c in origin['current_player_scene_translations'][loc]['choices']:
     assert (c['body'] in sc['scene'])==(c['label'] in subset)
   assert a['resource_grants']=={} and a['elapsed_time']==0
   assert validate(screen)['letters']==2;branches+=1
groups+=1
for x in '12345':
 p=respond(x);assert p['unresolved_dimensions']==['residence']
 for letter in 'AB':
  a=respond(letter,pending=p);assert a['status']=='setup_complete' and a['selected_labels']==[x]
  b=respond(x,pending=respond(letter));assert b['status']=='setup_complete'
groups+=1
assert respond('15AB')['status']=='scoped_conflict'
assert respond('6A')['status']=='invalid_handle'
assert respond('15A, these are different stories')['status']=='referee_review'
assert respond('No one remembers')['status']=='referee_review'
u=respond('B',history_unknown=True);assert u['status']=='setup_complete'
us=build_food(u);assert 'war' not in us['current_player_scene']['scene'] and us['current_player_scene']['accepted_history']==[]
try:build_food(respond('1'))
except ValueError:pass
else:raise AssertionError('Partial reply skipped')
try:respond('A',pending={'intention_letter':'B'})
except ValueError:pass
else:raise AssertionError('Old intention silently became residence')
groups+=1
c=copy.deepcopy(u);c.update(referee_reviewed=True,custom_history_by_language={'en':'Our oldest story tells of a long journey.','zh-Hant':'最老的故事說的是一段長途跋涉。'})
cs=build_food(c);assert c['custom_history_by_language']['en'] in cs['current_player_scene']['scene'];groups+=1
for key in ['choices','residence_choices']:
 bad=copy.deepcopy(origin);bad['current_player_scene'][key]=[]
 try:validate(bad)
 except ValueError:pass
 else:raise AssertionError('Missing answer type accepted')
groups+=1
print(json.dumps({'status':'passed','test_groups':groups,'origin_subsets_and_residences':branches,'partial_progression':True,'unselected_histories_not_inserted':True,'unknown_and_custom_history_preserved':True,'both_groups_required':True,'scope':'Branch and contract checks, no accepted player answers or world turns.'}))
