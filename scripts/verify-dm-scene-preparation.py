#!/usr/bin/env python3
"""Exercise stale-input and citation rejection without changing canonical files."""
import copy, importlib.util, json
from pathlib import Path

spec=importlib.util.spec_from_file_location('scene',Path(__file__).with_name('prepare-dm-scene.py'))
scene=importlib.util.module_from_spec(spec);spec.loader.exec_module(scene)
blobs={k:(scene.ROOT/p).read_bytes() for k,p in scene.INPUTS.items()}
fixture=json.loads(blobs['fixture'])
review=json.loads((scene.ROOT/fixture['pregame']['scene_review_source']).read_text())
assert scene.validate(blobs,review)==fixture['pregame']['opening_text']
rejected=[]
for case in ['stale_rules','stale_fixture','stale_ledger','missing_review','failed_review','missing_citation','advanced_state','extra_option','missing_selection_instruction','missing_relationship_cue','unavailable_medium','unknown_medium']:
    b=copy.deepcopy(blobs);r=copy.deepcopy(review)
    if case.startswith('stale_'):
        b[case[6:]]+=b' '
    elif case=='missing_review':r['checks'].pop()
    elif case=='failed_review':r['checks'][0]['status']='fail'
    else:
        t=json.loads(b['fixture'])
        if case=='missing_citation':t['pregame']['opening_text']=t['pregame']['opening_text'].replace('https://press-files.anu.edu.au/downloads/press/n4128/html/ch04.xhtml','https://example.invalid',1)
        if case=='missing_selection_instruction':t['pregame']['opening_text']=t['pregame']['opening_text'].replace(t['pregame']['question_pool'][0]['response_instruction'],'Choose, combine, or give another history.')
        if case=='missing_relationship_cue':t['pregame']['opening_text']=t['pregame']['opening_text'].replace(t['pregame']['question_pool'][0]['presentation_sections'][0]['cue'],'Choose just one history.')
        if case=='unavailable_medium':t['pregame']['interaction_contract']['mediums_used'].append('map')
        if case=='unknown_medium':t['pregame']['interaction_contract']['mediums_used'].append('unrecorded-device')
        if case=='advanced_state':t['clock']['day']=1
        if case=='extra_option':t['pregame']['opening_text']+='7. An unreviewed alternative.\n'
        b['fixture']=json.dumps(t,ensure_ascii=False).encode()
        r['input_sha256']['fixture']=scene.digest(b['fixture'])
        r['opening_sha256']=scene.digest(t['pregame']['opening_text'].encode())
    try:scene.validate(b,r)
    except (ValueError,KeyError):rejected.append(case)
    else:raise AssertionError('Invalid case accepted: '+case)
q=fixture['pregame']['question_pool'][0]
for selected in [[],['story.war-survivor-coalescence','story.joining-households','all-continue-together'],['story.continuing-community','story.reunited-camp'],['some-intend-to-leave']]:
    result=scene.review_selection(q,selected)
    assert result['status']=='no_recorded_exclusion' and result['requires_referee_review'] and not result['effects_committed']
selection_rejections=0
from itertools import combinations
exclusive=q['exclusive_sets'][0]['choice_ids']
for selected in list(map(list,combinations(exclusive,2))) + [['unrecorded-option'],['all-continue-together','all-continue-together']]:
    try:scene.review_selection(q,selected)
    except ValueError:selection_rejections+=1
    else:raise AssertionError('Conflicting or unknown selection accepted')
assert selection_rejections==3
print(json.dumps({'status':'passed','positive_cases':1,'negative_cases':rejected,'selection_positive_cases':4,'selection_negative_cases':selection_rejections,'verification_groups':1+len(rejected)+2}))
