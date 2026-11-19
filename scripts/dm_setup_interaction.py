#!/usr/bin/env python3
"""Current DM food-work setup inputs; no world mutation or prose adjudication."""
import copy
import json
import re
import sys
from pathlib import Path
from dm_allocation import setup_allocation

DEFAULT_CONTRACT=Path(__file__).resolve().parents[1]/'data/dominusmundi/setup-interaction.json'

def respond(raw, pending=None, contract=None, weights=None, absolute_shares=None):
    c=contract or json.loads(DEFAULT_CONTRACT.read_text())
    previous=copy.deepcopy(pending or {})
    if previous.get('status')=='setup_complete':
        return dict(previous, status='already_answered', new_input=raw, next='next_unanswered_requirement')
    by_number={m['number']:m for m in c['methods']}
    by_letter={m['priority_letter']:m for m in c['methods']}
    selected=list(previous.get('selected_labels',[]))
    compact=re.sub(r'[\s,+/]+','',raw).upper()
    result={'decision_id':c['decision_id'],'input':raw,'prior_input':previous.get('input'),
            'selected_labels':selected,'shares':{},'priority_id':None,'resource_grants':{},
            'elapsed_time':0,'budget':1,'status':'sharing_needed','next':'sharing_only',
            'free_prose':None,'error':None}
    if not re.fullmatch(r'[0-9A-H]*',compact):
        result.update(status='referee_review',next='interpret_only_unresolved_meaning',free_prose=raw)
        return finish(result,by_number)
    numbers=list(dict.fromkeys(x for x in compact if x.isdigit()))
    if any(x not in by_number for x in numbers):
        result.update(status='invalid_handle',next='correct_unknown_handle',error='Unknown offered method; no selections applied.')
        return finish(result,by_number)
    if numbers and selected and set(numbers)!=set(selected):
        result.update(status='selection_revision_needs_interpretation',next='interpret_changed_methods',
                      proposed_labels=numbers,error='A different method list arrived during sharing clarification; retain the settled list until the revision is interpreted.')
        return finish(result,by_number)
    if numbers: result['selected_labels']=numbers
    selected=result['selected_labels']
    letters=list(dict.fromkeys(x for x in compact if x.isalpha()))
    if len(letters)>1:
        result.update(status='scoped_conflict',error='Choose one pattern for this same effort budget, or describe another pattern.')
        return finish(result,by_number)
    if letters and letters[0]!='A' and by_letter[letters[0]]['number'] not in selected:
        result.update(status='priority_not_selected',error='The priority method has not been included; no method was silently added.')
        return finish(result,by_number)
    if not selected:
        result.update(status='methods_needed',next='methods_only')
        return finish(result,by_number)
    ids=[by_number[x]['id'] for x in selected]
    if weights is not None or absolute_shares is not None:
        if letters:
            result.update(status='scoped_conflict',error='Explicit quantities and a letter pattern require an explicit consistency ruling.')
            return finish(result,by_number)
        try:
            alloc=setup_allocation(ids,weights,absolute_shares)
        except ValueError as e:
            result.update(status='invalid_allocation',error=str(e))
            return finish(result,by_number)
        result.update(allocation=alloc,shares=alloc['shares'],pattern='explicit_quantities')
        if alloc['status']=='allocated': result.update(status='setup_complete',next='next_unanswered_requirement')
        return finish(result,by_number)
    if len(selected)==1 and c['single_number_means_all']:
        alloc=setup_allocation(ids,weights={ids[0]:1})
        result.update(status='setup_complete',next='next_unanswered_requirement',pattern='one_method',allocation=alloc,shares=alloc['shares'])
    elif letters:
        letter=letters[0]
        if letter=='A':
            alloc=setup_allocation(ids,weights={i:1 for i in ids})
            result.update(pattern='equal',allocation=alloc,shares=alloc['shares'])
        else:
            result.update(pattern='unique_priority',priority_id=by_letter[letter]['id'],constraint='Priority share exceeds each other selected share; exact values unassigned.')
        result.update(status='setup_complete',next='next_unanswered_requirement')
    return finish(result,by_number)

def finish(result,by_number):
    result['selected_ids']=[by_number[x]['id'] for x in result['selected_labels']]
    result['visible_sharing_letters']=(['A']+[by_number[x]['priority_letter'] for x in result['selected_labels']]) if len(result['selected_labels'])>1 else []
    result['repeat_methods_question']=False
    return result

def main():
    payload=json.load(sys.stdin)
    print(json.dumps(respond(**payload),ensure_ascii=False,indent=2))

if __name__=='__main__':main()
