"""Validate the current presentation contract without inventing semantic truth."""
import colorsys, hashlib, math, re

def hue(color):
    return colorsys.rgb_to_hls(*(int(color[i:i+2],16)/255 for i in (1,3,5)))[0]*360

def distance(a,b):
    d=abs(a-b)%360
    return min(d,360-d)

def validate_presentation(p, question, root):
    assert p['edition']=='0.3.25', 'Stale presentation'
    expected={x['id'] for x in question['possibilities']}
    assert {x['choice_id'] for x in p['choices']}==expected, 'Presentation choices differ'
    assert len(p['choices'])==len(expected), 'Repeated presentation choice'
    assert [x['label'] for x in p['choices']]==['1','2','3','4','5','6','A','B'], 'Keyboard relation labels differ'
    for c in p['choices']:
        assert all(isinstance(c.get(k),str) and c[k].strip() for k in ['abstract_meaning','rationale','basis','limits']), 'Missing color rationale'
        assert re.fullmatch(r'#[0-9a-f]{6}',c['color']), 'Invalid color'
        assert math.isclose(c['hsl_hue'],hue(c['color']),abs_tol=1e-6), 'Stale hue calculation'
        assert c['relationship']==('synthesizable' if c['label'].isdigit() else 'exclusive'), 'Wrong relation label'
        q=next(x for x in question['possibilities'] if x['id']==c['choice_id'])
        assert q['response_label']==c['label'], 'Display label differs'
    a,b=p['choices'][-2:]
    assert math.isclose(distance(hue(a['color']),hue(b['color'])),180,abs_tol=1e-6), 'Binary pair is not opposite in declared HSL model'
    assert p['binary_pair']['scope']==question['exclusive_sets'][0]['id'], 'Unscoped color opposition'
    n=p['new_arrival_distinction'];refs=list(n['reference_hues'].values())
    scores={name:min(distance(h,ref) for ref in refs) for name,h in n['candidate_hues'].items()}
    assert n['selected']==max(scores,key=scores.get), 'New-arrival distinction calculation differs'
    assert {f['role'] for f in p['font_roles']}=={'reading','title','key'}, 'Missing typography role'
    assert len({f['family'] for f in p['font_roles']})==3, 'Typography roles flattened'
    for f in p['font_roles']:
        assert f['rationale'], 'Missing font rationale'
        assert hashlib.sha256((root/f['path']).read_bytes()).hexdigest()==f['sha256'], 'Font identity differs'
    assert p['verification']['rendered_font_proof']=='passed_actual_font_files_and_glyph_outlines', 'Rendered font proof is unverified'
    return {'status':'passed','choices':8,'fonts':3,'binary_hue_separation':180,'new_arrival_separation_scores':scores,'scope':'Structural checks and recorded render evidence. Connotation remains a reviewed authored convention.'}
