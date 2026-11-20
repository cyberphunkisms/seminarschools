#!/usr/bin/env python3
"""Food setup: method shares and a distinct work-party choice; no world mutation."""
import copy,json,re,sys
from pathlib import Path
from dm_allocation import setup_allocation
DEFAULT_CONTRACT=Path(__file__).resolve().parents[1]/'data/dominusmundi/setup-interaction.json'

def respond(raw,pending=None,contract=None,weights=None,absolute_shares=None,relative_order=None,party_unknown=False,allocation_unknown=False):
    c=contract or json.loads(DEFAULT_CONTRACT.read_text());old=copy.deepcopy(pending or {})
    if old.get('edition') not in [None,c['edition']]:raise ValueError('Interpret old-edition handles explicitly; never migrate them silently.')
    if old.get('sharing_letter'):raise ValueError('Retired sharing letters cannot become party choices.')
    if old.get('status')=='setup_complete':return dict(old,status='already_answered',new_input=raw,next='next_unanswered_requirement')
    methods={m['number']:m for m in c['methods']}
    r={'decision_id':c['decision_id'],'edition':c['edition'],'input':raw,'prior_input':old.get('input'),
       'selected_labels':list(old.get('selected_labels',[])),'party_letter':old.get('party_letter'),
       'party_unknown':bool(old.get('party_unknown') or party_unknown),'allocation_unknown':bool(old.get('allocation_unknown') or allocation_unknown),
       'shares':copy.deepcopy(old.get('shares',{})),'relative_order':copy.deepcopy(old.get('relative_order')),
       'allocation':copy.deepcopy(old.get('allocation')),'allocation_basis':old.get('allocation_basis'),
       'resource_grants':{},'elapsed_time':0,'budget':1,'status':'partial','next':'same_decision','free_prose':None,'error':None}
    compact=re.sub(r'[\s,+/]+','',raw).upper()
    if not re.fullmatch(r'(?:[0-9AB]*|[0-9]+[A-Z]{1,2}|[A-Z])',compact):
        m=re.match(r'^\s*([0-9]+(?:\s*[AB])?|[AB])(?=$|[\s,:;])',raw,re.I)
        compact=re.sub(r'\s+','',m.group(1)).upper() if m else '';r['free_prose']=raw
    nums=list(dict.fromkeys(x for x in compact if x.isdigit()));letters=list(dict.fromkeys(x for x in compact if x.isalpha()))
    if any(x not in methods for x in nums) or any(x not in 'AB' for x in letters):
        r.update(status='invalid_handle',error='Use current method numbers and the separate A/B party alternatives, or a full answer.');return finish(r,methods)
    if nums and r['selected_labels'] and set(nums)!=set(r['selected_labels']):
        r.update(status='selection_revision_needs_interpretation',proposed_labels=nums);return finish(r,methods)
    if nums:r['selected_labels']=nums
    if len(letters)>1:
        r.update(status='scoped_conflict',error='The same workers cannot remain one party and be separate parties during the same interval.');return finish(r,methods)
    if letters:
        if r['party_letter'] and r['party_letter']!=letters[0]:
            r.update(status='party_revision_needs_interpretation',proposed_letter=letters[0]);return finish(r,methods)
        r['party_letter']=letters[0];r['party_unknown']=False
    ids=[methods[x]['id'] for x in r['selected_labels']]
    representations=[weights,absolute_shares,relative_order]
    if sum(x is not None for x in representations)>1:
        r.update(status='scoped_conflict',error='Reconcile multiple allocation descriptions before applying them.');return finish(r,methods)
    # Text is never discarded merely because the response starts with handles.
    if r['free_prose'] is not None:
        r.update(status='referee_review',next='interpret_unresolved_meaning');return finish(r,methods)
    if not ids:
        r.update(status='methods_needed',next='methods_only');return finish(r,methods)
    if relative_order is not None:
        flat=[x for tier in relative_order for x in tier]
        if not relative_order or any(not tier for tier in relative_order) or len(flat)!=len(set(flat)) or set(flat)!=set(ids):
            r.update(status='invalid_allocation',error='Every selected method must occur once in the stated nonempty tiers.');return finish(r,methods)
        r.update(relative_order=copy.deepcopy(relative_order),shares={},allocation=None,allocation_basis='explicit_qualitative',allocation_unknown=False)
    elif weights is not None or absolute_shares is not None:
        try:a=setup_allocation(ids,weights,absolute_shares)
        except (ValueError,TypeError) as e:
            r.update(status='invalid_allocation',error=str(e));return finish(r,methods)
        r.update(allocation=a,shares=a['shares'],relative_order=None,allocation_basis='explicit_quantities',allocation_unknown=False)
        if set(a['shares'])!=set(ids):
            r.update(status='allocation_needed',next='missing_shares_only');return finish(r,methods)
    elif r['allocation_unknown']:
        r.update(shares={},relative_order=None,allocation=None,allocation_basis='explicit_unknown')
    elif not r['allocation_basis']:
        if c.get('default_allocation')!='equal_only_when_displayed':
            r.update(status='allocation_needed',next='allocation_only');return finish(r,methods)
        a=setup_allocation(ids,weights={i:1 for i in ids});r.update(allocation=a,shares=a['shares'],allocation_basis='displayed_equal_convention')
    if r['party_letter'] or r['party_unknown']:r.update(status='setup_complete',next='next_unanswered_requirement')
    else:r.update(status='party_needed',next='party_only')
    return finish(r,methods)

def finish(r,methods):
    r['selected_ids']=[methods[x]['id'] for x in r['selected_labels']]
    r['visible_method_numbers']=list(methods);r['visible_party_letters']=['A','B']
    r['letter_eligibility']={'A':True,'B':True}
    r['display_policy']='Keep both groups visible, mark settled values and ask only unresolved meaning.'
    r['repeat_methods_question']=False
    r['party_effect']='One party' if r['party_letter']=='A' else 'Two or more parties share the same finite workforce and tools' if r['party_letter']=='B' else None
    r['live_gate']='Actual available people, tool allocation, travel, preparation, authority and times must be established before a live plan.'
    return r

if __name__=='__main__':print(json.dumps(respond(**json.load(sys.stdin)),ensure_ascii=False,indent=2))
