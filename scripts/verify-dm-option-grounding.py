#!/usr/bin/env python3
"""Check current DM option coverage, citation references and reset boundaries.
This checks record integrity, not the truth or sufficiency of source interpretations.
"""
from pathlib import Path
import json, hashlib, copy
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
def inventory(star,trial,expansion=None):
    rows={}
    for inv in star['invitation_examples']:
        assert len(inv['grounding_ids'])==len(inv['choices'])
        rows.update(zip(inv['grounding_ids'],inv['choices']))
    for q in trial['pregame']['question_pool']:
        if q['possibilities'] and isinstance(q['possibilities'][0],dict):
            rows.update((p['grounding_id'],p['text']) for p in q['possibilities'])
        else:
            assert len(q['grounding_ids'])==len(q['possibilities'])
            rows.update(zip(q['grounding_ids'],q['possibilities']))
        rows[q.get('open_grounding_id','pregame.'+q['id']+'.open')]=q.get('response_instruction','Combine these possibilities, or tell another story.')
        if q.get('conditional_followup'):
            f=q['conditional_followup'];rows[f['grounding_id']]=f['prompt']
    history=trial['pregame'].get('origin_history_question')
    if history:
        rows.update((c['grounding_id'],c['text']) for c in history['possibilities'])
        rows['pregame.origin.open']='Combine these possibilities, or tell another story.'
        if history.get('conditional_followup'):
            f=history['conditional_followup'];rows[f['grounding_id']]=f['prompt']
    rows.update((x['grounding_id'],x['text']) for x in trial['pregame'].get('retained_interface_options',[]))
    arrangement=trial['pregame'].get('arrangement_question')
    if arrangement:rows.update((x['grounding_id'],x['text']) for x in arrangement['possibilities'])
    rows.update(('inherited.action.'+a['id'],a['aim']) for a in trial['inherited_trial']['proposals'])
    rows.update(('inherited.strategy.'+a['id'],a['label']) for a in trial['inherited_trial']['strategy_directions'])
    for option in (expansion or {}).get('food_review',{}).get('candidates',[]):
        rows[option['grounding_id']]='**'+option['title']+'** '+option['body']
    return rows
def validate(ledger,expected):
    sources={x['id']:x for x in ledger['sources']}
    assert len(sources)==len(ledger['sources']), 'duplicate source'
    options={x['id']:x for x in ledger['options']}
    assert len(options)==len(ledger['options']), 'duplicate option'
    assert set(options)==set(expected), 'missing or surplus coverage'
    for id,text in expected.items():
        row=options[id]
        assert row['text']==text, 'stale option text'
        assert row['text_sha256']==hashlib.sha256(text.encode()).hexdigest(), 'stale text hash'
        assert row['source_ids'], 'missing citation'
        assert row['supported_claim'] and row['application_limit'] and row['numerical_status'], 'missing scope'
        assert row['status'] in ['ready_fictional_setup','ready_interface','conditional','local_evidence_required','inactive_requires_setup'], 'unknown gate'
        for ref in row['source_ids']:
            assert ref in sources, 'unknown source'
            assert sources[ref]['url'] and sources[ref]['locator'] and sources[ref]['limits'], 'incomplete source'
        if row['claim_kind']=='empirical_analogy':
            assert any(sources[x]['kind'] not in ['user_rule','game_record'] for x in row['source_ids']), 'empirical claim has only design authority'
        for ref in row.get('component_option_ids',[]):assert ref in options, 'missing component'
    return options
def main():
    s=read('data/dominusmundi/dm-star.json');t=read('data/dominusmundi/playtests/river-people-strategy-v1.json');l=read('data/dominusmundi/option-grounding.json')
    e=read('data/dominusmundi/option-expansion.json');expected=inventory(s,t,e)
    # Current contracts override retained historical drafts with the same stable identifier.
    for name in ['templates/origin-presentation-0.3.34','origin-presentation','food-work-presentation']:
        sc=read('data/dominusmundi/'+name+'.json')['current_player_scene']
        for c in sc['choices']+sc.get('provision_choices',[])+sc.get('commitment_choices',sc.get('residence_choices',sc.get('party_choices',[]))):
            expected[c['grounding_id']]='**'+c['title']+'** '+(c['cost']+'. ' if c.get('cost') else '')+c['body']
    options=validate(l,expected);groups=1
    # A source pointer alone, stale prose, or invented reference must not pass.
    for mutation in ['missing','unknown','stale','local_only','dropped']:
        bad=copy.deepcopy(l);row=bad['options'][0]
        if mutation=='missing':row['source_ids']=[]
        elif mutation=='unknown':row['source_ids']=['nonexistent-source']
        elif mutation=='stale':row['text']='Unrecorded replacement'
        elif mutation=='local_only':row['source_ids']=['user-options']
        elif mutation=='dropped':bad['options'].pop()
        try:validate(bad,expected)
        except AssertionError:groups+=1
        else:raise AssertionError('Invalid case accepted: '+mutation)
    assert s['version']==l['edition']==t['current_prepared_opening']['edition']
    assert t['rules']['version']=='0.3.33' and e['edition']=='0.3.33', 'Historical fixture and unchanged repertoire retain their original edition'
    current=read(t['current_prepared_opening']['presentation']);assert current['edition']==s['version']
    mirror='\n\n'.join([s['game_title'],'DM* operating instructions, edition '+s['version'],'The referee is the '+s['referee_title']+'.',s['scope']]+[p for section in s['sections'] for p in [section['title']]+section['paragraphs']])+'\n'
    assert (ROOT/'dominusmundi/dm-star.txt').read_text()==mirror==(ROOT/'public/dominusmundi/dm-star.txt').read_text();groups+=1
    p=t['pregame'];assert p['answers']==[] and p['governance_profile'] is None and p['established_history']=={}
    assert t['clock']['day']==0 and not t['world_advanced'] and t['human_turns_completed']==0
    assert t['setup_proposal']['mode']=='solo' and p['stage']==p['current_question_id']=='origin'
    assert p['pacing']['questions_at_once']==1 and not p['pacing']['fixed_quota'];groups+=1
    assert p['opening_text']==(ROOT/p['opening_text_source']).read_text()
    for c in p['question_pool'][0]['possibilities']:
        row=options[c['grounding_id']];assert row['status']=='ready_fictional_setup' and c['text'] in p['opening_text']
        assert all(next(x['url'] for x in l['sources'] if x['id']==ref) in p['opening_text'] for ref in row['source_ids'])
    assert len(t['inherited_trial']['proposals'])==12 and len(t['inherited_trial']['strategy_directions'])==4;groups+=1
    print(json.dumps({'status':'passed','verification_groups':groups,'current_option_records':len(options),'sources':len(l['sources']),'pending_evidence_options':sum(x['status']=='local_evidence_required' for x in options.values()),'answers':0,'world_advanced':False,'limit':'Coverage and record integrity only; no automated semantic evidence certification.'}))
if __name__=='__main__':main()
