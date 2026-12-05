"""Structural release gate for DM's two-relation player questions.

Human review still owns semantic incompatibility and the strength of citations.
"""
import json,re,sys
from pathlib import Path

def validate(presentation):
    sc=presentation['current_player_scene']
    numbers=sc['choices']+sc.get('provision_choices',[])
    letters=sc.get('commitment_choices',sc.get('residence_choices',sc.get('party_choices',[])))
    if len(numbers)<2 or len(letters)<2:
        raise ValueError('Every player question requires both combinable numbers and a separate exclusive letter group.')
    labels=[x['label'] for x in numbers+letters]
    ids=[x['id'] for x in numbers+letters]
    if len(labels)!=len(set(labels)) or len(ids)!=len(set(ids)):
        raise ValueError('Each offered item needs one unique primary handle and stable identifier.')
    if not all(re.fullmatch(r'[1-9][0-9]*',x['label']) for x in numbers):
        raise ValueError('Compatible choices require number handles.')
    if not all(re.fullmatch(r'[A-Z]+',x['label']) for x in letters):
        raise ValueError('Exclusive alternatives require letter handles.')
    if any('priority_letter' in x for x in numbers+letters):
        raise ValueError('Letters cannot alias numbered items.')
    question=presentation['current_question']
    exclusions=question['exclusive_sets']
    if not exclusions or not all(x.get('scope') and (x.get('reason') or x.get('exclusion_proof')) for x in exclusions):
        raise ValueError('A scoped incompatibility proof is required.')
    evidence=presentation['current_scene_evidence'];sources=presentation['sources']
    for x in numbers+letters:
        e=evidence[x['grounding_id']]
        if not e['source_ids'] or any(i not in sources for i in e['source_ids']):
            raise ValueError('Every current option needs a resolved evidence record.')
    for locale,c in presentation['current_player_scene_translations'].items():
        ls=c.get('commitment_choices',c.get('residence_choices',c.get('party_choices',[])))
        if [(x['id'],x['label']) for x in c['choices']+c.get('provision_choices',[])+ls]!=list(zip(ids,labels)):
            raise ValueError('Translations must preserve choice identifiers, handles and order.')
    return {'status':'passed','numbers':len(numbers),'letters':len(letters),'scope':'Structural relation, translation and source binding; semantic review remains required.'}

if __name__=='__main__':
    print(json.dumps(validate(json.loads(Path(sys.argv[1]).read_text()))))
