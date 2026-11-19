#!/usr/bin/env python3
from pathlib import Path
import json,copy
from dm_presentation import validate_presentation
ROOT=Path(__file__).resolve().parents[1]
p=json.loads((ROOT/'data/dominusmundi/presentation.json').read_text())
t=json.loads((ROOT/'data/dominusmundi/playtests/river-people-strategy-v1.json').read_text());q=t['pregame']['question_pool'][0]
good=validate_presentation(p,q,ROOT);rejected=[]
for case in ['missing_rationale','missing_basis','missing_limit','wrong_relation','nonopposing_pair','wrong_font_identity','unverified_render']:
    bad=copy.deepcopy(p)
    if case=='missing_rationale':bad['choices'][0]['rationale']=''
    elif case=='missing_basis':bad['choices'][0]['basis']=''
    elif case=='missing_limit':bad['choices'][0]['limits']=''
    elif case=='wrong_relation':bad['choices'][0]['relationship']='exclusive'
    elif case=='nonopposing_pair':bad['choices'][-1]['color']='#ec4eb5';bad['choices'][-1]['hsl_hue']=320.8860759493671
    elif case=='wrong_font_identity':bad['font_roles'][0]['sha256']='0'*64
    elif case=='unverified_render':bad['verification']['rendered_font_proof']='pending'
    try:validate_presentation(bad,q,ROOT)
    except AssertionError:rejected.append(case)
    else:raise AssertionError('Invalid presentation accepted: '+case)
print(json.dumps({'status':'passed','positive':good,'rejected':rejected}))
