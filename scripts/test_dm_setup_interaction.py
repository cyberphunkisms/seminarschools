#!/usr/bin/env python3
import copy, itertools, json
from fractions import Fraction
from pathlib import Path
from dm_setup_interaction import respond
R=Path(__file__).resolve().parents[1]
C=json.loads((R/'data/dominusmundi/setup-interaction.json').read_text())
groups=[]
def check(name,fn):fn();groups.append(name)
def progression():
    part=respond('1256');snapshot=copy.deepcopy(part)
    assert part['status']=='sharing_needed' and part['selected_labels']==list('1256')
    assert part['next']=='sharing_only' and part['visible_sharing_letters']==list('ABCFG')
    assert part['shares']=={} and not part['repeat_methods_question']
    done=respond('F',pending=part)
    assert part==snapshot
    assert done['status']=='setup_complete' and done['priority_id']=='livelihood.gazelle'
    assert done['shares']=={} and done['next']=='next_unanswered_requirement'
    assert respond('1256F')['selected_ids']==done['selected_ids']
    assert respond('1256F')['priority_id']==done['priority_id']
    assert respond('F',pending=done)['status']=='already_answered'
def equal_all():
    for n in range(1,8):
        for labels in itertools.combinations('1234567',n):
            r=respond(''.join(labels)+'A')
            assert r['status']=='setup_complete' and sum(map(Fraction,r['shares'].values()))==1
            assert set(map(Fraction,r['shares'].values()))=={Fraction(1,n)}
            assert r['elapsed_time']==0 and r['resource_grants']=={}
    r=respond('1234567A');assert len(r['shares'])==7 and all(v=='1/7' for v in r['shares'].values())
def priorities():
    for n in range(2,8):
        for labels in itertools.combinations('1234567',n):
            for number in labels:
                letter=C['methods'][int(number)-1]['priority_letter']
                r=respond(''.join(labels)+letter)
                assert r['status']=='setup_complete' and r['shares']=={}
                assert r['priority_id']==C['methods'][int(number)-1]['id']
def conflicts():
    for raw in ['1256AF','1256FG','12BC']:
        r=respond(raw);assert r['status']=='scoped_conflict' and not r['shares']
    r=respond('1256D');assert r['status']=='priority_not_selected' and r['selected_labels']==list('1256')
    r=respond('8',pending=respond('1256'));assert r['status']=='invalid_handle' and r['selected_labels']==list('1256')
    r=respond('3',pending=respond('1256'));assert r['status']=='selection_revision_needs_interpretation' and r['selected_labels']==list('1256') and r['proposed_labels']==['3']
    r=respond('1256A',pending=respond('1256'));assert r['status']=='setup_complete'
def prose_and_quantities():
    part=respond('1256');r=respond('Mostly fish and grain; try the animals when signs are good.',pending=part)
    assert r['status']=='referee_review' and r['selected_labels']==list('1256') and r['free_prose'].startswith('Mostly') and r['shares']=={}
    ids=['livelihood.fish','livelihood.wild-grain']
    r=respond('12',weights={ids[0]:3,ids[1]:1});assert r['shares']=={ids[0]:'3/4',ids[1]:'1/4'}
    r=respond('12',absolute_shares={ids[0]:.8,ids[1]:.8});assert r['status']=='invalid_allocation' and r['shares']=={}
    r=respond('12',absolute_shares={ids[0]:.4,ids[1]:.3});assert r['allocation']['unassigned']=='3/10'
    assert respond('')['status']=='methods_needed'
    for m in C['methods']:
        r=respond(m['number']);assert r['shares']=={m['id']:'1'} and r['elapsed_time']==0 and r['resource_grants']=={}
def scene_contract():
    src=R/'UPDATE_SOURCES/DM_CRUR_PRESERVATION_2026-11-18/fixtures'
    f=json.loads((src/'food-work-complete-screen.json').read_text())
    p=json.loads((src/'after-1256-only-sharing.json').read_text())
    for locale in ['en','zh-Hant']:
        assert f['current_player_scene_translations'][locale]['keyboard_cue']==C['input_cue'][locale]
        assert [(x['label'],x['priority_letter']) for x in f['current_player_scene_translations'][locale]['choices']]==[(m['number'],m['priority_letter']) for m in C['methods']]
    assert [o['label'] for o in p['options']]==respond('1256')['visible_sharing_letters']
    assert 'Which methods?' in p['questions_already_settled'] and p['only_missing_field']=='sharing pattern'
for name,fn in [('partial_then_complete',progression),('all_127_subsets_share_one_budget',equal_all),('all_valid_unique_priorities',priorities),('scoped_conflicts_no_silent_additions',conflicts),('prose_exact_shares_and_single_method',prose_and_quantities),('actual_full_and_partial_scene_contracts',scene_contract)]:check(name,fn)
print(json.dumps({'status':'passed','groups':groups,'scope':'Setup input progression, real current scene bindings, conservation and invalid inputs. No empirical calibration, world simulation or human balance claim.'}))
