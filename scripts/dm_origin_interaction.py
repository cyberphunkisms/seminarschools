"""Origin setup: combine transmitted histories and choose residential grouping."""
import copy,json,re,sys
from pathlib import Path
DEFAULT=Path(__file__).resolve().parents[1]/'data/dominusmundi/origin-interaction.json'
def respond(raw,pending=None,contract=None,history_unknown=False,residence_unknown=False):
    c=contract or json.loads(DEFAULT.read_text());old=copy.deepcopy(pending or {})
    if old.get('edition') not in [None,c['edition']] or old.get('intention_letter'):raise ValueError('Old intention answers require explicit interpretation; no automatic residential migration.')
    if old.get('status')=='setup_complete':return dict(old,status='already_answered',new_input=raw,next='next_unanswered_requirement')
    methods={x['number']:x for x in c['numbers']}
    r={'decision_id':c['decision_id'],'edition':c['edition'],'input':raw,'selected_labels':list(old.get('selected_labels',[])),
       'residence_letter':old.get('residence_letter'),'history_unknown':bool(old.get('history_unknown') or history_unknown),
       'residence_unknown':bool(old.get('residence_unknown') or residence_unknown),'resource_grants':{},'elapsed_time':0,
       'free_prose':None,'status':'partial','next':'same_decision','error':None}
    compact=re.sub(r'[\s,+/]+','',raw).upper()
    if not re.fullmatch(r'(?:[0-9AB]*|[0-9]+[A-Z]{1,2}|[A-Z])',compact):
        m=re.match(r'^\s*([0-9]+(?:\s*[AB])?|[AB])(?=$|[\s,:;])',raw,re.I)
        compact=re.sub(r'\s+','',m.group(1)).upper() if m else '';r['free_prose']=raw
    nums=list(dict.fromkeys(x for x in compact if x.isdigit()));letters=list(dict.fromkeys(x for x in compact if x.isalpha()))
    if any(x not in methods for x in nums) or any(x not in 'AB' for x in letters):
        r.update(status='invalid_handle',error='Use displayed history numbers and A/B residence, or give a full answer.');return finish(r,methods)
    if nums and r['selected_labels'] and set(nums)!=set(r['selected_labels']):
        r.update(status='history_revision_needs_interpretation',proposed_labels=nums);return finish(r,methods)
    if nums:r['selected_labels']=nums;r['history_unknown']=False
    if len(letters)>1:
        r.update(status='scoped_conflict',error='The same community cannot occupy exactly one and more than one residential camp in the same interval.');return finish(r,methods)
    if letters:
        if r['residence_letter'] and r['residence_letter']!=letters[0]:
            r.update(status='residence_revision_needs_interpretation',proposed_letter=letters[0]);return finish(r,methods)
        r['residence_letter']=letters[0];r['residence_unknown']=False
    if r['free_prose'] is not None:r.update(status='referee_review',next='interpret_unresolved_meaning')
    elif (r['selected_labels'] or r['history_unknown']) and (r['residence_letter'] or r['residence_unknown']):r.update(status='setup_complete',next='next_unanswered_requirement')
    return finish(r,methods)
def finish(r,methods):
    r['selected_ids']=[methods[x]['id'] for x in r['selected_labels']]
    r['visible_numbers']=list(methods);r['visible_letters']=['A','B'];r['repeat_settled_question']=False
    r['unresolved_dimensions']=(['history'] if not r['selected_labels'] and not r['history_unknown'] else [])+(['residence'] if not r['residence_letter'] and not r['residence_unknown'] else [])
    r['display_policy']='Keep both groups, mark settled values with original handles, request only unresolved meaning.'
    return r
if __name__=='__main__':print(json.dumps(respond(**json.load(sys.stdin)),ensure_ascii=False,indent=2))
